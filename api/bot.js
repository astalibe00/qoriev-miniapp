import { sql, ensureDb, hasDb, getSettings, saveSettings, getProducts, upsertUser, getUser, orderOut } from '../lib/db.js';
import { tg, tgSafe, isAdmin, appUrl, webhookSecret, safeEqual, webAppButton, ADMIN_IDS } from '../lib/tg.js';
import { setStage, weigh, cancel, createOrder, cleanPhone, UserError } from '../lib/orders.js';
import { preCheckout, paid } from '../lib/payments.js';
import { parseOrderText, encodeCart, CUTS, localNow } from '../lib/logic.js';
import { adminText, adminKeyboard, toWeigh, weighHint, fmt } from '../lib/notify.js';
import { offerAsk, askBtn, onAsk, onReply } from '../lib/ask.js';
import { startRegistration, handleRegistration, isStop } from '../lib/register.js';
import { announceSoon } from '../lib/announce.js';
import { jobsSoon } from '../lib/jobs.js';
import { setReview } from '../lib/reviews.js';
import { dayReport, reportText } from '../lib/report.js';
import { sendBanner, orderBtn } from '../lib/ads.js';
import { onAdMessage, onAdCallback } from '../lib/adcraft.js';
import { visit } from '../lib/links.js';
import { sendView, turn, promise, dressSoon } from '../lib/botmenu.js';
import { esc } from '../lib/esc.js';
import { allow, burst, forgetLimit, note } from '../lib/guard.js';

export const config = { maxDuration: 60 }; // an advertisement to several hundred customers takes a while

async function reply(chatId, text, extra = {}) {
  return tgSafe('sendMessage', { chat_id: chatId, text, parse_mode: 'HTML', ...extra });
}

function openKb(url, text = '🥩 Buyurtma berish') {
  return { inline_keyboard: [[{ ...webAppButton(text, url), style: 'danger' }]] };
}

// "#1001 2.15" or, for several products, "#1001 1.8 1.4"
function weights(text) {
  const m = /#(\d{3,7})((?:(?:\s*[,;+]\s+|\s*\+\s*|\s+)\d+(?:[.,]\d+)?(?:\s*(?:kg|кг))?)+)/i.exec(text);
  return m ? { id: Number(m[1]), kgs: m[2].match(/\d+(?:[.,]\d+)?/g).map((x) => Number(x.replace(',', '.'))), whole: m[0].length === text.length } : null;
}
async function weighByText(chatId, from, w, fileId, base) {
  try {
    const rows = await sql`SELECT * FROM qv_orders WHERE id = ${w.id}`;
    if (!rows[0]) return reply(chatId, 'Bunday buyurtma yo‘q.');
    const o = orderOut(rows[0]), need = toWeigh(o);
    // one total cannot be shared out between products of different prices: every product is weighed by itself
    if (o.status === 'active' && w.kgs.length !== need.length) return reply(chatId, `❗ #${o.id} da ${need.length} ta mahsulot bor, vazn esa ${w.kgs.length} ta yozildi. Har birini alohida, shu tartibda yozing:\n${need.map((l, i) => `${i + 1}. ${esc(l.name_uz)} (buyurtma ${String(Number(l.kg)).replace('.', ',')} kg)`).join('\n')}\n\nMasalan: <code>${weighHint(o)}</code>`);
    const left = [...w.kgs], n = await weigh(o.id, o.items.map((l) => (l.gift ? undefined : left.shift())), fileId, base);
    await note(from.id, 'weigh', `#${n.id}: ${w.kgs.join(', ')} kg (bot)`);
    return reply(chatId, `⚖️ #${n.id} tortildi: ${fmt(n.final_total)} so‘m${n.confirm_needed ? '\n⚠️ Farq katta — mijoz tasdiqlashi kutilmoqda.' : ''}`, { reply_markup: adminKeyboard(n, base) });
  } catch (e) {
    if (!(e instanceof UserError)) console.error('weigh', e);
    return reply(chatId, '❗ ' + esc(e instanceof UserError ? e.message : 'Xatolik. Qayta urinib ko‘ring.'));
  }
}

