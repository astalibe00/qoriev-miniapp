// Bazaar haggling that feels like a real butcher, not a calculator.
//
// How the butcher thinks:
//  1. Personal limit. Each negotiation gets its own lowest price ("my"), inside the shop-wide floor.
//     He gives more room for a big order, a regular customer, the last hour before closing and
//     plenty of meat on the counter; less when the meat is almost gone.
//  2. Shrinking steps. He moves towards the customer in smaller and smaller steps
//     (about half of the gap, then a third, then his last word), never in one jump.
//  3. Meeting halfway. When the customer's price is already above his limit he meets in the middle
//     of the two prices, and accepts small gaps ("mayli, siz uchun").
//  4. Round numbers. He says 205 000, not 204 317.
//  5. Mood. A very low offer gets a joke and a tiny step; after his last word he repeats it kindly.
//  6. Words. Replies are picked from many phrasings that fit the moment (big order, evening,
//     regular customer, little meat left), sometimes with the customer's name.
// Everything is seeded by customer, day, cart and round: asking again gives the same answer,
// so refreshing the app cannot be used to fish for a better price.

const ceilTo = (x, step) => Math.ceil(x / step) * step;
const floorTo = (x, step) => Math.floor(x / step) * step;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function stepFor(base) { return base >= 1000000 ? 10000 : base >= 300000 ? 5000 : 1000; }

