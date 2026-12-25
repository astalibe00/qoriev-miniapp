// Pure business rules. No database, no network: easy to test and reuse.

export const TZ_OFFSET_MIN = 5 * 60; // Asia/Tashkent, UTC+5, no daylight saving

export const DEFAULT_SETTINGS = {
  shop: {
    name: "Qoriev's",
    slogan_uz: 'Xalq ishonchida',
    slogan_ru: 'Народное доверие',
    bazaar: '[BOZOR NOMI]',
    stall: '[RASTA RAQAMI]',
    phone: '',
    username: '',
    lat: 41.311081,
    lng: 69.240562
  },
  hours: { open: '07:00', close: '19:00', days: [1, 2, 3, 4, 5, 6, 0] },
  fees: { nofat: 10000, saw: 5000 },
  delivery: {
    enabled: true,
    tiers: [
      { upto: 3, fee: 10000 },
      { upto: 10, fee: 20000 },
      { upto: 25, fee: 35000 }
    ],
    roadFactor: 1.3,
    minOrder: 100000,
    freeFrom: 0
  },
  bargain: { enabled: true, floorPercent: 5 },
  evening: { enabled: true, from: '17:00', to: '19:00', percent: 5 },
  bonus: [
    { overKg: 8, boneKg: 0.5 },
    { overKg: 15, boneKg: 1 }
  ],
  tolerancePercent: 10,
  referral: { enabled: true, bonus: 10000, maxUsePercent: 20, minGoods: 100000 },
  // every `everyKg` of meat bought (finished orders) earns `giftKg` of `giftPid` free on the next order
  loyalty: { enabled: true, everyKg: 20, giftKg: 1, giftPid: 'suyak' },
  // big orders for a future date (weddings) need a prepayment when card payments are connected
  deposit: { enabled: true, percent: 30, minTotal: 1500000, refundDays: 2 },
  // Hayit: neighbours book shares of one bull
  share: { enabled: false, id: 'hayit', title_uz: 'Qurbon hayiti: buqa hissasi', title_ru: 'Курбан-хайит: доля быка', date: '', shares: 7, price: 0, note_uz: '', note_ru: '' },
  // update messages to all customers after a new version (lib/changelog.js); progress is kept here
  announce: { enabled: true },
  // one message about a forgotten cart, and the day's result to the butcher (lib/jobs.js)
  cartNudge: { enabled: true, hours: 1 },
  report: { enabled: true, time: '20:00' },
  staleHours: 24,
  noShowBlock: 3,
  bargainPerDay: 12,
  wedding: { osh: 0.1, shorva: 0.15, kabob: 0.25, manti: 0.12, qovurma: 0.2 },
  preorder: { enabled: false, title_uz: 'Hayitga oldindan bron', title_ru: 'Предзаказ к празднику', text_uz: '', text_ru: '' },
  trust: {
    text_uz: 'Mol go‘shti har kuni ertalab so‘yiladi. Halol so‘yim, veterinariya ko‘rigidan o‘tgan.',
    text_ru: 'Говядина забивается каждое утро. Халяль, с ветеринарным контролем.',
    certPhoto: ''
  },
  todayPost: { photo: '', text: '', date: '', video: '', poster: '' },
  bundles: [
    { id: 'osh', name_uz: 'Osh uchun', name_ru: 'Для плова', items: [{ pid: 'son', kg: 2, cut: 'kubik', nofat: true }] },
    { id: 'shorva', name_uz: 'Sho‘rva uchun', name_ru: 'Для шурпы', items: [{ pid: 'boyin', kg: 1.5, cut: 'butun', nofat: false }, { pid: 'suyak', kg: 1, cut: 'butun', saw: true }] },
    { id: 'kabob', name_uz: 'Kabob uchun', name_ru: 'Для шашлыка', items: [{ pid: 'son', kg: 3, cut: 'kubik', nofat: true }] }
  ],
  legal: {
    offer_uz: '',
    offer_ru: '',
    privacy_uz: '',
    privacy_ru: ''
  }
};

