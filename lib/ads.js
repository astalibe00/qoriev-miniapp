// Banners of the bot and advertising. Pictures are in public/img/bot (one per language) and carry no numbers:
// prices and percents come from the settings into the caption, so a banner never goes out of date.
import { sql, getSettings, getProducts } from './db.js';
import { tg, webAppButton } from './tg.js';
import { esc, line } from './esc.js';
import { localNow } from './logic.js';

const V = 1; // raise when the pictures change: Telegram keeps what it has once loaded
const fmt = (n) => String(Math.round(Number(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const kg = (n) => String(Number(n)).replace('.', ',');
const MON = { uz: ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'], ru: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'] };
const dm = (ymd, l) => { const d = Number(ymd.slice(8, 10)), m = MON[l][Number(ymd.slice(5, 7)) - 1]; return l === 'ru' ? `${d} ${m}` : `${d}-${m}`; };
export const gone = (e) => /blocked|deactivated|chat not found|Forbidden/i.test(String((e && e.tg && e.tg.description) || (e && e.message)));
export const bannerUrl = (base, id, lang) => `${base}/img/bot/${id}-${lang === 'ru' ? 'ru' : 'uz'}.jpg?v=${V}`;
export const orderBtn = (ru, url, text) => ({ ...webAppButton(text || (ru ? '🥩 Заказать' : '🥩 Buyurtma berish'), url), style: 'danger' }); // red in new Telegram, ordinary in old

// Telegram downloads a picture once; after that its own id is sent, which is instant
const ids = new Map();
export const photoOf = (base, id, lang) => ids.get(id + lang) || bannerUrl(base, id, lang);
const keep = (id, lang, m) => { const p = m && m.photo; if (p && p.length) ids.set(id + lang, p[p.length - 1].file_id); };

// A banner with words and buttons. If the picture does not go through, the words still do. Throws only when the customer cannot be reached.
export async function sendBanner(chatId, id, lang, text, reply_markup, base) {
  const l = lang === 'ru' ? 'ru' : 'uz';
  try {
    const m = await tg('sendPhoto', { chat_id: chatId, photo: photoOf(base, id, l), caption: text, parse_mode: 'HTML', reply_markup });
    keep(id, l, m); return m;
  } catch (e) {
    if (gone(e)) throw e;
    ids.delete(id + l); console.error('banner', id, e.message);
    return tg('sendMessage', { chat_id: chatId, text, parse_mode: 'HTML', reply_markup });
  }
}

// What the shop offers right now. Switched off in the settings = not in the list.
export function adsNow(s, products) {
  const out = [], ev = s.evening || {}, r = s.referral || {};
  const pw = products.find((p) => p.active !== false && p.stock !== 'tugadi' && Number(p.wholesale_kg) > 0 && Number(p.wholesale_price) > 0 && Number(p.wholesale_price) < Number(p.price));
  const rules = (s.bonus || []).filter((x) => Number(x.boneKg) > 0).sort((a, b) => a.overKg - b.overKg);
  const sale = products.filter((p) => p.old && p.active !== false && p.stock !== 'tugadi').slice(0, 6), off = (p) => Math.round((1 - p.price / p.old) * 100);
  if (sale.length) out.push({ id: 'chegirma', to: '', name: 'Chegirmadagi go‘sht',
    uz: `🔥 <b>Chegirma</b>\n${sale.map((p) => `${esc(p.name_uz)}: <s>${fmt(p.old)}</s> <b>${fmt(p.price)} so‘m</b> (−${off(p)}%)${p.sale_until ? `, ${dm(p.sale_until, 'uz')} gacha` : ''}`).join('\n')}`,
    ru: `🔥 <b>Скидка</b>\n${sale.map((p) => `${esc(p.name_ru)}: <s>${fmt(p.old)}</s> <b>${fmt(p.price)} сум</b> (−${off(p)}%)${p.sale_until ? `, до ${dm(p.sale_until, 'ru')}` : ''}`).join('\n')}` });
  if (ev.enabled && Number(ev.percent) > 0) out.push({ id: 'kechki', to: '', name: 'Kechki bozor',
    uz: `🌇 <b>Kechki bozor: −${Number(ev.percent)}%</b>\nHar kuni ${esc(ev.from)} dan ${esc(ev.to)} gacha hamma go‘shtga.`,
    ru: `🌇 <b>Вечерний базар: −${Number(ev.percent)}%</b>\nКаждый день с ${esc(ev.from)} до ${esc(ev.to)} на всё мясо.` });
  if (pw) out.push({ id: 'ulgurji', to: '', name: 'Ulgurji narx',
    uz: `⚖️ <b>${esc(pw.name_uz)}: ${kg(pw.wholesale_kg)} kg dan ${fmt(pw.wholesale_price)} so‘m</b>\nHar kilosi ${fmt(pw.price - pw.wholesale_price)} so‘m arzon. Oddiy narxi ${fmt(pw.price)} so‘m.`,
    ru: `⚖️ <b>${esc(pw.name_ru)}: от ${kg(pw.wholesale_kg)} кг по ${fmt(pw.wholesale_price)} сум</b>\nКаждый килограмм дешевле на ${fmt(pw.price - pw.wholesale_price)} сум. Обычная цена ${fmt(pw.price)} сум.` });
  if (rules.length) out.push({ id: 'suyak', to: '', name: 'Suyak sovg‘a',
    uz: `🎁 <b>Sho‘rvaga suyak sovg‘a</b>\n${rules.map((x) => `${kg(x.overKg)} kg dan ko‘p go‘sht olsangiz, ${kg(x.boneKg)} kg suyak bepul`).join('\n')}`,
    ru: `🎁 <b>Кости для шурпы в подарок</b>\n${rules.map((x) => `Больше ${kg(x.overKg)} кг мяса: ${kg(x.boneKg)} кг костей бесплатно`).join('\n')}` });
  out.push({ id: 'toy', to: 'toy', name: 'To‘y va osh',
    uz: '🍚 <b>To‘y va katta osh uchun</b>\nMehmonlar sonini yozasiz, qancha go‘sht kerakligini hisoblaymiz. 30 kungacha oldindan bron qilsa bo‘ladi.',
    ru: '🍚 <b>На той и большой плов</b>\nУкажите число гостей, а мы посчитаем, сколько нужно мяса. Заказать заранее можно на срок до 30 дней.' });
  if (r.enabled && Number(r.bonus) > 0) out.push({ id: 'dost', to: 'bonus', name: 'Do‘stni taklif qilish',
    uz: `🤝 <b>Do‘stingizni taklif qiling</b>\nBirinchi buyurtmasidan keyin ikkalangizga ${fmt(r.bonus)} so‘mdan bonus.`,
    ru: `🤝 <b>Пригласите друга</b>\nПосле его первого заказа вам обоим по ${fmt(r.bonus)} сум бонусов.` });
  return out;
}
export const adLink = (base, ad) => base + (ad.to ? '/?to=' + ad.to : '');

/* ---------- an advertisement to everybody, sent by the butcher from the panel ---------- */
export const audience = () => sql`SELECT id, lang, registered FROM qv_users WHERE NOT bot_blocked AND NOT blocked AND NOT COALESCE(forgotten, false)
  AND COALESCE((notif->>'ads')::boolean, true) ORDER BY last_seen DESC NULLS LAST LIMIT 900`;
const lastAd = async () => ((await sql`SELECT value FROM qv_settings WHERE key = 'ad_last'`)[0] || {}).value || null;

export async function adsState(base) {
  const [s, products, users, last] = [await getSettings(), await getProducts(), await audience(), await lastAd()];
  return { list: adsNow(s, products).map((a) => ({ id: a.id, name: a.name, photo: `/img/bot/${a.id}-uz.jpg?v=${V}`, text: a.uz })), audience: users.length, last, today: !!(last && last.day === localNow().ymd) };
}

export const adSentToday = async () => { const last = await lastAd(); return !!(last && last.day === localNow().ymd); };

// me = only to the butcher himself, to look at it. To customers: one a day, and never to those who said no.
export async function sendAd(id, base, { me = 0, extra = '' } = {}) {
  const ad = adsNow(await getSettings(), await getProducts()).find((a) => a.id === id); if (!ad) return { error: 'Bu taklif hozir yoqilmagan' };
  const more = line(extra, 200);
  const send = (u) => {
    const ru = u.lang === 'ru';
    return sendBanner(Number(u.id), ad.id, u.lang, (ru ? ad.ru : ad.uz) + (more ? '\n\n' + esc(more) : ''),
      { inline_keyboard: [[orderBtn(ru, adLink(base, ad))], [{ text: ru ? '🔕 Не присылать рекламу' : '🔕 Reklama yubormang', callback_data: 'na' }]] }, base);
  };
  if (me) { await send({ id: me, lang: 'uz' }); return { sent: 1, me: true }; }
  return broadcast(ad.id, send);
}

// One advertisement a day, whoever made it: takes the day, then sends to everybody who agrees.
export async function broadcast(id, send) {
  const day = localNow().ymd;
  const mine = await sql`INSERT INTO qv_settings (key, value) VALUES ('ad_last', ${JSON.stringify({ day, id, sent: 0 })}::jsonb)
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value WHERE qv_settings.value->>'day' IS DISTINCT FROM ${day} RETURNING key`;
  if (!mine.length) return { error: 'Bugun reklama yuborilgan. Mijozlar bezor bo‘lmasligi uchun kuniga bittadan' };
  const users = await audience(); let sent = 0;
  for (let i = 0; i < users.length; i += 25) {
    const t0 = Date.now();
    await Promise.all(users.slice(i, i + 25).map((u) => send(u).then(() => { sent++; }, async (e) => { if (gone(e)) await sql`UPDATE qv_users SET bot_blocked = true WHERE id = ${u.id}`; })));
    const rest = 1100 - (Date.now() - t0); if (i + 25 < users.length && rest > 0) await new Promise((r) => setTimeout(r, rest));
  }
  await sql`UPDATE qv_settings SET value = jsonb_set(value, '{sent}', to_jsonb(${sent}::int)) WHERE key = 'ad_last' AND value->>'day' = ${day}`;
  return { sent };
}
