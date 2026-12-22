// Promo codes: a discount the butcher gives to a source of customers (an Instagram post, a leaflet).
// The code and its rules are checked only here; the app just shows the answer.
import { sql } from './db.js';
import { localNow } from './logic.js';
import { allow, over } from './guard.js';

export const cleanCode = (v) => String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20);
const n = (v) => Math.max(0, Math.round(Number(v) || 0));
const out = (p) => ({ code: p.code, kind: p.kind === 'sum' ? 'sum' : 'percent', value: n(p.value), max: n(p.max_discount), min: n(p.min_goods), stack: !!p.stack });

const WHY = {
  none: ['Bunday promokod yo‘q', 'Такого промокода нет'],
  over: ['Promokod muddati tugagan', 'Срок промокода истёк'],
  used: ['Bu promokodni ishlatib bo‘lgansiz', 'Вы уже использовали этот промокод'],
  gone: ['Promokodlar tugadi', 'Промокоды закончились'],
  slow: ['Juda ko‘p urinish. Bir soatdan keyin qayta yozing', 'Слишком много попыток. Повторите через час'],
  first: ['Promokod faqat birinchi buyurtmaga', 'Промокод только для первого заказа']
};
const bad = (code, why) => ({ code, ok: false, why, uz: WHY[why][0], ru: WHY[why][1] });

// { ok:true, promo:{…terms for price()} } or { ok:false, why, uz, ru }
export async function findPromo(raw, userId) {
  const code = cleanCode(raw); if (!code) return null;
  // guessing: ten different wrong codes an hour, then no answer about any code, right or wrong
  if (userId && await over(`promos:${userId}`, 10)) return bad(code, 'slow');
  const [p] = await sql`SELECT * , (until IS NOT NULL AND until < ${localNow().ymd}::date) AS late FROM qv_promos WHERE code = ${code}`;
  if (!p || !p.active) {
    if (userId && await allow(`promo:${userId}:${code}`, 1, 3600)) await allow(`promos:${userId}`, 10, 3600); // the same one asked again does not count
    return bad(code, 'none');
  }
  if (p.late) return bad(code, 'over');
  if (Number(p.total_limit) > 0 && Number(p.used) >= Number(p.total_limit)) return bad(code, 'gone');
  if (userId) {
    if (Number(p.per_user) > 0) { const [{ c }] = await sql`SELECT count(*)::int AS c FROM qv_promo_uses WHERE code = ${code} AND user_id = ${userId}`; if (c >= Number(p.per_user)) return bad(code, 'used'); }
    if (p.first_only) { const [{ c }] = await sql`SELECT count(*)::int AS c FROM qv_orders WHERE user_id = ${userId} AND status <> 'cancelled'`; if (c) return bad(code, 'first'); }
  }
  return { code, ok: true, promo: out(p) };
}

// Takes one use before the order is written. The row's number is part of the key, so two orders sent at the
// same moment cannot both take the last use.
export async function claimPromo(code, userId) {
  const [p] = await sql`UPDATE qv_promos SET used = used + 1 WHERE code = ${code} AND active AND (total_limit = 0 OR used < total_limit) RETURNING per_user`;
  if (!p) return null;
  try {
    const r = await sql`INSERT INTO qv_promo_uses (code, user_id, n) SELECT ${code}, ${userId}::bigint, COALESCE(max(n), 0) + 1 FROM qv_promo_uses WHERE code = ${code} AND user_id = ${userId}
      HAVING ${Number(p.per_user) || 0}::int = 0 OR count(*) < ${Number(p.per_user) || 0}::int RETURNING n`;
    if (r.length) return { code, userId, n: r[0].n };
  } catch (e) { if (String(e.code) !== '23505' && !/duplicate key/i.test(String(e.message))) { await sql`UPDATE qv_promos SET used = GREATEST(0, used - 1) WHERE code = ${code}`; throw e; } }
  await sql`UPDATE qv_promos SET used = GREATEST(0, used - 1) WHERE code = ${code}`;
  return null;
}
export const tiePromo = (c, orderId) => sql`UPDATE qv_promo_uses SET order_id = ${orderId} WHERE code = ${c.code} AND user_id = ${c.userId} AND n = ${c.n}`;
async function giveBack(rows) { for (const r of rows) await sql`UPDATE qv_promos SET used = GREATEST(0, used - 1) WHERE code = ${r.code}`; }
export const dropClaim = async (c) => giveBack(await sql`DELETE FROM qv_promo_uses WHERE code = ${c.code} AND user_id = ${c.userId} AND n = ${c.n} RETURNING code`);
export const releasePromo = async (orderId) => giveBack(await sql`DELETE FROM qv_promo_uses WHERE order_id = ${orderId} RETURNING code`);

// ---------- butcher panel ----------
export async function listPromos() {
  const rows = await sql`SELECT p.*, COALESCE(o.orders, 0)::int AS orders, COALESCE(o.people, 0)::int AS people, COALESCE(o.revenue, 0)::bigint AS revenue, COALESCE(o.given, 0)::bigint AS given
    FROM qv_promos p LEFT JOIN (SELECT promo->>'code' AS code, count(*) AS orders, count(DISTINCT user_id) AS people,
        sum(CASE WHEN status = 'done' THEN COALESCE(final_total, total) END) AS revenue, sum((promo->>'sum')::int) AS given
      FROM qv_orders WHERE promo IS NOT NULL AND status <> 'cancelled' GROUP BY 1) o ON o.code = p.code ORDER BY p.active DESC, p.created_at DESC LIMIT 200`;
  return rows.map((p) => ({ ...p, value: n(p.value), revenue: Number(p.revenue), given: Number(p.given), until: p.until ? new Date(p.until).toISOString().slice(0, 10) : '' }));
}
export async function savePromo(b) {
  const code = cleanCode(b.code), kind = b.kind === 'sum' ? 'sum' : 'percent';
  if (code.length < 3) return { error: 'Kod kamida 3 ta harf yoki raqamdan iborat bo‘lsin (lotincha)' };
  const value = kind === 'percent' ? Math.min(50, n(b.value)) : Math.min(1000000, n(b.value));
  if (!value) return { error: 'Chegirmani yozing' };
  const until = /^\d{4}-\d{2}-\d{2}$/.test(b.until || '') ? b.until : null;
  const f = [Math.min(100000000, n(b.min_goods)), Math.min(10000000, n(b.max_discount)), Math.min(100, n(b.per_user)), Math.min(1000000, n(b.total_limit))];
  await sql`INSERT INTO qv_promos (code, kind, value, min_goods, max_discount, per_user, total_limit, first_only, stack, until, active, note)
    VALUES (${code}, ${kind}, ${value}, ${f[0]}, ${f[1]}, ${f[2]}, ${f[3]}, ${!!b.first_only}, ${!!b.stack}, ${until}, ${b.active !== false}, ${String(b.note || '').slice(0, 80)})
    ON CONFLICT (code) DO UPDATE SET kind = EXCLUDED.kind, value = EXCLUDED.value, min_goods = EXCLUDED.min_goods, max_discount = EXCLUDED.max_discount, per_user = EXCLUDED.per_user,
      total_limit = EXCLUDED.total_limit, first_only = EXCLUDED.first_only, stack = EXCLUDED.stack, until = EXCLUDED.until, active = EXCLUDED.active, note = EXCLUDED.note`;
  return { ok: true };
}
