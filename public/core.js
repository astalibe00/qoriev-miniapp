// State, words and arithmetic shared by the screens (screens.js) and the actions (app.js).
import { TABS, isTab } from './nav.js?v=20261225a';

export const TG = window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initData ? window.Telegram.WebApp : null;
export const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const store = {
  get(k, d) { try { const v = localStorage.getItem('qv1-' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('qv1-' + k, JSON.stringify(v)); } catch (e) {} }
};
export const haptic = (type = 'light') => { try { if (!TG || !TG.HapticFeedback) return; if (['success', 'error', 'warning'].includes(type)) TG.HapticFeedback.notificationOccurred(type); else if (type === 'select') TG.HapticFeedback.selectionChanged(); else TG.HapticFeedback.impactOccurred(type); } catch (e) {} };

const savedCart = store.get('cart', []);
export const S = {
  ready: false, fatal: '', settings: null, products: [], user: null, orders: [], subs: [], waits: [], share: { enabled: false }, isAdmin: false, payments: false, bot: '',
  lang: store.get('lang', 'uz'), screen: 'bosh', params: {}, hist: [],
  cart: Array.isArray(savedCart) ? savedCart : [], cat: 'all', q: '', tab: 'faol', added: '',
  d: { pid: '', kg: 1, cut: 'butun', nofat: false, edit: -1 }, // the product being chosen
  pad: { mode: 'kg', v: '', row: -1 }, // typing kilos or money
  co: { mode: 'yetkazish', addr: store.get('addr', null), slot: 'tez', date: '', pay: 'naqd', tolerance: true, useBonus: false, comment: '', offer: null, groupCode: '', promo: store.get('promo', '') },
  quote: null, quoteKey: '', typing: false, pending: null, offer: '',
  sheet: null, win: null, toast: '',
  voice: { state: '', live: '', err: '', text: '', result: null },
  group: null, groupBusy: false, wedding: { dish: 'osh', guests: 100, pid: '', date: '' }, day: 5, shareN: 1, placing: false,
  form: { name: '', phone: '', promo: '' }, place: null,
  reviews: { by: {}, last: [] }, rev: {}, // everybody's ratings; texts of one product, loaded when it is opened
  cook: { id: 'osh', n: 6 }, home: '', // the recipe's people; can the shop's icon be put on the phone's screen
};
export { TABS, isTab };

// ordering by voice is put aside for now (the owner's decision, 2026-12-22): true brings the microphones back
export const VOICE = false;

/* ---------- words and numbers ---------- */
export const NB = '\u00a0';
export const t = (uz, ru) => (S.lang === 'ru' && ru != null ? ru : uz);
export const fmt = (n) => (n == null || isNaN(n) ? '—' : String(Math.round(Number(n))).replace(/\B(?=(\d{3})+(?!\d))/g, NB));
export const som = (n) => fmt(n) + NB + t('so‘m', 'сум');
export const num = (n) => String(Math.round(Number(n) * 1000) / 1000).replace('.', ',');
export const kgT = (n) => num(n) + NB + t('kg', 'кг');
export const low = (s) => String(s || '').toLowerCase();
export const real = (v) => (v && !/^\s*\[.*\]\s*$/.test(String(v)) ? String(v) : '');
// the design has no emoji: the butcher's lines come with them for the bot
export const noEmoji = (s) => String(s || '').replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '').replace(/\s+([.,!?])/g, '$1').replace(/\s{2,}/g, ' ').trim();
const MON = { uz: ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'], ru: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'] };
const day = (x) => (S.lang === 'ru' ? `${x.getUTCDate()} ${MON.ru[x.getUTCMonth()]}` : `${x.getUTCDate()}-${MON.uz[x.getUTCMonth()]}`);
export const dateT = (d) => day(new Date(new Date(d).getTime() + 5 * 3600e3));
export const ymdT = (s) => (/^\d{4}-\d{2}-\d{2}/.test(s || '') ? day(new Date(s.slice(0, 10) + 'T00:00:00Z')) : String(s || ''));
export const hhmm = (ms) => new Date(Number(ms) + 5 * 3600e3).toISOString().slice(11, 16);
export const weekdays = () => (S.lang === 'ru' ? ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'] : ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba']);
export const clock = (sec) => { const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60; return (h ? h + ':' : '') + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0'); };

/* ---------- shop time (Tashkent) ---------- */
const hm = (s) => { const [h, m] = String(s || '0:0').split(':').map(Number); return h * 60 + (m || 0); };
export function now() { const x = new Date(Date.now() + 300 * 60000); return { day: x.getUTCDay(), min: x.getUTCHours() * 60 + x.getUTCMinutes(), sec: x.getUTCSeconds(), ymd: x.toISOString().slice(0, 10) }; }
export const plusDays = (n) => new Date(Date.now() + 5 * 3600e3 + n * 86400e3).toISOString().slice(0, 10);
export function evening() {
  const e = S.settings.evening; if (!e || !e.enabled || !Number(e.percent)) return null;
  const n = now(), on = n.min >= hm(e.from) && n.min < hm(e.to);
  return { on, percent: e.percent, from: e.from, to: e.to, left: on ? (hm(e.to) - n.min) * 60 - n.sec : 0 };
}
export function isOpenNow() { const h = S.settings.hours, n = now(); return !h || ((h.days || []).includes(n.day) && n.min >= hm(h.open) && n.min < hm(h.close)); }
// Hours of the day: for today only while there is time to bring the meat (an hour before the end, while the stall works),
// for a day booked ahead all of them. The server refuses an hour that has passed as well (slotPassed in lib/logic.js).
const HOURS = () => [['erta', t('Ertalab', 'Утром'), S.settings.hours.open, '12:00'], ['tush', t('Tushlikka', 'К обеду'), '12:00', '14:00'], ['kech', t('Kechki ovqatga', 'К ужину'), '17:00', '19:00']];
const worksToday = () => { const h = S.settings.hours, n = now(); return (h.days || []).includes(n.day) && n.min < hm(h.close); };
export const slots = () => [
  ['tez', isOpenNow() ? t('Imkon qadar tez', 'Как можно скорее') : t('Ertalab, ochilishi bilan', 'Утром, к открытию'), isOpenNow() ? t('Odatda 45–60 daqiqa', 'Обычно 45–60 минут') : t(`Rasta ${S.settings.hours.open} da ochiladi`, `Открываемся в ${S.settings.hours.open}`)],
  ...HOURS().slice(1).filter((x) => worksToday() && now().min <= hm(x[3]) - 60).map(([id, l, a, b]) => [id, l, `${a}–${b}`])];
export const dayParts = () => { const h = S.settings.hours; return HOURS().filter((x) => hm(x[2]) < hm(x[3]) && hm(x[2]) < hm(h.close) && hm(x[3]) > hm(h.open)).map(([id, l, a, b]) => [id, l, `${a}–${b}`]); };
// what is chosen now; an hour that has passed meanwhile turns into the first one offered
export const slotNow = () => { const list = S.co.date ? dayParts() : slots(); return list.find((x) => x[0] === S.co.slot) || list[0] || ['', '', '']; };
export const slotText = () => { const x = slotNow(); return x[0] === 'tez' || !x[0] ? x[1] : `${x[1]} (${x[2]})`; };

// days that can be chosen: the server books up to 30 days ahead (lib/orders.js)
export const dayLimit = () => [plusDays(1), plusDays(30)];
export const dayName = (ymd) => (ymd === plusDays(1) ? t('Ertaga', 'Завтра') : weekdays()[new Date(ymd + 'T00:00:00Z').getUTCDay()]);
export const monthName = (ym) => { const n = Number(ym.slice(5, 7)) - 1, R = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'], u = MON.uz[n]; return `${S.lang === 'ru' ? R[n] : u[0].toUpperCase() + u.slice(1)} ${ym.slice(0, 4)}`; };

/* ---------- products ---------- */
export const P = (pid) => S.products.find((p) => p.id === pid);
export const pname = (p) => (p ? t(p.name_uz, p.name_ru) : '');
export const CUTS = { kubik: ['Kubik', 'Кубиками'], qiyma: ['Qiyma', 'Фарш'], steyk: ['Steyk', 'Стейк'], butun: ['Butun', 'Куском'], arra: ['Arralangan', 'Распил'] };
export const cutName = (c) => { const x = CUTS[c] || ['', '']; return t(x[0], x[1]); };
export const isSaw = (i) => !!i.saw || i.cut === 'arra';
export const isOut = (p) => !p || p.stock === 'tugadi' || !(p.price > 0) || (p.left != null && p.left < 0.5);
export const unitPrice = (p, kg) => (p.wholesale_kg > 0 && p.wholesale_price > 0 && kg >= p.wholesale_kg ? Math.min(p.price, p.wholesale_price) : p.price);
export const offPct = (p) => (p && p.old > p.price ? Math.max(1, Math.round((1 - p.price / p.old) * 100)) : 0); // a discount: price is already the lower one, old is the usual
export const defaultCut = (p) => { const c = p.cuts && p.cuts.length ? p.cuts : ['butun']; return c.includes('butun') ? 'butun' : c[0]; };
// the way this customer had this meat cut last time: kept on the phone, else taken from the last order
export const likeCut = (pid, cut) => { if (CUTS[cut]) store.set('cuts', { ...store.get('cuts', {}), [pid]: cut }); };
export function myCut(p, free) {
  const has = (c) => c && (p.cuts || []).includes(c) && !(free && c === 'arra'), old = () => { for (const o of S.orders) for (const i of o.items) if (i.pid === p.id && !i.gift && has(i.cut)) return i.cut; return ''; };
  const c = store.get('cuts', {})[p.id]; return has(c) ? c : old() || defaultCut(p);
}
// what a weekly reminder is made of: the chosen order, the cart, or simply the last order
export function weekItems() {
  if (S.screen === 'haftalik' && S.params.items) return { items: S.params.items, from: '' };
  if (S.cart.length) return { items: S.cart, from: 'cart' };
  const o = S.orders.find((x) => x.status !== 'cancelled' && x.items.some((i) => !i.gift && P(i.pid)));
  return o ? { items: o.items.filter((i) => !i.gift && P(i.pid)).map(({ pid, kg, cut, nofat, saw }) => ({ pid, kg, cut, nofat, saw })), from: 'last' } : { items: [], from: '' };
}
export const photoUrl = (id) => '/api/photo?id=' + encodeURIComponent(id);
// A butcher's cut chart with the bought part filled in, for products that have neither a photo nor a drawing.
const COW = {
  bosh: 'M34 30L45 31L47 48L38 60L24 72L15 72L11 66L14 58L24 42Z', boyin: 'M45 31L60 26L67 29L68 66L52 64L38 60L47 48Z', kurak: 'M67 29L96 26L97 69L68 66Z', qovurga: 'M96 26L128 27L128 71L97 69Z', bel: 'M128 27L158 28L159 69L128 71Z',
  son: 'M158 28L178 28L190 35L195 48L195 66L190 82L178 90L166 88L159 69Z', tosh: 'M68 66L97 69L97 88L82 91L70 86L60 76L52 64Z', qorin: 'M97 69L128 71L159 69L166 88L148 90L97 88Z', oldoyoq: 'M70 86L82 91L86 91L85 121L75 121L74 100Z', orqaoyoq: 'M166 88L178 90L187 86L186 121L177 121L174 100Z'
};
const WORDS = [[/son|окорок|bud|round/i, ['son']], [/bo.?yin|boyin|шея|шей/i, ['boyin']], [/qovurg|рёбр|ребр|rib/i, ['qovurga']], [/suyak|кост|bone/i, ['oldoyoq', 'orqaoyoq']], [/lahm|file|филе|вырез|bel\b|поясн/i, ['bel']], [/to.?sh|грудин/i, ['tosh']], [/kurak|лопат/i, ['kurak']], [/qorin|пашин/i, ['qorin']], [/bosh|til|голов|язык/i, ['bosh']]];
const partsOf = (p) => { const w = p ? `${p.id} ${p.name_uz || ''} ${p.name_ru || ''}` : '', hit = WORDS.find(([re]) => re.test(w)); return hit ? hit[1] : []; };
const cows = {};
function cow(parts) {
  const k = parts.join();
  return cows[k] || (cows[k] = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="4 -29 202 202"><g stroke="#111" stroke-width="1.6" stroke-linejoin="round">${Object.entries(COW).map(([n, d]) => `<path d="${d}" fill="${parts.includes(n) ? '#111' : '#fff'}"/>`).join('')}</g><path d="M36 30C33 26 33 22 36 19M43 31C45 27 48 25 51 25M45 33L55 35L48 39M191 38C201 44 203 56 200 70" fill="none" stroke="#111" stroke-width="1.6" stroke-linecap="round"/></svg>`));
}
const DRAWN = ['son', 'boyin', 'suyak'], CUT_IMG = ['kubik', 'qiyma', 'steyk'];
export function pic(p, cut) {
  if (p && !p.is_bone && CUT_IMG.includes(cut)) return `/img/${cut}.webp`;
  if (p && p.photo) return photoUrl(p.photo);
  if (p && DRAWN.includes(p.id)) return `/img/${p.id}.webp`;
  return p && p.is_bone ? '/img/suyak.webp' : cow(partsOf(p));
}
export const bundlePic = (b) => { const n = { osh: 'kubik', shorva: 'shorva', kabob: 'kabob' }[b.id]; if (n) return `/img/${n}.webp`; const i = b.items[0] || {}; return pic(P(i.pid), i.cut); };
export const itemSub = (i) => [cutName(i.cut), i.nofat ? t('yog‘siz', 'без жира') : '', i.saw && i.cut !== 'arra' ? t('arralab', 'распил') : ''].filter(Boolean).join(' · ');
export const itemLine = (i) => { const p = P(i.pid); return `${pname(p) || t(i.name_uz, i.name_ru) || i.pid}, ${kgT(i.kg)}, ${low(itemSub(i).replace(/ · /g, ', '))}`; };
export const bundleSum = (b) => estimate(b.items.filter((i) => P(i.pid)), true).sum;

/* ---------- money: the server decides (lib/logic.js), this keeps the screen from waiting for it ---------- */
const r100 = (n) => Math.round(n / 100) * 100;
export function estimate(items, plain) {
  const lines = items.map((i) => { const p = P(i.pid), unit = p ? unitPrice(p, i.kg) : 0; return { ...i, unit, sum: Math.round(unit * i.kg), wholesale: !!p && unit !== p.price }; });
  const raw = lines.reduce((a, l) => a + l.sum, 0), ev = plain ? null : evening(), base = ev && ev.on ? r100(raw * (1 - ev.percent / 100)) : raw;
  const meat = lines.filter((l) => P(l.pid) && !P(l.pid).is_bone), f = S.settings.fees;
  const nofat = meat.some((l) => l.nofat) ? Number(f.nofat) : 0, saw = lines.some((l) => P(l.pid) && P(l.pid).is_bone && isSaw(l)) ? Number(f.saw) : 0;
  return { lines, raw, base, nofat, saw, extras: nofat + saw, sum: base + nofat + saw, giftKg: giftBone(meat.reduce((a, l) => a + Number(l.kg), 0)) };
}
export const giftBone = (kg) => { const r = (S.settings.bonus || []).slice().sort((a, b) => b.overKg - a.overKg).find((x) => kg > x.overKg); return r ? Number(r.boneKg) : 0; };
// favourites: a kind of meat cut the way this customer likes it
export const favs = () => ((S.user && S.user.favs) || []).filter((f) => P(f.pid));
export const favAt = (d) => favs().findIndex((f) => f.pid === d.pid && f.cut === d.cut && !!f.nofat === !!d.nofat);
// meat of a recipe: the named product, or the nearest one the shop has, in steps of the scale
export function cookMeat(r, n) {
  return r.meat.map(([pid, per, cut]) => {
    const bone = pid === 'suyak', like = S.products.filter((x) => !!x.is_bone === bone), p = [P(pid), ...like].find((x) => x && !isOut(x)) || P(pid) || like[0];
    return p && { pid: p.id, kg: Math.min(100, Math.max(.5, Math.round(per * n * 2) / 2)), cut: (p.cuts || []).includes(cut) ? cut : defaultCut(p), nofat: false, saw: cut === 'arra' && bone };
  }).filter(Boolean);
}
export const checkoutItems = () => (S.co.groupCode && S.group && S.group.code === S.co.groupCode ? S.group.merged : S.cart);
export const itemsKey = (items) => JSON.stringify(items.map((i) => [i.pid, i.kg, i.cut, !!i.nofat, !!i.saw]));
// the server's answer, only while it is about what is in the cart now
export const quoteNow = () => (S.quote && S.quoteKey === itemsKey(checkoutItems()) ? S.quote : null);
// what waits for the customer's own word stands first
export const activeOrders = () => S.orders.filter((o) => o.status === 'active').sort((a, b) => !!b.confirm_needed - !!a.confirm_needed);
export const orderOf = (id) => S.orders.find((o) => o.id === Number(id));
// "+998 90 123 45 67"; `short` leaves the country's code out where there is little room
export const telT = (v, short) => { const m = /^\+?998(\d{2})(\d{3})(\d{2})(\d{2})$/.exec(String(v || '').replace(/[^\d+]/g, '')); return m ? `${short ? '' : '+998 '}${m.slice(1).join(' ')}` : String(v || ''); };
export const phoneOf = () => S.co.phone || (S.user && S.user.phone) || '';
export const weddingKg = () => { const w = S.wedding, per = Number((S.settings.wedding || {})[w.dish]) || 0.1; return Math.max(1, Math.round(per * w.guests * 2) / 2); };

// typed kilos or money -> what the scale will weigh (0,5 kg steps)
export function padState() {
  const { mode, v, row } = S.pad, it = row >= 0 ? S.cart[row] : S.d, p = it && P(it.pid), raw = Number(v || 0), out = { p, kg: 0, sum: 0, err: '', ok: false };
  if (!p || !raw) return out;
  const kg = mode === 'kg' ? Math.round(raw * 2) / 2 : Math.round(raw / unitPrice(p, Math.max(0.5, raw / p.price)) * 2) / 2;
  if (kg < 0.5) out.err = mode === 'kg' ? t('Kamida 0,5 kg', 'Минимум 0,5 кг') : t(`Kamida ${som(p.price / 2)}`, `Минимум ${som(p.price / 2)}`);
  else if (kg > 100) out.err = t('Ilovadan 100 kg gacha', 'В приложении до 100 кг');
  else if (p.left != null && kg > p.left + 1e-9) out.err = t(`Bugun ${kgT(p.left)} qoldi`, `Сегодня осталось ${kgT(p.left)}`);
  else Object.assign(out, { kg, ok: true, sum: Math.round(unitPrice(p, kg) * kg) });
  return out;
}

/* ---------- order words ---------- */
export const stageNames = (o) => (o.mode === 'olib'
  ? [t('Yuborildi', 'Отправлен'), t('Qassob tasdiqladi', 'Подтверждён'), t('Tortildi', 'Взвешено'), t('Tayyor', 'Готово'), t('Olib ketildi', 'Получено')]
  : [t('Yuborildi', 'Отправлен'), t('Qassob tasdiqladi', 'Подтверждён'), t('Tortildi', 'Взвешено'), t('Yo‘lda', 'В пути'), t('Yetkazildi', 'Доставлено')]);
export const stageNotes = (o) => [t('Qassob javobini kutyapmiz', 'Ждём ответа мясника'), t('Go‘shtni tayyorlayapti', 'Готовит мясо'), o.photo ? t('Tarozi rasmi pastda', 'Фото весов ниже') : t('Aniq vazn va summa ma’lum', 'Точный вес и сумма известны'), o.mode === 'olib' ? t('Rastada kutyapmiz', 'Ждём на рынке') : t('Go‘sht sizga kelyapti', 'Мясо едет к вам'), t('Yoqimli ishtaha!', 'Приятного аппетита!')];
export const statusWord = (o) => (o.status === 'cancelled' ? t('Bekor qilindi', 'Отменён') : o.confirm_needed ? t('Tasdiqlang', 'Подтвердите') : stageNames(o)[o.status === 'done' ? 4 : Math.min(o.stage, 4)]);
// the time the butcher promised when he took the order; `late` once it has passed
export const etaOf = (o) => { const at = o.status === 'active' && o.stage < 4 && !o.confirm_needed && o.times && Number(o.times.eta); return at ? { at: hhmm(at), late: Date.now() > at } : null; };
export const orderSum = (o) => o.final_total || o.total;
export const dueOf = (o) => Math.max(0, orderSum(o) - (o.deposit_paid || 0));
