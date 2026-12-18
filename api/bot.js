import { sql, ensureDb, hasDb, getSettings, saveSettings, getProducts, upsertUser, getUser, orderOut } from '../lib/db.js';
import { tg, tgSafe, isAdmin, appUrl, webhookSecret, safeEqual, webAppButton, ADMIN_IDS } from '../lib/tg.js';
import { setStage, weigh, cancel, splitTotal, createOrder, UserError } from '../lib/orders.js';
import { preCheckout, paid } from '../lib/payments.js';
import { parseOrderText, encodeCart, CUTS, localNow } from '../lib/logic.js';
import { adminText, adminKeyboard, notifyAdminsText, fmt } from '../lib/notify.js';
import { startRegistration, handleRegistration } from '../lib/register.js';
import { announceSoon } from '../lib/announce.js';

export const config = { maxDuration: 30 };

const real = (v) => v && !/^\s*\[.*\]\s*$/.test(String(v));
const esc = (s) => String(s == null ? '' : s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

async function reply(chatId, text, extra = {}) {
  return tgSafe('sendMessage', { chat_id: chatId, text, parse_mode: 'HTML', ...extra });
}

function openKb(url, text = '🥩 Buyurtma berish') {
  return { inline_keyboard: [[webAppButton(text, url)]] };
}

async function onMessage(m, base) {
  const chatId = m.chat.id, from = m.from || {};
  if (m.chat.type !== 'private') return;
  const user = await upsertUser(from, '');
  const ru = user.lang === 'ru';
  const text = String(m.text || m.caption || '').trim();

  // registration answers (phone, name, address) come first; commands still work in between
  if (user.reg_step && (!text.startsWith('/') || m.contact || m.location)) {
    if (await handleRegistration(m, user, base)) return;
  }

  if (m.contact) {
    if (m.contact.user_id === from.id) {
      await sql`UPDATE qv_users SET phone = ${String(m.contact.phone_number).slice(0, 32)} WHERE id = ${from.id}`;
      return reply(chatId, ru ? '✅ Номер сохранён.' : '✅ Raqamingiz saqlandi.', { reply_markup: { remove_keyboard: true } });
    }
    return;
  }

  if (text === '/royxat' || text === '/reg' || text === '/register') return startRegistration(user, chatId);
  if (text.startsWith('/start')) {
    const param = text.split(' ')[1] || '';
    if (param.startsWith('ref')) await upsertUser(from, param);
    if (!user.registered || param === 'reg') return startRegistration(user, chatId, param === 'reg' ? '' : param);
    let url = base, label = ru ? '🥩 Открыть магазин' : '🥩 Do‘konni ochish';
    if (/^g_[A-Z0-9]+$/i.test(param)) { url = base + '/?g=' + param.slice(2).toUpperCase(); label = ru ? '👥 Открыть общий заказ' : '👥 Guruh buyurtmasini ochish'; }
    else if (/^o_\d+$/.test(param)) url = base + '/?o=' + param.slice(2);
    const s = await getSettings();
    return reply(chatId, ru
      ? `Ассалому алейкум! Это <b>${esc(s.shop.name)}</b> — говядина${real(s.shop.bazaar) ? ' с рынка ' + esc(s.shop.bazaar) : ' с рынка'}.\n\nТоргуйтесь как на базаре, выбирайте нарезку, а мы доставим.\n\nМожно просто написать: <i>«2 кг окорока без жира»</i>.`
      : `Assalomu alaykum! Bu <b>${esc(s.shop.name)}</b> — ${real(s.shop.bazaar) ? esc(s.shop.bazaar) + ' bozoridan' : 'bozordan'} mol go‘shti.\n\nBozordagidek savdolashing, xohlaganingizdek kestiring, biz yetkazamiz.\n\nShunchaki yozing ham bo‘ladi: <i>«2 kilo son, yog‘siz»</i>.`, { reply_markup: openKb(url, label) });
  }
  if (text === '/id') return reply(chatId, `Sizning Telegram ID: <code>${from.id}</code>\nQassob bo‘lsangiz, shu raqamni Vercel’dagi ADMIN_IDS ga yozing.`);
  if (text === '/help') return reply(chatId, ru
    ? 'Напишите заказ текстом, например «1,5 кг шеи и 1 кг костей с распилом», или откройте магазин кнопкой ниже.'
    : 'Buyurtmani yozib yuboring, masalan «1,5 kilo bo‘yin va 1 kilo suyak arralab», yoki pastdagi tugma bilan do‘konni oching.', { reply_markup: openKb(base) });
  if (text === '/admin' || text === '/panel') {
    if (!isAdmin(from.id)) return reply(chatId, 'Bu buyruq faqat qassob uchun. /id orqali ID’ingizni bilib, ADMIN_IDS ga qo‘shing.');
    const [{ c }] = await sql`SELECT count(*)::int AS c FROM qv_orders WHERE status = 'active'`;
    return reply(chatId, `Faol buyurtmalar: <b>${c}</b>`, { reply_markup: openKb(base + '/admin.html', '🧾 Qassob paneli') });
  }
  if (text === '/orders' && isAdmin(from.id)) {
    const rows = await sql`SELECT * FROM qv_orders WHERE status = 'active' ORDER BY id LIMIT 10`;
    if (!rows.length) return reply(chatId, 'Faol buyurtma yo‘q.');
    for (const o of rows.map(orderOut)) await reply(chatId, adminText(o), { reply_markup: adminKeyboard(o, base) });
    return;
  }

  // butcher: photo with caption "#1001 2.15" weighs an order; "#bugun matn" sets today's post
  if (isAdmin(from.id) && m.photo && m.photo.length) {
    const fileId = m.photo[m.photo.length - 1].file_id;
    const w = /#(\d{3,7})\s+([\d.,]+)/.exec(text);
    if (w) {
      try {
        const rows = await sql`SELECT * FROM qv_orders WHERE id = ${Number(w[1])}`;
        if (!rows[0]) return reply(chatId, 'Bunday buyurtma yo‘q.');
        const o = orderOut(rows[0]);
        const kgs = o.items.length === 1 ? [Number(w[2].replace(',', '.'))] : splitTotal(o, Number(w[2].replace(',', '.')));
        const n = await weigh(o.id, kgs, fileId, base);
        return reply(chatId, `⚖️ #${n.id} tortildi: ${fmt(n.final_total)} so‘m${n.confirm_needed ? '\n⚠️ Farq katta — mijoz tasdiqlashi kutilmoqda.' : ''}`, { reply_markup: adminKeyboard(n, base) });
      } catch (e) { return reply(chatId, '❗ ' + esc(e.message)); }
    }
    if (/#bugun/i.test(text)) {
      const s = await getSettings();
      s.todayPost = { photo: fileId, text: text.replace(/#bugun/i, '').trim().slice(0, 300), date: localNow().ymd };
      await saveSettings(s);
      return reply(chatId, '📸 Bugungi go‘sht rasmi ilovaga qo‘yildi. Hammaga yuborish uchun qassob panelidan foydalaning.');
    }
    return reply(chatId, 'Rasmni buyurtmaga biriktirish uchun izohga yozing: <code>#1001 2.15</code> (buyurtma raqami va tortilgan kg). Bugungi go‘sht uchun: <code>#bugun matn</code>.');
  }

  if (m.voice || m.audio) return reply(chatId, ru
    ? 'Голосовые сообщения пока не распознаю. Напишите заказ текстом или нажмите микрофон в приложении.'
    : 'Ovozli xabarni hozircha tushunmayman. Buyurtmani yozib yuboring yoki ilovadagi mikrofonni bosing.', { reply_markup: openKb(base) });

  if (!user.registered && !isAdmin(from.id) && (text || m.location) && !text.startsWith('/')) return startRegistration(user, chatId);

  if (text && !text.startsWith('/')) {
    const products = await getProducts();
    const p = parseOrderText(text, products);
    if (!p.items.length) return reply(chatId, ru
      ? 'Не понял заказ. Напишите, например: «2 кг окорока кубиками без жира».'
      : 'Buyurtmani tushunmadim. Masalan shunday yozing: «2 kilo son, kubik, yog‘siz».', { reply_markup: openKb(base) });
    const byId = Object.fromEntries(products.map((x) => [x.id, x]));
    const lines = p.items.map((i) => {
      const pr = byId[i.pid];
      return `• ${esc(ru ? pr.name_ru : pr.name_uz)} — ${String(i.kg).replace('.', ',')} kg, ${(CUTS[i.cut] || ['', ''])[ru ? 1 : 0].toLowerCase()}${i.nofat ? (ru ? ', без жира' : ', yog‘siz') : ''}${i.saw ? (ru ? ', распил' : ', arralab') : ''}`;
    }).join('\n');
    const url = `${base}/?cart=${encodeURIComponent(encodeCart(p.items))}${p.mode ? '&mode=' + p.mode : ''}`;
    return reply(chatId, (ru ? 'Понял так:\n' : 'Shunday tushundim:\n') + lines + (ru ? '\n\nОткройте, проверьте и торгуйтесь 👇' : '\n\nOching, tekshiring va savdolashing 👇'), { reply_markup: openKb(url, ru ? '🛒 Оформить' : '🛒 Rasmiylashtirish') });
  }
}

async function onCallback(q, base) {
  const from = q.from || {};
  const data = String(q.data || '');
  if (data === 'noop') return tgSafe('answerCallbackQuery', { callback_query_id: q.id });
  if (data.startsWith('sb:')) return subscriptionOrder(q, base);
  if (!isAdmin(from.id)) return tgSafe('answerCallbackQuery', { callback_query_id: q.id, text: 'Faqat qassob uchun' });
  try {
    let o;
    const st = /^st:(\d+):(\d)$/.exec(data), cx = /^cx:(\d+)$/.exec(data);
    if (st) o = await setStage(Number(st[1]), Number(st[2]), base);
    else if (cx) o = await cancel(Number(cx[1]), 'Qassob bekor qildi', base);
    if (o && q.message) {
      await tgSafe('editMessageText', { chat_id: q.message.chat.id, message_id: q.message.message_id, text: adminText(o) + `\n\n<b>Holat:</b> ${o.status === 'cancelled' ? 'bekor qilindi' : o.status === 'done' ? 'yakunlandi' : 'bosqich ' + o.stage}`, parse_mode: 'HTML', reply_markup: adminKeyboard(o, base) });
    }
    return tgSafe('answerCallbackQuery', { callback_query_id: q.id, text: 'Bajarildi' });
  } catch (e) {
    return tgSafe('answerCallbackQuery', { callback_query_id: q.id, text: e instanceof UserError ? e.message : 'Xatolik', show_alert: true });
  }
}

// Subscription reminder → one tap creates the order with the customer's last way of getting meat.
async function subscriptionOrder(q, base) {
  const m = /^sb:(\d+)$/.exec(String(q.data || ''));
  const sub = (await sql`SELECT * FROM qv_subscriptions WHERE id = ${Number(m[1])} AND user_id = ${q.from.id} AND active`)[0];
  if (!sub) return tgSafe('answerCallbackQuery', { callback_query_id: q.id, text: 'Doimiy buyurtma topilmadi', show_alert: true });
  const user = await getUser(q.from.id);
  if (!user || user.blocked) return tgSafe('answerCallbackQuery', { callback_query_id: q.id, text: 'Kirish cheklangan', show_alert: true });
  const last = (await sql`SELECT mode, address FROM qv_orders WHERE user_id = ${user.id} ORDER BY id DESC LIMIT 1`)[0];
  const address = last && last.mode === 'yetkazish' && last.address && last.address.lat != null ? last.address : null;
  const ru = user.lang === 'ru';
  try {
    const o = await createOrder(user, { items: sub.items, mode: address ? 'yetkazish' : 'olib', address, pay: 'naqd', phone: user.phone, appUrl: base });
    if (q.message) await tgSafe('editMessageReplyMarkup', { chat_id: q.message.chat.id, message_id: q.message.message_id, reply_markup: { inline_keyboard: [[webAppButton(ru ? `📦 Заказ #${o.id}` : `📦 Buyurtma #${o.id}`, `${base}/?o=${o.id}`)]] } });
    return tgSafe('answerCallbackQuery', { callback_query_id: q.id, text: ru ? `Заказ #${o.id} принят` : `#${o.id} buyurtma qabul qilindi`, show_alert: true });
  } catch (e) {
    return tgSafe('answerCallbackQuery', { callback_query_id: q.id, text: (e instanceof UserError ? e.message : 'Xatolik') + (ru ? '. Откройте «Изменить».' : '. «O‘zgartirish» orqali oching.'), show_alert: true });
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(200).send('Qoriev bot ishlayapti');
  if (!safeEqual(req.headers['x-telegram-bot-api-secret-token'] || '', webhookSecret())) return res.status(401).send('bad secret');
  const u = req.body || {};
  const base = appUrl(req);
  try {
    if (!hasDb) return res.status(200).send('no db');
    await ensureDb();
    if (u.message && u.message.successful_payment) { const t = await paid(u.message); if (t) await reply(u.message.chat.id, t); }
    else if (u.message) await onMessage(u.message, base);
    else if (u.callback_query) await onCallback(u.callback_query, base);
    else if (u.pre_checkout_query) await preCheckout(u.pre_checkout_query);
    else if (u.my_chat_member && u.my_chat_member.new_chat_member && u.my_chat_member.chat.type === 'private') {
      const blocked = ['kicked', 'left'].includes(u.my_chat_member.new_chat_member.status);
      await sql`UPDATE qv_users SET bot_blocked = ${blocked} WHERE id = ${u.my_chat_member.chat.id}`;
    }
  } catch (e) {
    console.error('bot', e);
  }
  announceSoon(base); // a new version is announced to customers in the background
  // always 200 so Telegram does not retry the same update forever
  return res.status(200).json({ ok: true });
}
