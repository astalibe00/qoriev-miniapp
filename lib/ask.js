// A question to the butcher, right from the chat. The bot offers a button under whatever it could not understand;
// one tap copies that message to the butcher, and his Reply to it goes back to the customer.
// Nothing is passed on without the tap, so the butcher's chat does not fill up with every "salom".
import { sql, getUser } from './db.js';
import { tg, tgSafe, isAdmin, ADMIN_IDS } from './tg.js';
import { orderBtn, gone } from './ads.js';
import { allow, forgetLimit, note } from './guard.js';
import { esc } from './esc.js';

export const askBtn = (ru, messageId) => ({ text: ru ? '💬 Отправить мяснику' : '💬 Qassobga yuborish', callback_data: `sv:${messageId}` });

export function offerAsk(m, user, base, text) {
  const ru = user.lang === 'ru', shop = [orderBtn(ru, base)];
  return tgSafe('sendMessage', { chat_id: m.chat.id, text, parse_mode: 'HTML', reply_parameters: { message_id: m.message_id, allow_sending_without_reply: true },
    reply_markup: { inline_keyboard: user.blocked || !ADMIN_IDS.length ? [shop] : [[askBtn(ru, m.message_id)], shop] } });
}

const remember = async (adminId, sent, userId) => {
  if (sent && sent.message_id) await sql`INSERT INTO qv_msgs (admin_id, message_id, user_id) VALUES (${adminId}, ${sent.message_id}, ${userId})
    ON CONFLICT (admin_id, message_id) DO UPDATE SET user_id = EXCLUDED.user_id, at = now()`;
};

// The tap. The message is always taken from the chat of whoever tapped, so nobody can send on a stranger's words.
export async function onAsk(q, messageId, base) {
  const user = await getUser(q.from.id), ru = !!user && user.lang === 'ru';
  const answer = (text, show_alert = false) => tgSafe('answerCallbackQuery', { callback_query_id: q.id, text, show_alert });
  if (!user || user.blocked) return answer(ru ? 'Доступ ограничен' : 'Kirish cheklangan', true);
  if (!user.registered) return answer(ru ? 'Сначала зарегистрируйтесь' : 'Avval ro‘yxatdan o‘ting', true);
  const once = `ask:${user.id}:${messageId}`;
  if (!(await allow(once, 1, 86400))) return answer(ru ? 'Уже отправлено' : 'Allaqachon yuborilgan');
  if (!(await allow(`ask:${user.id}`, 10, 3600))) { await forgetLimit(once); return answer(ru ? 'Слишком много вопросов. Попробуйте через час' : 'Juda ko‘p savol yuborildi. Bir soatdan keyin urinib ko‘ring', true); }
  const open = await sql`SELECT id FROM qv_orders WHERE user_id = ${user.id} AND status = 'active' ORDER BY id DESC LIMIT 5`;
  let reached = 0;
  for (const id of ADMIN_IDS) {
    const head = await tgSafe('sendMessage', { chat_id: id, parse_mode: 'HTML', text: `💬 <b>Mijoz savoli</b>\n👤 ${esc(user.name || 'Ismsiz')}${user.phone ? ' · ' + esc(user.phone) : ''}${open.length ? `\n📦 Faol buyurtma: ${open.map((o) => '#' + o.id).join(', ')}` : ''}\n\nJavob berish uchun shu xabarga yoki pastdagisiga <b>Reply</b> qiling.` });
    if (!head) continue;
    await remember(id, head, user.id);
    const copy = await tgSafe('copyMessage', { chat_id: id, from_chat_id: user.id, message_id: messageId });
    if (!copy) { await tgSafe('deleteMessage', { chat_id: id, message_id: head.message_id }); continue; }
    await remember(id, copy, user.id);
    reached++;
  }
  if (!reached) { await forgetLimit(once); return answer(ru ? 'Не отправилось. Напишите ещё раз' : 'Yuborilmadi. Savolni qaytadan yozing', true); }
  if (q.message) await tgSafe('editMessageReplyMarkup', { chat_id: q.message.chat.id, message_id: q.message.message_id, reply_markup: { inline_keyboard: [[{ text: ru ? '✅ Отправлено мяснику' : '✅ Qassobga yuborildi', callback_data: 'noop' }], [orderBtn(ru, base)]] } });
  return answer(ru ? 'Отправлено. Ответ придёт сюда' : 'Yuborildi. Javob shu yerga keladi');
}

// The butcher's Reply to a customer's message. true = it was one, and it is dealt with.
export async function onReply(m, from) {
  const to = m.reply_to_message;
  if (!to || !isAdmin(from.id)) return false;
  const [r] = await sql`SELECT user_id FROM qv_msgs WHERE admin_id = ${from.id} AND message_id = ${to.message_id}`;
  if (!r) return false;
  const user = await getUser(Number(r.user_id)), ru = !!user && user.lang === 'ru', head = ru ? '💬 <b>Ответ мясника</b>' : '💬 <b>Qassob javobi</b>';
  const back = (text) => tgSafe('sendMessage', { chat_id: m.chat.id, text, reply_parameters: { message_id: m.message_id, allow_sending_without_reply: true } });
  try {
    if (m.text) await tg('sendMessage', { chat_id: Number(r.user_id), text: `${head}\n${esc(m.text.slice(0, 3500))}`, parse_mode: 'HTML' });
    else {
      await tg('sendMessage', { chat_id: Number(r.user_id), text: head, parse_mode: 'HTML' });
      await tg('copyMessage', { chat_id: Number(r.user_id), from_chat_id: m.chat.id, message_id: m.message_id });
    }
  } catch (e) {
    if (gone(e)) { await sql`UPDATE qv_users SET bot_blocked = true WHERE id = ${r.user_id}`; await back('❗ Yetib bormadi: mijoz botni to‘xtatgan.'); }
    else { console.error('reply', e.message); await back('❗ Yuborilmadi. Qayta urinib ko‘ring.'); }
    return true;
  }
  await note(from.id, 'answer', String(r.user_id));
  await back('✅ Mijozga yuborildi');
  return true;
}