// small deterministic random numbers (mulberry32)
export function rng(seedText) {
  let h = 1779033703 ^ seedText.length;
  for (let i = 0; i < seedText.length; i++) { h = Math.imul(h ^ seedText.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// The butcher's own lowest price for this customer and cart.
export function personalFloor(base, floorPercent, c = {}, rand = Math.random) {
  const shopFloor = Math.ceil(base * (1 - floorPercent / 100));
  let k = 0.55 + 0.25 * Math.min(1, (c.meatKg || 0) / 10) + 0.15 * Math.min(1, (c.doneOrders || 0) / 5);
  if (c.minutesToClose != null && c.minutesToClose <= 60) k += 0.15;
  if (c.plenty) k += 0.1;
  if (c.scarce) k -= 0.2;
  k = clamp(k + (rand() - 0.5) * 0.1, 0.35, 1);
  return Math.min(base, Math.max(ceilTo(shopFloor, stepFor(base)), ceilTo(base * (1 - (floorPercent / 100) * k), stepFor(base))));
}

const P = {
  accept: {
    uz: ['Bo‘pti, {n}kelishdik! 🤝 {p} so‘m.', 'Mayli, siz uchun {p}. Baraka toping!', 'Qo‘l berdik — {p} so‘m. Eng yaxshi bo‘lagini tanlab beraman.', 'Xo‘p, {n}{p}. Xaridingiz muborak bo‘lsin!'],
    ru: ['Ладно, {n}договорились! 🤝 {p} сум.', 'Хорошо, для вас {p}. Носите на здоровье!', 'По рукам — {p} сум. Выберу кусок получше.', 'Идёт, {n}{p}. Приятного аппетита!']
  },
  // the customer took his price: he just shakes hands (no second "mayli")
  deal: {
    uz: ['Bo‘pti, {n}kelishdik! 🤝', 'Qo‘l berdik! 🤝 Eng yaxshi bo‘lagini tanlab beraman.', 'Xaridingiz muborak bo‘lsin! 🤝'],
    ru: ['Отлично, {n}договорились! 🤝', 'По рукам! 🤝 Выберу кусок получше.', 'Носите на здоровье! 🤝']
  },
  counter: {
    uz: ['Hm… {p} bo‘lsa beraman. Go‘shti a’lo, o‘zingiz ko‘rasiz.', '{p} qilaylik — undan pasti qiyin.', 'Ozgina qo‘shing: {p}, keyin kelishamiz.', '{n}{p} desangiz, roziman.', 'Men ham bozordan olaman-ku… {p}.'],
    ru: ['Хм… за {p} отдам. Мясо отличное, сами увидите.', 'Давайте {p} — ниже уже тяжело.', 'Добавьте немного: {p}, и договоримся.', '{n}за {p} — согласен.', 'Я ведь тоже на базаре покупаю… {p}.']
  },
  big: { uz: ['Ko‘p olayapsiz, hurmat uchun {p}.', 'Katta xarid — {p} qilaman.'], ru: ['Берёте много — из уважения {p}.', 'Большая покупка — сделаю {p}.'] },
  evening: { uz: ['Kech kirib qoldi, mayli — {p}.', 'Yopilishga oz qoldi, {p} bo‘lsin.'], ru: ['Уже вечер, ладно — {p}.', 'Скоро закрываемся, пусть будет {p}.'] },
  loyal: { uz: ['Doimiy mijozimsiz-ku, {p} bo‘lsin.', 'Sizga — {p}. Eski tanishmiz-ku!'], ru: ['Вы же постоянный клиент — пусть будет {p}.', 'Вам — {p}. Свои же люди!'] },
  scarce: { uz: ['Bugun oz qoldi — {p}.', 'Oxirgi bo‘laklari qoldi, {p} bo‘lsin.'], ru: ['Сегодня мало осталось — {p}.', 'Последние куски остались, пусть будет {p}.'] },
  lowball: {
    uz: ['Voy, bu narxga hatto suyak ham bermaydi 😄 {p} — jiddiy gaplashaylik.', 'Hazillashyapsizmi? 😊 {p} bo‘lsa, gaplashamiz.', 'Unaqa narx bozorda yo‘q-ku. {p}.'],
    ru: ['Ой, за такие деньги даже кости не отдам 😄 {p} — давайте серьёзно.', 'Шутите? 😊 За {p} поговорим.', 'Таких цен на базаре нет. {p}.']
  },
  final: {
    uz: ['Oxirgi narx — {p}. Bundan tushsam, o‘zimga zarar.', 'Vallohi, {p} dan pastga tushmayman.', '{p} — oxirgisi. Olasizmi?'],
    ru: ['Последняя цена — {p}. Ниже — себе в убыток.', 'Честное слово, ниже {p} не могу.', '{p} — последняя. Берёте?']
  },
  again: { uz: ['Aytdim-ku, {p} — oxirgisi 🙂', 'Yo‘q, {n}{p} dan pasti bo‘lmaydi.', '{p} — so‘zim bitta.'], ru: ['Я же сказал, {p} — последняя 🙂', 'Нет, {n}ниже {p} не будет.', '{p} — моё слово одно.'] },
  full: { uz: ['Tarozida {p} — ortiqcha kerak emas 🙂'], ru: ['На весах {p} — лишнего не надо 🙂'] },
  limit: { uz: ['Bugun yetarlicha savdolashdik 😄 Narx — tarozidagidek. Ertaga yana kelasiz!'], ru: ['На сегодня наторговались 😄 Цена — как на весах. Приходите завтра!'] }
};

const fmtP = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
// never the same sentence twice in one conversation: `used` remembers what he already said
function say(kind, price, c, rand, used = []) {
  const len = P[kind].uz.length;
  let i = Math.floor(rand() * 1000);
  for (let k = 0; k < len; k++) { if (!used.includes(kind + ((i + k) % len))) { i = (i + k) % len; break; } }
  used.push(kind + (i % len));
  const n = c.name && rand() < 0.5 ? c.name : '';
  const fill = (t, lang) => t.replace('{p}', fmtP(price)).replace('{n}', n ? n + ', ' : '').replace(/^./, (x) => x.toUpperCase());
  const set = P[kind];
  const uz = set.uz[i % set.uz.length], ru = set.ru[i % set.ru.length];
  return { uz: fill(uz, 'uz'), ru: fill(ru, 'ru') };
}

// Flavour of a counter-offer: what a butcher would mention right now
function flavour(c, rand) {
  const opts = [];
  if (c.scarce) opts.push('scarce');
  if ((c.meatKg || 0) >= 8) opts.push('big');
  if (c.minutesToClose != null && c.minutesToClose <= 60) opts.push('evening');
  if ((c.doneOrders || 0) >= 3) opts.push('loyal');
  if (c.scarce) return 'scarce';
  return opts.length && rand() < 0.6 ? opts[Math.floor(rand() * opts.length)] : 'counter';
}

/**
 * One turn of haggling.
 * @param {object} a
 *   base        today's price of the meat in the cart (after evening discount)
 *   floorPercent shop-wide maximum discount
 *   offer       the customer's price (number), or null with kind 'soft' ("arzonroq bo'lmaydimi?")
 *   kind        'offer' | 'soft' | 'accept'
 *   state       previous state for the same customer/cart/day, or null
 *   c           context: meatKg, doneOrders, minutesToClose, plenty, scarce, name
 *   seed        text that makes the butcher's choices repeatable (customer|day|cart)
 */
export function haggleTurn({ base, floorPercent, offer, kind = 'offer', state = null, c = {}, seed = '' }) {
  const step = stepFor(base);
  const st = state && state.base === base ? { ...state, log: [...(state.log || [])] } : null;
  const s = st || { base, ask: base, my: personalFloor(base, floorPercent, c, rng(seed + '|floor')), round: 0, final: false, agreed: null, log: [], used: [] };
  s.used = [...(s.used || [])];
  const rand = rng(`${seed}|${s.round}|${kind}|${offer}`);
  const shopFloor = Math.ceil(base * (1 - floorPercent / 100));

  // what the customer actually put on the table
  let o;
  if (kind === 'accept') o = s.ask;
  else if (kind === 'soft') o = floorTo(s.ask * (1 - 0.03 - rand() * 0.02), step);
  else o = Math.round(Number(offer) || 0);
  s.log.push({ who: 'me', kind, p: o });
  if (s.log.length > 14) s.log = s.log.slice(-14);

  const reply = (status, price, words) => {
    s.round += 1;
    s.log.push({ who: 'him', status, p: price, uz: words.uz, ru: words.ru });
    if (s.log.length > 14) s.log = s.log.slice(-14);
    return { state: s, reply: { status, price, offer: o, uz: words.uz, ru: words.ru } };
  };
  const accept = (p) => { s.agreed = p; s.ask = p; s.final = true; return reply('accepted', p, say(kind === 'accept' ? 'deal' : 'accept', p, c, rand, s.used)); };

  if (o >= base) { s.agreed = null; return reply('full', base, say('full', base, c, rand, s.used)); }
  if (o >= s.ask) return accept(Math.min(o, s.ask));
  if (s.agreed && o < s.agreed) return reply('final', s.agreed, say('again', s.agreed, c, rand, s.used));

  const gap = s.ask - o;
  const room = s.ask - s.my;
  // small gaps are not worth arguing about; close to his limit he sometimes just agrees
  if (o >= s.my && (gap <= Math.max(step, base * 0.007) || (s.round >= 1 && room > 0 && gap / room < 0.3 && rand() < 0.6))) return accept(o);

  if (s.final) return reply('final', s.ask, say('again', s.ask, c, rand, s.used));

  // an offer far below even the shop floor: a joke and a token step
  if (o < shopFloor - base * (floorPercent / 100)) {
    const ask = Math.max(s.my, ceilTo(s.ask - Math.max(step, room * 0.12), step));
    s.ask = Math.min(s.ask, ask);
    return reply('counter', s.ask, say('lowball', s.ask, c, rand, s.used));
  }

  const share = [0.5, 0.38][s.round >= 1 ? 1 : 0] * (0.85 + rand() * 0.3);
  const target = o >= s.my ? o : s.my;
  let ask = ceilTo(s.ask - (s.ask - target) * share, step);
  ask = Math.max(s.my, Math.min(ask, floorTo(s.ask - 1, step)));
  if (ask <= o) return accept(o);

  // third time, or nearly at his limit: last word
  if (s.round >= 4 || ask - s.my < step * 2 || (s.round >= 2 && rand() < 0.5)) {
    s.ask = o >= s.my ? Math.max(o, ceilTo((s.ask + o) / 2, step)) : s.my;
    if (s.ask <= o) return accept(o);
    s.final = true;
    return reply('final', s.ask, say('final', s.ask, c, rand, s.used));
  }
  s.ask = ask;
  return reply('counter', ask, say(flavour(c, rand), ask, c, rand, s.used));
}

export const limitWords = () => ({ uz: P.limit.uz[0], ru: P.limit.ru[0] });

// A stable key for "the same cart": bargaining starts over when the cart changes.
export function cartKey(items) {
  return (Array.isArray(items) ? items.slice(0, 20) : []).filter((i) => i && typeof i === 'object').map((i) => [String(i.pid).slice(0, 40), Number(i.kg), String(i.cut || '').slice(0, 12), i.nofat ? 1 : 0, i.saw ? 1 : 0].join(':')).sort().join(',');
}
