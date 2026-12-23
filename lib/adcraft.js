// The butcher's own advertisement, made right in the chat:
// /reklama → a picture, a video or words → a look at it (with a button and a promo code) → everybody.
// The draft is one row in qv_settings. Sending obeys the same rules as the banners: once a day, never to those who said no.
import { sql } from './db.js';
import { tg, tgSafe, uploadPhoto, ADMIN_IDS } from './tg.js';
import { broadcast, audience, orderBtn, adSentToday } from './ads.js';
import { localNow } from './logic.js';
import { note } from './guard.js';
import { esc } from './esc.js';

const WAIT = 30 * 60 * 1000, KEEP = 48 * 3600 * 1000; // waiting for the content / waiting for the decision
const key = (id) => 'ad_draft_' + id;
const load = async (id) => ((await sql`SELECT value FROM qv_settings WHERE key = ${key(id)}`)[0] || {}).value || null;
const save = (id, d) => sql`INSERT INTO qv_settings (key, value) VALUES (${key(id)}, ${JSON.stringify(d)}::jsonb) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`;
const drop = (id) => sql`DELETE FROM qv_settings WHERE key = ${key(id)}`;
const say = (chat_id, text, extra = {}) => tgSafe('sendMessage', { chat_id, text, parse_mode: 'HTML', ...extra });

export const livePromos = () => sql`SELECT code, kind, value FROM qv_promos WHERE active AND (until IS NULL OR until >= ${localNow().ymd}::date)
  AND (total_limit = 0 OR used < total_limit) ORDER BY created_at DESC LIMIT 6`;
const off = (p) => (p.kind === 'sum' ? `−${Number(p.value)} so‘m` : `−${Number(p.value)}%`);

// The buttons under the advertisement. Somebody not registered yet is invited to register.
function keyboard(d, user, base) {
  const ru = user.lang === 'ru';
  const text = !user.registered ? (ru ? '📝 Регистрация' : '📝 Ro‘yxatdan o‘tish')
    : d.promo ? (ru ? '🏷 Заказать со скидкой' : '🏷 Chegirma bilan buyurtma') : (ru ? '🥩 Заказать' : '🥩 Buyurtma berish');
  return { inline_keyboard: [[orderBtn(ru, d.promo ? `${base}/?p=${d.promo}` : base, text)], [{ text: ru ? '🔕 Не присылать рекламу' : '🔕 Reklama yubormang', callback_data: 'na' }]] };
}

// Entities instead of parse_mode: bold, links and the rest arrive exactly as the butcher typed them
function post(chat_id, d, reply_markup) {
  if (d.kind === 'text') return tg('sendMessage', { chat_id, text: d.text, entities: d.entities, reply_markup });
  return tg(d.kind === 'video' ? 'sendVideo' : 'sendPhoto', { chat_id, [d.kind]: d.file, caption: d.text || undefined, caption_entities: d.entities, reply_markup });
}

async function control(d) {
  const promos = await livePromos(), n = (await audience()).length, cb = (text, what) => ({ text, callback_data: `rk:${d.n}:${what}` });
  const codes = promos.map((p) => cb(`${d.promo === p.code ? '✅ ' : ''}${p.code} (${off(p)})`, 'p:' + p.code));
  const rows = [];
  if (codes.length) { rows.push([cb(`${d.promo ? '' : '✅ '}Promokodsiz`, 'p:')]); for (let i = 0; i < codes.length; i += 2) rows.push(codes.slice(i, i + 2)); }
  rows.push([cb(`📤 Hammaga yuborish (${n} kishi)`, 'go')], [cb('✖️ Bekor qilish', 'x')]);
  const text = '👆 <b>Reklamangiz tayyor.</b> Yangi mijoz uni shunday ko‘radi; ro‘yxatdan o‘tganlarda tugmada buyurtma berish yoziladi. Matn hammaga shu tilda boradi.'
    + (codes.length ? '\n\nPromokod tanlasangiz, tugma uni savatga o‘zi qo‘yadi.' : '\n\nPromokod qo‘shmoqchi bo‘lsangiz, avval qassob panelida yarating.')
    + (await adSentToday() ? '\n\n⚠️ Bugun reklama yuborilgan. Buni ertaga yuborasiz.' : '');
  return { text, reply_markup: { inline_keyboard: rows } };
}

