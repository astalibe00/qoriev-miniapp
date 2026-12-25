// Limits, the butcher's journal and the lock on the database. See SECURITY.md.
import crypto from 'node:crypto';
import { sql } from './db.js';
import { ADMIN_IDS, BOT_TOKEN, PAY_TOKEN } from './tg.js';
import { notifyAdminsText } from './notify.js';

export class SlowDown extends Error { constructor() { super('Juda tez-tez so‘rov yuborildi. Bir daqiqadan keyin urinib ko‘ring.'); this.code = 'slow'; } }

// Counted in the database, so it holds however many servers are running. true = still allowed.
export async function allow(key, max, seconds) {
  const [r] = await sql`INSERT INTO qv_limits (key, n, until) VALUES (${String(key).slice(0, 120)}, 1, now() + make_interval(secs => ${seconds}::int))
    ON CONFLICT (key) DO UPDATE SET n = CASE WHEN qv_limits.until < now() THEN 1 ELSE qv_limits.n + 1 END,
      until = CASE WHEN qv_limits.until < now() THEN EXCLUDED.until ELSE qv_limits.until END RETURNING n`;
  return Number(r.n) <= max;
}
export async function must(key, max, seconds) { if (!(await allow(key, max, seconds))) throw new SlowDown(); }
// how many are counted already, without adding one
export async function over(key, max) { const [r] = await sql`SELECT n FROM qv_limits WHERE key = ${key} AND until > now()`; return !!r && Number(r.n) >= max; }
export const forgetLimit = (key) => sql`DELETE FROM qv_limits WHERE key = ${key}`;

// The first wall, in this server's memory: free, so a flood is turned away before it reaches the database.
const seen = new Map();
export function burst(key, max, seconds) {
  const now = Date.now(); let x = seen.get(key);
  if (!x || x.until < now) { if (seen.size > 5000) for (const [k, v] of seen) if (v.until < now || seen.size > 20000) seen.delete(k); x = { n: 0, until: now + seconds * 1000 }; seen.set(key, x); }
  return ++x.n <= max;
}
// Vercel writes these headers itself. The address is only ever kept as a keyed hash.
export function visitor(req) {
  const ip = String(req.headers['x-real-ip'] || String(req.headers['x-forwarded-for'] || '').split(',')[0] || 'x').trim();
  return crypto.createHmac('sha256', BOT_TOKEN || 'x').update('ip:' + ip).digest('hex').slice(0, 16);
}

// ---------- journal: who did what in the panel ----------
export async function note(userId, action, detail = '') {
  try { await sql`INSERT INTO qv_audit (user_id, action, detail) VALUES (${Number(userId)}, ${String(action).slice(0, 40)}, ${String(detail || '').slice(0, 200)})`; } catch (e) { console.error('audit', e.message); }
}
// somebody who is not the butcher calls the panel: written down, and told once a day per person
export async function intruder(user, action) {
  if (!(await allow('intruder:' + user.id, 1, 86400))) return;
  await note(user.id, 'denied', action);
  await notifyAdminsText(`🛡 Begona odam qassob paneliga kirmoqchi bo‘ldi va rad etildi.\nTelegram ID: <code>${Number(user.id)}</code>. Hech narsa ko‘rmadi. Kerak bo‘lsa, uni «Mijozlar» bo‘limidan bloklang.`);
}

// ---------- database ----------
// Supabase serves every table of `public` over its own web API to the roles anon and authenticated. This app never
// uses that API: with row security on and no rights given, those roles see nothing. The app connects as the tables'
// owner, whom row security does not touch.
export async function lockDb() {
  await sql`DO $$ DECLARE t record; r text; BEGIN
    PERFORM pg_advisory_xact_lock(7340021);
    FOR t IN SELECT c.oid::regclass AS name, c.relkind, c.relrowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relname LIKE 'qv\\_%' AND c.relkind IN ('r', 'S') LOOP
      IF t.relkind = 'r' AND NOT t.relrowsecurity THEN EXECUTE format('ALTER TABLE %s ENABLE ROW LEVEL SECURITY', t.name); END IF;
      FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN EXECUTE format('REVOKE ALL ON %s %s FROM %I', CASE t.relkind WHEN 'S' THEN 'SEQUENCE' ELSE 'TABLE' END, t.name, r); END IF;
      END LOOP;
    END LOOP; END $$`;
}
async function dbLocked() {
  const [r] = await sql`SELECT count(*) FILTER (WHERE NOT c.relrowsecurity)::int AS open, count(*)::int AS n FROM pg_class c JOIN pg_namespace s ON s.oid = c.relnamespace
    WHERE s.nspname = 'public' AND c.relname LIKE 'qv\\_%' AND c.relkind = 'r'`;
  const [g] = await sql`SELECT count(*)::int AS n FROM information_schema.role_table_grants WHERE table_schema = 'public' AND table_name LIKE 'qv\\_%' AND grantee IN ('anon', 'authenticated', 'PUBLIC')`;
  return r.n > 0 && r.open === 0 && g.n === 0;
}
// Old traces nobody needs: finished limits, a year-old journal, forgotten carts, names in old neighbour orders.
export async function sweep() {
  await sql`DELETE FROM qv_limits WHERE until < now() - interval '1 day'`;
  await sql`DELETE FROM qv_msgs WHERE at < now() - interval '30 days'`;
  await sql`DELETE FROM qv_waits WHERE at < now() - interval '60 days'`;
  await sql`DELETE FROM qv_audit WHERE at < now() - interval '365 days'`;
  await sql`UPDATE qv_users SET cart = NULL WHERE cart IS NOT NULL AND cart_at < now() - interval '30 days'`;
  await sql`UPDATE qv_orders SET comment = '' WHERE group_code IS NOT NULL AND comment <> '' AND status <> 'active' AND created_at < now() - interval '30 days'`; // it lists the neighbours
  await sql`UPDATE qv_groups SET members = '[]'::jsonb, status = CASE WHEN status = 'open' THEN 'closed' ELSE status END WHERE created_at < now() - interval '30 days' AND members <> '[]'::jsonb`;
}