export const DEFAULT_PRODUCTS = [
  { id: 'son', group_id: 'gosht', name_uz: 'Son', name_ru: 'Окорок', desc_uz: 'Osh, kabob, qovurma uchun', desc_ru: 'Для плова, шашлыка, жаркого', price: 108000, stock: 'bor', wholesale_kg: 5, wholesale_price: 104000, is_bone: false, sort: 1, cuts: ['kubik', 'qiyma', 'steyk', 'butun'] },
  { id: 'boyin', group_id: 'gosht', name_uz: 'Bo‘yin', name_ru: 'Шея', desc_uz: 'Sho‘rva va dimlama uchun', desc_ru: 'Для шурпы и димламы', price: 98000, stock: 'bor', wholesale_kg: 5, wholesale_price: 95000, is_bone: false, sort: 2, cuts: ['kubik', 'qiyma', 'butun'] },
  { id: 'suyak', group_id: 'suyak', name_uz: 'Suyak', name_ru: 'Кости', desc_uz: 'Sho‘rva va xolodets uchun', desc_ru: 'Для бульона и холодца', price: 30000, stock: 'bor', wholesale_kg: 0, wholesale_price: 0, is_bone: true, sort: 3, cuts: ['butun', 'arra'] }
];

export const CUTS = {
  kubik: ['Kubik', 'Кубиками'],
  qiyma: ['Qiyma', 'Фарш'],
  steyk: ['Steyk', 'Стейк'],
  butun: ['Butun', 'Куском'],
  arra: ['Arralangan', 'Распил']
};

export const r1000 = (n) => Math.round(n / 1000) * 1000;
export const r100 = (n) => Math.round(n / 100) * 100;
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);

const BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const plain = (v) => {
  if (Array.isArray(v)) return v.map(plain);
  if (!v || typeof v !== 'object') return v;
  const o = {};
  for (const k of Object.keys(v)) if (!BAD_KEYS.has(k)) o[k] = plain(v[k]);
  return o;
};
const clamp = (v, lo, hi, d) => Math.min(hi, Math.max(lo, num(v, d)));

// Guards against typos in the butcher panel (e.g. 50% bargain floor) that would silently give meat away.
export function safeSettings(s) {
  s.fees.nofat = clamp(s.fees.nofat, 0, 200000, 10000);
  s.fees.saw = clamp(s.fees.saw, 0, 200000, 5000);
  s.bargain.floorPercent = clamp(s.bargain.floorPercent, 0, 20, 5);
  s.evening.percent = clamp(s.evening.percent, 0, 50, 5);
  s.referral.bonus = clamp(s.referral.bonus, 0, 100000, 10000);
  s.referral.maxUsePercent = clamp(s.referral.maxUsePercent, 0, 50, 20);
  s.referral.minGoods = clamp(s.referral.minGoods, 0, 10000000, 100000);
  s.tolerancePercent = clamp(s.tolerancePercent, 0, 50, 10);
  s.loyalty.everyKg = clamp(s.loyalty.everyKg, 1, 1000, 20);
  s.loyalty.giftKg = clamp(s.loyalty.giftKg, 0, 5, 1);
  s.deposit.percent = clamp(s.deposit.percent, 0, 100, 30);
  s.deposit.minTotal = clamp(s.deposit.minTotal, 0, 100000000, 1500000);
  s.deposit.refundDays = clamp(s.deposit.refundDays, 0, 60, 2);
  s.share.shares = clamp(s.share.shares, 1, 50, 7);
  s.share.price = clamp(s.share.price, 0, 100000000, 0);
  s.share.id = String(s.share.id || 'hayit').replace(/[^\w-]/g, '').slice(0, 30) || 'hayit';
  s.cartNudge.hours = clamp(s.cartNudge.hours, 0.5, 12, 1);
  if (!/^\d{2}:\d{2}$/.test(String(s.report.time))) s.report.time = '20:00';
  s.staleHours = clamp(s.staleHours, 6, 240, 24);
  s.noShowBlock = clamp(s.noShowBlock, 0, 20, 3);
  s.bargainPerDay = clamp(s.bargainPerDay, 0, 50, 12);
  s.delivery.minOrder = clamp(s.delivery.minOrder, 0, 10000000, 100000);
  s.delivery.tiers = (Array.isArray(s.delivery.tiers) ? s.delivery.tiers : []).slice(0, 10)
    .map((t) => ({ upto: clamp(t && t.upto, 0, 500, 0), fee: clamp(t && t.fee, 0, 1000000, 0) })).filter((t) => t.upto > 0);
  s.bonus = (Array.isArray(s.bonus) ? s.bonus : []).slice(0, 5)
    .map((r) => ({ overKg: clamp(r && r.overKg, 0, 1000, 8), boneKg: clamp(r && r.boneKg, 0, 5, 0) }));
  return s;
}

