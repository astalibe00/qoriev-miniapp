import test from 'node:test';
import assert from 'node:assert/strict';
import { price, finalAfterWeighing, needsConfirmation, parseOrderText, encodeCart, decodeCart, deliveryFee, isOpen, nextOpening, mergeSettings, safeSettings, DEFAULT_PRODUCTS, weddingKg, slotPassed, etaChoices, isOut } from '../lib/logic.js';

const S = mergeSettings({ evening: { enabled: false } });
const P = DEFAULT_PRODUCTS;
const near = { lat: 41.315, lng: 69.245 };
const noon = new Date('2026-12-15T07:00:00Z'); // 12:00 Tashkent

test('basic price, fat fee once, delivery tier', () => {
  const q = price({ items: [{ pid: 'son', kg: 2, cut: 'kubik', nofat: true }, { pid: 'boyin', kg: 1, cut: 'butun', nofat: true }], products: P, settings: S, coords: near, date: noon });
  assert.equal(q.raw, 2 * 108000 + 98000);
  assert.equal(q.extras, 10000);
  assert.equal(q.fee, 10000);
  assert.equal(q.total, q.goods + 10000 + 10000);
  assert.deepEqual(q.errors, []);
});

test('wholesale price from 5 kg', () => {
  const q = price({ items: [{ pid: 'son', kg: 5 }], products: P, settings: S, mode: 'olib', date: noon });
  assert.equal(q.lines[0].unit, 104000);
  assert.equal(q.lines[0].wholesale, true);
});

test('saw only for bone, fat-free never for bone', () => {
  const q = price({ items: [{ pid: 'suyak', kg: 1, nofat: true, saw: true }, { pid: 'son', kg: 1, saw: true }], products: P, settings: S, mode: 'olib', date: noon });
  assert.equal(q.lines[0].nofat, false);
  assert.equal(q.lines[0].saw, true);
  assert.equal(q.lines[1].saw, false);
  assert.equal(q.extras, 5000);
});

test('bargain: accept above floor, counter below, server floor 5%', () => {
  const base = 216000;
  const a = price({ items: [{ pid: 'son', kg: 2 }], products: P, settings: S, mode: 'olib', offer: 210000, date: noon });
  assert.equal(a.base, base);
  assert.equal(a.bargain.status, 'accepted');
  assert.equal(a.goods, 210000);
  const c = price({ items: [{ pid: 'son', kg: 2 }], products: P, settings: S, mode: 'olib', offer: 190000, date: noon });
  assert.equal(c.bargain.status, 'counter');
  assert.equal(c.bargain.counter, 211000); // halfway, never the floor itself
  assert.equal(c.goods, base);
});

test('bone bonus only for more than 8 kg of meat', () => {
  assert.equal(price({ items: [{ pid: 'son', kg: 8 }], products: P, settings: S, mode: 'olib', date: noon }).bonusBoneKg, 0);
  assert.equal(price({ items: [{ pid: 'son', kg: 8.5 }], products: P, settings: S, mode: 'olib', date: noon }).bonusBoneKg, 0.5);
  assert.equal(price({ items: [{ pid: 'son', kg: 10 }, { pid: 'boyin', kg: 6 }], products: P, settings: S, mode: 'olib', date: noon }).bonusBoneKg, 1);
  assert.equal(price({ items: [{ pid: 'son', kg: 4 }, { pid: 'suyak', kg: 6 }], products: P, settings: S, mode: 'olib', date: noon }).bonusBoneKg, 0);
});

test('delivery errors: no location, too far, min order', () => {
  assert.ok(price({ items: [{ pid: 'son', kg: 2 }], products: P, settings: S, date: noon }).errors.includes('no_location'));
  assert.ok(price({ items: [{ pid: 'son', kg: 2 }], products: P, settings: S, coords: { lat: 40.1, lng: 65.3 }, date: noon }).errors.includes('too_far'));
  assert.ok(price({ items: [{ pid: 'suyak', kg: 1 }], products: P, settings: S, coords: near, date: noon }).errors.includes('min_order'));
  assert.equal(deliveryFee(mergeSettings({ delivery: { freeFrom: 200000 } }), near, 250000).fee, 0);
});

test('evening discount applies in window', () => {
  const s = mergeSettings({ evening: { enabled: true, from: '17:00', to: '19:00', percent: 5 } });
  const q = price({ items: [{ pid: 'son', kg: 1 }], products: P, settings: s, mode: 'olib', date: new Date('2026-12-15T12:30:00Z') });
  assert.equal(q.eveningPercent, 5);
  assert.equal(q.base, 102600);
});

