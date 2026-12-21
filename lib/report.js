// Money of a day: orders finished that day, what the meat cost, what is left. Used by the panel and by the evening message.
import { sql } from './db.js';
import { localNow } from './logic.js';
import { fmt } from './notify.js';

// when an order was finished (the panel counted by the day it was made, so yesterday's order delivered today was lost)
export async function moneyByDay(days) {
  const rows = await sql`WITH d AS (SELECT o.*, (COALESCE(to_timestamp((times->>'4')::bigint / 1000.0), created_at) AT TIME ZONE 'Asia/Tashkent')::date AS day FROM qv_orders o
      WHERE status = 'done' AND created_at > now() - make_interval(days => ${days + 31}::int)),
    c AS (SELECT d.id, sum(COALESCE((it->>'actualKg')::numeric, (it->>'kg')::numeric)) AS kg,
        sum(COALESCE((it->>'actualKg')::numeric, (it->>'kg')::numeric) * COALESCE(p.cost_price, 0)) AS cost, bool_and(COALESCE(p.cost_price, 0) > 0) AS known
      FROM d, jsonb_array_elements(d.items) it LEFT JOIN qv_products p ON p.id = it->>'pid' GROUP BY d.id)
    SELECT d.day, count(*)::int AS done, sum(COALESCE(d.final_total, d.total))::bigint AS revenue, sum(COALESCE(d.fee, 0))::bigint AS fee, sum(c.kg)::float AS kg,
      sum(COALESCE(d.cost, c.cost) + CASE WHEN d.cost IS NULL THEN COALESCE(d.bonus_bone, 0) * COALESCE((SELECT cost_price FROM qv_products WHERE is_bone ORDER BY sort LIMIT 1), 0) ELSE 0 END)::bigint AS cost,
      bool_and(d.cost IS NOT NULL OR c.known) AS full
    FROM d JOIN c ON c.id = d.id WHERE d.day > ${localNow().ymd}::date - ${days}::int GROUP BY d.day`;
  return Object.fromEntries(rows.map((r) => [new Date(r.day).toISOString().slice(0, 10), { done: r.done, revenue: Number(r.revenue), fee: Number(r.fee), kg: Math.round(r.kg * 10) / 10, cost: Number(r.cost), full: !!r.full }]));
}
// What the meat of a finished order cost, at the prices of that day: later changes do not rewrite old profit.
export async function keepCost(o) {
  await sql`UPDATE qv_orders SET cost = x.cost FROM (SELECT (sum(COALESCE((it->>'actualKg')::numeric, (it->>'kg')::numeric) * p.cost_price)
        + ${Number(o.bonus_bone) || 0}::numeric * COALESCE((SELECT cost_price FROM qv_products WHERE is_bone ORDER BY sort LIMIT 1), 0))::int AS cost, bool_and(COALESCE(p.cost_price, 0) > 0) AS known
      FROM jsonb_array_elements(${JSON.stringify(o.items)}::jsonb) it LEFT JOIN qv_products p ON p.id = it->>'pid') x WHERE id = ${o.id} AND x.known`;
}

export async function dayReport(ymd = localNow().ymd) {
  const back = Math.max(1, Math.round((Date.parse(localNow().ymd) - Date.parse(ymd)) / 86400000) + 1);
  const m = (await moneyByDay(back))[ymd] || { done: 0, revenue: 0, fee: 0, kg: 0, cost: 0, full: true };
  const [c] = await sql`SELECT count(*)::int AS made, count(*) FILTER (WHERE status = 'cancelled')::int AS cancelled, count(*) FILTER (WHERE promo IS NOT NULL AND status <> 'cancelled')::int AS promo
    FROM qv_orders WHERE (created_at AT TIME ZONE 'Asia/Tashkent')::date = ${ymd}::date`;
  const [{ open }] = await sql`SELECT count(*)::int AS open FROM qv_orders WHERE status = 'active'`;
  const [{ fresh }] = await sql`SELECT count(*)::int AS fresh FROM qv_users WHERE (created_at AT TIME ZONE 'Asia/Tashkent')::date = ${ymd}::date`;
  const [{ set }] = await sql`SELECT count(*)::int AS set FROM qv_products WHERE active AND cost_price > 0`;
  return { ymd, ...m, ...c, open, fresh, costSet: set > 0, profit: set > 0 ? m.revenue - m.cost : null };
}
const MON = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
export function reportText(r) {
  const [, mm, dd] = r.ymd.split('-').map(Number), som = (x) => `${fmt(x)} so‘m`;
  return [`📊 <b>${dd}-${MON[mm - 1]} hisoboti</b>`, '',
    `Yakunlangan: <b>${r.done}</b> ta${r.kg ? `, ${String(r.kg).replace('.', ',')} kg` : ''}`, `Tushum: <b>${som(r.revenue)}</b>${r.fee ? ` (shundan yetkazish ${som(r.fee)})` : ''}`,
    r.costSet ? `Go‘sht kelishi: ${som(r.cost)}` : '', r.costSet ? `Foyda: <b>${som(r.profit)}</b>${r.full ? '' : ' *'}` : '',
    '', `Bugun berilgan buyurtma: ${r.made}${r.cancelled ? `, bekor qilingan ${r.cancelled}` : ''}`, r.open ? `Hali ochiq: ${r.open}` : '', r.promo ? `Promokod bilan: ${r.promo}` : '', r.fresh ? `Yangi mijoz: ${r.fresh}` : '',
    !r.costSet ? '\nFoydani ko‘rish uchun panelda go‘shtning kelish narxini yozing: Mahsulot → Kelish narxi.' : r.full ? '' : '\n* Ba’zi mahsulotning kelish narxi yozilmagan, foyda haqiqiydan ko‘p ko‘rinadi.'
  ].filter((x, i, a) => x !== '' || (i && a[i - 1] !== '')).map((x) => x || '').join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
