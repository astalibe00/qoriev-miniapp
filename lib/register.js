// Registration in the bot: 1) phone (contact button), 2) name, 3) address (location or text).
// The step is kept in qv_users.reg_step, so the customer can answer at any pace.
import { sql, getSettings } from './db.js';
import { tgSafe, webAppButton } from './tg.js';
import { cleanPhone } from './orders.js';
import { esc, line } from './esc.js';

const send = (chat_id, text, reply_markup) => tgSafe('sendMessage', { chat_id, text, parse_mode: 'HTML', ...(reply_markup ? { reply_markup } : {}) });
const kb = (rows, placeholder) => ({ keyboard: rows, resize_keyboard: true, one_time_keyboard: false, input_field_placeholder: placeholder });

// Somebody already registered came here to change his data and may change his mind; a newcomer has no other way in.
const STOP = { uz: '✖️ Bekor qilish', ru: '✖️ Отмена' };
export const isStop = (text) => text === STOP.uz || text === STOP.ru;

function ask(user, step, chatId, tgName) {
  const ru = user.lang === 'ru', stop = user.registered ? [[{ text: ru ? STOP.ru : STOP.uz }]] : [];
  if (step === 'phone') {
    return send(chatId, ru
      ? '<b>Шаг 1 из 3.</b> Отправьте свой номер телефона — нажмите кнопку ниже 👇'
      : '<b>1-qadam (3 tadan).</b> Telefon raqamingizni yuboring — pastdagi tugmani bosing 👇',
    kb([[{ text: ru ? '📱 Отправить номер' : '📱 Raqamni yuborish', request_contact: true }], ...stop], ru ? 'или напишите номер: +998…' : 'yoki raqamni yozing: +998…'));
  }
  if (step === 'name') {
    return send(chatId, ru ? '<b>Шаг 2 из 3.</b> Как вас зовут? Напишите имя или нажмите кнопку.' : '<b>2-qadam (3 tadan).</b> Ismingiz nima? Yozing yoki tugmani bosing.',
      tgName || stop.length ? kb([...(tgName ? [[{ text: tgName.slice(0, 40) }]] : []), ...stop], ru ? 'Ваше имя' : 'Ismingiz') : { remove_keyboard: true });
  }
  return send(chatId, ru
    ? '<b>Шаг 3 из 3.</b> Адрес доставки. Отправьте геолокацию кнопкой ниже или напишите адрес (например: Чиланзар 9-квартал, дом 12).'
    : '<b>3-qadam (3 tadan).</b> Yetkazib berish manzilingiz. Pastdagi tugma bilan joylashuvni yuboring yoki manzilni yozing (masalan: Chilonzor 9-kvartal, 12-uy).',
  kb([[{ text: ru ? '📍 Отправить геолокацию' : '📍 Joylashuvni yuborish', request_location: true }], ...stop], ru ? 'или напишите адрес' : 'yoki manzilni yozing'));
}

export async function startRegistration(user, chatId, param = '', greeted = false) {
  const ru = user.lang === 'ru';
  const s = await getSettings();
  await sql`UPDATE qv_users SET reg_step = 'phone', reg_param = ${String(param || '').slice(0, 64) || null} WHERE id = ${user.id}`;
  if (!greeted) await send(chatId, ru
    ? `👋 Ассалому алейкум! Добро пожаловать в <b>${esc(s.shop.name)}</b>.\n\nЧтобы заказывать, зарегистрируйтесь — это 3 коротких шага: номер, имя и адрес. Потом всё подставится в заказ само.`
    : `👋 Assalomu alaykum! <b>${esc(s.shop.name)}</b>ga xush kelibsiz.\n\nBuyurtma berish uchun ro‘yxatdan o‘ting — 3 ta qisqa qadam: raqam, ism va manzil. Keyin buyurtmada hammasi o‘zi to‘ldiriladi.`);
  return ask(user, 'phone', chatId);
}