test('bonus balance capped at 20%', () => {
  const q = price({ items: [{ pid: 'son', kg: 1 }], products: P, settings: S, mode: 'olib', bonusBalance: 50000, useBonus: true, date: noon });
  assert.equal(q.bonusUsed, 21600);
});

test('weighing keeps agreed discount and flags large deviation', () => {
  const q = price({ items: [{ pid: 'son', kg: 2 }], products: P, settings: S, mode: 'olib', offer: 210000, date: noon });
  const order = { items: q.lines, raw: q.raw, goods: q.goods, extras: q.extras, fee: 0, bonus_used: 0, tolerance: true };
  const f = finalAfterWeighing(order, [2.1]);
  assert.equal(f.goods, Math.round((2.1 * 108000 * (210000 / 216000)) / 100) * 100);
  assert.equal(f.deviationPercent, 5);
  assert.equal(needsConfirmation(order, f.deviationPercent, S), false);
  assert.equal(needsConfirmation(order, 12, S), true);
  assert.equal(needsConfirmation({ ...order, tolerance: false }, 1, S), true);
});

test('text orders in Uzbek and Russian', () => {
  const a = parseOrderText("2 kilo son yog'siz, 1 kilo suyak arralab, uyga yetkazib bering", P);
  assert.equal(a.items.length, 2);
  assert.deepEqual(a.items[0], { pid: 'son', kg: 2, cut: 'kubik', nofat: true, saw: false });
  assert.equal(a.items[1].saw, true);
  assert.equal(a.mode, 'yetkazish');
  const b = parseOrderText('полтора кг шеи фарш', P);
  assert.equal(b.items[0].pid, 'boyin');
  assert.equal(b.items[0].kg, 1.5);
  assert.equal(b.items[0].cut, 'qiyma');
  assert.equal(parseOrderText('bir yarim kilo bo‘yin', P).items[0].kg, 1.5);
});

test('cart link round trip', () => {
  const items = [{ pid: 'son', kg: 2.5, cut: 'kubik', nofat: true, saw: false }, { pid: 'suyak', kg: 1, cut: 'arra', nofat: false, saw: true }];
  assert.deepEqual(decodeCart(encodeCart(items)), items);
  assert.ok(/^[A-Za-z0-9_.-]+$/.test(encodeCart(items)));
});

test('opening hours', () => {
  const s = mergeSettings({ hours: { open: '07:00', close: '19:00', days: [1, 2, 3, 4, 5, 6] } });
  assert.equal(isOpen(s, noon), true);
  assert.equal(isOpen(s, new Date('2026-12-15T15:00:00Z')), false);
  assert.equal(nextOpening(s, new Date('2026-12-15T15:00:00Z')).ymd, '2026-12-16');
  assert.equal(nextOpening(s, new Date('2026-12-19T15:00:00Z')).ymd, '2026-12-21');
});

test('wedding calculator', () => {
  assert.equal(weddingKg(S, 'osh', 100), 10);
  assert.equal(weddingKg(S, 'kabob', 30), 7.5);
});

test('daily stock: asking for more than is left marks the line out', () => {
  const products = DEFAULT_PRODUCTS.map((p) => (p.id === 'son' ? { ...p, left: 3 } : { ...p, left: null }));
  const q = price({ items: [{ pid: 'son', kg: 2, cut: 'kubik' }, { pid: 'son', kg: 2, cut: 'qiyma' }], products, settings: S, mode: 'olib' });
  assert.ok(q.errors.includes('out_of_stock')); // 2 + 2 kg of one product share the same 3 kg
  const ok = price({ items: [{ pid: 'son', kg: 3, cut: 'kubik' }], products, settings: S, mode: 'olib' });
  assert.deepEqual(ok.errors, []);
  const later = price({ items: [{ pid: 'son', kg: 9, cut: 'kubik' }], products, settings: S, mode: 'olib', checkStock: false });
  assert.deepEqual(later.errors, []); // orders for another day do not use today's stock
});

test('loyalty gift line is free and does not change meat price or bonus bone', () => {
  const base = price({ items: [{ pid: 'son', kg: 2, cut: 'kubik' }], products: DEFAULT_PRODUCTS, settings: S, mode: 'olib' });
  const g = price({ items: [{ pid: 'son', kg: 2, cut: 'kubik' }], products: DEFAULT_PRODUCTS, settings: S, mode: 'olib', gift: { pid: 'suyak', kg: 1 } });
  const line = g.lines.find((l) => l.gift);
  assert.equal(line.sum, 0);
  assert.equal(g.total, base.total);
  assert.equal(g.meatKg, base.meatKg);
});

