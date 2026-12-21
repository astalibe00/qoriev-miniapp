import test from 'node:test';
import assert from 'node:assert/strict';
import { go, back, neighbor, needsIntro } from '../public/nav.js';

const home = { screen: 'bosh', params: {}, hist: [] };
const walk = (...steps) => steps.reduce((at, s) => go(at, ...(Array.isArray(s) ? s : [s])), home);
const trail = (at) => { const out = []; for (let p = at; p; p = back(p)) out.push(p.screen); return out; };

test('back returns to the previous section and leaves the app only from home', () => {
  assert.deepEqual(trail(walk('katalog')), ['katalog', 'bosh']);
  assert.deepEqual(trail(walk('katalog', 'savat', 'profil')), ['profil', 'savat', 'katalog', 'bosh']);
  assert.equal(back(home), null);
});
test('sections do not loop', () => {
  assert.deepEqual(trail(walk('katalog', 'savat', 'katalog', 'savat', 'katalog')), ['katalog', 'bosh']);
  assert.deepEqual(trail(walk('katalog', 'savat', 'bosh')), ['bosh']);
});
test('inner screens keep their parameters', () => {
  const at = walk('katalog', ['mahsulot', { pid: 'son' }], 'savat', 'rasmiy');
  assert.deepEqual(trail(at), ['rasmiy', 'savat', 'mahsulot', 'katalog', 'bosh']);
  assert.deepEqual(back(back(at)).params, { pid: 'son' });
});
test('opening the same place twice does not add a step', () => {
  assert.deepEqual(trail(walk('katalog', 'katalog')), ['katalog', 'bosh']);
  assert.deepEqual(trail(walk(['kuzatish', { id: 1 }], ['kuzatish', { id: 1 }])), ['kuzatish', 'bosh']);
});
test('a screen opened from a link still has home behind it', () => {
  assert.equal(back({ screen: 'guruh', params: { code: 'A' }, hist: [] }).screen, 'bosh');
});
test('swiping: neighbours of the bottom menu, back on inner screens', () => {
  assert.equal(neighbor(home, 1).screen, 'katalog');
  assert.equal(neighbor(home, -1), null);
  assert.equal(neighbor(walk('profil'), 1), null);
  assert.equal(neighbor(walk('profil'), -1).screen, 'buyurtmalar');
  const at = walk('savat', 'rasmiy');
  assert.equal(neighbor(at, 1), null);
  assert.deepEqual([neighbor(at, -1).screen, neighbor(at, -1).how], ['savat', 'back']);
});
test('registered customers never see the introduction', () => {
  assert.equal(needsIntro({ registered: true }), false);
  assert.equal(needsIntro({ registered: false, phone: '+998901112233' }), false);
  assert.equal(needsIntro({ registered: false }, [{ id: 1 }]), false);
  assert.equal(needsIntro({ registered: false }, [], true), false);
  assert.equal(needsIntro(null), false);
  assert.equal(needsIntro({ registered: false }), true);
});
