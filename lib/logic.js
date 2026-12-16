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
  loyalty: { every: 5, gift_uz: 'Har 5-buyurtmada 1 kg suyak sovg‘a', gift_ru: 'Каждый 5-й заказ — 1 кг костей в подарок' },
  wedding: { osh: 0.1, shorva: 0.15, kabob: 0.25, manti: 0.12, qovurma: 0.2 },
  preorder: { enabled: false, title_uz: 'Hayitga oldindan bron', title_ru: 'Предзаказ к празднику', text_uz: '', text_ru: '' },
  trust: {
    text_uz: 'Mol go‘shti har kuni ertalab so‘yiladi. Halol so‘yim, veterinariya ko‘rigidan o‘tgan.',
    text_ru: 'Говядина забивается каждое утро. Халяль, с ветеринарным контролем.',
    certPhoto: ''
  },
  todayPost: { photo: '', text: '', date: '' },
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
  if (num(p.wholesale_kg) > 0 && num(p.wholesale_price) > 0 && kg >= num(p.wholesale_kg)) return num(p.wholesale_price);
  return num(p.price);
}

// Everything the customer pays for, calculated in one place.
export function price({ items, products, settings, mode = 'yetkazish', coords = null, offer = null, bonusBalance = 0, useBonus = false, date = new Date() }) {
  const byId = Object.fromEntries(products.map((p) => [p.id, p]));
  const list = normItems(items, products);
  const errors = [];
  const lines = list.map((it) => {
    const p = byId[it.pid];
    const unit = unitPrice(p, it.kg);
    return { ...it, name_uz: p.name_uz, name_ru: p.name_ru, is_bone: !!p.is_bone, unit, wholesale: unit !== num(p.price), sum: Math.round(unit * it.kg), out: p.stock === 'tugadi' || !(num(p.price) > 0) };
  });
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

  const anyNofat = lines.some((l) => l.nofat), anySaw = lines.some((l) => l.saw);
  const extras = (anyNofat ? num(settings.fees.nofat) : 0) + (anySaw ? num(settings.fees.saw) : 0);

  const meatKg = lines.filter((l) => !l.is_bone).reduce((a, l) => a + l.kg, 0);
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
  const bonusUsed = useBonus ? Math.max(0, Math.min(num(bonusBalance), maxBonus)) : 0;

  const total = goods + extras + fee - bonusUsed;
  return { lines, raw, eveningPercent: ev, base, floor, goods, bargain, extras, anyNofat, anySaw, meatKg, bonusBoneKg, fee, delivery, bonusUsed, total, errors };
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
  const total = goods + num(order.extras) + num(order.fee) - num(order.bonus_used);
  const deviation = order.goods > 0 ? Math.abs(goods - order.goods) / order.goods : 0;
  return { lines, goods, total, deviationPercent: Math.round(deviation * 1000) / 10 };
}

export function needsConfirmation(order, deviationPercent, settings) {
  return !order.tolerance || deviationPercent > num(settings.tolerancePercent, 10);
}

// ---------- text / voice orders ----------
const WORDS = [['yarim', 0.5], ['bir', 1], ['ikki', 2], ['uch', 3], ["to'rt", 4], ['tort', 4], ['besh', 5], ['olti', 6], ['yetti', 7], ['sakkiz', 8], ["to'qqiz", 9], ["o'n", 10], ['полтора', 1.5], ['полкило', 0.5], ['один', 1], ['одн', 1], ['два', 2], ['две', 2], ['три', 3], ['четыре', 4], ['пять', 5], ['шесть', 6], ['семь', 7], ['восемь', 8], ['девять', 9], ['десять', 10]];

function norm(s) {
  return ' ' + String(s || '').toLowerCase().replace(/[‘’ʻʼ`´]/g, "'").replace(/ё/g, 'е') + ' ';
}

function kgFrom(x) {
  const dm = x.match(/(\d+(?:[.,]\d+)?)/);
  if (dm) return parseFloat(dm[1].replace(',', '.'));
  let kg = null;
  for (const [w, n] of WORDS) if (n >= 1 && x.includes(' ' + w)) { kg = n; break; }
  if (kg != null && /yarim|с половиной/.test(x)) kg += 0.5;
  if (kg == null && /yarim|полкило|пол кило/.test(x)) kg = 0.5;
  return kg;
}

// "2 kilo son yog'siz, 1 kilo suyak arralab" -> items
export function parseOrderText(text, products) {
  const parts = String(text || '').split(/[,;\n]| va | и /i).map((s) => s.trim()).filter(Boolean);
  const aliases = {
    son: /\bson\b|окорок|бедр|сон/, boyin: /bo'?yin|boyin|ше[яиюй]|бўйин/, suyak: /suyak|кост|суяк/
  };
  const whole = norm(text);
  const mode = /olib ket|o'zim|ozim|rastadan|самовывоз|заберу|сам забер/.test(whole) ? 'olib' : (/yetkaz|uyga|olib kel|доставк|привез/.test(whole) ? 'yetkazish' : null);
  const items = [];
  let carryKg = null;
  for (const raw of parts) {
    const x = norm(raw);
    let p = null;
    for (const pr of products) {
      const re = aliases[pr.id];
      if ((re && re.test(x)) || x.includes(' ' + norm(pr.name_uz).trim()) || x.includes(' ' + norm(pr.name_ru).trim())) { p = pr; break; }
    }
    const kg = kgFrom(x);
    if (!p) { if (kg != null) carryKg = kg; continue; }
    const cuts = p.cuts && p.cuts.length ? p.cuts : ['butun'];
    let cut = /qiyma|qiyima|фарш/.test(x) ? 'qiyma' : /steyk|стейк/.test(x) ? 'steyk' : /butun|куском|целик/.test(x) ? 'butun' : /arra|распил|пил/.test(x) ? 'arra' : /kubik|kub|куб/.test(x) ? 'kubik' : cuts[0];
    if (!cuts.includes(cut)) cut = cuts[0];
    items.push({
      pid: p.id,
      kg: Math.min(100, Math.max(0.5, kg != null ? kg : carryKg != null ? carryKg : 1)),
      cut,
      nofat: !p.is_bone && /yog'? ?siz|yogsiz|без жира|нежирн/.test(x),
      saw: !!p.is_bone && (/arra|распил|пил/.test(x) || cut === 'arra')
    });
    carryKg = null;
  }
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