test('voice: Uzbek Cyrillic, grams and compound numbers', () => {
  const r = parseOrderText('ўн беш кило сон қийма, 500 грамм бўйин', DEFAULT_PRODUCTS);
  assert.deepEqual(r.items.map((i) => [i.pid, i.kg, i.cut]), [['son', 15, 'qiyma'], ['boyin', 0.5, 'kubik']]);
});

test('settings guard: risky values are clamped', () => {
  const s = safeSettings(mergeSettings({ bargain: { floorPercent: 80 }, deposit: { percent: 300 }, share: { id: 'hayit 2027!!' } }));
  assert.equal(s.bargain.floorPercent, 20);
  assert.equal(s.deposit.percent, 100);
  assert.equal(s.share.id, 'hayit2027');
});

test('text orders: the phrases people (and the bot itself) really write', () => {
  const say = (t) => parseOrderText(t, DEFAULT_PRODUCTS).items.map((i) => [i.pid, i.kg, i.cut, i.nofat || i.saw].join(' '));
  const cases = {
    // the bot's own examples
    '1,5 kilo bo‘yin va 1 kilo suyak arralab': ['boyin 1.5 kubik false', 'suyak 1 arra true'],
    '1,5 кг шеи и 1 кг костей с распилом': ['boyin 1.5 kubik false', 'suyak 1 arra true'],
    '2 kilo son, yog‘siz': ['son 2 kubik true'],
    '2 kilo son, kubik, yog‘siz': ['son 2 kubik true'],
    '2 кг окорока кубиками без жира': ['son 2 kubik true'],
    // numbers
    'ertaga soat 5 da 2 kilo son': ['son 2 kubik false'],
    'soat 17:30 da ikki kilo son': ['son 2 kubik false'],
    '1 kg 500 gramm son': ['son 1.5 kubik false'],
    '2 va yarim kilo son': ['son 2.5 kubik false'],
    'bir yarim kilo son': ['son 1.5 kubik false'],
    '2кг сон': ['son 2 kubik false'],
    '700 gramm son': ['son 0.5 kubik false'], // sold in half kilos
    'son 2,5': ['son 2.5 kubik false'],
    'son 2 kg,suyak 1 kg': ['son 2 kubik false', 'suyak 1 butun false'],
    'son, 3 kilo': ['son 3 kubik false'],
    '3 kilo, son': ['son 3 kubik false'],
    '2 kilo son, Chilonzor 12-uy': ['son 2 kubik false'],
    'son, Chilonzor 12-uy, tel 998901234567': ['son 1 kubik false'],
    // words said after a comma find the product they suit
    '2 kilo son va 1 kilo suyak, yog‘siz': ['son 2 kubik true', 'suyak 1 butun false'],
    '2 kilo son va 1 kilo suyak, arralab': ['son 2 kubik false', 'suyak 1 arra true'],
    'yog‘siz, qiyma, 2 kilo son': ['son 2 qiyma true'],
    '2 kilo son qiyma, 1 kilo bo‘yin butun': ['son 2 qiyma false', 'boyin 1 butun false'],
    'qachon yetkazasiz': []
  };
  for (const [t, want] of Object.entries(cases)) assert.deepEqual(say(t), want, t);
});

test('an hour that has passed is recognised, whatever language it is written in', () => {
  assert.equal(slotPassed('Tushlikka (12:00–14:00)', 15 * 60 + 30), true);
  assert.equal(slotPassed('К обеду (12:00–14:00)', 14 * 60), true);
  assert.equal(slotPassed('Kechki ovqatga (17:00–19:00)', 15 * 60 + 30), false);
  assert.equal(slotPassed('Imkon qadar tez', 23 * 60), false);
  assert.equal(slotPassed(undefined, 0), false);
});

test('minutes are promised only for an order wanted as soon as possible', () => {
  const o = { status: 'active', stage: 0, mode: 'yetkazish', slot: 'Imkon qadar tez', scheduled: null };
  assert.deepEqual(etaChoices(o, noon), [30, 45, 60]);
  assert.deepEqual(etaChoices({ ...o, mode: 'olib' }, noon), [15, 30, 45]);
  assert.deepEqual(etaChoices({ ...o, scheduled: '2026-12-15' }, noon).length, 3);
  for (const x of [{ scheduled: '2026-12-16' }, { slot: 'Tushlikka (12:00–14:00)' }, { stage: 1 }, { status: 'cancelled' }]) assert.deepEqual(etaChoices({ ...o, ...x }, noon), []);
});

test('out of stock: marked by hand, without a price, or less than half a kilo left', () => {
  assert.equal(isOut({ price: 1, stock: 'bor', left: null }), false);
  for (const p of [undefined, { price: 1, stock: 'tugadi' }, { price: 0, stock: 'bor' }, { price: 1, stock: 'bor', left: 0.4 }]) assert.equal(isOut(p), true);
});
