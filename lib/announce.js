// After a deploy with a new version in lib/changelog.js, every customer gets one styled message.
// Sending goes in batches (Telegram allows ~30 messages a second) and remembers where it stopped,
// so it continues from the bot, the cron job or the butcher panel until everyone has it.
import { waitUntil } from '@vercel/functions';
import { sql, getSettings, saveSettings } from './db.js';
import { tg, webAppButton } from './tg.js';
import { notifyAdminsText } from './notify.js';
import { LATEST, announceText } from './changelog.js';

const LOCK = 'announce_lock';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// only the announce part is written, so the butcher's settings saved meanwhile are not overwritten
async function saveState(st) {
  const r = await sql`UPDATE qv_settings SET value = jsonb_set(value, '{announce}', ${JSON.stringify(st)}::jsonb) WHERE key = 'main' RETURNING key`;
  if (!r.length) await saveSettings({ ...(await getSettings()), announce: st });
}

async function lock() {
  const now = Date.now();
  await sql`INSERT INTO qv_settings (key, value) VALUES (${LOCK}, '0'::jsonb) ON CONFLICT (key) DO NOTHING`;
  const r = await sql`UPDATE qv_settings SET value = to_jsonb(${now}::bigint) WHERE key = ${LOCK} AND (value #>> '{}')::bigint < ${now - 120000}::bigint RETURNING key`;
  return r.length > 0;
}
const unlock = () => sql`UPDATE qv_settings SET value = '0'::jsonb WHERE key = ${LOCK}`;

export async function announceState() {
  const s = await getSettings();
  const st = s.announce || {};
  const [{ n }] = await sql`SELECT count(*)::int AS n FROM qv_users WHERE NOT bot_blocked AND NOT blocked`;
  return { latest: LATEST, enabled: st.enabled !== false, version: st.version || null, sent: Number(st.sent) || 0, done: st.version === LATEST.version && !!st.done, audience: n, preview: announceText(LATEST, 'uz') };
}

export async function announceStep(base, limit = 150) {
  const s = await getSettings();
  let st = { ...(s.announce || {}) };
  if (st.enabled === false) return { skipped: 'off' };
  if (st.version === LATEST.version && st.done) return { skipped: 'done' };
  if (!(await lock())) return { skipped: 'busy' };
  try {
    if (st.version !== LATEST.version) st = { enabled: true, version: LATEST.version, cursor: '0', sent: 0, done: false, started: Date.now() };
    const users = await sql`SELECT id, lang FROM qv_users WHERE id > ${String(st.cursor || '0')}::bigint AND NOT bot_blocked AND NOT blocked ORDER BY id LIMIT ${limit}`;
    for (const u of users) {
      try {
        await tg('sendMessage', { chat_id: Number(u.id), text: announceText(LATEST, u.lang), parse_mode: 'HTML',
          reply_markup: { inline_keyboard: [[webAppButton(u.lang === 'ru' ? '🥩 Открыть' : '🥩 Ochish', base)]] } });
        st.sent = (Number(st.sent) || 0) + 1;
      } catch (e) {
        if (/blocked|deactivated|not found|Forbidden/i.test(String(e.message))) await sql`UPDATE qv_users SET bot_blocked = true WHERE id = ${u.id}`;
      }
      st.cursor = String(u.id);
      await sleep(40);
    }
    if (users.length < limit) {
      st.done = true;
      await notifyAdminsText(`📣 v${LATEST.version} yangilanishi haqidagi xabar ${st.sent} ta mijozga yuborildi.`);
    }
    await saveState(st);
    return { ok: true, sent: st.sent, done: !!st.done };
  } finally { await unlock(); }
}

// Cheap check (at most once a minute per server instance); the sending itself runs after the response.
let lastCheck = 0;
export function announceSoon(base) {
  if (process.env.QV_NO_AUTO_ANNOUNCE || Date.now() - lastCheck < 60000) return;
  lastCheck = Date.now();
  const p = getSettings().then((s) => {
    const st = s.announce || {};
    if (st.enabled === false || (st.version === LATEST.version && st.done)) return null;
    return announceStep(base, 150);
  }).catch((e) => console.error('announce', e.message));
  try { waitUntil(p); } catch (e) { /* not on Vercel: the promise simply runs on */ }
}