// The same advertisement made in the panel: words, one picture, a promo code. me = only to the butcher, to look at it.
export async function sendOwn({ text, photo, promo }, base, { me = 0 } = {}) {
  const words = String(text || '').trim(), code = String(promo || '');
  if (!words && !photo) return { error: 'Rasm tanlang yoki matn yozing' };
  const max = photo ? 1024 : 3500;
  if (words.length > max) return { error: `Matn juda uzun: ${max} belgidan oshmasin` };
  if (code && !(await livePromos()).some((p) => p.code === code)) return { error: 'Bu promokod endi ishlamaydi' };
  if (!me && (await adSentToday())) return { error: 'Bugun reklama yuborilgan. Mijozlar bezor bo‘lmasligi uchun kuniga bittadan' };
  const d = { kind: 'text', text: words, promo: code };
  if (photo) { // Telegram keeps the picture: it is shown to the first admin for a moment to get its id
    const up = await uploadPhoto(photo, '📣 Reklama rasmi');
    d.kind = 'photo'; d.file = up.fileId;
    await tgSafe('deleteMessage', { chat_id: ADMIN_IDS[0], message_id: up.messageId });
  }
  if (me) { await post(me, d, keyboard(d, { lang: 'uz', registered: false }, base)); return { sent: 1, me: true }; }
  return broadcast('maxsus', (u) => post(Number(u.id), d, keyboard(d, u, base)));
}

