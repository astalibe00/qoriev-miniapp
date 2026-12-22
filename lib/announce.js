// "What's new" message after a release (see lib/changelog.js).
// Who gets it: only customers who were already with us when the new version went live — each of them
// exactly once. Customers who join later are created as "already informed" (qv_users.news_version),
// so a newcomer finishing registration never receives an old release note.
// Every send first claims the customer in the database, so retries, the cron job and several servers
// working at once can never deliver the same note twice.
import { waitUntil } from '@vercel/functions';
import { sql, getSettings } from './db.js';
import { tg, webAppButton } from './tg.js';
import { notifyAdminsText } from './notify.js';
import { LATEST, announceText } from './changelog.js';

const KEY = 'announce_state';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// progress lives in its own row, so saving the butcher's settings can never reset it
async function state() {
  const v = LATEST.version;
  const init = { version: v, started: Date.now(), sent: 0, done: false };
  await sql`INSERT INTO qv_settings (key, value) VALUES (${KEY}, ${JSON.stringify(init)}::jsonb)
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value WHERE qv_settings.value->>'version' IS DISTINCT FROM ${v}`;
  return (await sql`SELECT value FROM qv_settings WHERE key = ${KEY}`)[0].value;
}

const audienceSql = (v, started) => sql`SELECT id, lang FROM qv_users WHERE news_version IS DISTINCT FROM ${v}
  AND created_at < to_timestamp(${started / 1000}) AND NOT bot_blocked AND NOT blocked AND NOT COALESCE(forgotten, false) ORDER BY id`;

export async function announceState() {
  const s = await getSettings();
  const st = await state();
  const [{ n }] = await sql`SELECT count(*)::int AS n FROM qv_users WHERE news_version IS DISTINCT FROM ${st.version}
    AND created_at < to_timestamp(${Number(st.started) / 1000}) AND NOT bot_blocked AND NOT blocked AND NOT COALESCE(forgotten, false)`;
  return { latest: LATEST, enabled: (s.announce || {}).enabled !== false, version: st.version, sent: Number(st.sent) || 0,
    pending: n, done: !!st.done || n === 0, audience: (Number(st.sent) || 0) + n, preview: announceText(LATEST, 'uz') };
}

export async function announceStep(base, limit = 150) {
  const s = await getSettings();
  if ((s.announce || {}).enabled === false) return { skipped: 'off' };
  const st = await state();
  if (st.done) return { skipped: 'done' };
  const v = st.version;
  const users = (await audienceSql(v, Number(st.started))).slice(0, limit);
  let sent = 0;
  for (const u of users) {
    const mine = await sql`UPDATE qv_users SET news_version = ${v} WHERE id = ${u.id} AND news_version IS DISTINCT FROM ${v} RETURNING id`;
    if (!mine.length) continue; // another server already took this customer
    try {
      await tg('sendMessage', { chat_id: Number(u.id), text: announceText(LATEST, u.lang), parse_mode: 'HTML',
        reply_markup: { inline_keyboard: [[webAppButton(u.lang === 'ru' ? '🥩 Открыть' : '🥩 Ochish', base)]] } });
      sent++;
    } catch (e) {
      if (/blocked|deactivated|not found|Forbidden/i.test(String(e.message))) await sql`UPDATE qv_users SET bot_blocked = true WHERE id = ${u.id}`;
    }
    await sleep(40);
  }
  const finished = users.length < limit;
  const r = await sql`UPDATE qv_settings SET value = jsonb_set(jsonb_set(value, '{sent}', to_jsonb(COALESCE((value->>'sent')::int, 0) + ${sent}::int)), '{done}', to_jsonb(${finished}::boolean))
    WHERE key = ${KEY} AND value->>'version' = ${v} AND NOT COALESCE((value->>'done')::boolean, false) RETURNING value`;
  if (finished && r.length) await notifyAdminsText(`📣 v${v} yangilanishi haqidagi xabar ${r[0].value.sent} ta mijozga yuborildi. Keyin qo‘shilgan mijozlarga bu xabar bormaydi.`);
  return { ok: true, sent: r.length ? Number(r[0].value.sent) : sent, done: finished };
}

// Cheap check at most once a minute per server; the sending itself runs after the response.
let lastCheck = 0;
export function announceSoon(base) {
  if (process.env.QV_NO_AUTO_ANNOUNCE || Date.now() - lastCheck < 60000) return;
  lastCheck = Date.now();
  const p = announceStep(base, 150).catch((e) => console.error('announce', e.message));
  try { waitUntil(p); } catch (e) { /* not on Vercel: the promise simply runs on */ }
}
