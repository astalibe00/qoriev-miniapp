// The bot's own face: one message with a banner whose buttons turn its pages (prices, offers, orders, contacts),
// and what Telegram shows around the chat: commands, descriptions, the menu button.
import { waitUntil } from '@vercel/functions';
import { sql, getSettings, getProducts } from './db.js';
import { tg, tgSafe, ADMIN_IDS } from './tg.js';
import { userOrders } from './orders.js';
import { stageNames } from './notify.js';
import { adsNow, adLink, orderBtn, photoOf, sendBanner } from './ads.js';
import { isOpen } from './logic.js';
import { esc } from './esc.js';

const real = (v) => (v && !/^\s*\[.*\]\s*$/.test(String(v)) ? String(v) : '');
const fmt = (n) => String(Math.round(Number(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const cb = (text, data) => ({ text, callback_data: 'm:' + data });

const mainKb = (ru, base, url, label) => [[orderBtn(ru, url || base, label)],
  [cb(ru ? '💰 Цены' : '💰 Narxlar', 'narx'), cb(ru ? '🔥 Предложения' : '🔥 Takliflar', 'ads:0')],
  [cb(ru ? '📦 Мои заказы' : '📦 Buyurtmalarim', 'ord'), cb(ru ? '📍 Контакты' : '📍 Aloqa', 'aloqa')],
  [cb(ru ? '🌐 O‘zbekcha' : '🌐 Русский', 'til')]];
const home = (ru) => [cb(ru ? '← Меню' : '← Menyu', 'bosh')];

export const promise = (ru) => (ru
  ? '✂️ Нарежем как скажете\n🤝 О цене договоритесь с мясником\n🚚 Взвесим и привезём домой'
  : '✂️ Xohlagandek kesib beramiz\n🤝 Narxini qassob bilan kelishasiz\n🚚 Tarozida tortib, uyingizga olib boramiz');

// A page of the bot: which banner, which words, which buttons
export async function view(name, user, base, o = {}) {
  const ru = user.lang === 'ru', s = await getSettings(), shop = esc(s.shop.name);
  if (name === 'narx') {
    const ev = s.evening || {}, rows = (await getProducts()).filter((p) => p.active !== false && Number(p.price) > 0).map((p) => {
      const out = p.stock === 'tugadi' || (p.left != null && Number(p.left) < 0.5), w = Number(p.wholesale_kg) > 0 && Number(p.wholesale_price) > 0;
      return `${out ? '▫️' : p.old ? '🔥' : '🥩'} <b>${esc(ru ? p.name_ru : p.name_uz)}</b>: ${out ? (ru ? 'сегодня нет' : 'bugun tugadi') : `${p.old ? `<s>${fmt(p.old)}</s> ` : ''}${fmt(p.price)} ${ru ? 'сум/кг' : 'so‘m/kg'}${w ? (ru ? `, от ${Number(p.wholesale_kg)} кг ${fmt(p.wholesale_price)}` : `, ${Number(p.wholesale_kg)} kg dan ${fmt(p.wholesale_price)}`) : ''}`}`;
    });
    const list = []; let n = 0; for (const r of rows) { n += r.length; if (n > 820) break; list.push(r); }
    return { pic: 'salom', text: `<b>${ru ? 'Цены сегодня' : 'Bugungi narxlar'}</b>\n\n${list.join('\n') || (ru ? 'Цены скоро появятся.' : 'Narxlar tez orada chiqadi.')}${ev.enabled && Number(ev.percent) > 0 ? (ru ? `\n\n🌇 С ${esc(ev.from)} до ${esc(ev.to)}: −${Number(ev.percent)}%` : `\n\n🌇 ${esc(ev.from)}–${esc(ev.to)}: −${Number(ev.percent)}%`) : ''}`, kb: [[orderBtn(ru, base)], home(ru)] };
  }
  if (name === 'ads') {
    const list = adsNow(s, await getProducts()), i = ((Number(o.i) || 0) % list.length + list.length) % list.length, a = list[i];
    return { pic: a.id, text: ru ? a.ru : a.uz, kb: [...(list.length > 1 ? [[cb('◀️', 'ads:' + (i - 1 + list.length) % list.length), { text: `${i + 1} / ${list.length}`, callback_data: 'noop' }, cb('▶️', 'ads:' + (i + 1) % list.length)]] : []), [orderBtn(ru, adLink(base, a))], home(ru)] };
  }
  if (name === 'ord') {
    const on = (await userOrders(user.id)).filter((x) => x.status === 'active').slice(0, 5);
    return { pic: 'salom', text: on.length ? `<b>${ru ? 'Активные заказы' : 'Faol buyurtmalar'}</b>\n\n${on.map((x) => `#${x.id}: <b>${esc(stageNames(x, user.lang)[Math.min(x.stage, 4)])}</b>, ${fmt(x.final_total || x.total)} ${ru ? 'сум' : 'so‘m'}`).join('\n')}`
      : (ru ? '<b>Активных заказов нет</b>\n\nЗакажете, и здесь будет видно, на каком он этапе.' : '<b>Faol buyurtma yo‘q</b>\n\nBuyurtma bersangiz, qaysi bosqichda ekani shu yerda ko‘rinadi.'),
    kb: [...on.map((x) => [{ text: ru ? `Заказ #${x.id}` : `Buyurtma #${x.id}`, web_app: { url: `${base}/?o=${x.id}` } }]), ...(on.length ? [] : [[orderBtn(ru, base)]]), home(ru)] };
  }
  if (name === 'aloqa') {
    const h = s.hours || {}, where = [real(s.shop.bazaar), real(s.shop.stall)].filter(Boolean).map(esc).join(', '), un = String(s.shop.username || '').replace('@', ''), links = [];
    if (/^\w{4,40}$/.test(un)) links.push({ text: ru ? '💬 Написать' : '💬 Yozish', url: 'https://t.me/' + un });
    if (where && Number(s.shop.lat)) links.push({ text: ru ? '🗺 На карте' : '🗺 Xaritada', url: `https://maps.google.com/?q=${Number(s.shop.lat)},${Number(s.shop.lng)}` });
    return { pic: 'salom', text: `<b>${shop}</b>\n${where ? `\n📍 ${where}` : ''}${real(s.shop.phone) ? `\n📞 ${esc(s.shop.phone)}` : ''}\n🕖 ${esc(h.open)}–${esc(h.close)}, ${isOpen(s) ? (ru ? 'сейчас открыто' : 'hozir ochiq') : (ru ? 'сейчас закрыто' : 'hozir yopiq')}`, kb: [...(links.length ? [links] : []), [orderBtn(ru, base)], home(ru)] };
  }
  const who = user.name ? ', ' + esc(user.name) : '';
  return { pic: 'salom', text: ru
    ? `<b>Ассалому алейкум${who}!</b>\n${shop}: говядина ${real(s.shop.bazaar) ? 'с рынка ' + esc(s.shop.bazaar) : 'с рынка'}.\n\n${promise(ru)}\n\nМожно просто написать: <i>«2 кг окорока без жира»</i>`
    : `<b>Assalomu alaykum${who}!</b>\n${shop}: ${real(s.shop.bazaar) ? esc(s.shop.bazaar) + ' bozoridan' : 'bozordan'} mol go‘shti.\n\n${promise(ru)}\n\nShunchaki yozsangiz ham bo‘ladi: <i>«2 kilo son, yog‘siz»</i>`, kb: mainKb(ru, base, o.url, o.label) };
}

export async function sendView(chatId, name, user, base, o) {
  const v = await view(name, user, base, o);
  return sendBanner(chatId, v.pic, user.lang, v.text, { inline_keyboard: v.kb }, base);
}

// A tap turns the page inside the same message; an old message without a picture gets a new one instead
export async function turn(q, name, user, base, o) {
  const m = q.message, v = await view(name, user, base, o), l = user.lang === 'ru' ? 'ru' : 'uz', reply_markup = { inline_keyboard: v.kb };
  if (m && m.photo) {
    try { return await tg('editMessageMedia', { chat_id: m.chat.id, message_id: m.message_id, media: { type: 'photo', media: photoOf(base, v.pic, l), caption: v.text, parse_mode: 'HTML' }, reply_markup }); }
    catch (e) { if (/not modified/i.test(e.message)) return null; console.error('turn', e.message); }
  }
  return m ? sendBanner(m.chat.id, v.pic, l, v.text, reply_markup, base) : null;
}

/* ---------- around the chat ---------- */
const CMDS = {
  uz: [['start', 'Bosh menyu'], ['narx', 'Bugungi narxlar'], ['takliflar', 'Chegirma va sovg‘alar'], ['buyurtmalarim', 'Buyurtmam qayerda'], ['aloqa', 'Manzil va telefon'], ['til', 'Tilni almashtirish'], ['royxat', 'Raqam, ism va manzilni o‘zgartirish'], ['help', 'Qanday buyurtma berish']],
  ru: [['start', 'Главное меню'], ['narx', 'Цены сегодня'], ['takliflar', 'Скидки и подарки'], ['buyurtmalarim', 'Где мой заказ'], ['aloqa', 'Адрес и телефон'], ['til', 'Сменить язык'], ['royxat', 'Изменить номер, имя и адрес'], ['help', 'Как заказать']]
};
const list = (l) => CMDS[l].map(([command, description]) => ({ command, description }));
const LOOK = 3; // raise when anything below changes: the bot dresses itself after the deploy

export async function dress(base) {
  await tg('setMyCommands', { commands: list('uz') });
  await tg('setMyCommands', { commands: list('ru'), language_code: 'ru' });
  for (const id of ADMIN_IDS) await tgSafe('setMyCommands', { commands: list('uz').concat([{ command: 'admin', description: 'Qassob paneli' }, { command: 'reklama', description: 'O‘z reklamangizni yaratish' }, { command: 'orders', description: 'Faol buyurtmalar' }, { command: 'hisobot', description: 'Bugungi hisobot' }, { command: 'id', description: 'Telegram ID' }]), scope: { type: 'chat', chat_id: id } });
  await tgSafe('setChatMenuButton', { menu_button: { type: 'web_app', text: 'Do‘kon', web_app: { url: base } } });
  await tgSafe('setMyDescription', { description: 'Bozordan halol mol go‘shti, uyingizgacha.\n\n✂️ Xohlagandek kesib beramiz\n🤝 Narxini qassob bilan kelishasiz\n🚚 Tarozida tortib, olib boramiz\n\nBoshlash tugmasini bosing 👇' });
  await tgSafe('setMyDescription', { language_code: 'ru', description: 'Халяльная говядина с рынка прямо к вам домой.\n\n✂️ Нарежем как скажете\n🤝 О цене договоритесь с мясником\n🚚 Взвесим и привезём\n\nНажмите кнопку ниже 👇' });
  await tgSafe('setMyShortDescription', { short_description: 'Bozordan halol mol go‘shti: savdolashing, kestiring, uyingizga yetkazamiz.' });
  await tgSafe('setMyShortDescription', { language_code: 'ru', short_description: 'Халяльная говядина с рынка: торгуйтесь, выбирайте нарезку, доставим домой.' });
}

// Once after a deploy, by whichever server is first
let looked = false;
export function dressSoon(base) {
  if (looked || process.env.QV_NO_AUTO_LOOK) return; looked = true;
  const p = (async () => {
    const mine = await sql`INSERT INTO qv_settings (key, value) VALUES ('bot_look', ${JSON.stringify({ v: LOOK })}::jsonb)
      ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value WHERE qv_settings.value->>'v' IS DISTINCT FROM ${String(LOOK)} RETURNING key`;
    if (!mine.length) return;
    try { await dress(base); } catch (e) { await sql`DELETE FROM qv_settings WHERE key = 'bot_look'`; looked = false; throw e; }
  })().catch((e) => console.error('look', e.message));
  try { waitUntil(p); } catch (e) { /* not on Vercel */ }
}