export function mergeSettings(saved) {
  const out = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
  if (!saved || typeof saved !== 'object') return out;
  saved = plain(saved);
  for (const k of Object.keys(saved)) {
    const v = saved[k];
    if (v && typeof v === 'object' && !Array.isArray(v) && out[k] && typeof out[k] === 'object' && !Array.isArray(out[k])) out[k] = Object.assign(out[k], v);
    else out[k] = v;
  }
  return out;
}

// ---------- time (Tashkent) ----------
export function localNow(date = new Date()) {
  const d = new Date(date.getTime() + TZ_OFFSET_MIN * 60000);
  return { day: d.getUTCDay(), minutes: d.getUTCHours() * 60 + d.getUTCMinutes(), ymd: d.toISOString().slice(0, 10), date: d };
}
const hm = (s) => { const [h, m] = String(s || '0:0').split(':').map(Number); return (h || 0) * 60 + (m || 0); };

export function isOpen(settings, date = new Date()) {
  const n = localNow(date), h = settings.hours || {};
  return (h.days || []).includes(n.day) && n.minutes >= hm(h.open) && n.minutes < hm(h.close);
}

export function nextOpening(settings, date = new Date()) {
  const h = settings.hours || {};
  for (let i = 0; i < 8; i++) {
    const d = new Date(date.getTime() + i * 86400000);
    const n = localNow(d);
    if (!(h.days || []).includes(n.day)) continue;
    if (i === 0 && n.minutes >= hm(h.close)) continue;
    return { ymd: n.ymd, time: h.open, today: i === 0 };
  }
  return null;
}

// nothing left for today, the same rule as in the app (public/core.js)
export const isOut = (p) => !p || p.stock === 'tugadi' || !(Number(p.price) > 0) || (p.left != null && p.left < 0.5);

// "Tushlikka (12:00–14:00)" chosen at three o'clock: the app does not offer it, an old copy of the app still may
export function slotPassed(slot, minutes) {
  const m = /(\d{1,2}):(\d{2})\s*[–-]\s*(\d{1,2}):(\d{2})/.exec(String(slot || ''));
  return !!m && minutes >= Number(m[3]) * 60 + Number(m[4]);
}

// Minutes the butcher can promise when he takes an order. None for another day or for hours the customer chose himself.
export function etaChoices(o, date = new Date()) {
  if (o.status !== 'active' || o.stage !== 0 || (o.scheduled && o.scheduled > localNow(date).ymd) || /\d:\d\d/.test(o.slot || '')) return [];
  return o.mode === 'olib' ? [15, 30, 45] : [30, 45, 60];
}

export function eveningActive(settings, date = new Date()) {
  const e = settings.evening || {};
  if (!e.enabled || !num(e.percent)) return false;
  const n = localNow(date);
  return n.minutes >= hm(e.from) && n.minutes < hm(e.to);
}