// Returns true when the message was an answer to a registration step.
export async function handleRegistration(m, user, base) {
  const chatId = m.chat.id, ru = user.lang === 'ru';
  const text = String(m.text || '').trim();
  if (user.registered && isStop(text)) {
    await sql`UPDATE qv_users SET reg_step = NULL WHERE id = ${user.id}`;
    await send(chatId, ru ? 'Хорошо, больше ничего не меняем.' : 'Mayli, boshqa hech narsa o‘zgarmaydi.', { remove_keyboard: true });
    return true;
  }
  if (!user.reg_step) return false;
  const own = [m.from.first_name, m.from.last_name].filter(Boolean).join(' ').replace(/\d/g, '').trim(), tgName = /\p{L}.*\p{L}/u.test(own) ? own : ''; // offered as a button, so it must pass the check below
  if (user.reg_step === 'phone') {
    let phone = '';
    if (m.contact) {
      if (m.contact.user_id !== m.from.id) { await send(chatId, ru ? 'Отправьте, пожалуйста, <b>свой</b> номер — кнопкой ниже.' : 'Iltimos, <b>o‘zingizning</b> raqamingizni yuboring — pastdagi tugma bilan.'); return true; }
      phone = cleanPhone('+' + String(m.contact.phone_number).replace(/^\+/, ''));
    } else if (text && !text.startsWith('/')) phone = cleanPhone(text);
    if (!phone) { await ask(user, 'phone', chatId); return true; }
    await sql`UPDATE qv_users SET phone = ${phone}, reg_step = 'name' WHERE id = ${user.id}`;
    await ask(user, 'name', chatId, tgName);
    return true;
  }
  if (user.reg_step === 'name') {
    const name = line(text, 60);
    if (!(name.length >= 2 && name.length <= 40 && /\p{L}/u.test(name) && !/\d/.test(name) && !name.startsWith('/'))) {
      await send(chatId, ru ? 'Напишите имя буквами, без цифр (2–40 символов).' : 'Ismingizni harflar bilan, raqamsiz yozing (2–40 belgi).');
      return true;
    }
    await sql`UPDATE qv_users SET name = ${name}, reg_step = 'address' WHERE id = ${user.id}`;
    await ask(user, 'address', chatId);
    return true;
  }
  if (user.reg_step === 'address') {
    let addr = null;
    if (m.location) addr = { text: ru ? 'Геолокация (точка на карте)' : 'Joylashuv (xaritadagi nuqta)', lat: Math.round(m.location.latitude * 1e6) / 1e6, lng: Math.round(m.location.longitude * 1e6) / 1e6, label: ru ? 'Дом' : 'Uy' };
    else if (text.length >= 5 && text.length <= 200 && !text.startsWith('/')) addr = { text: line(text), label: ru ? 'Дом' : 'Uy' };
    if (!addr) { await ask(user, 'address', chatId); return true; }
    const rows = await sql`UPDATE qv_users SET addresses = ${JSON.stringify([addr])}::jsonb || COALESCE((SELECT jsonb_agg(a) FROM jsonb_array_elements(addresses) a WHERE a->>'label' IS DISTINCT FROM ${addr.label}), '[]'::jsonb),
        registered = true, forgotten = false, reg_step = NULL WHERE id = ${user.id} RETURNING name, phone, reg_param`;
    const u = rows[0] || {};
    await send(chatId, ru ? '✅ Готово!' : '✅ Tayyor!', { remove_keyboard: true });
    const param = String(u.reg_param || '');
    let url = base, label = ru ? '🥩 Открыть магазин' : '🥩 Do‘konni ochish';
    if (/^g_[A-Z0-9]+$/i.test(param)) { url = base + '/?g=' + param.slice(2).toUpperCase(); label = ru ? '👥 Открыть общий заказ' : '👥 Guruh buyurtmasini ochish'; }
    else if (/^o_\d+$/.test(param)) url = base + '/?o=' + param.slice(2);
    else if (/^p_[A-Z0-9]{3,20}$/i.test(param)) url = base + '/?p=' + param.slice(2).toUpperCase();
    await send(chatId, ru
      ? `Вы зарегистрированы, <b>${esc(u.name)}</b>!\n📱 ${esc(u.phone)}\n📍 ${esc(addr.text)}\n\nТеперь можно заказывать: откройте магазин или просто напишите, например, <i>«2 кг окорока без жира»</i>. Изменить данные можно в профиле приложения.`
      : `Ro‘yxatdan o‘tdingiz, <b>${esc(u.name)}</b>!\n📱 ${esc(u.phone)}\n📍 ${esc(addr.text)}\n\nEndi buyurtma bering: do‘konni oching yoki shunchaki yozing, masalan <i>«2 kilo son, yog‘siz»</i>. Ma’lumotlarni ilovadagi profilda o‘zgartirish mumkin.`,
    { inline_keyboard: [[webAppButton(label, url)]] });
    return true;
  }
  return false;
}
