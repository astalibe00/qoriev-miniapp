import { test } from 'node:test';
import assert from 'node:assert/strict';
import { line } from '../lib/esc.js';
import { cartKey } from '../lib/haggle.js';
import { publicSettings, publicUser, publicOrder } from '../lib/db.js';
import { mergeSettings } from '../lib/logic.js';
import { burst } from '../lib/guard.js';

test('customer text stays on one line, without invisible marks', () => {
  assert.equal(line('  a\n✅ to‘landi\r\t\u202Eb\u200B '), 'a ✅ to‘landi b');
  assert.equal(line('x'.repeat(500), 60).length, 60);
  assert.equal(line(null), '');
  assert.equal(line('👨‍👩‍👧 Ali'), '👨‍👩‍👧 Ali');
});
test('a new setting or column is private until it is listed', () => {
  const s = publicSettings(mergeSettings({ secret: 1, bargain: { floorPercent: 9 } }));
  assert.equal(s.secret, undefined); assert.deepEqual(s.bargain, { enabled: true }); assert.equal(s.report, undefined);
  assert.deepEqual(publicUser({ id: 1, haggle: { s: 1 }, no_shows: 2, newcol: 1 }), { id: 1 });
  assert.deepEqual(publicOrder({ id: 1, pay_charge_id: 'x', reserved: {} }), { id: 1 });
});
test('odd baskets do not break the key', () => { assert.equal(typeof cartKey([null, 1, { pid: {} }, { pid: 'a'.repeat(9999) }]), 'string'); assert.ok(cartKey([{ pid: 'a'.repeat(9999) }]).length < 100); });
test('burst counts per key', () => { for (let i = 0; i < 3; i++) assert.ok(burst('t1', 3, 60)); assert.ok(!burst('t1', 3, 60)); assert.ok(burst('t2', 3, 60)); });
test('without a secret the scheduler is only believed at its own hours', async () => {
  delete process.env.CRON_SECRET; delete process.env.QV_ANY_HOUR;
  const { default: cron } = await import('../api/cron.js');
  const ask = async (job, hour, ua = 'vercel-cron/1.0') => {
    const real = Date.prototype.getUTCHours; Date.prototype.getUTCHours = () => hour; let code = 200;
    const res = { status(c) { code = c; return this; }, end() {}, json() {} };
    try { await cron({ url: '/api/cron' + (job ? '?job=' + job : ''), headers: { 'user-agent': ua }, query: {} }, res); } finally { Date.prototype.getUTCHours = real; } return code;
  };
  assert.equal(await ask('', 20), 401); assert.equal(await ask('', 3), 200); assert.equal(await ask('evening', 3), 401); assert.equal(await ask('tick', 1), 401); assert.equal(await ask('tick', 9), 200); assert.equal(await ask('', 3, 'curl'), 401);
});
