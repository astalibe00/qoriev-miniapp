import test from 'node:test';
import assert from 'node:assert/strict';
import { haggleTurn, personalFloor, stepFor, rng, cartKey } from '../lib/haggle.js';

const play = (base, moves, c = {}, seed = 's') => {
  let st = null; const out = [];
  for (const m of moves) {
    const r = haggleTurn({ base, floorPercent: 5, offer: typeof m === 'number' ? m : null, kind: typeof m === 'number' ? 'offer' : m, state: st, c, seed });
    st = r.state; out.push(r.reply);
    if (r.reply.status === 'accepted') break;
  }
  return { st, out };
};

test('never below the shop floor, never asks more than before, round numbers', () => {
  for (let k = 0; k < 400; k++) {
    const r = rng('t' + k);
    const base = Math.round((100000 + r() * 3000000) / 1000) * 1000;
    const shopFloor = Math.ceil(base * 0.95);
    const moves = Array.from({ length: 6 }, () => (r() < 0.25 ? 'soft' : Math.round(base * (0.7 + r() * 0.3))));
    const { st, out } = play(base, moves, { meatKg: r() * 15, doneOrders: Math.floor(r() * 8), minutesToClose: r() < 0.3 ? 30 : 300, plenty: r() < 0.3, scarce: r() < 0.2 }, 'seed' + k);
    assert.ok(st.my >= shopFloor && st.my <= base);
    let prev = base;
    for (const x of out) {
      assert.ok(x.price >= shopFloor && x.price <= base, `price ${x.price} out of range for ${base}`);
      if (x.status === 'counter' || x.status === 'final') { assert.ok(x.price <= prev); prev = x.price; assert.equal(x.price % stepFor(base), 0, `${x.price} not round`); }
      if (x.status === 'accepted') assert.ok(x.price >= st.my);
    }
  }
});

test('the butcher gives his last word within a few turns and keeps it', () => {
  const { out } = play(216000, [200000, 201000, 202000, 203000, 203000, 203000], { meatKg: 2 });
  const firstFinal = out.findIndex((x) => x.status === 'final');
  assert.ok(firstFinal >= 0 && firstFinal <= 3, JSON.stringify(out.map((x) => x.status)));
  for (const x of out.slice(firstFinal)) assert.equal(x.price, out[firstFinal].price);
});

test('accepting his price closes the deal at that price; small gaps are accepted', () => {
  const a = play(216000, [200000, 'accept']);
  assert.equal(a.out[1].status, 'accepted');
  assert.equal(a.st.agreed, a.out[0].price);
  const b = play(216000, [215000]);
  assert.equal(b.out[0].status, 'accepted');
  assert.equal(b.st.agreed, 215000);
});

test('more room for a big regular evening order than for a newcomer with little meat left', () => {
  const big = personalFloor(1000000, 5, { meatKg: 12, doneOrders: 6, minutesToClose: 30, plenty: true }, () => 0.5);
  const small = personalFloor(1000000, 5, { meatKg: 1, scarce: true }, () => 0.5);
  assert.ok(big < small, `${big} vs ${small}`);
});

test('same customer, day and cart: same answers (no fishing by refreshing); no sentence repeated', () => {
  const x = play(500000, [420000, 430000, 'soft', 440000], { meatKg: 5 }, 'u|d|k');
  const y = play(500000, [420000, 430000, 'soft', 440000], { meatKg: 5 }, 'u|d|k');
  assert.deepEqual(x.out, y.out);
  const said = x.st.log.filter((e) => e.who === 'him').map((e) => e.uz);
  assert.equal(new Set(said).size, said.length);
});

test('cart key ignores order of lines', () => {
  assert.equal(cartKey([{ pid: 'son', kg: 2, cut: 'kubik' }, { pid: 'suyak', kg: 1 }]), cartKey([{ pid: 'suyak', kg: '1' }, { pid: 'son', kg: 2, cut: 'kubik' }]));
});
