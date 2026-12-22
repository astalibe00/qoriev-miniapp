import { sql, ensureDb, hasDb, getProducts, getSettings, setSettingKey } from '../lib/db.js';
import { announceStep } from '../lib/announce.js';
import { closeStale } from '../lib/orders.js';
import { sendBackup } from '../lib/backup.js';
import { tgSafe, appUrl, safeEqual } from '../lib/tg.js';
import { lockDb, sweep } from '../lib/guard.js';
import { runJobs } from '../lib/jobs.js';
import { sendBanner, orderBtn } from '../lib/ads.js';
import { encodeCart, localNow, CUTS } from '../lib/logic.js';

function inTime(req) {
  if (process.env.QV_ANY_HOUR) return true; // tests
  const job = new URL(req.url, 'http://x').searchParams.get('job') || 'daily', h = new Date().getUTCHours();
  return job === 'tick' ? h >= 4 && h <= 17 : job === 'evening' ? h === 11 || h === 12 : h === 3 || h === 4;
}

// Runs every morning (vercel.json): weekly reminders and the optional Friday reminder.
export default async function handler(req, res) {
  const secret = process.env.CRON_SECRET;
  if (secret) { if (!safeEqual(req.headers.authorization || '', 'Bearer ' + secret)) return res.status(401).end(); }
  // Without CRON_SECRET anybody can call himself "vercel-cron". Every step runs at most once a day anyway, and here
  // it is also held to its own hours (vercel.json), so nobody can wake the customers at night.
  else if (!/^vercel-cron\//.test(String(req.headers['user-agent'] || '')) || !inTime(req)) return res.status(401).end();
  if (!hasDb) return res.status(200).json({ skipped: 'no db' });
  await ensureDb();
  const base = appUrl(req), now = localNow();
  const job = new URL(req.url, 'http://x').searchParams.get('job') || 'daily';
  if (job === 'tick') return res.status(200).json({ ok: true, ...(await runJobs(base)) });
  if (job === 'evening') return res.status(200).json(await eveningAlert(base, now));
  for (const f of [lockDb, sweep]) await f().catch((e) => console.error('guard', e.message));
  const closed = await closeStale(base, 50);
  const products = Object.fromEntries((await getProducts()).map((p) => [p.id, p]));
  let sent = 0;
  const subs = await sql`SELECT s.*, u.lang FROM qv_subscriptions s JOIN qv_users u ON u.id = s.user_id
    WHERE s.active AND s.weekday = ${now.day} AND (s.last_sent IS NULL OR s.last_sent < ${now.ymd}::date) AND NOT u.bot_blocked LIMIT 500`;
  for (const s of subs) {
    const ru = s.lang === 'ru';
    const lines = s.items.map((i) => `• ${products[i.pid] ? (ru ? products[i.pid].name_ru : products[i.pid].name_uz) : i.pid} — ${String(i.kg).replace('.', ',')} kg, ${(CUTS[i.cut] || ['', ''])[ru ? 1 : 0].toLowerCase()}`).join('\n');
    const ok = await tgSafe('sendMessage', {
      chat_id: Number(s.user_id),
      text: (ru ? '🗓 Ваш еженедельный заказ:\n' : '🗓 Haftalik buyurtmangiz vaqti keldi:\n') + lines,
      reply_markup: { inline_keyboard: [[{ text: ru ? '✅ Заказать как обычно' : '✅ Odatdagidek buyurtma', callback_data: `sb:${s.id}` }],
        [{ text: ru ? '✏️ Изменить' : '✏️ O‘zgartirish', web_app: { url: `${base}/?cart=${encodeURIComponent(encodeCart(s.items))}` } }]] }
    });
    if (ok) { sent++; await sql`UPDATE qv_subscriptions SET last_sent = ${now.ymd}::date WHERE id = ${s.id}`; }
  }
  const st = await getSettings();
  if (now.day === 5 && st.lastFriday !== now.ymd) {
    await setSettingKey('lastFriday', now.ymd);
    const users = await sql`SELECT id, lang FROM qv_users WHERE NOT bot_blocked AND COALESCE((notif->>'friday')::boolean, false) LIMIT 900`;
    for (const u of users) {
      const ru = u.lang === 'ru', ok = await sendBanner(Number(u.id), 'juma', u.lang, ru ? '🍚 <b>Пятница, день плова</b>\nЗаказать мясо кубиками?' : '🍚 <b>Juma, osh kuni</b>\nOshga go‘sht buyurtma qilamizmi?', { inline_keyboard: [[orderBtn(ru, base)]] }, base).catch(() => null);
      if (ok) sent++;
    }
  }
  let backup = null;
  if (now.day === 0 && st.lastBackup !== now.ymd) {
    await setSettingKey('lastBackup', now.ymd);
    try { backup = await sendBackup(); } catch (e) { backup = { error: String(e.message || e).slice(0, 200) }; }
  }
  const announce = await announceStep(base, 600).catch((e) => ({ error: String(e.message || e).slice(0, 200) }));
  return res.status(200).json({ ok: true, sent, closed, backup, announce });
}

// Evening market: one message a day to customers who asked for it in their profile
async function eveningAlert(base, now) {
  const st = await getSettings();
  const ev = st.evening || {};
  if (!ev.enabled || !(Number(ev.percent) > 0) || !(st.hours.days || []).includes(now.day)) return { ok: true, skipped: 'off' };
  if (st.lastEvening === now.ymd) return { ok: true, skipped: 'sent' };
  await setSettingKey('lastEvening', now.ymd);
  const users = await sql`SELECT id, lang FROM qv_users WHERE NOT bot_blocked AND NOT blocked AND COALESCE((notif->>'evening')::boolean, false) LIMIT 900`;
  let sent = 0;
  for (const u of users) {
    const ru = u.lang === 'ru';
    const ok = await sendBanner(Number(u.id), 'kechki', u.lang, ru ? `🌇 <b>Сегодня ${ev.from}–${ev.to} вечерний базар</b>\n−${ev.percent}% на всё мясо.` : `🌇 <b>Bugun ${ev.from}–${ev.to} kechki bozor</b>\nHamma go‘shtga −${ev.percent}%.`, { inline_keyboard: [[orderBtn(ru, base)]] }, base).catch(() => null);
    if (ok) sent++;
  }
  return { ok: true, sent };
}
