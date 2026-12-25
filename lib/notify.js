import { ADMIN_IDS, tgSafe, webAppButton } from './tg.js';
import { CUTS, etaChoices, localNow } from './logic.js';
import { esc } from './esc.js';

export const fmt = (n) => (n == null ? '—' : String(Math.round(Number(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ' '));
const kg = (n) => String(Number(n)).replace('.', ',');

export function stageNames(order, lang = 'uz') {
  const ru = lang === 'ru';
  return order.mode === 'olib'
    ? (ru ? ['Отправлен', 'Мясник подтвердил', 'Взвешено', 'Готово, забирайте', 'Получено'] : ['Yuborildi', 'Qassob tasdiqladi', 'Tortildi', 'Tayyor, olib keting', 'Olib ketildi'])
    : (ru ? ['Отправлен', 'Мясник подтвердил', 'Взвешено', 'Курьер в пути', 'Доставлено'] : ['Yuborildi', 'Qassob tasdiqladi', 'Tortildi', 'Kuryer yo‘lda', 'Yetkazildi']);
}

export function itemsText(order, lang = 'uz', actual = false) {
  const ru = lang === 'ru';
  return order.items.map((l) => {
    const name = ru ? l.name_ru : l.name_uz;
    const cut = (CUTS[l.cut] || ['', ''])[ru ? 1 : 0].toLowerCase();
    const extra = l.nofat ? (ru ? ', без жира' : ', yog‘siz') : l.saw && l.cut !== 'arra' ? (ru ? ', распил' : ', arralab') : '';
    const w = actual && l.actualKg != null ? `${kg(l.actualKg)} kg (${ru ? 'заказ' : 'buyurtma'} ${kg(l.kg)})` : `${kg(l.kg)} kg`;
    return `• ${esc(name)} — ${w}, ${esc(cut)}${extra}${l.gift ? (ru ? ' 🎁 подарок' : ' 🎁 sovg‘a') : ''}`;
  }).join('\n');
}

// the promised time, "15:40"; nothing once the order is closed
export function etaAt(o) {
  const at = o.status === 'active' && o.times && Number(o.times.eta);
  if (!at) return '';
  const m = localNow(new Date(at)).minutes;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

export function adminText(o) {
  const lines = [
    `🆕 <b>#${o.id}</b> ${o.mode === 'olib' ? 'Olib ketadi' : 'Yetkazish'}${o.scheduled ? ' · 📅 ' + o.scheduled : ''}`,
    itemsText(o, 'uz', o.stage >= 2),
    '',
    `Go‘sht: ${fmt(o.goods)}${o.offer ? ` (savdolashildi: ${fmt(o.base)} → ${fmt(o.goods)})` : ''}`,
    o.extras ? `Xizmat: +${fmt(o.extras)}` : '',
    o.mode === 'yetkazish' ? `Yetkazish: ${o.fee_pending ? 'kelishiladi' : fmt(o.fee)}` : '',
    o.bonus_used ? `Bonus: −${fmt(o.bonus_used)}` : '',
    o.promo ? `🏷 Promokod ${esc(o.promo.code)}: −${fmt(o.promo.sum)}` : '',
    `<b>Jami: ${fmt(o.final_total || o.total)} so‘m</b> · ${o.pay === 'karta' ? 'Karta' : 'Naqd'}${o.paid ? ' ✅ to‘langan' : ''}`,
    o.bonus_bone ? `🎁 Sovg‘a suyak: ${kg(o.bonus_bone)} kg` : '',
    Number(o.deposit) > 0 ? `💰 Zaklad: ${fmt(o.deposit)} so‘m — ${Number(o.deposit_paid) > 0 ? '✅ to‘langan' : 'kutilmoqda (to‘lanmasa avtomatik bekor bo‘ladi)'}` : '',
    '',
    `👤 ${esc(o.name || '')} ${o.phone ? '· ' + esc(o.phone) : ''}`,
    o.mode === 'yetkazish' && o.address ? `📍 ${esc(o.address.text || '')}${o.address.note ? ', ' + esc(o.address.note) : ''}${o.address.km ? ` (~${o.address.km} km)` : ''}` : '',
    o.slot ? `🕑 ${esc(o.slot)}` : '',
    etaAt(o) ? `⏱ Mijozga ${etaAt(o)} gacha deb aytildi` : '',
    o.comment ? `💬 ${esc(o.comment)}` : '',
    o.tolerance ? '' : '⚠️ Vazn farqiga rozilik bermagan',
    o.group_code ? `👥 Guruh buyurtmasi ${esc(o.group_code)}` : ''
  ];
  return lines.filter((x) => x !== '').join('\n').replace(/\n{3,}/g, '\n\n');
}

// How to write the weights of this order: one number for every product, in the order's own order. A gift is not weighed.
export const toWeigh = (o) => o.items.filter((l) => !l.gift);
export const weighHint = (o) => `#${o.id} ${toWeigh(o).map((l) => Number(l.kg)).join(' ')}`;

export function adminKeyboard(o, appUrl) {
  const row = [];
  if (o.status === 'active') {
    if (o.stage === 0) row.push({ text: etaChoices(o).length ? '✅ Vaqtsiz qabul' : '✅ Qabul qilish', callback_data: `st:${o.id}:1` });
    if (o.stage === 2) row.push({ text: o.mode === 'olib' ? '📦 Tayyor' : '🚚 Yo‘lga chiqdi', callback_data: `st:${o.id}:3` });
    if (o.stage === 3) row.push({ text: o.mode === 'olib' ? '🤝 Olib ketildi' : '🏠 Yetkazildi', callback_data: `st:${o.id}:4` });
    if (o.stage <= 1) row.push({ text: '✖️ Bekor', callback_data: `cx:${o.id}` });
  }
  const etas = etaChoices(o), rows = row.length ? [row] : [];
  // one tap takes the order and tells the customer when to wait for it
  if (etas.length) rows.unshift(etas.map((m) => ({ text: `✅ ${m} daqiqada`, callback_data: `st:${o.id}:1:${m}` })));
  if (o.status === 'active' && o.stage <= 1) rows.push([{ text: `⚖️ Tortgach yozing: ${weighHint(o)}`, callback_data: 'noop' }]);
  if (o.mode === 'yetkazish' && o.address && o.address.lat) rows.push([{ text: '🗺 Xaritada', url: `https://maps.google.com/?q=${o.address.lat},${o.address.lng}` }]);
  if (appUrl) rows.push([webAppButton('🧾 Qassob paneli', appUrl + '/admin.html#o' + o.id)]);
  return { inline_keyboard: rows };
}

export async function notifyAdmins(o, appUrl) {
  for (const id of ADMIN_IDS) await tgSafe('sendMessage', { chat_id: id, text: adminText(o), parse_mode: 'HTML', reply_markup: adminKeyboard(o, appUrl) });
}

export async function notifyAdminsText(text, extra = {}) {
  for (const id of ADMIN_IDS) await tgSafe('sendMessage', { chat_id: id, text, parse_mode: 'HTML', ...extra });
}

export async function notifyClient(o, user, appUrl, extraText = '') {
  // a cancelled order and a sum waiting for his "yes" are told even to somebody who switched the stages off
  const must = o.status === 'cancelled' || (o.status === 'active' && o.confirm_needed);
  if (!user || (user.notif && user.notif.status === false && !extraText && !must)) return;
  const lang = user.lang || 'uz', ru = lang === 'ru';
  const name = stageNames(o, lang)[Math.min(o.stage, 4)];
  let text = o.status === 'cancelled'
    ? (ru ? `❌ Заказ #${o.id} отменён.` : `❌ #${o.id} buyurtma bekor qilindi.`) + (o.cancel_reason ? '\n' + esc(o.cancel_reason) : '')
    : `🥩 #${o.id}: <b>${esc(name)}</b>`;
  if (o.stage === 2 && o.status === 'active') {
    text += '\n' + itemsText(o, lang, true) + `\n${ru ? 'Итого' : 'Jami'}: <b>${fmt(o.final_total)} ${ru ? 'сум' : 'so‘m'}</b>`;
    if (o.confirm_needed) text += ru ? '\n⚠️ Вес отличается от заказа — подтвердите новую сумму в приложении.' : '\n⚠️ Vazn buyurtmadan farq qildi — yangi summani ilovada tasdiqlang.';
  }
  const eta = o.stage < 4 && Number((o.times || {}).eta) > Date.now() && !o.confirm_needed ? etaAt(o) : '';
  if (eta) text += '\n' + (o.mode === 'olib' ? (ru ? `⏱ Будет готово к ${eta}` : `⏱ ${eta} ga tayyor bo‘ladi`) : (ru ? `⏱ Привезём до ${eta}` : `⏱ ${eta} gacha yetkazamiz`));
  if (extraText) text += '\n' + extraText;
  const kb = appUrl ? { inline_keyboard: [[webAppButton(ru ? 'Открыть заказ' : 'Buyurtmani ko‘rish', appUrl + '/?o=' + o.id)]] } : undefined;
  if (o.stage === 2 && o.photo) await tgSafe('sendPhoto', { chat_id: user.id, photo: o.photo, caption: text, parse_mode: 'HTML', reply_markup: kb });
  else await tgSafe('sendMessage', { chat_id: user.id, text, parse_mode: 'HTML', reply_markup: kb });
}
