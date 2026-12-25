// "Kelganda xabar bering": a customer asks about a product that ran out; the bot writes to him once, when it is back.
import { waitUntil } from '@vercel/functions';
import { sql, getProducts, getSettings } from './db.js';
import { tg, webAppButton } from './tg.js';
import { isOpen, isOut } from './logic.js';
import { esc } from './esc.js';

export const waitsOf = async (userId) => (await sql`SELECT pid FROM qv_waits WHERE user_id = ${userId} ORDER BY at`).map((r) => r.pid);

export async function setWait(userId, pid, on) {
  if (!on) await sql`DELETE FROM qv_waits WHERE user_id = ${userId} AND pid = ${pid}`;
  // only for what the shop sells and does not have now: otherwise there is nothing to wait for
  else if ((await getProducts()).some((p) => p.id === pid && isOut(p))) await sql`INSERT INTO qv_waits (user_id, pid) VALUES (${userId}, ${pid}) ON CONFLICT DO NOTHING`;
  return waitsOf(userId);
}

export const waitCounts = async () => Object.fromEntries((await sql`SELECT pid, count(*)::int AS n FROM qv_waits GROUP BY pid`).map((r) => [r.pid, r.n]));

// Told while the stall is open, so the meat can be ordered at once. The DELETE claims the request: nobody hears it twice.
export async function tellWaits(base, date = new Date(), limit = 100) {
  if (!isOpen(await getSettings(), date)) return 0;
  const back = (await getProducts()).filter((p) => !isOut(p));
  if (!back.length) return 0;
  const rows = await sql`DELETE FROM qv_waits w USING (SELECT user_id, pid FROM qv_waits WHERE pid IN (SELECT jsonb_array_elements_text(${JSON.stringify(back.map((p) => p.id))}::jsonb)) ORDER BY at LIMIT ${limit}) x
    WHERE w.user_id = x.user_id AND w.pid = x.pid RETURNING w.user_id, w.pid`;
  const by = new Map();
  for (const r of rows) by.set(Number(r.user_id), [...(by.get(Number(r.user_id)) || []), r.pid]);
  const people = await sql`SELECT id, lang FROM qv_users WHERE id IN (SELECT (jsonb_array_elements_text(${JSON.stringify([...by.keys()])}::jsonb))::bigint) AND NOT blocked AND NOT bot_blocked AND NOT COALESCE(forgotten, false)`;
  let sent = 0;
  const tell = async (u) => {
    const ru = u.lang === 'ru', names = back.filter((p) => by.get(Number(u.id)).includes(p.id)).map((p) => esc(ru ? p.name_ru : p.name_uz)).join(', ');
    try {
      await tg('sendMessage', { chat_id: Number(u.id), parse_mode: 'HTML', text: ru ? `🥩 <b>${names}</b>: снова есть!\nВы просили сообщить.` : `🥩 <b>${names}</b> yana bor!\nXabar berishimizni so‘ragan edingiz.`,
        reply_markup: { inline_keyboard: [[webAppButton(ru ? '🥩 Заказать' : '🥩 Buyurtma berish', base)]] } });
      sent++;
    } catch (e) { if (/blocked|deactivated|not found|Forbidden/i.test(String(e.message))) await sql`UPDATE qv_users SET bot_blocked = true WHERE id = ${u.id}`; else console.error('wait', e.message); }
  };
  for (let i = 0; i < people.length; i += 25) { // Telegram takes about 30 messages a second
    await Promise.all(people.slice(i, i + 25).map(tell));
    if (i + 25 < people.length) await new Promise((r) => setTimeout(r, 1100));
  }
  return sent;
}

// right after the butcher changed what he has; the rest is picked up by lib/jobs.js
export function waitsSoon(base) {
  if (process.env.QV_NO_AUTO_JOBS) return;
  const p = tellWaits(base).catch((e) => console.error('waits', e.message)); try { waitUntil(p); } catch (e) { /* not on Vercel */ }
}
