// Customers' reviews. A text appears in the app only after the butcher allows it; the average and the number of
// ratings count every rating, allowed or not, so the score cannot be made better than it is.
import { sql } from './db.js';

const first = (s) => String(s || '').trim().split(/\s+/)[0].slice(0, 20);
const pub = (o) => ({ id: o.id, name: first(o.name) || 'Mijoz', rating: Number(o.rating), text: o.review, date: o.created_at, pids: o.items.filter((i) => !i.gift).map((i) => i.pid) });

export async function reviewSummary() {
  const by = await sql`SELECT pid, count(*)::int AS n, round(avg(rating)::numeric, 1)::float AS avg FROM (SELECT DISTINCT o.id, o.rating, it->>'pid' AS pid
      FROM qv_orders o, jsonb_array_elements(o.items) it WHERE o.status = 'done' AND o.rating IS NOT NULL AND NOT COALESCE((it->>'gift')::boolean, false)) x GROUP BY pid`;
  const last = await sql`SELECT id, name, rating, review, created_at, items FROM qv_orders WHERE review_ok AND rating IS NOT NULL AND COALESCE(review, '') <> '' ORDER BY id DESC LIMIT 8`;
  return { by: Object.fromEntries(by.map((r) => [r.pid, { n: r.n, avg: Number(r.avg) }])), last: last.map(pub) };
}
export async function productReviews(pid, before) {
  const rows = await sql`SELECT id, name, rating, review, created_at, items FROM qv_orders WHERE review_ok AND rating IS NOT NULL AND COALESCE(review, '') <> ''
      AND (${pid} = '' OR items @> ${JSON.stringify([{ pid }])}::jsonb) AND id < ${Number(before) || 2147483647} ORDER BY id DESC LIMIT 21`;
  return { list: rows.slice(0, 20).map(pub), more: rows.length > 20 };
}

// ---------- butcher panel ----------
export async function adminReviews() {
  const rows = await sql`SELECT id, name, rating, review, review_ok, created_at, items FROM qv_orders WHERE rating IS NOT NULL AND COALESCE(review, '') <> '' ORDER BY (review_ok IS NULL) DESC, id DESC LIMIT 100`;
  return rows.map((o) => ({ id: o.id, name: o.name, rating: Number(o.rating), text: o.review, ok: o.review_ok, date: o.created_at, items: o.items.filter((i) => !i.gift).map((i) => i.name_uz).join(', ') }));
}
export async function setReview(id, ok) {
  const r = await sql`UPDATE qv_orders SET review_ok = ${!!ok} WHERE id = ${Number(id)} AND rating IS NOT NULL AND COALESCE(review, '') <> '' RETURNING id`;
  return r.length > 0;
}
export const reviewKb = (id) => ({ inline_keyboard: [[{ text: '✅ Ilovada ko‘rsatish', callback_data: `rv:${id}:1` }, { text: '🙈 Ko‘rsatmaslik', callback_data: `rv:${id}:0` }]] });