// ---------- distance & delivery ----------
export function haversineKm(a, b) {
  const R = 6371, toR = (x) => (x * Math.PI) / 180;
  const dLat = toR(b.lat - a.lat), dLng = toR(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toR(a.lat)) * Math.cos(toR(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function deliveryFee(settings, coords, goods) {
  const d = settings.delivery || {};
  if (!d.enabled) return { ok: false, reason: 'delivery_off' };
  if (!coords || !Number.isFinite(Number(coords.lat)) || !Number.isFinite(Number(coords.lng))) return { ok: false, reason: 'no_location' };
  const shop = settings.shop || {};
  const km = haversineKm({ lat: num(shop.lat), lng: num(shop.lng) }, { lat: num(coords.lat), lng: num(coords.lng) }) * num(d.roadFactor, 1.3);
  const tiers = (d.tiers || []).slice().sort((x, y) => x.upto - y.upto);
  const tier = tiers.find((t) => km <= num(t.upto));
  if (!tier) return { ok: false, reason: 'too_far', km };
  const free = num(d.freeFrom) > 0 && goods >= num(d.freeFrom);
  return { ok: true, km: Math.round(km * 10) / 10, fee: free ? 0 : num(tier.fee), free };
}

// ---------- pricing ----------
export function normItems(items, products) {
  const byId = Object.fromEntries(products.map((p) => [p.id, p]));
  const out = [];
  for (const it of Array.isArray(items) ? items.slice(0, 20) : []) {
    const p = byId[it && it.pid];
    if (!p || p.active === false) continue;
    const kg = Math.round(Math.min(200, Math.max(0.5, num(it.kg, 1))) * 2) / 2;
    const cuts = p.cuts && p.cuts.length ? p.cuts : ['butun'];
    const cut = cuts.includes(it.cut) ? it.cut : cuts[0];
    out.push({ pid: p.id, kg, cut, nofat: !p.is_bone && !!it.nofat, saw: !!p.is_bone && (!!it.saw || cut === 'arra') });
  }
  return out;
}

export function unitPrice(p, kg) {
  if (num(p.wholesale_kg) > 0 && num(p.wholesale_price) > 0 && kg >= num(p.wholesale_kg)) return Math.min(num(p.price), num(p.wholesale_price));
  return num(p.price);
}

// A discount on one product: a lower price up to and including a day ('' = until the butcher takes it off).
export const onSale = (p, today = localNow().ymd) => num(p.sale_price) > 0 && num(p.sale_price) < num(p.price) && (!p.sale_until || String(p.sale_until) >= today);
// The product as the customer buys it: `price` is what he pays, `old` is the usual one. Everything else (cart, haggling,
// bot, bundles) works with `price` and needs to know nothing about discounts.
export function retail(p, today = localNow().ymd) {
  const { sale_price, sale_until, ...r } = p;
  if (onSale(p, today)) Object.assign(r, { price: num(sale_price), old: num(p.price), sale_until: sale_until || '' });
  if (!(num(r.wholesale_price) > 0 && num(r.wholesale_price) < num(r.price))) Object.assign(r, { wholesale_kg: 0, wholesale_price: 0 });
  return r;
}

// Discount of a promo code. Unless the butcher allowed both, it does not add up with a haggled price:
// the customer gets the better of the two.
export function promoSum(promo, base, goods) {
  if (!promo || base <= 0) return 0;
  const from = promo.stack ? goods : base;
  let d = promo.kind === 'sum' ? num(promo.value) : r100((from * num(promo.value)) / 100);
  if (num(promo.max) > 0) d = Math.min(d, num(promo.max));
  d = Math.min(d, from);
  return Math.max(0, promo.stack ? d : d - (base - goods));
}

// Everything the customer pays for, calculated in one place.
export function price({ items, products, settings, mode = 'yetkazish', coords = null, offer = null, bonusBalance = 0, useBonus = false, date = new Date(), gift = null, checkStock = true, promo = null }) {
  const byId = Object.fromEntries(products.map((p) => [p.id, p]));
  const list = normItems(items, products);
  const errors = [];
  // kg asked per product (several cuts of one product share the same stock)
  const need = {};
  for (const it of list) need[it.pid] = (need[it.pid] || 0) + it.kg;
  const g = gift && byId[gift.pid] && num(gift.kg) > 0 ? { pid: gift.pid, kg: num(gift.kg) } : null;
  if (g) need[g.pid] = (need[g.pid] || 0) + g.kg;
  const short = (p) => checkStock && p.left != null && num(p.left) + 1e-9 < need[p.id];
  const lines = list.map((it) => {
    const p = byId[it.pid];
    const unit = unitPrice(p, it.kg);
    return { ...it, name_uz: p.name_uz, name_ru: p.name_ru, is_bone: !!p.is_bone, unit, wholesale: unit !== num(p.price), sum: Math.round(unit * it.kg),
      out: p.stock === 'tugadi' || !(num(p.price) > 0) || short(p), left: p.left != null ? num(p.left) : null };
  });
  if (g && lines.length) {
    const p = byId[g.pid];
    lines.push({ pid: g.pid, kg: g.kg, cut: (p.cuts || ['butun'])[0], nofat: false, saw: false, name_uz: p.name_uz, name_ru: p.name_ru, is_bone: !!p.is_bone,
      unit: 0, wholesale: false, sum: 0, gift: true, out: short(p) || p.stock === 'tugadi', left: p.left != null ? num(p.left) : null });
  }
  if (!lines.length) errors.push('empty');
  if (lines.some((l) => l.out)) errors.push('out_of_stock');
  const raw = lines.reduce((a, l) => a + l.sum, 0);
  const ev = eveningActive(settings, date) ? num(settings.evening.percent) : 0;
  const base = r100(raw * (1 - ev / 100));

  // bargaining: an offer at or above the floor is accepted, below it the floor is the counter-offer
  const b = settings.bargain || {};
  const floor = r1000(base * (1 - num(b.floorPercent) / 100));
  let goods = base, bargain = null;
  if (b.enabled && offer != null && num(offer) > 0 && base > 0) {
    const o = r1000(num(offer));
    if (o >= base) bargain = { status: 'full', offer: o, agreed: base };
    else if (o >= floor) { goods = o; bargain = { status: 'accepted', offer: o, agreed: o }; }
    else bargain = { status: 'counter', offer: o, counter: Math.max(floor, r1000((base + floor) / 2)), agreed: base };
  }

  const anyNofat = lines.some((l) => l.nofat && !l.gift), anySaw = lines.some((l) => l.saw && !l.gift);
  const extras = (anyNofat ? num(settings.fees.nofat) : 0) + (anySaw ? num(settings.fees.saw) : 0);

  const meatKg = lines.filter((l) => !l.is_bone && !l.gift).reduce((a, l) => a + l.kg, 0);
  const rule = (settings.bonus || []).slice().sort((x, y) => y.overKg - x.overKg).find((r) => meatKg > num(r.overKg));
  const bonusBoneKg = rule ? num(rule.boneKg) : 0;

  let fee = 0, delivery = null;
  if (mode === 'yetkazish') {
    delivery = deliveryFee(settings, coords, goods);
    if (delivery.ok) fee = delivery.fee;
    else errors.push(delivery.reason);
    if (goods < num(settings.delivery.minOrder)) errors.push('min_order');
  }

  const ref = settings.referral || {};
  const maxBonus = Math.floor((goods * num(ref.maxUsePercent, 20)) / 100 / 100) * 100;
  const promoOk = promo && base >= num(promo.min), promoOff = promoOk ? promoSum(promo, base, goods) : 0;
  const bonusUsed = useBonus ? Math.max(0, Math.min(num(bonusBalance), maxBonus, goods - promoOff)) : 0;

  const total = goods + extras + fee - bonusUsed - promoOff;
  return { lines, raw, eveningPercent: ev, base, floor, goods, bargain, extras, anyNofat, anySaw, meatKg, bonusBoneKg, fee, delivery, bonusUsed, promoSum: promoOff, total, errors };
}

// After weighing: same unit prices, same agreed discount, real kilograms.
export function finalAfterWeighing(order, actualKgs) {
  const lines = order.items.map((l, i) => {
    const kg = Math.max(0, num(actualKgs[i], l.kg));
    return { ...l, actualKg: Math.round(kg * 1000) / 1000, actualSum: Math.round(l.unit * kg) };
  });
  const rawActual = lines.reduce((a, l) => a + l.actualSum, 0);
  const ratio = order.raw > 0 ? order.goods / order.raw : 1;
  const goods = r100(rawActual * ratio);
  // the promo code keeps its rules, but follows the real weight
  const promo = order.promo ? { ...order.promo, sum: promoSum(order.promo, order.raw > 0 ? r100((rawActual * order.base) / order.raw) : goods, goods) } : null;
  const total = Math.max(0, goods + num(order.extras) + num(order.fee) - num(order.bonus_used) - (promo ? promo.sum : 0));
  const deviation = order.goods > 0 ? Math.abs(goods - order.goods) / order.goods : 0;
  return { lines, goods, total, promo, deviationPercent: Math.round(deviation * 1000) / 10 };
}

export function needsConfirmation(order, deviationPercent, settings) {
  return !order.tolerance || deviationPercent > num(settings.tolerancePercent, 10);
}

// ---------- text / voice orders ----------
const WORDS = [['yarim', 0.5], ['bir', 1], ['ikki', 2], ['uch', 3], ["to'rt", 4], ['tort', 4], ['besh', 5], ['olti', 6], ['yetti', 7], ['sakkiz', 8], ["to'qqiz", 9], ["o'n", 10], ['полтора', 1.5], ['полкило', 0.5], ['один', 1], ['одн', 1], ['два', 2], ['две', 2], ['три', 3], ['четыре', 4], ['пять', 5], ['шесть', 6], ['семь', 7], ['восемь', 8], ['девять', 9], ['десять', 10]];

function norm(s) {
  return ' ' + String(s || '').toLowerCase().replace(/[‘’ʻʼ`´]/g, "'").replace(/ё/g, 'е') + ' ';
}

const TENS = [['yigirma', 20], ["o'ttiz", 30], ['ottiz', 30], ['qirq', 40], ['ellik', 50], ["o'n", 10], ['двадцать', 20], ['тридцать', 30], ['сорок', 40], ['пятьдесят', 50], ['десять', 10]];
const CYR = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'x', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sh', ъ: "'", ь: '', ы: 'i', э: 'e', ю: 'yu', я: 'ya', ў: "o'", қ: 'q', ғ: "g'", ҳ: 'h' };
// "икки кило сон" -> "ikki kilo son": Uzbek written in Cyrillic is matched by the Latin rules
const latin = (s) => s.replace(/[а-яёўқғҳ]/g, (c) => CYR[c] ?? c);

const UNIT = '(?:kg|kilo|кг|кило)', GRAM = '(?:gramm|gram|gr|грамм|гр|г)(?![\\wа-я])', NUM = '(\\d+(?:[.,]\\d+)?)';
const KG = new RegExp(`${NUM}\\s*(yarim|с половиной)?\\s*${UNIT}[a-zа-я]*(?:\\s*${NUM}\\s*${GRAM})?`);
const GR = new RegExp(`${NUM}\\s*${GRAM}`), SAYS_KG = new RegExp(' ' + UNIT);
const dec = (v) => parseFloat(String(v).replace(',', '.'));
// numbers that are not kilos: an hour, an order number, a phone
const notKilos = (x) => x.replace(/ soat \d+([:.]\d+)?/g, ' ').replace(/ (в|к) \d+ ?час[а-я]*/g, ' ').replace(/\d{1,2}:\d{2}/g, ' ').replace(/#\d+/g, ' ').replace(/\+?\d{7,}/g, ' ');

function kgFrom(text) {
  const x = notKilos(text);
  // a number standing at its unit wins over any other number in the phrase
  const k = KG.exec(x);
  if (k) return Math.round((dec(k[1]) + (k[2] ? 0.5 : 0) + (k[3] ? dec(k[3]) / 1000 : 0)) * 1000) / 1000;
  const g = GR.exec(x);
  if (g) { const v = dec(g[1]); return v >= 50 ? Math.round(v) / 1000 : v; }
  const words = kgWords(x);
  if (words != null && SAYS_KG.test(x)) return words;
  const n = new RegExp(NUM + '(?![\\wа-я])').exec(x);
  return n ? dec(n[1]) : words;
}
function kgWords(x) {
  let kg = null;
  let tens = 0;
  for (const [w, n] of TENS) if (x.includes(' ' + w)) { tens = n; break; }
  for (const [w, n] of WORDS) if (n >= 1 && n < 10 && x.includes(' ' + w)) { kg = n; break; }
  if (tens) kg = tens + (kg && kg < 10 ? kg : 0);
  if (kg != null && /yarim|с половиной/.test(x)) kg += 0.5;
  if (kg == null && /yarim|полкило|пол кило/.test(x)) kg = 0.5;
  return kg;
}

const cutFrom = (x) => (/qiyma|qiyima|фарш|maydala/.test(x) ? 'qiyma' : /steyk|стейк/.test(x) ? 'steyk' : /butun|куском|целик|bo'lak/.test(x) ? 'butun' : /arra|распил|пил/.test(x) ? 'arra' : /kubik|kub|куб|to'g'ra|mayda/.test(x) ? 'kubik' : '');
const isNofat = (x) => /yog'? ?siz|yogsiz|без жира|нежирн/.test(x);
const isSaw = (x) => /arra|распил|пил/.test(x);

// "2 kilo son yog'siz, 1 kilo suyak arralab" -> items
export function parseOrderText(text, products) {
  // a comma inside a number ("1,5 kilo") does not separate anything
  const parts = String(text || '').replace(/ (?:va|ва|и) (yarim|ярим)/gi, ' $1').split(/(?<!\d),|,(?!\d)|[;\n]| va | ва | и /i).map((s) => s.trim()).filter(Boolean);
  const aliases = {
    son: /\bson\b|окорок|бедр|сон/, boyin: /bo'?yin|boyin|ше[яиюй]|бўйин/, suyak: /suyak|кост|суяк|mo'?l?ak|ilik/
  };
  const whole = norm(text) + norm(latin(String(text || '').toLowerCase()));
  const mode = /olib ket|o'zim|ozim|rastadan|самовывоз|заберу|сам забер/.test(whole) ? 'olib' : (/yetkaz|uyga|olib kel|доставк|привез/.test(whole) ? 'yetkazish' : null);
  const found = []; // { p, kg, cut, nofat, saw }: only what was said
  let next = {}; // said before any product was named
  for (const raw of parts) {
    const x = norm(raw) + norm(latin(raw.toLowerCase()));
    let p = null;
    for (const pr of products) {
      const re = aliases[pr.id];
      if ((re && re.test(x)) || x.includes(' ' + norm(pr.name_uz).trim()) || x.includes(' ' + norm(pr.name_ru).trim())) { p = pr; break; }
    }
    const kg = kgFrom(x), cut = cutFrom(x), nofat = isNofat(x), saw = isSaw(x);
    if (p) {
      found.push({ p, kg: kg != null ? kg : next.kg, cut: cut || next.cut || '', nofat: nofat || !!next.nofat, saw: saw || !!next.saw });
      next = {};
      continue;
    }
    // "…, yog'siz" or "…, 2 kilo": belongs to the last product it suits; before the first one, it waits for it.
    // A number without its unit counts only when it stands alone: "12-uy" is an address.
    const amount = kg != null && (KG.test(x) || GR.test(x) || SAYS_KG.test(x) || /^\d+(?:[.,]\d+)?$/.test(raw)) ? kg : null;
    const last = (ok) => [...found].reverse().find(ok);
    if (amount != null) { const f = last(() => true); if (f && f.kg == null) f.kg = amount; else next.kg = amount; }
    if (cut) { const f = last((i) => (i.p.cuts || []).includes(cut)); if (!f) next.cut = cut; else if (!f.cut) f.cut = cut; }
    if (nofat) { const f = last((i) => !i.p.is_bone); if (f) f.nofat = true; else next.nofat = true; }
    if (saw) { const f = last((i) => i.p.is_bone); if (f) f.saw = true; else next.saw = true; }
  }
  const items = found.map(({ p, kg, cut, nofat, saw }) => {
    const cuts = p.cuts && p.cuts.length ? p.cuts : ['butun'], c = cuts.includes(cut) ? cut : cuts[0];
    // in half kilos, as the shop sells: the answer then names the same amount the cart will show
    return { pid: p.id, kg: Math.min(200, Math.max(0.5, Math.round((kg != null ? kg : 1) * 2) / 2)), cut: c, nofat: !p.is_bone && nofat, saw: !!p.is_bone && (saw || c === 'arra') };
  });
  return { items, mode };
}

// compact cart <-> string for links: "son-2-kubik-f.suyak-1-arra"
export function encodeCart(items) {
  return items.map((i) => [i.pid, String(i.kg).replace('.', '_'), i.cut, i.nofat ? 'f' : '', i.saw ? 's' : ''].join('-')).join('.');
}
export function decodeCart(s) {
  return String(s || '').split('.').filter(Boolean).slice(0, 20).map((p) => {
    const [pid, kg, cut, a, b] = p.split('-');
    return { pid, kg: num(String(kg || '1').replace('_', '.'), 1), cut, nofat: a === 'f' || b === 'f', saw: a === 's' || b === 's' };
  });
}

export function weddingKg(settings, dish, guests) {
  const per = num((settings.wedding || {})[dish], 0.1);
  return Math.max(1, Math.round(per * Math.max(1, num(guests)) * 2) / 2);
}
