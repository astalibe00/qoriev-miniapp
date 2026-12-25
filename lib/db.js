import { neon } from '@neondatabase/serverless';
import postgres from 'postgres';
import { DEFAULT_PRODUCTS, mergeSettings, safeSettings, localNow, retail } from './logic.js';
import { LATEST } from './changelog.js';
import { lockDb } from './guard.js';
import { line } from './esc.js';

// Works with Supabase, Neon or any Postgres. Vercel's Supabase integration sets POSTGRES_URL,
// the Neon integration sets DATABASE_URL.
const pickEnv = () => {
  const e = process.env;
  const direct = e.DATABASE_URL || e.POSTGRES_URL || e.POSTGRES_URL_NON_POOLING || e.DATABASE_URL_UNPOOLED;
  if (direct) return direct;
  // a custom prefix in the Vercel Storage dialog gives names like STORAGE_POSTGRES_URL
  const k = Object.keys(e).find((n) => /(_POSTGRES_URL|_DATABASE_URL)$/.test(n) && /^postgres(ql)?:\/\//.test(e[n] || ''));
  return k ? e[k] : '';
};
const URL_RAW = pickEnv();
export const hasDb = !!URL_RAW;
export const dbKind = !URL_RAW ? 'none' : /neon\.tech/.test(URL_RAW) ? 'neon' : /supabase/.test(URL_RAW) ? 'supabase' : 'postgres';

function makeSql(raw) {
  if (!raw) return null;
  if (dbKind === 'neon') return neon(raw);
  let url = raw, ssl = process.env.DATABASE_CA ? { ca: process.env.DATABASE_CA.replace(/\\n/g, '\n'), rejectUnauthorized: true } : 'require'; // with the CA certificate the server's identity is checked too
  try {
    const u = new URL(raw);
    if (/^(localhost|127\.0\.0\.1)$/.test(u.hostname) || u.searchParams.get('sslmode') === 'disable') ssl = false;
    u.search = ''; // drop sslmode / supa=… options the driver would forward to the server
    url = u.toString();
  } catch (e) {}
  // prepare:false keeps it working through Supabase's transaction pooler (port 6543)
  // The code passes JSON already stringified (`${JSON.stringify(x)}::jsonb`); keep such strings as they are,
  // otherwise the driver would encode them a second time and store a JSON string instead of an object.
  const keep = (x) => (typeof x === 'string' ? x : JSON.stringify(x));
  const types = { json: { to: 114, from: [114], serialize: keep, parse: JSON.parse }, jsonb: { to: 3802, from: [3802], serialize: keep, parse: JSON.parse } };
  const client = postgres(url, { ssl, max: 1, idle_timeout: 20, connect_timeout: 10, prepare: false, types, onnotice: () => {}, transform: { undefined: null } });
  // Supabase's pooler can stall when several queries are pipelined on one connection,
  // so queries from one function run strictly one after another.
  let chain = Promise.resolve();
  return (strings, ...vals) => {
    const run = () => client(strings, ...vals);
    const p = chain.then(run, run);
    chain = p.then(() => {}, () => {});
    return p;
  };
}
export const sql = makeSql(URL_RAW);

let ready = null;

export function ensureDb() {
  if (!sql) throw new Error('Ma’lumotlar bazasi topilmadi: Vercel → Storage orqali Supabase yoki Neon ulang');
  if (!ready) ready = migrateOnce().catch((e) => { ready = null; throw e; });
  return ready;
}

// After a release several servers may build the tables at the same moment and trip over each other: try again.
async function migrateOnce() {
  for (let i = 0; ; i++) {
    try { return await migrate(); } catch (e) {
      if (i >= 5 || !['40P01', '23505', '42P07', '42701', '55P03', 'XX000'].includes(String(e.code))) throw e;
      await new Promise((r) => setTimeout(r, 150 * (i + 1) + Math.random() * 400));
    }
  }
}

async function migrate() {
  try {
    const [r] = await sql`SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'qv_waits' AND column_name = 'at') AS ok`;
    if (r && r.ok) return;
  } catch (e) { /* fall through to full migration */ }
  await sql`CREATE TABLE IF NOT EXISTS qv_users (
    id BIGINT PRIMARY KEY, name TEXT, username TEXT, phone TEXT, lang TEXT DEFAULT 'uz',
    notif JSONB DEFAULT '{"status":true,"fresh":true,"friday":false,"evening":false}'::jsonb,
    addresses JSONB DEFAULT '[]'::jsonb, ref_by BIGINT, ref_paid BOOLEAN DEFAULT false, bonus INT DEFAULT 0,
    blocked BOOLEAN DEFAULT false, bot_blocked BOOLEAN DEFAULT false, created_at TIMESTAMPTZ DEFAULT now(), last_seen TIMESTAMPTZ DEFAULT now())`;
  await sql`ALTER TABLE qv_users ADD COLUMN IF NOT EXISTS bot_blocked BOOLEAN DEFAULT false`;
  await sql`CREATE TABLE IF NOT EXISTS qv_products (
    id TEXT PRIMARY KEY, group_id TEXT DEFAULT 'gosht', name_uz TEXT, name_ru TEXT, desc_uz TEXT, desc_ru TEXT,
    price INT DEFAULT 0, stock TEXT DEFAULT 'bor', wholesale_kg NUMERIC DEFAULT 0, wholesale_price INT DEFAULT 0,
    photo TEXT DEFAULT '', is_bone BOOLEAN DEFAULT false, cuts JSONB DEFAULT '["butun"]'::jsonb,
    sort INT DEFAULT 0, active BOOLEAN DEFAULT true)`;
  await sql`CREATE TABLE IF NOT EXISTS qv_settings (key TEXT PRIMARY KEY, value JSONB)`;
  await sql`CREATE SEQUENCE IF NOT EXISTS qv_order_seq START 1001`;
  await sql`CREATE TABLE IF NOT EXISTS qv_orders (
    id INT PRIMARY KEY DEFAULT nextval('qv_order_seq'), user_id BIGINT, items JSONB, status TEXT DEFAULT 'active', stage INT DEFAULT 0,
    mode TEXT, address JSONB, slot TEXT, scheduled DATE, pay TEXT DEFAULT 'naqd', paid BOOLEAN DEFAULT false,
    raw INT, base INT, goods INT, extras INT, fee INT, fee_pending BOOLEAN DEFAULT false, bonus_used INT DEFAULT 0, bonus_bone NUMERIC DEFAULT 0,
    evening INT DEFAULT 0, offer INT, total INT, final_goods INT, final_total INT, deviation NUMERIC, confirm_needed BOOLEAN DEFAULT false,
    tolerance BOOLEAN DEFAULT true, comment TEXT, phone TEXT, name TEXT, photo TEXT, times JSONB DEFAULT '{}'::jsonb,
    rating INT, review TEXT, group_code TEXT, cancel_reason TEXT, created_at TIMESTAMPTZ DEFAULT now())`;
  await sql`ALTER TABLE qv_orders ADD COLUMN IF NOT EXISTS paid_amount INT`;
  await sql`ALTER TABLE qv_orders ADD COLUMN IF NOT EXISTS paid_at TIMESTAMPTZ`;
  await sql`ALTER TABLE qv_orders ADD COLUMN IF NOT EXISTS provider_charge_id TEXT`;
  await sql`ALTER TABLE qv_orders ADD COLUMN IF NOT EXISTS pay_charge_id TEXT`;
  await sql`ALTER TABLE qv_orders ADD COLUMN IF NOT EXISTS reserved JSONB`;
  await sql`ALTER TABLE qv_orders ADD COLUMN IF NOT EXISTS deposit INT DEFAULT 0`;
  await sql`ALTER TABLE qv_orders ADD COLUMN IF NOT EXISTS deposit_paid INT DEFAULT 0`;
  await sql`ALTER TABLE qv_orders ADD COLUMN IF NOT EXISTS deposit_charge_id TEXT`;
  await sql`ALTER TABLE qv_orders ADD COLUMN IF NOT EXISTS gift_kg NUMERIC DEFAULT 0`;
  await sql`ALTER TABLE qv_products ADD COLUMN IF NOT EXISTS day_kg NUMERIC`;
  await sql`ALTER TABLE qv_products ADD COLUMN IF NOT EXISTS day_date DATE`;
  await sql`ALTER TABLE qv_products ADD COLUMN IF NOT EXISTS sold_kg NUMERIC DEFAULT 0`;
  await sql`ALTER TABLE qv_products ADD COLUMN IF NOT EXISTS cost_price INT DEFAULT 0`;
  await sql`ALTER TABLE qv_users ADD COLUMN IF NOT EXISTS no_shows INT DEFAULT 0`;
  await sql`ALTER TABLE qv_users ADD COLUMN IF NOT EXISTS loyal_kg NUMERIC DEFAULT 0`;
  await sql`ALTER TABLE qv_users ADD COLUMN IF NOT EXISTS gifts INT DEFAULT 0`;
  await sql`ALTER TABLE qv_users ADD COLUMN IF NOT EXISTS bargain_day DATE`;
  await sql`ALTER TABLE qv_users ADD COLUMN IF NOT EXISTS bargain_n INT DEFAULT 0`;
  await sql`ALTER TABLE qv_users ADD COLUMN IF NOT EXISTS bargain_last INT`;
  await sql`ALTER TABLE qv_users ADD COLUMN IF NOT EXISTS registered BOOLEAN DEFAULT false`;
  await sql`ALTER TABLE qv_users ADD COLUMN IF NOT EXISTS reg_param TEXT`;
  await sql`ALTER TABLE qv_users ADD COLUMN IF NOT EXISTS reg_step TEXT`;
  // which release note each customer already has; customers who arrive later start as "already informed"
  await sql`ALTER TABLE qv_users ADD COLUMN IF NOT EXISTS news_version TEXT`;
  await sql`UPDATE qv_users SET news_version = (SELECT value->'announce'->>'version' FROM qv_settings WHERE key = 'main')
    WHERE news_version IS NULL AND (SELECT value->'announce'->>'version' FROM qv_settings WHERE key = 'main') IS NOT NULL`;
  await sql`ALTER TABLE qv_users ADD COLUMN IF NOT EXISTS haggle JSONB`;
  await sql`CREATE TABLE IF NOT EXISTS qv_promos (
    code TEXT PRIMARY KEY, kind TEXT DEFAULT 'percent', value INT DEFAULT 0, min_goods INT DEFAULT 0, max_discount INT DEFAULT 0, per_user INT DEFAULT 1, total_limit INT DEFAULT 0, used INT DEFAULT 0,
    first_only BOOLEAN DEFAULT false, stack BOOLEAN DEFAULT false, until DATE, active BOOLEAN DEFAULT true, note TEXT, created_at TIMESTAMPTZ DEFAULT now())`;
  await sql`CREATE TABLE IF NOT EXISTS qv_promo_uses (code TEXT, user_id BIGINT, n INT, order_id INT, created_at TIMESTAMPTZ DEFAULT now(), PRIMARY KEY (code, user_id, n))`;
  await sql`ALTER TABLE qv_orders ADD COLUMN IF NOT EXISTS promo JSONB`;
  const [{ had }] = await sql`SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'qv_orders' AND column_name = 'review_ok') AS had`;
  await sql`ALTER TABLE qv_orders ADD COLUMN IF NOT EXISTS review_ok BOOLEAN`;
  // texts written before reviews became public were meant for the butcher only: hidden unless he turns them on
  // (only the first time: later a NULL means "new, waiting for him")
  if (!had) await sql`UPDATE qv_orders SET review_ok = false WHERE review_ok IS NULL AND COALESCE(review, '') <> ''`;
  await sql`ALTER TABLE qv_orders ADD COLUMN IF NOT EXISTS cost INT`;
  await sql`CREATE TABLE IF NOT EXISTS qv_shares (
    id SERIAL PRIMARY KEY, event TEXT, user_id BIGINT, name TEXT, phone TEXT, count INT, amount INT, paid BOOLEAN DEFAULT false,
    pay_charge_id TEXT, status TEXT DEFAULT 'active', created_at TIMESTAMPTZ DEFAULT now())`;
  await sql`CREATE INDEX IF NOT EXISTS qv_orders_user ON qv_orders(user_id, id DESC)`;
  await sql`CREATE INDEX IF NOT EXISTS qv_orders_status ON qv_orders(status, id DESC)`;
  await sql`CREATE TABLE IF NOT EXISTS qv_complaints (
    id SERIAL PRIMARY KEY, order_id INT, user_id BIGINT, text TEXT, photo TEXT, status TEXT DEFAULT 'open', created_at TIMESTAMPTZ DEFAULT now())`;
  await sql`CREATE TABLE IF NOT EXISTS qv_groups (
    code TEXT PRIMARY KEY, owner BIGINT, members JSONB DEFAULT '[]'::jsonb, status TEXT DEFAULT 'open', order_id INT, created_at TIMESTAMPTZ DEFAULT now())`;
  await sql`CREATE TABLE IF NOT EXISTS qv_subscriptions (
    id SERIAL PRIMARY KEY, user_id BIGINT, items JSONB, weekday INT, active BOOLEAN DEFAULT true, last_sent DATE, created_at TIMESTAMPTZ DEFAULT now())`;

  await sql`ALTER TABLE qv_users ADD COLUMN IF NOT EXISTS favs JSONB DEFAULT '[]'::jsonb`;
  await sql`ALTER TABLE qv_users ADD COLUMN IF NOT EXISTS cart JSONB`;
  await sql`ALTER TABLE qv_users ADD COLUMN IF NOT EXISTS cart_at TIMESTAMPTZ`;
  await sql`ALTER TABLE qv_users ADD COLUMN IF NOT EXISTS cart_nudged TIMESTAMPTZ`;

  await sql`CREATE TABLE IF NOT EXISTS qv_limits (key TEXT PRIMARY KEY, n INT DEFAULT 0, until TIMESTAMPTZ)`;
  await sql`CREATE TABLE IF NOT EXISTS qv_audit (id SERIAL PRIMARY KEY, at TIMESTAMPTZ DEFAULT now(), user_id BIGINT, action TEXT, detail TEXT)`;
  // advertising links and who came by them (lib/links.js)
  await sql`CREATE TABLE IF NOT EXISTS qv_links (code TEXT PRIMARY KEY, name TEXT, promo TEXT DEFAULT '', created_at TIMESTAMPTZ DEFAULT now())`;
  await sql`CREATE TABLE IF NOT EXISTS qv_link_hits (code TEXT, user_id BIGINT, is_new BOOLEAN DEFAULT false, clicks INT DEFAULT 1,
    first_at TIMESTAMPTZ DEFAULT now(), last_at TIMESTAMPTZ DEFAULT now(), PRIMARY KEY (code, user_id))`;
  await sql`CREATE INDEX IF NOT EXISTS qv_link_hits_user ON qv_link_hits(user_id)`;
  // which customer a message in the butcher's chat came from, so that a Reply finds its way back (lib/ask.js)
  await sql`CREATE TABLE IF NOT EXISTS qv_msgs (admin_id BIGINT, message_id BIGINT, user_id BIGINT, PRIMARY KEY (admin_id, message_id))`;
  // who asked to be told when a product is back (lib/waits.js)
  await sql`CREATE TABLE IF NOT EXISTS qv_waits (user_id BIGINT, pid TEXT, PRIMARY KEY (user_id, pid))`;
  await lockDb(); // no table is ever left open to Supabase's public API
  // the last column is the sign that everything above is in place (see the check at the top)
  await sql`ALTER TABLE qv_users ADD COLUMN IF NOT EXISTS forgotten BOOLEAN DEFAULT false`;
  await sql`ALTER TABLE qv_products ADD COLUMN IF NOT EXISTS sale_price INT DEFAULT 0`;
  await sql`ALTER TABLE qv_products ADD COLUMN IF NOT EXISTS sale_until DATE`;
  await sql`ALTER TABLE qv_links ADD COLUMN IF NOT EXISTS cost INT DEFAULT 0`;
  await sql`ALTER TABLE qv_msgs ADD COLUMN IF NOT EXISTS at TIMESTAMPTZ DEFAULT now()`;
  await sql`ALTER TABLE qv_waits ADD COLUMN IF NOT EXISTS at TIMESTAMPTZ DEFAULT now()`;

  const [{ count }] = await sql`SELECT count(*)::int AS count FROM qv_products`;
  if (!count) {
    for (const p of DEFAULT_PRODUCTS) {
      await sql`INSERT INTO qv_products (id, group_id, name_uz, name_ru, desc_uz, desc_ru, price, stock, wholesale_kg, wholesale_price, is_bone, cuts, sort)
        VALUES (${p.id}, ${p.group_id}, ${p.name_uz}, ${p.name_ru}, ${p.desc_uz}, ${p.desc_ru}, ${p.price}, ${p.stock}, ${p.wholesale_kg}, ${p.wholesale_price}, ${p.is_bone}, ${JSON.stringify(p.cuts)}::jsonb, ${p.sort})
        ON CONFLICT (id) DO NOTHING`;
    }
  }
}

export async function getSettings() {
  await ensureDb();
  const rows = await sql`SELECT value FROM qv_settings WHERE key = 'main'`;
  return safeSettings(mergeSettings(rows[0] && rows[0].value));
}

export async function saveSettings(value) {
  await ensureDb();
  await sql`INSERT INTO qv_settings (key, value) VALUES ('main', ${JSON.stringify(value)}::jsonb)
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`;
}

// `left` is today's remaining kg when the butcher counts stock for this product, otherwise null (not counted)
export async function getProducts(all = false) {
  await ensureDb();
  const today = localNow().ymd;
  const rows = await sql`SELECT *, CASE WHEN day_kg IS NOT NULL AND day_date = ${today}::date THEN GREATEST(0, day_kg - COALESCE(sold_kg, 0)) END AS left_kg,
      CASE WHEN day_kg IS NOT NULL AND day_date = ${today}::date THEN COALESCE(sold_kg, 0) END AS sold_today, sale_until::text AS sale_until
    FROM qv_products WHERE ${all} OR active ORDER BY sort, id`;
  const out = rows.map(({ left_kg, sold_today, day_kg, day_date, sold_kg, ...p }) => ({
    ...p, wholesale_kg: Number(p.wholesale_kg) || 0, cuts: Array.isArray(p.cuts) ? p.cuts : ['butun'],
    left: left_kg == null ? null : Math.round(Number(left_kg) * 1000) / 1000,
    ...(all ? { sold: sold_today == null ? null : Number(sold_today), cost_price: Number(p.cost_price) || 0 } : { cost_price: undefined }), sale_price: Number(p.sale_price) || 0, sale_until: p.sale_until ? String(p.sale_until).slice(0, 10) : ''
  }));
  return all ? out : out.map((p) => retail(p, today)); // the panel sees both prices, everybody else the one to pay
}

export async function upsertUser(u, startParam) {
  await ensureDb();
  const name = [u.first_name, u.last_name].filter(Boolean).join(' ');
  const lang = u.language_code === 'ru' ? 'ru' : 'uz';
  let refBy = null;
  const m = /^ref_?(\d+)$/.exec(String(startParam || ''));
  if (m && Number(m[1]) !== Number(u.id)) refBy = Number(m[1]);
  const rows = await sql`INSERT INTO qv_users (id, name, username, lang, ref_by, news_version) VALUES (${u.id}, ${line(name, 80)}, ${u.username || null}, ${lang}, ${refBy}, ${LATEST.version})
    ON CONFLICT (id) DO UPDATE SET name = CASE WHEN qv_users.registered OR qv_users.forgotten OR qv_users.reg_step = 'address' THEN qv_users.name ELSE EXCLUDED.name END, username = CASE WHEN qv_users.forgotten THEN NULL ELSE EXCLUDED.username END, last_seen = now(),
      ref_by = COALESCE(qv_users.ref_by, CASE WHEN qv_users.created_at > now() - interval '1 day' THEN EXCLUDED.ref_by END)
    RETURNING *`;
  return userOut(rows[0]);
}

// Postgres BIGINT arrives as a string from Neon: normalise ids to numbers once, here.
export function userOut(u) {
  if (!u) return null;
  return { ...u, id: Number(u.id), ref_by: u.ref_by == null ? null : Number(u.ref_by), bonus: Number(u.bonus) || 0,
    loyal_kg: Number(u.loyal_kg) || 0, gifts: Number(u.gifts) || 0, no_shows: Number(u.no_shows) || 0 };
}

export async function getUser(id) {
  await ensureDb();
  const rows = await sql`SELECT * FROM qv_users WHERE id = ${id}`;
  return userOut(rows[0]);
}

export function orderOut(o) {
  if (!o) return null;
  const { cost, review_ok, ...rest } = o; // the butcher's own numbers never leave with an order
  return { ...rest, user_id: Number(o.user_id), bonus_bone: Number(o.bonus_bone) || 0, gift_kg: Number(o.gift_kg) || 0, deposit: Number(o.deposit) || 0, deposit_paid: Number(o.deposit_paid) || 0, deviation: o.deviation == null ? null : Number(o.deviation), scheduled: o.scheduled ? new Date(o.scheduled).toISOString().slice(0, 10) : null };
}

// What a customer's app gets: a list of what it needs, so a new column or setting is private until it is named here.
const pick = (o, keys) => Object.fromEntries(keys.filter((k) => o[k] !== undefined).map((k) => [k, o[k]]));
export const publicUser = (u) => pick(u, ['id', 'name', 'username', 'phone', 'lang', 'notif', 'addresses', 'bonus', 'gifts', 'loyal_kg', 'registered', 'favs', 'ref_by']);
export const publicSettings = (s) => ({ ...pick(s, ['shop', 'hours', 'fees', 'delivery', 'evening', 'bonus', 'tolerancePercent', 'referral', 'loyalty', 'deposit', 'share', 'wedding', 'preorder', 'trust', 'todayPost', 'bundles', 'legal']),
  bargain: { enabled: !!s.bargain.enabled }, cartNudge: { enabled: !!s.cartNudge.enabled } });
export const publicOrder = (o) => { if (!o) return o; const { pay_charge_id, provider_charge_id, deposit_charge_id, reserved, ...rest } = o; return rest; };

// A readable reason for connection problems, without the connection string or password.
export function dbErrorText(e) {
  const c = String((e && e.code) || ''), m = String((e && e.message) || '');
  const both = c + ' ' + m;
  if (/ENOTFOUND|EAI_AGAIN/.test(both)) return 'Baza manzili topilmadi. Supabase → Connect → «Transaction pooler» manzilini qo‘ying.';
  if (/ENETUNREACH|EHOSTUNREACH|EADDRNOTAVAIL/.test(both)) return 'Bazaga ulanib bo‘lmadi (IPv6 manzil). Supabase → Connect → «Transaction pooler» manzilini qo‘ying.';
  if (/ECONNREFUSED|ETIMEDOUT|CONNECT_TIMEOUT|ECONNRESET|CONNECTION_CLOSED/.test(both)) return 'Bazaga ulanish vaqti tugadi. Manzil va portni (6543) tekshiring.';
  if (c === '28P01' || /password authentication failed/i.test(m)) return 'Baza paroli noto‘g‘ri. Ulanish manzilidagi parolni tekshiring.';
  if (/Tenant or user not found/i.test(m)) return 'Supabase foydalanuvchi nomi noto‘g‘ri: pooler manzilida «postgres.LOYIHA_ID» bo‘lishi kerak.';
  if (c === '3D000') return 'Bunday baza yo‘q: manzil oxirida /postgres bo‘lishi kerak.';
  if (c === '42501') return 'Bazada jadval yaratishga ruxsat yo‘q.';
  if (/certificate|self.signed/i.test(m)) return 'Bazaning SSL sertifikati bilan muammo.';
  if (/bazasi topilmadi/.test(m)) return m;
  return '';
}

// Changes one top-level setting without rewriting the rest (safe while others save settings).
export async function setSettingKey(key, value) {
  if (!/^[A-Za-z]\w*$/.test(key)) throw new Error('bad key');
  const r = await sql`UPDATE qv_settings SET value = jsonb_set(value, ${'{' + key + '}'}::text[], ${JSON.stringify(value)}::jsonb) WHERE key = 'main' RETURNING key`;
  if (!r.length) await saveSettings({ ...(await getSettings()), [key]: value });
}
