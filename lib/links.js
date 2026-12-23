// Advertising links: t.me/BOT?start=r_KOD. The butcher makes one for every place he advertises in and sees
// how many people came by it and what they did next. A link may carry a promo code along.
import { sql } from './db.js';
import { isAdmin } from './tg.js';
import { line } from './esc.js';
import { localNow } from './logic.js';
import { cleanCode } from './promo.js';
import { livePromos } from './adcraft.js';

// Counts the visit and returns where the link leads ('p_KOD' or nothing). The butcher's own taps are not counted.
export async function visit(code, userId, isNew) {
  const [l] = await sql`SELECT code, promo FROM qv_links WHERE code = ${String(code).toUpperCase()}`;
  if (!l) return '';
  if (!isAdmin(userId)) await sql`INSERT INTO qv_link_hits (code, user_id, is_new) VALUES (${l.code}, ${userId}, ${!!isNew})
    ON CONFLICT (code, user_id) DO UPDATE SET clicks = qv_link_hits.clicks + 1, last_at = now()`;
  return l.promo ? 'p_' + l.promo : '';
}

export async function listLinks() {
  const today = localNow().ymd;
  const links = await sql`SELECT * FROM qv_links ORDER BY created_at DESC LIMIT 100`;
  const hits = await sql`SELECT h.code, count(*)::int AS people, COALESCE(sum(h.clicks), 0)::int AS clicks,
      count(*) FILTER (WHERE h.is_new)::int AS fresh, count(*) FILTER (WHERE h.is_new AND u.registered)::int AS registered,
      count(*) FILTER (WHERE u.bot_blocked)::int AS blocked,
      count(*) FILTER (WHERE (h.first_at AT TIME ZONE 'Asia/Tashkent')::date = ${today}::date)::int AS today
    FROM qv_link_hits h LEFT JOIN qv_users u ON u.id = h.user_id GROUP BY h.code`;
  // an order belongs to the newest link its customer had come by before ordering, so no order is counted twice
  const orders = await sql`SELECT code, count(*)::int AS orders, count(DISTINCT user_id)::int AS buyers,
      COALESCE(sum(COALESCE(final_total, total)) FILTER (WHERE status = 'done'), 0)::bigint AS revenue
    FROM (SELECT DISTINCT ON (o.id) o.id, o.user_id, o.status, o.final_total, o.total, h.code FROM qv_orders o
      JOIN qv_link_hits h ON h.user_id = o.user_id AND h.first_at <= o.created_at WHERE o.status <> 'cancelled' ORDER BY o.id, h.first_at DESC) x GROUP BY code`;
  const days = await sql`SELECT code, (first_at AT TIME ZONE 'Asia/Tashkent')::date::text AS d, count(*)::int AS n FROM qv_link_hits
    WHERE (first_at AT TIME ZONE 'Asia/Tashkent')::date > ${today}::date - 7 GROUP BY 1, 2 ORDER BY 2 DESC`;
  const by = (rows, code) => rows.find((r) => r.code === code) || {};
  return {
    list: links.map((l) => {
      const h = by(hits, l.code), o = by(orders, l.code);
      return { code: l.code, name: l.name, promo: l.promo || '', cost: Number(l.cost) || 0,
        people: h.people || 0, clicks: h.clicks || 0, fresh: h.fresh || 0, registered: h.registered || 0, blocked: h.blocked || 0, today: h.today || 0,
        orders: o.orders || 0, buyers: o.buyers || 0, revenue: Number(o.revenue) || 0,
        days: days.filter((d) => d.code === l.code).map((d) => ({ d: d.d, n: d.n })) };
    }),
    promos: (await livePromos()).map((p) => ({ code: p.code, kind: p.kind, value: Number(p.value) }))
  };
}

export async function saveLink(b) {
  const name = line(b.name, 40).trim(), promo = cleanCode(b.promo), cost = Math.min(1000000000, Math.max(0, Math.round(Number(b.cost) || 0)));
  if (name.length < 2) return { error: 'Havolaga nom bering, masalan: Instagram stories' };
  if (promo && !(await sql`SELECT 1 FROM qv_promos WHERE code = ${promo}`).length) return { error: 'Bunday promokod yo‘q' };
  if (b.code) { // the address stays: it is already out there
    const r = await sql`UPDATE qv_links SET name = ${name}, promo = ${promo}, cost = ${cost} WHERE code = ${cleanCode(b.code)} RETURNING code`;
    return r.length ? { ok: true, code: r[0].code } : { error: 'Havola topilmadi' };
  }
  const [{ n }] = await sql`SELECT count(*)::int AS n FROM qv_links`;
  if (n >= 100) return { error: 'Havolalar 100 tadan oshmaydi: eskilarini o‘chiring' };
  const base = cleanCode(name).slice(0, 16), stem = base.length >= 2 ? base : 'AD';
  for (let i = 0; i < 8; i++) {
    const code = stem === base && !i ? stem : stem + Math.floor(100 + Math.random() * 900);
    const r = await sql`INSERT INTO qv_links (code, name, promo, cost) VALUES (${code}, ${name}, ${promo}, ${cost}) ON CONFLICT (code) DO NOTHING RETURNING code`;
    if (r.length) return { ok: true, code };
  }
  return { error: 'Havola yaratilmadi, qayta urinib ko‘ring' };
}

export async function deleteLink(code) {
  const c = cleanCode(code);
  await sql`DELETE FROM qv_link_hits WHERE code = ${c}`;
  await sql`DELETE FROM qv_links WHERE code = ${c}`;
}