// true = the message belonged to the advertisement being made. Only ever called for the butcher.
export async function onAdMessage(m, from, base) {
  const chat = m.chat.id, typed = m.text || '';
  if (/^\/reklama(@\w+)?\s*$/.test(typed)) {
    await save(from.id, { step: 'wait', at: Date.now() });
    await say(chat, '📣 <b>Yangi reklama</b>\n\nBitta xabar yuboring:\n• rasm yoki video, tagiga matni bilan\n• yoki faqat matn\n\nYuborishdan oldin o‘zingiz ko‘rasiz. Bekor qilish: /bekor');
    return true;
  }
  const d = await load(from.id);
  if (!d) return false;
  if (typed === '/bekor') { await drop(from.id); await say(chat, 'Reklama bekor qilindi.'); return true; }
  if (d.step !== 'wait') return !!m.media_group_id && m.media_group_id === d.group; // the other pictures of an album
  if (Date.now() - d.at > WAIT) { await drop(from.id); return false; }
  const words = m.text || m.caption || '';
  // commands, weighing an order (#1001 2.15), today's meat (#bugun), contacts and places work as usual
  if (typed.startsWith('/') || /#\d{3,7}\s+[\d.,]+|#bugun/i.test(words) || m.contact || m.location) return false;
  const kind = m.photo && m.photo.length ? 'photo' : m.video ? 'video' : m.text ? 'text' : '';
  if (!kind) { await say(chat, 'Rasm, video yoki matn yuboring. Bekor qilish: /bekor'); return true; }
  if (words.length > (kind === 'text' ? 3500 : 1024)) { await say(chat, `Matn juda uzun (${words.length} belgi). ${kind === 'text' ? 3500 : 1024} belgidan oshmasin.`); return true; }
  const draft = { step: 'ready', at: Date.now(), n: m.message_id, kind, text: words, entities: (kind === 'text' ? m.entities : m.caption_entities) || undefined,
    file: kind === 'photo' ? m.photo[m.photo.length - 1].file_id : kind === 'video' ? m.video.file_id : undefined, group: m.media_group_id, promo: '' };
  // a code named in the text is chosen at once
  const named = (await livePromos()).find((p) => new RegExp(`(^|[^A-Z0-9])${p.code}($|[^A-Z0-9])`, 'i').test(words));
  if (named) draft.promo = named.code;
  const shown = await post(chat, draft, keyboard(draft, { lang: 'uz', registered: false }, base));
  draft.preview = shown && shown.message_id;
  await save(from.id, draft);
  const c = await control(draft);
  await say(chat, c.text, { reply_markup: c.reply_markup });
  return true;
}

// Taps under the draft: rk:<draft>:p:<code> | go | back | yes | x
export async function onAdCallback(q, base) {
  const m = /^rk:(\d+):(p:([A-Z0-9]{0,20})|go|back|yes|x)$/.exec(String(q.data || ''));
  const from = q.from, answer = (text, show_alert = false) => tgSafe('answerCallbackQuery', { callback_query_id: q.id, text, show_alert });
  const edit = (text, reply_markup = { inline_keyboard: [] }) => (q.message ? tgSafe('editMessageText', { chat_id: q.message.chat.id, message_id: q.message.message_id, text, parse_mode: 'HTML', reply_markup }) : null);
  if (!m) return answer();
  const d = await load(from.id);
  if (!d || d.step !== 'ready' || String(d.n) !== m[1] || Date.now() - d.at > KEEP) { await edit('Bu qoralama eskirgan. Yangisini boshlang: /reklama'); return answer('Eskirgan qoralama'); }
  const what = m[2];
  if (what === 'x') { await drop(from.id); await edit('Reklama bekor qilindi.'); return answer('Bekor qilindi'); }
  if (what.startsWith('p:')) {
    const code = m[3];
    if (code && !(await livePromos()).some((p) => p.code === code)) return answer('Bu promokod endi ishlamaydi', true);
    d.promo = code;
    await save(from.id, d);
    if (d.preview) await tgSafe('editMessageReplyMarkup', { chat_id: q.message.chat.id, message_id: d.preview, reply_markup: keyboard(d, { lang: 'uz', registered: false }, base) });
  }
  if (what === 'go') {
    const n = (await audience()).length;
    await edit(`Reklama <b>${n} ta mijozga</b> ketadi${d.promo ? `, promokod: <b>${esc(d.promo)}</b>` : ''}. Yuborilgandan keyin qaytarib bo‘lmaydi.`,
      { inline_keyboard: [[{ text: '✅ Ha, yuborilsin', callback_data: `rk:${d.n}:yes` }], [{ text: '← Orqaga', callback_data: `rk:${d.n}:back` }]] });
    return answer();
  }
  if (what === 'yes') {
    if (d.promo && !(await livePromos()).some((p) => p.code === d.promo)) return answer('Promokod endi ishlamaydi. «Orqaga»ni bosib, boshqasini tanlang', true);
    // whoever removes the draft sends it: a double tap cannot send twice
    const [mine] = await sql`DELETE FROM qv_settings WHERE key = ${key(from.id)} AND value->>'n' = ${String(d.n)} RETURNING key`;
    if (!mine) return answer('Allaqachon yuborilmoqda');
    await answer('Yuborilmoqda…');
    await edit('⏳ Yuborilmoqda…');
    const r = await broadcast('maxsus', (u) => post(Number(u.id), d, keyboard(d, u, base)));
    if (r.error) { await save(from.id, d); const c = await control(d); return edit(`❗ ${esc(r.error)}.\n\n${c.text}`, c.reply_markup); }
    await note(from.id, 'adSend', `o‘z reklamasi: ${r.sent} ta${d.promo ? ', ' + d.promo : ''}`);
    return edit(`✅ Reklama <b>${r.sent} ta mijozga</b> yuborildi.`);
  }
  const c = await control(d);
  await edit(c.text, c.reply_markup);
  return answer();
}