export async function securityState() {
  const log = await sql`SELECT a.at, a.user_id, a.action, a.detail, u.name FROM qv_audit a LEFT JOIN qv_users u ON u.id = a.user_id ORDER BY a.id DESC LIMIT 60`;
  return {
    checks: [
      { id: 'rls', ok: await dbLocked(), t: 'Baza begonalar uchun yopiq', hint: 'Har kuni o‘zi tekshirib, yopib turadi' },
      { id: 'cron', ok: String(process.env.CRON_SECRET || '').length >= 16, t: 'CRON_SECRET qo‘shilgan', hint: 'Vercel → Settings → Environment Variables: CRON_SECRET, kamida 32 ta tasodifiy belgi, keyin Redeploy' },
      { id: 'admins', ok: ADMIN_IDS.length > 0 && ADMIN_IDS.length <= 3, t: `Panelga kira oladiganlar: ${ADMIN_IDS.length} ta`, hint: 'Ro‘yxat Vercel’dagi ADMIN_IDS da. Ishdan ketgan odamni darhol olib tashlang' },
      { id: 'pay', ok: !PAY_TOKEN || !/TEST/i.test(PAY_TOKEN), t: PAY_TOKEN ? 'Karta to‘lovi haqiqiy kalit bilan' : 'Karta to‘lovi ulanmagan, kalit saqlanmaydi', hint: 'Hozir sinov kaliti turibdi' }
    ],
    log: log.map((x) => ({ ...x, user_id: Number(x.user_id) }))
  };
}

// ---------- the right to be forgotten ----------
// Everything that says who the person is goes; kilos and sums stay for the shop's accounts, tied to no name.
export async function forgetUser(id) {
  await sql`UPDATE qv_orders SET name = '', phone = '', address = NULL, comment = '', slot = '', review = NULL, review_ok = NULL, group_code = NULL WHERE user_id = ${id}`;
  // a neighbour's order lists its members by name
  await sql`UPDATE qv_orders SET comment = '' WHERE group_code IN (SELECT code FROM qv_groups WHERE members @> ${JSON.stringify([{ uid: id }])}::jsonb)`;
  await sql`UPDATE qv_complaints SET text = '', photo = '', status = 'closed' WHERE user_id = ${id}`;
  await sql`UPDATE qv_shares SET name = '', phone = '' WHERE user_id = ${id}`;
  await sql`UPDATE qv_subscriptions SET active = false, items = '[]'::jsonb WHERE user_id = ${id}`;
  await sql`UPDATE qv_groups SET members = COALESCE((SELECT jsonb_agg(m) FROM jsonb_array_elements(members) m WHERE (m->>'uid')::bigint <> ${id}), '[]'::jsonb),
      status = CASE WHEN owner = ${id} AND status = 'open' THEN 'closed' ELSE status END WHERE owner = ${id} OR members @> ${JSON.stringify([{ uid: id }])}::jsonb`;
  await sql`DELETE FROM qv_msgs WHERE user_id = ${id}`;
  await sql`DELETE FROM qv_waits WHERE user_id = ${id}`;
  // the empty row stays, so a blocked person or a used code does not start afresh
  await sql`UPDATE qv_users SET name = '', username = NULL, phone = NULL, addresses = '[]'::jsonb, favs = '[]'::jsonb, cart = NULL, haggle = NULL, bonus = 0, registered = false, reg_step = NULL, reg_param = NULL, forgotten = true,
      notif = '{"status":true,"fresh":false,"friday":false,"evening":false,"cart":false,"ads":false}'::jsonb WHERE id = ${id}`;
}
