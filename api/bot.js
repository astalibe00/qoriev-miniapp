import { sql, ensureDb, hasDb, getSettings, saveSettings, getProducts, upsertUser, getUser, orderOut } from '../lib/db.js';
import { tg, tgSafe, isAdmin, appUrl, webhookSecret, safeEqual, webAppButton, ADMIN_IDS } from '../lib/tg.js';
import { setStage, weigh, cancel, splitTotal, UserError } from '../lib/orders.js';
import { parseOrderText, encodeCart, CUTS, localNow } from '../lib/logic.js';
import { adminText, adminKeyboard, notifyAdminsText, fmt } from '../lib/notify.js';

export const config = { maxDuration: 30 };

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

  if (m.contact) {
    if (m.contact.user_id === from.id) {
      await sql`UPDATE qv_users SET phone = ${String(m.contact.phone_number).slice(0, 32)} WHERE id = ${from.id}`;
      return reply(chatId, ru ? '✅ Номер сохранён.' : '✅ Raqamingiz saqlandi.', { reply_markup: { remove_keyboard: true } });
    }
    return;
  }

  if (text.startsWith('/start')) {
    const param = text.split(' ')[1] || '';
    if (param.startsWith('ref')) await upsertUser(from, param);
    let url = base, label = ru ? '🥩 Открыть магазин' : '🥩 Do‘konni ochish';
    if (/^g_[A-Z0-9]+$/i.test(param)) { url = base + '/?g=' + param.slice(2).toUpperCase(); label = ru ? '👥 Открыть общий заказ' : '👥 Guruh buyurtmasini ochish'; }
    else if (/^o_\d+$/.test(param)) url = base + '/?o=' + param.slice(2);
    const s = await getSettings();
    return reply(chatId, ru
      ? `Ассалому алейкум! Это <b>${esc(s.shop.name)}</b> — говядина с рынка ${esc(s.shop.bazaar)}.\n\nТоргуйтесь как на базаре, выбирайте нарезку, а мы доставим.\n\nМожно просто написать: <i>«2 кг окорока без жира»</i>.`
      : `Assalomu alaykum! Bu <b>${esc(s.shop.name)}</b> — ${esc(s.shop.bazaar)} bozoridan mol go‘shti.\n\nBozordagidek savdolashing, xohlaganingizdek kestiring, biz yetkazamiz.\n\nShunchaki yozing ham bo‘ladi: <i>«2 kilo son, yog‘siz»</i>.`, { reply_markup: openKb(url, label) });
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

async function onPreCheckout(q) {
  const m = /^order:(\d+):(\d+)$/.exec(q.invoice_payload || '');
  let ok = false, error = 'Buyurtma topilmadi';
  if (m) {
    const rows = await sql`SELECT * FROM qv_orders WHERE id = ${Number(m[1])}`;
    const o = rows[0];
    if (o && !o.paid && o.status === 'active' && !o.confirm_needed && Number(o.stage) >= 2 && Number(o.user_id) === q.from.id && q.currency === 'UZS'
      && Number(o.final_total || o.total) === Number(m[2]) && q.total_amount === Number(m[2]) * 100) ok = true;
    else if (o && o.paid) error = 'Buyurtma allaqachon to‘langan';
    else if (o) error = 'Summa o‘zgargan, ilovadan qayta to‘lang';
  }
  return tg('answerPreCheckoutQuery', ok ? { pre_checkout_query_id: q.id, ok: true } : { pre_checkout_query_id: q.id, ok: false, error_message: error });
}

// Telegram sends this only after our pre-checkout said yes. Still: record exactly what was charged,
// keep the charge ids for refunds, and never mark the same order paid twice.
async function onPaid(m) {
  const p = m.successful_payment;
  const mm = /^order:(\d+):(\d+)$/.exec(p.invoice_payload || '');
  if (!mm) return;
  const amount = Math.round(Number(p.total_amount) / 100);
  const rows = await sql`UPDATE qv_orders SET paid = true, paid_amount = ${amount}, paid_at = now(),
      pay_charge_id = ${String(p.telegram_payment_charge_id || '').slice(0, 200)}, provider_charge_id = ${String(p.provider_payment_charge_id || '').slice(0, 200)}
    WHERE id = ${Number(mm[1])} AND user_id = ${m.from.id} AND NOT paid RETURNING *`;
  if (!rows[0]) {
    await notifyAdminsText(`⚠️ Kutilmagan to‘lov: ${esc(p.invoice_payload)}, ${fmt(amount)} so‘m, mijoz ${m.from.id}. Click/Payme kabinetida tekshiring.`);
    return;
  }
  const o = rows[0];
  const due = Number(o.final_total || o.total);
  const off = p.currency !== 'UZS' || amount !== due;
  await notifyAdminsText(`💳 #${o.id} karta orqali to‘landi: ${fmt(amount)} so‘m${off ? `\n⚠️ Summa buyurtmadan farq qiladi (${fmt(due)} so‘m) — tekshiring.` : ''}`);
  await reply(m.chat.id, `✅ To‘lov qabul qilindi. Rahmat!`);
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(200).send('Qoriev bot ishlayapti');
  if (!safeEqual(req.headers['x-telegram-bot-api-secret-token'] || '', webhookSecret())) return res.status(401).send('bad secret');
  const u = req.body || {};
  const base = appUrl(req);
  try {
    if (!hasDb) return res.status(200).send('no db');
    await ensureDb();
    if (u.message && u.message.successful_payment) await onPaid(u.message);
    else if (u.message) await onMessage(u.message, base);
    else if (u.callback_query) await onCallback(u.callback_query, base);
    else if (u.pre_checkout_query) await onPreCheckout(u.pre_checkout_query);
    else if (u.my_chat_member && u.my_chat_member.new_chat_member && u.my_chat_member.chat.type === 'private') {
      const blocked = ['kicked', 'left'].includes(u.my_chat_member.new_chat_member.status);
      await sql`UPDATE qv_users SET bot_blocked = ${blocked} WHERE id = ${u.my_chat_member.chat.id}`;
    }
  } catch (e) {
    console.error('bot', e);
  }
  // always 200 so Telegram does not retry the same update forever
  return res.status(200).json({ ok: true });
}
