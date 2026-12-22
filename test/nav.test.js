import test from 'node:test';
import assert from 'node:assert/strict';
import { go, back, neighbor, locked, allowed } from '../public/nav.js';

const home = { screen: 'bosh', params: {}, hist: [] };
const walk = (...steps) => steps.reduce((at, s) => go(at, ...(Array.isArray(s) ? s : [s])), home);
const trail = (at) => { const out = []; for (let p = at; p; p = back(p)) out.push(p.screen); return out; };

test('back returns to the previous section and leaves the app only from home', () => {
  assert.deepEqual(trail(walk('savat')), ['savat', 'bosh']);
  assert.deepEqual(trail(walk('savat', 'buyurtmalar', 'profil')), ['profil', 'buyurtmalar', 'savat', 'bosh']);
  assert.equal(back(home), null);
});
test('sections do not loop', () => {
  assert.deepEqual(trail(walk('savat', 'profil', 'savat', 'profil', 'savat')), ['savat', 'bosh']);
  assert.deepEqual(trail(walk('savat', 'profil', 'bosh')), ['bosh']);
});
test('inner screens keep their parameters', () => {
  const at = walk(['mahsulot', { pid: 'son' }], 'savat', 'rasmiy');
  assert.deepEqual(trail(at), ['rasmiy', 'savat', 'mahsulot', 'bosh']);
  assert.deepEqual(back(back(at)).params, { pid: 'son' });
});
test('opening the same place twice does not add a step', () => {
  assert.deepEqual(trail(walk('savat', 'savat')), ['savat', 'bosh']);
  assert.deepEqual(trail(walk(['kuzatish', { id: 1 }], ['kuzatish', { id: 1 }])), ['kuzatish', 'bosh']);
});
test('a screen opened from a link still has home behind it', () => {
  assert.equal(back({ screen: 'guruh', params: { code: 'A' }, hist: [] }).screen, 'bosh');
});
test('swiping: neighbours of the bottom menu, back on inner screens', () => {
  assert.equal(neighbor(home, 1).screen, 'savat');
  assert.equal(neighbor(home, -1), null);
  assert.equal(neighbor(walk('profil'), 1), null);
  assert.equal(neighbor(walk('profil'), -1).screen, 'buyurtmalar');
  const at = walk('savat', 'rasmiy');
  assert.equal(neighbor(at, 1), null);
  assert.deepEqual([neighbor(at, -1).screen, neighbor(at, -1).how], ['savat', 'back']);
});
test('the introduction is one page: nothing beside or behind it', () => {
  const at = { screen: 'tanish', params: {}, hist: [] };
  assert.deepEqual([neighbor(at, 1), neighbor(at, -1), back(at)], [null, null, null]);
  assert.deepEqual(trail(go(at, 'bosh')), ['bosh']);
});
test('the shop is only for registered customers', () => {
  const U = { registered: true }, NEW = { registered: false, phone: '+998901112233' };
  assert.equal(locked(U), false);
  assert.deepEqual([locked(NEW), locked({}), locked(null)], [true, true, true]);
  assert.equal(locked(NEW, true), false); // the butcher
  for (const s of ['bosh', 'mahsulot', 'savat', 'rasmiy', 'guruh', 'takliflar', 'profil', 'til']) assert.deepEqual([allowed(s, NEW), allowed(s, U), allowed(s, null)], [false, true, false], s);
  for (const s of ['tanish', 'malumot', 'manzil', 'xarita', 'maxfiy', 'oferta']) assert.equal(allowed(s, NEW), true, s);
  // back from the form leads to the welcome page, not into the shop
  assert.equal(back(go({ screen: 'tanish', params: {}, hist: [] }, 'malumot')).screen, 'tanish');
});