async function onMessage(m, base) {
  const chatId = m.chat.id, from = m.from || {};
  if (m.chat.type !== 'private') return;
  if (!isAdmin(from.id) && !burst('bot:' + from.id, 25, 60)) return; // a flood is not answered
  const ad = /^\/start\s+r_([A-Za-z0-9]{2,20})$/.exec(String(m.text || '')); // came by an advertising link
  const known = !ad || !!(await getUser(from.id)); // asked before the row is made, to tell a newcomer
  const user = await upsertUser(from, '');
  const ru = user.lang === 'ru';
  const text = String(m.text || m.caption || '').trim();

  // butcher: his Reply to a customer's question goes back to the customer (lib/ask.js)
  if (isAdmin(from.id) && (await onReply(m, from))) return;

  // butcher: an advertisement of his own, being made (lib/adcraft.js)
  if (isAdmin(from.id) && (await onAdMessage(m, from, base))) return;

  // registration answers (phone, name, address) come first; commands still work in between
  if ((user.reg_step || isStop(text)) && (!text.startsWith('/') || m.contact || m.location)) {
    if (await handleRegistration(m, user, base)) return;
  }

  if (m.contact) {
    if (m.contact.user_id === from.id) {
      await sql`UPDATE qv_users SET phone = ${cleanPhone('+' + String(m.contact.phone_number).replace(/^\+/, ''))} WHERE id = ${from.id}`;
      return reply(chatId, ru ? '✅ Номер сохранён.' : '✅ Raqamingiz saqlandi.', { reply_markup: { remove_keyboard: true } });
    }
    if (!user.registered || isAdmin(from.id)) return;
  }

  if (text === '/royxat' || text === '/reg' || text === '/register') return startRegistration(user, chatId);
  if (text.startsWith('/start')) {
    const param = ad ? await visit(ad[1], from.id, !known) : text.split(' ')[1] || '';
    if (param.startsWith('ref')) await upsertUser(from, param);
    let url = base, label = '';
    if (/^g_[A-Z0-9]+$/i.test(param)) { url = base + '/?g=' + param.slice(2).toUpperCase(); label = ru ? '👥 Открыть общий заказ' : '👥 Guruh buyurtmasini ochish'; }
    else if (/^o_\d+$/.test(param)) url = base + '/?o=' + param.slice(2);
    else if (/^p_[A-Z0-9]{3,20}$/i.test(param)) { url = base + '/?p=' + param.slice(2).toUpperCase(); label = ru ? '🏷 Открыть с промокодом' : '🏷 Promokod bilan ochish'; }
    if (!user.registered || param === 'reg') {
      // the shop opens after registration (ADR-008): by the three questions below, or by the form in the app
      const s = await getSettings();
      await sendBanner(chatId, 'salom', user.lang, ru
        ? `<b>Добро пожаловать в ${esc(s.shop.name)}!</b>\n\n${promise(ru)}\n\nМагазин открывается после регистрации, это один раз. Ответьте на 3 вопроса ниже или зарегистрируйтесь в приложении по кнопке.`
        : `<b>${esc(s.shop.name)}ga xush kelibsiz!</b>\n\n${promise(ru)}\n\nDo‘kon ro‘yxatdan o‘tgach ochiladi, bu bir marta. Pastdagi 3 savolga javob bering yoki tugmani bosib, ilovaning o‘zida ro‘yxatdan o‘ting.`,
      { inline_keyboard: [[orderBtn(ru, url, label || (ru ? '📝 Регистрация в приложении' : '📝 Ilovada ro‘yxatdan o‘tish'))]] }, base);
      return startRegistration(user, chatId, param === 'reg' ? '' : param, true);
    }
    return sendView(chatId, 'bosh', user, base, { url, label });
  }
  const page = { '/menu': 'bosh', '/narx': 'narx', '/takliflar': 'ads', '/buyurtmalarim': 'ord', '/aloqa': 'aloqa' }[text];
  if (page) return sendView(chatId, page, user, base);
  if (text === '/til') return sendView(chatId, 'bosh', await setLang(user), base);
  if (text === '/id') return reply(chatId, `Sizning Telegram ID: <code>${from.id}</code>\nQassob bo‘lsangiz, shu raqamni Vercel’dagi ADMIN_IDS ga yozing.`);
  if (text === '/help') return reply(chatId, ru
    ? 'Напишите заказ текстом, например «1,5 кг шеи и 1 кг костей с распилом», или откройте магазин кнопкой ниже.'
    : 'Buyurtmani yozib yuboring, masalan «1,5 kilo bo‘yin va 1 kilo suyak arralab», yoki pastdagi tugma bilan do‘konni oching.', { reply_markup: openKb(base) });
  if (text === '/admin' || text === '/panel') {
    if (!isAdmin(from.id)) return reply(chatId, 'Bu buyruq faqat qassob uchun. /id orqali ID’ingizni bilib, ADMIN_IDS ga qo‘shing.');
    const [{ c }] = await sql`SELECT count(*)::int AS c FROM qv_orders WHERE status = 'active'`;
    return reply(chatId, `Faol buyurtmalar: <b>${c}</b>`, { reply_markup: openKb(base + '/admin.html', '🧾 Qassob paneli') });
  }
  if ((text === '/hisobot' || text === '/report') && isAdmin(from.id)) return reply(chatId, reportText(await dayReport()));
  if (text === '/orders' && isAdmin(from.id)) {
    const rows = await sql`SELECT * FROM qv_orders WHERE status = 'active' ORDER BY id LIMIT 10`;
    if (!rows.length) return reply(chatId, 'Faol buyurtma yo‘q.');
    for (const o of rows.map(orderOut)) await reply(chatId, adminText(o), { reply_markup: adminKeyboard(o, base) });
    return;
  }

  // butcher: "#1001 2.15", with a photo of the scales or without, weighs an order; "#bugun matn" sets today's post
  if (isAdmin(from.id) && m.text) { const w = weights(text); if (w && w.whole) return weighByText(chatId, from, w, null, base); }
  if (isAdmin(from.id) && m.photo && m.photo.length) {
    const fileId = m.photo[m.photo.length - 1].file_id;
    const w = weights(text);
    if (w) return weighByText(chatId, from, w, fileId, base);
    if (/#bugun/i.test(text)) {
      const s = await getSettings();
      const keep = s.todayPost && s.todayPost.date === localNow().ymd ? { video: s.todayPost.video, poster: s.todayPost.poster } : { video: '', poster: '' };
      s.todayPost = { ...keep, photo: fileId, text: text.replace(/#bugun/i, '').trim().slice(0, 300), date: localNow().ymd };
      await saveSettings(s);
      return reply(chatId, '📸 Bugungi go‘sht rasmi ilovaga qo‘yildi. Hammaga yuborish uchun qassob panelidan foydalaning.');
    }
    return reply(chatId, 'Rasmni buyurtmaga biriktirish uchun izohga yozing: <code>#1001 2.15</code> (buyurtma raqami va tortilgan kg). Bir nechta mahsulot bo‘lsa, har birini alohida: <code>#1001 1.8 1.4</code>. Bugungi go‘sht uchun: <code>#bugun matn</code>.');
  }

  // butcher: a video becomes today's video on the home page
  const clip = m.video || m.video_note || (m.document && /^video\/(mp4|quicktime)$/.test(m.document.mime_type || '') ? m.document : null);
  if (isAdmin(from.id) && clip) {
    if (Number(clip.file_size) > 20 * 1024 * 1024) return reply(chatId, 'Video juda katta (20 MB gacha bo‘lsin). Telegramda oddiy video qilib yuboring, u o‘zi siqadi. 10–15 soniya yetarli.');
    const s = await getSettings(), day = localNow().ymd, old = s.todayPost && s.todayPost.date === day ? s.todayPost : {}, words = text.replace(/#bugun/i, '').trim().slice(0, 300);
    s.todayPost = { photo: old.photo || '', text: words || old.text || '', date: day, video: clip.file_id, poster: ((clip.thumbnail || clip.thumb) || {}).file_id || '' };
    await saveSettings(s);
    return reply(chatId, '🎬 Bugungi go‘sht videosi ilovaning bosh sahifasiga qo‘yildi. Bugun kun oxirigacha turadi.', { reply_markup: { inline_keyboard: [[webAppButton('🥩 Ko‘rish', base)], [{ text: '🗑 Olib tashlash', callback_data: 'vx' }]] } });
  }

  // what a person can send; the rest (a pinned message, a changed timer) is Telegram's own and gets no answer
  const other = m.photo || m.video || m.video_note || m.animation || m.document || m.sticker || m.location || m.contact || m.voice || m.audio;
  if (!user.registered && !isAdmin(from.id) && (text || other) && !text.startsWith('/')) return startRegistration(user, chatId);

  if (m.voice || m.audio) {
    const no = ru ? 'Голосовые сообщения пока не распознаю. Заказ напишите текстом, а вопрос могу передать мяснику.' : 'Ovozli xabarni hozircha tushunmayman. Buyurtmani yozib yuboring, savol bo‘lsa, qassobga yetkazaman.';
    return isAdmin(from.id) ? reply(chatId, no, { reply_markup: openKb(base) }) : offerAsk(m, user, base, no);
  }
  if (!text && other && !isAdmin(from.id)) {
    if (m.media_group_id && !burst('album:' + m.media_group_id, 1, 60)) return; // an album is several messages: one answer
    return offerAsk(m, user, base, ru ? 'Передать это мяснику? Он ответит здесь, в чате.' : 'Buni qassobga yuboraymi? U shu yerda, chatda javob beradi.');
  }

  if (text && !text.startsWith('/')) {
    const products = await getProducts();
    const p = parseOrderText(text, products);
    if (!p.items.length) {
      const how = ru ? 'Не понял, что заказать. Напишите, например: «2 кг окорока кубиками без жира».' : 'Buyurtmani tushunmadim. Masalan shunday yozing: «2 kilo son, kubik, yog‘siz».';
      return isAdmin(from.id) ? reply(chatId, how, { reply_markup: openKb(base) }) : offerAsk(m, user, base, how + (ru ? '\n\nЕсли это вопрос, нажмите кнопку: мясник ответит здесь.' : '\n\nSavol bo‘lsa, tugmani bosing: qassob shu yerda javob beradi.'));
    }
    const byId = Object.fromEntries(products.map((x) => [x.id, x]));
    const lines = p.items.map((i) => {
      const pr = byId[i.pid];
      return `• ${esc(ru ? pr.name_ru : pr.name_uz)} — ${String(i.kg).replace('.', ',')} kg, ${(CUTS[i.cut] || ['', ''])[ru ? 1 : 0].toLowerCase()}${i.nofat ? (ru ? ', без жира' : ', yog‘siz') : ''}${i.saw ? (ru ? ', распил' : ', arralab') : ''}`;
    }).join('\n');
    const url = `${base}/?cart=${encodeURIComponent(encodeCart(p.items))}${p.mode ? '&mode=' + p.mode : ''}`;
    return reply(chatId, (ru ? 'Понял так:\n' : 'Shunday tushundim:\n') + lines + (ru ? '\n\nОткройте, проверьте и торгуйтесь 👇' : '\n\nOching, tekshiring va savdolashing 👇'), { reply_markup: { inline_keyboard: [...openKb(url, ru ? '🛒 Оформить' : '🛒 Rasmiylashtirish').inline_keyboard,
      ...(text.includes('?') && !isAdmin(from.id) && !user.blocked ? [[askBtn(ru, m.message_id)]] : [])] } }); // "son bormi?" may be a question, not an order
  }
}

async function setLang(user) {
  const lang = user.lang === 'ru' ? 'uz' : 'ru';
  await sql`UPDATE qv_users SET lang = ${lang} WHERE id = ${user.id}`;
  return { ...user, lang };
}

async function onCallback(q, base) {
  const from = q.from || {};
  const data = String(q.data || '');
  if (data === 'noop') return tgSafe('answerCallbackQuery', { callback_query_id: q.id });
  if (!isAdmin(from.id) && !burst('cb:' + from.id, 40, 60)) return tgSafe('answerCallbackQuery', { callback_query_id: q.id });
  // pages of the bot's menu
  const pg = /^m:(bosh|narx|ads|ord|aloqa|til)(?::(\d{1,2}))?$/.exec(data);
  if (pg) {
    let user = (await getUser(from.id)) || (await upsertUser(from, ''));
    if (pg[1] === 'til') user = await setLang(user);
    await turn(q, pg[1] === 'til' ? 'bosh' : pg[1], user, base, { i: Number(pg[2]) || 0 });
    return tgSafe('answerCallbackQuery', { callback_query_id: q.id });
  }
  if (data === 'na') {
    const [u] = await sql`UPDATE qv_users SET notif = COALESCE(notif, '{}'::jsonb) || '{"ads":false}'::jsonb WHERE id = ${from.id} RETURNING lang`, ru = u && u.lang === 'ru';
    if (q.message && q.message.reply_markup) await tgSafe('editMessageReplyMarkup', { chat_id: q.message.chat.id, message_id: q.message.message_id, reply_markup: { inline_keyboard: (q.message.reply_markup.inline_keyboard || []).filter((r) => !r.some((b) => b.callback_data === 'na')) } });
    return tgSafe('answerCallbackQuery', { callback_query_id: q.id, text: ru ? 'Рекламы больше не будет. Включить можно в профиле.' : 'Endi reklama yubormaymiz. Profilda qayta yoqsa bo‘ladi.', show_alert: true });
  }
  if (data.startsWith('sb:')) return subscriptionOrder(q, base);
  const ask = /^sv:(\d{1,15})$/.exec(data);
  if (ask) return onAsk(q, Number(ask[1]), base);
  if (data === 'nc') {
    const [u] = await sql`UPDATE qv_users SET notif = COALESCE(notif, '{}'::jsonb) || '{"cart":false}'::jsonb WHERE id = ${from.id} RETURNING lang`;
    if (q.message) await tgSafe('editMessageReplyMarkup', { chat_id: q.message.chat.id, message_id: q.message.message_id, reply_markup: { inline_keyboard: [] } });
    return tgSafe('answerCallbackQuery', { callback_query_id: q.id, text: u && u.lang === 'ru' ? 'Больше не напомним' : 'Endi eslatmaymiz' });
  }
  if (!isAdmin(from.id)) return tgSafe('answerCallbackQuery', { callback_query_id: q.id, text: 'Faqat qassob uchun' });
  if (data.startsWith('rk:')) return onAdCallback(q, base);
  const rv = /^rv:(\d+):([01])$/.exec(data);
  if (rv || data === 'vx') {
    let word = 'Topilmadi';
    if (rv) { if (await setReview(rv[1], rv[2] === '1')) word = rv[2] === '1' ? '✅ Ilovada ko‘rinadi' : '🙈 Ko‘rinmaydi'; }
    else { const s = await getSettings(); s.todayPost = { ...s.todayPost, video: '', poster: '' }; await saveSettings(s); word = 'Video olib tashlandi'; }
    if (q.message) await tgSafe('editMessageReplyMarkup', { chat_id: q.message.chat.id, message_id: q.message.message_id, reply_markup: { inline_keyboard: [[{ text: word, callback_data: 'noop' }]] } });
    return tgSafe('answerCallbackQuery', { callback_query_id: q.id, text: word });
  }
  // cancelling cannot be undone and the customer hears of it at once: the first tap only asks
  const sure = /^c([xn]):(\d{1,9})$/.exec(data);
  if (sure) {
    const [row] = await sql`SELECT * FROM qv_orders WHERE id = ${Number(sure[2])}`, o = row && orderOut(row);
    const reply_markup = sure[1] === 'x' && o && o.status === 'active'
      ? { inline_keyboard: [[{ text: `✖️ Ha, #${o.id} bekor qilinsin`, callback_data: `cy:${o.id}` }], [{ text: '← Yo‘q, qolsin', callback_data: `cn:${o.id}` }]] }
      : o ? adminKeyboard(o, base) : { inline_keyboard: [] };
    if (q.message) await tgSafe('editMessageReplyMarkup', { chat_id: q.message.chat.id, message_id: q.message.message_id, reply_markup });
    return tgSafe('answerCallbackQuery', { callback_query_id: q.id, ...(sure[1] === 'x' && !(o && o.status === 'active') ? { text: 'Buyurtma allaqachon yopilgan' } : {}) });
  }
  try {
    let o;
    const st = /^st:(\d+):(\d)(?::(\d{1,3}))?$/.exec(data), cx = /^cy:(\d+)$/.exec(data);
    if (st) o = await setStage(Number(st[1]), Number(st[2]), base, st[3]);
    else if (cx) o = await cancel(Number(cx[1]), 'Qassob bekor qildi', base);
    if (o) await note(from.id, st ? 'stage' : 'cancel', `#${o.id}${st ? ' → ' + st[2] : ''} (bot)`);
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
  const ru = user.lang === 'ru', once = `sb:${sub.id}`;
  // Telegram repeats a call that was answered slowly, and people tap twice: one reminder makes one order
  if (!(await allow(once, 1, 600))) return tgSafe('answerCallbackQuery', { callback_query_id: q.id, text: ru ? 'Заказ уже оформлен' : 'Buyurtma allaqachon berilgan' });
  try {
    const o = await createOrder(user, { items: sub.items, mode: address ? 'yetkazish' : 'olib', address, pay: 'naqd', phone: user.phone, appUrl: base });
    if (q.message) await tgSafe('editMessageReplyMarkup', { chat_id: q.message.chat.id, message_id: q.message.message_id, reply_markup: { inline_keyboard: [[webAppButton(ru ? `📦 Заказ #${o.id}` : `📦 Buyurtma #${o.id}`, `${base}/?o=${o.id}`)]] } });
    return tgSafe('answerCallbackQuery', { callback_query_id: q.id, text: ru ? `Заказ #${o.id} принят` : `#${o.id} buyurtma qabul qilindi`, show_alert: true });
  } catch (e) {
    await forgetLimit(once);
    return tgSafe('answerCallbackQuery', { callback_query_id: q.id, text: (e instanceof UserError ? e.message : 'Xatolik') + (ru ? '. Откройте «Изменить».' : '. «O‘zgartirish» orqali oching.'), show_alert: true });
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(200).send('Qoriev bot ishlayapti');
  if (!safeEqual(req.headers['x-telegram-bot-api-secret-token'] || '', webhookSecret())) return res.status(401).send('bad secret');
  const u = req.body || {};
  const base = appUrl(req), money = !!(u.message && u.message.successful_payment);
  try {
    if (!hasDb) return res.status(money ? 500 : 200).send('no db');
    await ensureDb();
    if (money) { const t = await paid(u.message); if (t) await reply(u.message.chat.id, t); }
    else if (u.message) await onMessage(u.message, base);
    else if (u.callback_query) await onCallback(u.callback_query, base);
    else if (u.pre_checkout_query) await preCheckout(u.pre_checkout_query);
    else if (u.my_chat_member && u.my_chat_member.new_chat_member && u.my_chat_member.chat.type === 'private') {
      const blocked = ['kicked', 'left'].includes(u.my_chat_member.new_chat_member.status);
      await sql`UPDATE qv_users SET bot_blocked = ${blocked} WHERE id = ${u.my_chat_member.chat.id}`;
    }
  } catch (e) {
    console.error('bot', e);
    // The customer has paid and it is not written down: Telegram must bring this message again. Repeats are safe (lib/payments.js).
    if (money) return res.status(500).json({ ok: false });
  }
  dressSoon(base);
  jobsSoon(base);
  announceSoon(base); // a new version is announced to customers in the background
  // otherwise always 200 so Telegram does not retry the same update forever
  return res.status(200).json({ ok: true });
}
