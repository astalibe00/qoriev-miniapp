// Work that has its own time: a forgotten cart, an order the butcher has not taken yet, the evening report.
// Runs every hour from vercel.json and, cheaply, along with any traffic. Every step first claims its work in the
// database, so it is never done twice, however many servers run it.
import { waitUntil } from '@vercel/functions';
import { sql, getSettings, getProducts, orderOut } from './db.js';
import { ADMIN_IDS } from './tg.js';
import { notifyAdminsText, adminText, adminKeyboard } from './notify.js';
import { sendBanner, orderBtn } from './ads.js';
import { encodeCart, localNow, CUTS } from './logic.js';
import { esc } from './esc.js';
import { tellWaits } from './waits.js';
import { dayReport, reportText } from './report.js';

const hm = (s) => { const [h, m] = String(s || '').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
async function claimDay(job, ymd) {
  const r = await sql`INSERT INTO qv_settings (key, value) VALUES (${'job_' + job}, ${JSON.stringify({ day: ymd })}::jsonb)
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value WHERE qv_settings.value->>'day' IS DISTINCT FROM ${ymd} RETURNING key`;
  return r.length > 0;
}

// One message per forgotten cart, at most one a day, only in the daytime, and never to somebody who is still in the app.
export async function cartReminders(base, now = localNow(), limit = 100) {
  const s = await getSettings(), c = s.cartNudge || {};
  if (!c.enabled || now.minutes < 9 * 60 || now.minutes >= 21 * 60) return 0;
  const rows = await sql`SELECT id, lang, cart FROM qv_users WHERE cart IS NOT NULL AND cart_at < now() - make_interval(mins => ${Math.round(Number(c.hours) * 60)}::int) AND cart_at > now() - interval '24 hours'
      AND last_seen < now() - interval '30 minutes' AND (cart_nudged IS NULL OR (cart_nudged < cart_at AND cart_nudged < now() - interval '20 hours'))
      AND NOT blocked AND NOT bot_blocked AND COALESCE((notif->>'cart')::boolean, true) ORDER BY cart_at LIMIT ${limit}`;
  if (!rows.length) return 0;
  const P = Object.fromEntries((await getProducts()).map((p) => [p.id, p])); let sent = 0;
  for (const u of rows) {
    const items = (u.cart || []).filter((i) => P[i.pid] && P[i.pid].stock !== 'tugadi'), ru = u.lang === 'ru';
    const mine = await sql`UPDATE qv_users SET cart_nudged = now() WHERE id = ${u.id} AND cart IS NOT NULL AND (cart_nudged IS NULL OR cart_nudged < cart_at) RETURNING id`;
    if (!mine.length || !items.length) continue;
    const lines = items.slice(0, 10).map((i) => `• ${esc(ru ? P[i.pid].name_ru : P[i.pid].name_uz)}, ${String(i.kg).replace('.', ',')} ${ru ? 'кг' : 'kg'}, ${(CUTS[i.cut] || ['', ''])[ru ? 1 : 0].toLowerCase()}`).join('\n') + (items.length > 10 ? '\n…' : '');
    try {
      await sendBanner(Number(u.id), 'savat', u.lang, (ru ? '🛒 <b>Вы не закончили заказ</b>\n' : '🛒 <b>Savatingizda go‘sht qoldi</b>\n') + lines + (ru ? '\n\nОформить?' : '\n\nBuyurtmani tugatamizmi?'),
        { inline_keyboard: [[orderBtn(ru, `${base}/?cart=${encodeURIComponent(encodeCart(items))}`, ru ? '🥩 Продолжить' : '🥩 Davom etish')], [{ text: ru ? '🔕 Не напоминать' : '🔕 Eslatmang', callback_data: 'nc' }]] }, base);
      sent++;
    } catch (e) { if (/blocked|deactivated|not found|Forbidden/i.test(String(e.message))) await sql`UPDATE qv_users SET bot_blocked = true WHERE id = ${u.id}`; }
  }
  return sent;
}

export async function eveningReport(now = localNow()) {
  const s = await getSettings(), r = s.report || {};
  if (!r.enabled || !ADMIN_IDS.length || now.minutes < hm(r.time)) return false;
  if (!(await claimDay('report', now.ymd))) return false;
  const d = await dayReport(now.ymd);
  if (!d.done && !d.made) return false; // a day without orders: nothing to say
  await notifyAdminsText(reportText(d));
  return true;
}

// An order nobody has taken: the butcher hears of it again after 15 minutes and once more 45 minutes later, only while
// the stall is open. The UPDATE both counts the reminder and claims it, so two servers never send the same one.
export async function lateOrders(base, now = localNow()) {
  const h = (await getSettings()).hours || {}, t = Date.now();
  if (!ADMIN_IDS.length || !(h.days || []).includes(now.day) || now.minutes < hm(h.open) || now.minutes >= hm(h.close)) return 0;
  const rows = await sql`UPDATE qv_orders SET times = COALESCE(times, '{}'::jsonb) || jsonb_build_object('late', ${t}::bigint, 'lateN', COALESCE((times->>'lateN')::int, 0) + 1)
    WHERE id IN (SELECT id FROM qv_orders WHERE status = 'active' AND stage = 0 AND NOT (COALESCE(deposit, 0) > 0 AND COALESCE(deposit_paid, 0) = 0)
        AND created_at < now() - interval '15 minutes' AND COALESCE((times->>'lateN')::int, 0) < 2 AND COALESCE((times->>'late')::bigint, 0) < ${t - 45 * 60000}::bigint ORDER BY id LIMIT 10)
      AND status = 'active' AND stage = 0 AND COALESCE((times->>'late')::bigint, 0) < ${t - 45 * 60000}::bigint RETURNING *`;
  for (const o of rows.map(orderOut)) {
    const min = Math.round((t - new Date(o.created_at).getTime()) / 60000), wait = min < 120 ? `${min} daqiqadan` : `${Math.floor(min / 60)} soatdan`;
    await notifyAdminsText(`⏰ <b>#${o.id} ${wait} beri kutyapti.</b> Qabul qiling yoki mijozga qo‘ng‘iroq qiling.\n\n${adminText(o)}`, { reply_markup: adminKeyboard(o, base) });
  }
  return rows.length;
}

export async function runJobs(base, now = localNow()) {
  const out = {};
  for (const [k, f] of [['cart', () => cartReminders(base, now)], ['late', () => lateOrders(base, now)], ['waits', () => tellWaits(base, now.date ? new Date(now.date.getTime() - 5 * 3600e3) : undefined)], ['report', () => eveningReport(now)]]) try { out[k] = await f(); } catch (e) { console.error('job', k, e.message); out[k] = 'error'; }
  return out;
}
let last = 0;
export function jobsSoon(base) {
  if (process.env.QV_NO_AUTO_JOBS || Date.now() - last < 120000) return; last = Date.now();
  const p = runJobs(base); try { waitUntil(p); } catch (e) { /* not on Vercel */ }
}
