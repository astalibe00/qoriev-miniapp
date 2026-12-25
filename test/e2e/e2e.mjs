import crypto from 'node:crypto';
import { initData } from './sign.mjs';
const B = `http://localhost:${process.env.PORT || 3999}`;
const U1 = { id: 2000, first_name: 'Dilshod', language_code: 'uz' }, ADM = { id: 1000, first_name: 'Qoriev' }, U3 = { id: 3000, first_name: 'Qo‘shni' };
// The shop is only for registered customers. These people are the exception: they are tested as newcomers.
const NEW = new Set([3000, 3500, 5990, 5991]), known = new Set();
async function knock(user, start) { // everybody else has registered before the test begins
  if (!user || NEW.has(user.id) || known.has(user.id)) return; known.add(user.id);
  await send(user, 'boot', {}, start); await fetch(B + '/__sql', { method: 'POST', body: JSON.stringify({ q: `UPDATE qv_users SET registered = true WHERE id = ${Number(user.id)}` }) });
}
const call = async (user, action, data = {}, start = '') => { if (action !== 'boot' && action !== 'register' && typeof start === 'string') await knock(user, start); return send(user, action, data, start); };
const send = async (user, action, data = {}, start = '') => {
  const r = await fetch(B + '/api/v1', { method: 'POST', headers: { 'content-type': 'application/json', 'x-init-data': user ? initData(user, undefined, typeof start === 'string' ? start : '', typeof start === 'string' ? undefined : start.age) : '' }, body: JSON.stringify({ action, ...data }) });
  return { status: r.status, ...(await r.json()) };
};
const secret = crypto.createHash('sha256').update('qoriev-webhook:123456:TEST_TOKEN_abcdefghijklmnopqrstuv').digest('hex').slice(0, 48);
const bot = (update, s = secret) => fetch(B + '/api/bot', { method: 'POST', headers: { 'content-type': 'application/json', 'x-telegram-bot-api-secret-token': s }, body: JSON.stringify(update) }).then((r) => r.status);
const log = async () => (await fetch(B + '/__tglog')).json();
let pass = 0, fail = 0;
const ok = (c, m, extra) => { if (c) { pass++; console.log('  ✓', m); } else { fail++; console.log('  ✗', m, extra !== undefined ? JSON.stringify(extra).slice(0, 400) : ''); } };
const near = { text: 'Navoiy 12', note: '3-podyezd', lat: 41.315, lng: 69.245 };

console.log('setup'); 
// the same start as on Supabase: its public API roles get rights to every new table
await fetch(B + '/__sql', { method: 'POST', body: JSON.stringify({ q: `DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon; END IF; IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated; END IF; ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated; ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated; END $$` }) });
let r = await fetch(B + '/api/setup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: 'wrong' }) });
ok(r.status === 403, 'wrong token rejected');
r = await (await fetch(B + '/api/setup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: '123456:TEST_TOKEN_abcdefghijklmnopqrstuv' }) })).json();
ok(r.ok && r.bot === 'qoriev_test_bot', 'setup ok', r);
const wh = (await log()).find((x) => x.method === 'setWebhook');
ok(wh && wh.body.secret_token === secret && wh.body.url.endsWith('/api/bot'), 'webhook secret set');

console.log('boot');
r = await call(null, 'boot'); ok(r.ok && r.data.products.length === 3 && !r.data.user, 'anonymous boot shows catalog');
r = await call(null, 'order', {}); ok(r.status === 401, 'anonymous cannot order');
r = await call(U1, 'boot', {}, 'ref1000'); ok(r.ok && r.data.user.id === 2000 && r.data.user.ref_by === 1000 && r.data.bot === 'qoriev_test_bot', 'user boot + referral', r.data && r.data.user);
const bad = await fetch(B + '/api/v1', { method: 'POST', headers: { 'content-type': 'application/json', 'x-init-data': initData(U1, '999:OTHER') }, body: JSON.stringify({ action: 'orders' }) });
ok(bad.status === 401, 'forged initData rejected');

console.log('quote & bargain');
const items = [{ pid: 'son', kg: 2, cut: 'kubik', nofat: true }, { pid: 'suyak', kg: 1, cut: 'arra', saw: true }];
r = await call(U1, 'quote', { items, mode: 'yetkazish' }); ok(r.data.errors.includes('no_location'), 'needs location');
ok(r.data.floor === undefined, 'floor hidden from client');
r = await call(U1, 'quote', { items, mode: 'yetkazish', address: near }); ok(r.data.errors.length === 0 && r.data.fee === 10000 && r.data.extras === 15000, 'delivery fee + extras', r.data);
const base = r.data.base;
// haggling: a short conversation with the butcher
const hq = (extra) => call(U1, 'quote', { items, mode: 'yetkazish', address: near, ...extra });
r = await hq({ hg: 'offer', offer: Math.round(base * 0.8) }); const hb1 = r.data.bargain;
ok(hb1.status === 'counter' && hb1.ask < base && hb1.ask % 1000 === 0 && r.data.goods === base && hb1.log.length === 2 && hb1.log[1].uz, 'low offer: butcher answers with a round counter in words', hb1);
r = await hq({ hg: 'offer', offer: Math.round(base * 0.8) }); ok(r.data.bargain.ask <= hb1.ask && r.data.bargain.log[3].uz !== hb1.log[1].uz, 'he does not repeat the same sentence', r.data.bargain.log);
r = await hq({ offer: Math.round(base * 0.8) }); ok(r.data.goods === base, 'a price that was not agreed is never applied');
r = await hq({ hg: 'soft' }); const hb2 = r.data.bargain; ok(hb2.ask <= r.data.base && hb2.log.some((e) => e.kind === 'soft'), '"arzonroq bo‘lmaydimi?" moves the talk', hb2);
r = await hq({ hg: 'accept' }); ok(r.data.bargain.status === 'accepted' && r.data.bargain.agreed === hb2.ask && r.data.goods === hb2.ask, 'customer takes the last price', r.data.bargain);
const counter = r.data.bargain.agreed;
r = await hq({ offer: counter }); ok(r.data.goods === counter && r.data.bargain.agreed === counter, 'agreed price kept on re-quote');
r = await call(U1, 'quote', { items: [{ pid: 'son', kg: 1, cut: 'kubik' }], mode: 'yetkazish', address: near, offer: counter }); ok(!r.data.bargain && r.data.goods === r.data.base, 'another cart starts a new conversation');
r = await call(U1, 'order', { items, mode: 'yetkazish', address: near, offer: counter }); ok(r.status === 400 && r.code === 'phone', 'phone required');
r = await call(U1, 'order', { items, mode: 'yetkazish', address: near, offer: counter, phone: '+998901112233', tolerance: true, comment: '<b>test</b>' });
ok(r.ok && r.data.id === 1001 && r.data.goods === counter, 'order created at the agreed price', r);
const o1 = r.data;
let L = await log();
const adminMsg = L.find((x) => x.method === 'sendMessage' && x.body.chat_id === 1000 && x.body.text.includes('#1001'));
ok(adminMsg && adminMsg.body.text.includes('&lt;b&gt;test&lt;/b&gt;'), 'admin notified, comment escaped');

console.log('admin flow');
r = await call(U1, 'admin.boot'); ok(r.status === 403, 'customer cannot open admin');
r = await call(ADM, 'admin.boot'); ok(r.ok && r.data.active.length === 1 && r.data.stats, 'admin boot', r.error);
r = await call(ADM, 'admin.stage', { id: 1001, stage: 3 }); ok(r.status === 400, 'cannot ship before weighing');
r = await call(ADM, 'admin.stage', { id: 1001, stage: 1 }); ok(r.ok && r.data.stage === 1, 'accepted');
r = await call(ADM, 'admin.weigh', { id: 1001, kgs: [2.4, 1], photo: 'data:image/jpeg;base64,' + Buffer.from('fakejpeg').toString('base64') });
ok(r.ok && r.data.confirm_needed === true && r.data.deviation > 10 && r.data.photo, 'weighed with big deviation → confirm needed', r.data && { d: r.data.deviation, c: r.data.confirm_needed });
r = await call(ADM, 'admin.stage', { id: 1001, stage: 3 }); ok(r.status === 400, 'blocked until customer confirms');
r = await call(U3, 'confirm', { id: 1001, accept: true }); ok(r.status === 400, 'other user cannot confirm');
r = await call(U1, 'confirm', { id: 1001, accept: true }); ok(r.ok && !r.data.confirm_needed, 'customer confirmed');
r = await call(U1, 'payLink', { id: 1001 }); ok(r.status === 400 || r.ok, 'payLink on cash order handled');
r = await call(ADM, 'admin.stage', { id: 1001, stage: 3 }); ok(r.ok && r.data.stage === 3, 'on the way');
r = await call(ADM, 'admin.stage', { id: 1001, stage: 4 }); ok(r.ok && r.data.status === 'done', 'delivered');
r = await call(U1, 'boot'); ok(r.data.user.bonus === 10000 && r.data.doneCount === 1, 'referral bonus credited', r.data.user);
r = await call(ADM, 'boot'); ok(r.data.user.bonus === 10000, 'referrer credited');
r = await call(U1, 'rate', { id: 1001, rating: 2, review: 'yog‘li edi' }); ok(r.ok && r.data.rating === 2, 'rated');
r = await call(U1, 'complaint', { id: 1001, text: 'Go‘sht yog‘li', photo: 'data:image/jpeg;base64,' + Buffer.from('x').toString('base64') }); ok(r.ok, 'complaint with photo');
r = await call(ADM, 'admin.boot'); ok(r.data.complaints.length === 1 && r.data.recent[0].id === 1001, 'complaint listed');

console.log('card payment');
r = await call(U1, 'order', { items: [{ pid: 'boyin', kg: 1.5, cut: 'butun' }], mode: 'olib', pay: 'karta', useBonus: true });
ok(r.ok && r.data.bonus_used > 0 && r.data.pay === 'karta', 'pickup order with bonus + card', r);
const o2 = r.data;
r = await call(U1, 'payLink', { id: o2.id }); ok(r.status === 400, 'pay only after weighing');
await bot({ update_id: 1, message: { message_id: 5, chat: { id: 1000, type: 'private' }, from: { id: 1000, first_name: 'Q' }, photo: [{ file_id: 'PHOTO_ID_1234567890abcdefghij' }], caption: `#${o2.id} 1.5` } });
r = await call(U1, 'orders'); const w2 = r.data.find((x) => x.id === o2.id);
ok(w2.stage === 2 && w2.final_total === o2.total && !w2.confirm_needed, 'bot photo caption weighs order', w2);
r = await call(U1, 'payLink', { id: o2.id }); ok(r.ok && r.data.link.includes('invoice'), 'invoice link');
L = await log(); const inv = L.filter((x) => x.method === 'createInvoiceLink').pop();
ok(inv.body.prices[0].amount === w2.final_total * 100 && inv.body.currency === 'UZS', 'invoice amount in tiyin');
await bot({ update_id: 2, pre_checkout_query: { id: 'pc1', from: { id: 2000 }, currency: 'UZS', total_amount: w2.final_total * 100, invoice_payload: inv.body.payload } });
L = await log(); ok(L.filter((x) => x.method === 'answerPreCheckoutQuery').pop().body.ok === true, 'pre-checkout approved');
await bot({ update_id: 3, pre_checkout_query: { id: 'pc2', from: { id: 3000 }, currency: 'UZS', total_amount: w2.final_total * 100, invoice_payload: inv.body.payload } });
L = await log(); ok(L.filter((x) => x.method === 'answerPreCheckoutQuery').pop().body.ok === false, 'pre-checkout from other user refused');
await bot({ update_id: 4, message: { message_id: 6, chat: { id: 2000, type: 'private' }, from: { id: 2000 }, successful_payment: { currency: 'UZS', total_amount: w2.final_total * 100, invoice_payload: inv.body.payload, telegram_payment_charge_id: 'tg_ch_1', provider_payment_charge_id: 'click_1' } } });
r = await call(U1, 'orders'); ok(r.data.find((x) => x.id === o2.id).paid === true, 'marked paid');

console.log('bot');
ok((await bot({ update_id: 9 }, 'bad')) === 401, 'bad webhook secret rejected');
const msg = (id, extra) => bot({ update_id: 100 + id, message: { message_id: 100 + id, chat: { id: 3000, type: 'private' }, from: U3, ...extra } });
const said = (x) => (x.method === 'sendPhoto' ? { ...x, body: { ...x.body, text: x.body.caption } } : x); // a banner speaks through its caption
const last3 = async () => (await log()).filter((x) => /^send(Message|Photo)$/.test(x.method) && x.body.chat_id === 3000).map(said).pop();
await msg(1, { text: '/start ref2000' });
ok((await log()).some((x) => x.method === 'sendPhoto' && x.body.chat_id === 3000 && x.body.photo.startsWith(B + '/img/bot/salom-uz.jpg') && x.body.reply_markup.inline_keyboard[0][0].web_app.url === B), 'newcomer: welcome banner that opens the shop at once');
let m3 = await last3(); ok(m3.body.reply_markup.keyboard && m3.body.reply_markup.keyboard[0][0].request_contact, 'new user: registration asks for phone with a button', m3.body);
await msg(2, { text: "2 kilo son yog'siz, 1 kilo suyak arralab" });
m3 = await last3(); ok(m3.body.reply_markup.keyboard && m3.body.reply_markup.keyboard[0][0].request_contact, 'order text before registration: phone asked again');
await msg(3, { contact: { user_id: 9999, phone_number: '998901111111' } });
m3 = await last3(); ok(/o‘zingizning/.test(m3.body.text), 'someone else’s contact refused');
await msg(4, { contact: { user_id: 3000, phone_number: '998935554433' } });
m3 = await last3(); ok(/2-qadam/.test(m3.body.text) && m3.body.reply_markup.keyboard[0][0].text, 'phone saved, name asked (Telegram name offered)', m3.body);
await msg(5, { text: 'D' });
m3 = await last3(); ok(/2–40/.test(m3.body.text), 'too short name refused');
await msg(6, { text: 'Dilshod aka' });
m3 = await last3(); ok(/3-qadam/.test(m3.body.text) && m3.body.reply_markup.keyboard[0][0].request_location, 'address asked with location button');
await msg(7, { location: { latitude: 41.3, longitude: 69.25 } });
m3 = await last3(); ok(m3.body.reply_markup.inline_keyboard[0][0].web_app.url === B && /Dilshod aka/.test(m3.body.text), 'registration finished with shop button', m3.body);
r = await call(U3, 'boot'); ok(r.data.user.registered && r.data.user.phone === '+998935554433' && r.data.user.name === 'Dilshod aka' && r.data.user.addresses[0].lat === 41.3 && r.data.user.ref_by === 2000, 'phone, name, address and referral stored', r.data.user);
await msg(8, { text: '/start' });
m3 = await last3(); ok(m3.body.reply_markup.inline_keyboard[0][0].web_app.url === B, 'registered: /start shows web app button');
// the menu: one message whose pages turn
const press = (data, message = { message_id: 77, chat: { id: 3000 }, photo: [{ file_id: 'x' }], reply_markup: { inline_keyboard: [[{ text: 'a', callback_data: 'na' }], [{ text: 'b', callback_data: 'm:bosh' }]] } }) => bot({ update_id: 7000 + Math.floor(Math.random() * 1e6), callback_query: { id: 'm', from: U3, data, message } });
const turned = async () => (await log()).filter((x) => x.method === 'editMessageMedia' && x.body.chat_id === 3000).pop().body;
const btns = (b) => b.reply_markup.inline_keyboard.flat();
ok(btns(m3.body).some((x) => x.callback_data === 'm:narx') && m3.method === 'sendPhoto', '/start: banner with a menu', m3.body);
await press('m:narx'); let tn = await turned(); ok(/Son/.test(tn.media.caption) && /108 000/.test(tn.media.caption) && tn.media.caption.length < 1024, 'menu: prices', tn.media);
await press('m:ads:0'); tn = await turned(); ok(/img\/bot|AgAC/.test(tn.media.media) && btns(tn).some((x) => x.callback_data === 'm:ads:1'), 'menu: offers with arrows', tn);
await press('m:ads:99'); await press('m:ord'); tn = await turned(); ok(/uyurtma/.test(tn.media.caption), 'menu: orders', tn.media);
await press('m:aloqa'); tn = await turned(); ok(/🕖/.test(tn.media.caption) && !/\[BOZOR|undefined|null/.test(tn.media.caption), 'menu: contacts without empty places', tn.media);
await press('m:til'); tn = await turned(); ok(/Ассалому/.test(tn.media.caption), 'menu: language', tn.media); await press('m:til'); tn = await turned(); ok(/Assalomu/.test(tn.media.caption), 'and back');
await press('m:narx', { message_id: 78, chat: { id: 3000 } }); m3 = await last3(); ok(m3.method === 'sendPhoto' && /108 000/.test(m3.body.text), 'an old message without a picture gets a new one');
for (const [c, re] of [['/narx', /108 000/], ['/takliflar', /%|kg|To‘y/], ['/aloqa', /🕖/], ['/buyurtmalarim', /uyurtma/]]) { await msg(20, { text: c }); m3 = await last3(); ok(re.test(m3.body.text), c); }
await press('m:evil'); ok((await log()).pop().body.text === 'Faqat qassob uchun', 'an unknown button does nothing');
L = await log(); ok(L.some((x) => x.method === 'setMyCommands' && x.body.commands.some((y) => y.command === 'narx')) && L.some((x) => x.method === 'setMyDescription' && x.body.language_code === 'ru'), 'the bot dresses itself: commands and descriptions');
// advertising from the panel
r = await call(U3, 'admin.adSend', { id: 'ulgurji' }); ok(r.status === 403, 'a customer cannot advertise', r);
r = await call(ADM, 'admin.ads'); ok(r.ok && r.data.list.some((x) => x.id === 'ulgurji' && /104 000/.test(x.text)) && r.data.audience >= 2 && !r.data.today, 'panel: ads with live prices', r.data);
const adsTo = async (id) => (await log()).filter((x) => x.method === 'sendPhoto' && x.body.chat_id === id && (x.body.reply_markup.inline_keyboard[1] || [{}])[0].callback_data === 'na');
r = await call(ADM, 'admin.adSend', { id: 'ulgurji', me: true }); ok(r.ok && (await adsTo(1000)).length === 1 && !(await adsTo(3000)).length, 'preview goes only to the butcher', r);
await press('na'); r = await call(U3, 'boot'); ok(r.data.user.notif.ads === false, 'one tap: no more advertising');
r = await call(ADM, 'admin.adSend', { id: 'ulgurji', extra: 'Faqat <b>bugun</b>' }); ok(r.ok && r.data.sent >= 1 && r.data.state.today && !(await adsTo(3000)).length, 'sent to those who agree', r);
ok((await adsTo(2000)).length === 1 && /&lt;b&gt;bugun/.test((await adsTo(2000))[0].body.caption), 'extra words are escaped');
r = await call(ADM, 'admin.adSend', { id: 'kechki' }); ok(r.status === 400 && /kuniga bittadan/.test(r.error), 'one advertisement a day', r);
r = await call(ADM, 'admin.adSend', { id: 'yoq', me: true }); ok(r.status === 400, 'unknown banner refused', r);
await msg(9, { text: "2 kilo son yog'siz, 1 kilo suyak arralab" });
m3 = await last3(); ok(m3.body.reply_markup.inline_keyboard[0][0].web_app.url.includes('cart='), 'text order → cart link');
await msg(10, { text: '/admin' });
m3 = await last3(); ok(m3.body.text.includes('faqat qassob'), '/admin denied to customer');
// registration inside the app (public/app.js): same data, one step
const UNEW = { id: 3500, first_name: 'Yangi' };
r = await call(UNEW, 'boot'); ok(!r.data.user.registered && !r.data.user.phone, 'new customer is not registered yet');
// nothing in the shop works before registration
for (const a of 'quote parse order orders cancel confirm coming rate reviews cartSave favSave complaint payLink shareGet shareBook shareCancel subSave subDelete groupCreate groupGet groupJoin groupSubmit'.split(' ')) { r = await call(UNEW, a, { items: [{ pid: 'son', kg: 2, cut: 'kubik' }], text: '2 kilo son', phone: '+998905556677' }); ok(r.status === 400 && r.code === 'register', `not registered: ${a} refused`, r); }
r = await call(UNEW, 'profile', { lang: 'ru' }); ok(r.ok && r.data.lang === 'ru' && !r.data.registered, 'not registered: the language can be changed', r); await call(UNEW, 'profile', { lang: 'uz' });
r = await call({ id: 5991, first_name: 'Bir Martalik' }, 'boot'); r = await call({ id: 5991, first_name: 'Bir Martalik' }, 'order', { items: [{ pid: 'suyak', kg: 0.5, cut: 'butun' }], mode: 'olib', phone: '+998 90 555 66 77', slot: 'tez', pay: 'naqd', tolerance: true });
ok(r.status === 400 && r.code === 'register', 'no order without registration', r);
// somebody who ordered before registration became a must
await fetch(B + '/__sql', { method: 'POST', body: JSON.stringify({ q: `UPDATE qv_users SET phone = '+998905556677' WHERE id = 5991` }) });
r = await call({ id: 5991, first_name: 'Bir Martalik' }, 'boot'); ok(!r.data.user.registered, 'a phone without orders is not a registration');
await fetch(B + '/__sql', { method: 'POST', body: JSON.stringify({ q: `INSERT INTO qv_orders (user_id, status, stage, items) VALUES (5991, 'done', 4, '[]'::jsonb)` }) });
r = await call({ id: 5991, first_name: 'Bir Martalik' }, 'boot'); ok(r.data.user.registered, 'an old customer with an order is not asked again', r.data.user);
r = await call({ id: 5991, first_name: 'Bir Martalik' }, 'orders'); ok(r.ok, 'and his shop works', r); await fetch(B + '/__sql', { method: 'POST', body: JSON.stringify({ q: `DELETE FROM qv_orders WHERE user_id = 5991` }) });
r = await call(UNEW, 'register', { name: ' 1 ', phone: '+998901234567' }); ok(r.status === 400 && r.code === 'name', 'app registration: name needed', r);
r = await call(UNEW, 'register', { name: 'Zilola', phone: '12' }); ok(r.status === 400 && r.code === 'phone', 'app registration: phone needed', r);
await bot({ update_id: 900, message: { message_id: 900, chat: { id: 3500, type: 'private' }, from: UNEW, text: '/start' } });
r = await call(UNEW, 'register', { name: '  Zilola   opa ', phone: '+998 90 123-45-67', address: near });
ok(r.ok && r.data.registered && r.data.name === 'Zilola opa' && r.data.phone === '+998901234567' && r.data.addresses[0].lat === near.lat && !r.data.reg_step, 'app registration saves everything', r);
ok((await log()).some((x) => x.method === 'sendMessage' && x.body.chat_id === 3500 && x.body.reply_markup && x.body.reply_markup.remove_keyboard), 'unfinished registration in the chat is closed');
r = await call(UNEW, 'boot'); ok(r.data.user.registered && r.data.user.name === 'Zilola opa', 'the app opens as registered next time');
r = await call(UNEW, 'register', { name: 'Zilola opa', phone: '+998901234567' }); ok(r.data.addresses.length === 1, 'changing the name keeps the addresses', r.data);
await msg(11, { text: '/royxat' });
m3 = await last3(); ok(m3.body.reply_markup.keyboard[0][0].request_contact, '/royxat starts re-registration');
await msg(12, { text: '+998 93 555 44 33' }); await msg(13, { text: 'Dilshod aka' }); await msg(14, { text: 'Chilonzor 9-kvartal, 12-uy' });
r = await call(U3, 'boot'); ok(r.data.user.addresses[0].text === 'Chilonzor 9-kvartal, 12-uy' && r.data.user.phone === '+998935554433', 'typed phone and address accepted', r.data.user);

console.log('group order');
r = await call(U1, 'groupCreate', { items: [{ pid: 'son', kg: 3, cut: 'kubik' }] }); ok(r.ok && r.data.code && r.data.isOwner, 'group created');
const code = r.data.code;
r = await call(U3, 'groupJoin', { code, items: [{ pid: 'son', kg: 3, cut: 'kubik' }] }); ok(r.ok && r.data.members.length === 2 && !r.data.isOwner, 'neighbour joined');
ok(r.data.merged[0].kg === 6 && r.data.quote.lines[0].wholesale === true && r.data.quote.floor === undefined, 'merged kg gets wholesale', r.data.quote && r.data.quote.lines);
r = await call(U3, 'groupSubmit', { code, mode: 'olib', phone: '+998' }); ok(r.status === 400, 'only owner submits');
r = await call(U1, 'groupSubmit', { code, mode: 'olib' }); ok(r.ok && r.data.group_code === code && r.data.items[0].kg === 6, 'group order placed', r);
r = await call(U3, 'groupJoin', { code, items: [{ pid: 'son', kg: 1 }] }); ok(r.status === 400, 'closed group refuses joins');

console.log('cancel, subscriptions, cron');
r = await call(U3, 'order', { items: [{ pid: 'son', kg: 1 }], mode: 'olib' }); const o4 = r.data; ok(r.ok, 'U3 order (phone from contact)');
r = await call(U1, 'cancel', { id: o4.id }); ok(r.status === 400, 'cannot cancel other’s order');
r = await call(U3, 'cancel', { id: o4.id }); ok(r.ok && r.data.status === 'cancelled', 'client cancel at stage 0');
const wd = new Date(Date.now() + 5 * 3600e3).getUTCDay();
r = await call(U1, 'subSave', { items: [{ pid: 'son', kg: 2, cut: 'kubik' }], weekday: wd }); ok(r.ok && r.data.length === 1, 'subscription saved');
const CRON = { headers: { 'user-agent': 'vercel-cron/1.0' } };
ok((await fetch(B + '/api/cron')).status === 401, 'cron refuses strangers');
let c = await (await fetch(B + '/api/cron', CRON)).json(); ok(c.ok && c.sent >= 1, 'cron sends weekly reminder', c);
c = await (await fetch(B + '/api/cron', CRON)).json(); ok(c.sent === 0 || new Date(Date.now() + 5 * 3600e3).getUTCDay() === 5, 'cron does not repeat same day', c);

console.log('admin edits');
r = await call(ADM, 'admin.product', { product: { id: 'Qovurg‘a!', name_uz: 'Qovurg‘a', name_ru: 'Рёбра', price: 90000, cuts: ['butun', 'kubik', 'hack'], stock: 'kam' } });
ok(r.ok && r.data.some((p) => p.id === 'qovurga' && p.cuts.length === 2 && p.stock === 'kam'), 'product saved & sanitized', r.data && r.data.map((p) => p.id));
r = await call(ADM, 'admin.settings', { settings: { shop: { bazaar: 'Chorsu', stall: '12-rasta' }, bargain: { floorPercent: 3 } } });
ok(r.ok && r.data.shop.bazaar === 'Chorsu' && r.data.shop.name === "Qoriev's" && r.data.bargain.enabled === true, 'settings merged');
r = await call(ADM, 'admin.post', { text: 'Bugun yosh buqa', photo: 'data:image/jpeg;base64,' + Buffer.from('p').toString('base64'), broadcast: true });
ok(r.ok && r.data.sent >= 2 && r.data.settings.todayPost.text === 'Bugun yosh buqa', 'today post broadcast', r.data && r.data.sent);
r = await call(ADM, 'admin.message', { id: 1001, text: 'Rahmat!' }); ok(r.ok, 'message to customer');
r = await call(ADM, 'admin.stats'); ok(r.ok && r.data.days.length >= 1 && r.data.top.length >= 1, 'stats', r.data);
r = await fetch(B + '/api/photo?id=AgACAgIAAxkBAAIBZmFkkkkkkkkkkkkkkkkkkkk1'); ok(r.status === 200 && r.headers.get('content-type') === 'image/jpeg' && r.headers.get('x-content-type-options') === 'nosniff', 'photo proxy (images only, nosniff)');
r = await fetch(B + '/api/photo?id=../../etc'); ok(r.status === 400, 'photo proxy rejects bad id');
r = await call(U1, 'parse', { text: 'полтора кг шеи фарш' }); ok(r.data.items[0].pid === 'boyin' && r.data.items[0].kg === 1.5, 'parse action');

console.log('attacks (loopholes that must stay closed)');
const callAged = async (user, action, data, age) => { const x = await fetch(B + '/api/v1', { method: 'POST', headers: { 'content-type': 'application/json', 'x-init-data': initData(user, undefined, '', age) }, body: JSON.stringify({ action, ...data }) }); return { status: x.status, ...(await x.json()) }; };
r = await callAged(ADM, 'admin.boot', {}, 2 * 24 * 3600); ok(r.status === 401 && r.code === 'expired', 'admin session older than a day refused', r);
r = await callAged(U1, 'orders', {}, 20 * 3600); ok(r.ok, 'customer session of 20 hours still fine');
// bonus double-spend: four orders at once may not spend the same bonus four times
r = await call(ADM, 'boot'); const bonus0 = r.data.user.bonus;
const big = [{ pid: 'son', kg: 3, cut: 'kubik' }];
const par = await Promise.all([1, 2, 3, 4].map(() => call(ADM, 'order', { items: big, mode: 'olib', useBonus: true, phone: '+998901234567' })));
const made = par.filter((x) => x.ok).map((x) => x.data);
const spent = made.reduce((a, o) => a + o.bonus_used, 0);
r = await call(ADM, 'boot'); ok(spent <= bonus0 && r.data.user.bonus === bonus0 - spent && r.data.user.bonus >= 0, 'parallel orders cannot spend bonus twice', { bonus0, spent, now: r.data.user.bonus, made: made.length });
// double cancel: two taps at once must refund the bonus only once
const withBonus = made.find((o) => o.bonus_used > 0);
await Promise.all(made.flatMap((o) => [call(ADM, 'cancel', { id: o.id }), call(ADM, 'cancel', { id: o.id })]));
r = await call(ADM, 'boot'); ok(r.data.user.bonus === bonus0, 'double cancel refunds bonus exactly once', { bonus0, now: r.data.user.bonus, withBonus: !!withBonus });
// order flood: the butcher's chat cannot be spammed
let lim = null; for (let i = 0; i < 10 && !lim; i++) { const x = await call(ADM, 'order', { items: [{ pid: 'suyak', kg: 1 }], mode: 'olib', phone: '+998901234567' }); if (x.status === 400 && x.code === 'limit') lim = i; }
ok(lim !== null && lim <= 5, 'order flood stopped by limit', lim);
r = await call(ADM, 'order', { items: [{ pid: 'suyak', kg: 1 }], mode: 'olib', phone: '12' }); ok(r.status === 400, 'junk phone refused');
// paid order cannot be re-weighed or cancelled by the customer, payment replay is ignored
await bot({ update_id: 40, message: { message_id: 40, chat: { id: 1000, type: 'private' }, from: { id: 1000, first_name: 'Q' }, photo: [{ file_id: 'PHOTO_ID_1234567890abcdefghij' }], caption: `#${o2.id} 9.5` } });
r = await call(U1, 'orders'); let po = r.data.find((x) => x.id === o2.id);
ok(po.final_total === w2.final_total && po.paid_amount === w2.final_total && po.pay_charge_id === undefined && (await (await fetch(B + '/__sql', { method: 'POST', body: JSON.stringify({ q: 'SELECT pay_charge_id AS c FROM qv_orders WHERE id = ' + po.id }) })).json())[0].c === 'tg_ch_1', 'paid order cannot be re-weighed; charge ids kept on the server', po);
r = await call(U1, 'cancel', { id: o2.id }); ok(r.status === 400, 'customer cannot cancel a paid order');
const before = (await log()).length;
await bot({ update_id: 41, message: { message_id: 41, chat: { id: 2000, type: 'private' }, from: { id: 2000 }, successful_payment: { currency: 'UZS', total_amount: w2.final_total * 100, invoice_payload: inv.body.payload, telegram_payment_charge_id: 'tg_ch_2' } } });
L = await log(); ok(L.slice(before).some((x) => /Kutilmagan to‘lov/.test(x.body.text || '')) && !L.slice(before).some((x) => x.body.chat_id === 2000), 'payment replay not counted twice');
await bot({ update_id: 42, pre_checkout_query: { id: 'pc3', from: { id: 2000 }, currency: 'USD', total_amount: w2.final_total * 100, invoice_payload: inv.body.payload } });
L = await log(); ok(L.filter((x) => x.method === 'answerPreCheckoutQuery').pop().body.ok === false, 'pre-checkout in other currency refused');
// spam actions
r = await call(U1, 'rate', { id: 1001, rating: 1 }); ok(r.status === 400, 'cannot rate the same order twice');
r = await call(U3, 'order', { items: [{ pid: 'son', kg: 1 }], mode: 'olib' }); const o9 = r.data;
r = await call(U3, 'rate', { id: o9.id, rating: 1 }); ok(r.status === 400, 'cannot rate an unfinished order');
r = await call(U3, 'coming', { id: o9.id, minutes: 5 }); const r2 = await call(U3, 'coming', { id: o9.id, minutes: 5 });
ok(r.ok && !r.data.skipped && r2.data.skipped === true, '"I am coming" sent once per 10 min');
for (let i = 0; i < 3; i++) await call(U3, 'complaint', { id: o9.id, text: 'test ' + i });
r = await call(U3, 'complaint', { id: o9.id, text: 'spam' }); ok(r.status === 400 && r.code === 'limit', 'complaint flood limited');
// group view no longer leaks neighbours' Telegram ids
r = await call(U3, 'groupGet', { code }); ok(r.ok && r.data.members.every((m) => !('uid' in m)) && !('owner' in r.data), 'group hides member ids', r.data && r.data.members);
// settings typos and prototype tricks
r = await fetch(B + '/api/v1', { method: 'POST', headers: { 'content-type': 'application/json', 'x-init-data': initData(ADM) }, body: '{"action":"admin.settings","settings":{"bargain":{"floorPercent":90},"evening":{"percent":-5},"__proto__":{"polluted":true}}}' }).then((x) => x.json());
ok(r.ok && r.data.bargain.floorPercent === 20 && r.data.evening.percent === 0 && ({}).polluted === undefined && r.data.polluted === undefined, 'settings clamped, __proto__ ignored', r.data && r.data.bargain);
await call(ADM, 'admin.settings', { settings: { bargain: { floorPercent: 5 }, evening: { percent: 5 } } });

console.log('new features');
const U4 = { id: 4000, first_name: 'Sardor' }, U5 = { id: 5000, first_name: 'Jasur' }, U6 = { id: 6000, first_name: 'Malika' }, U7 = { id: 7000, first_name: 'Aziz' };
const P = '+998901112233';
const q = (text) => fetch(B + '/__sql', { method: 'POST', body: JSON.stringify({ q: text }) }).then((x) => x.json());
await call(ADM, 'admin.settings', { settings: { hours: { open: '00:00', close: '23:59', days: [0, 1, 2, 3, 4, 5, 6] }, evening: { enabled: true, from: '23:58', to: '23:59', percent: 5 },
  loyalty: { enabled: true, everyKg: 2, giftKg: 1, giftPid: 'suyak' }, noShowBlock: 2, bargainPerDay: 2,
  share: { enabled: true, id: 'hayit-test', title_uz: 'Buqa hissasi', title_ru: 'Доля', shares: 3, price: 1000000 } } });
// daily stock
r = await call(ADM, 'admin.stock', { id: 'son', kg: 5 }); ok(r.ok && r.data.find((p) => p.id === 'son').left === 5, 'butcher sets 5 kg of son for today');
r = await call(U4, 'order', { items: [{ pid: 'son', kg: 4, cut: 'kubik' }], mode: 'olib', phone: P }); const s1 = r.data;
ok(r.ok && Number((await q('SELECT reserved FROM qv_orders WHERE id = ' + s1.id))[0].reserved.items.son) === 4, '4 kg reserved by an order', r);
r = await call(null, 'boot'); ok(r.data.products.find((p) => p.id === 'son').left === 1, 'customers see 1 kg left');
r = await call(U4, 'quote', { items: [{ pid: 'son', kg: 2, cut: 'kubik' }], mode: 'olib' }); ok(r.data.errors.includes('out_of_stock') && r.data.lines[0].left === 1, 'quote shows shortage');
r = await call(U4, 'order', { items: [{ pid: 'son', kg: 2, cut: 'kubik' }], mode: 'olib', phone: P }); ok(r.status === 400 && r.code === 'out_of_stock', 'cannot order more than left', r);
r = await call(U4, 'cancel', { id: s1.id }); r = await call(null, 'boot'); ok(r.data.products.find((p) => p.id === 'son').left === 5, 'cancel gives the kg back');
const fut = new Date(Date.now() + 5 * 3600e3 + 3 * 86400e3).toISOString().slice(0, 10);
r = await call(U4, 'order', { items: [{ pid: 'son', kg: 8, cut: 'kubik' }], mode: 'olib', phone: P, date: fut }); ok(r.ok && !r.data.reserved && r.data.scheduled === fut, 'future-date order does not use today’s stock', r);
await call(U4, 'cancel', { id: r.data.id });
r = await call(ADM, 'admin.stock', { id: 'son', kg: null }); ok(r.data.find((p) => p.id === 'son').left === null, 'stock counting can be switched off');
// wedding deposit
r = await call(U6, 'quote', { items: [{ pid: 'son', kg: 15, cut: 'kubik' }], mode: 'olib', date: fut }); const depQ = r.data;
ok(depQ.deposit === Math.round(depQ.total * 0.3 / 1000) * 1000 && depQ.depositRule.refundDays === 2, 'big future order needs 30% deposit', depQ.deposit);
r = await call(U6, 'order', { items: [{ pid: 'son', kg: 15, cut: 'kubik' }], mode: 'olib', phone: P, date: fut, pay: 'karta' }); const d1 = r.data;
ok(r.ok && d1.deposit === depQ.deposit && d1.deposit_paid === 0, 'order keeps the deposit', r);
r = await call(U6, 'payLink', { id: d1.id, kind: 'dep' }); ok(r.ok && r.data.amount === d1.deposit, 'deposit invoice');
L = await log(); const dinv = L.filter((x) => x.method === 'createInvoiceLink').pop();
ok(dinv.body.payload === `dep:${d1.id}:${d1.deposit}` && dinv.body.prices[0].amount === d1.deposit * 100, 'deposit invoice payload and amount');
await bot({ update_id: 60, pre_checkout_query: { id: 'pd1', from: { id: 6000 }, currency: 'UZS', total_amount: d1.deposit * 100, invoice_payload: dinv.body.payload } });
L = await log(); ok(L.filter((x) => x.method === 'answerPreCheckoutQuery').pop().body.ok === true, 'deposit pre-checkout approved');
await bot({ update_id: 61, message: { message_id: 61, chat: { id: 6000, type: 'private' }, from: { id: 6000 }, successful_payment: { currency: 'UZS', total_amount: d1.deposit * 100, invoice_payload: dinv.body.payload, telegram_payment_charge_id: 'dep_ch' } } });
r = await call(U6, 'orders'); let d2 = r.data.find((x) => x.id === d1.id); ok(d2.deposit_paid === d1.deposit, 'deposit recorded');
await call(ADM, 'admin.stage', { id: d1.id, stage: 1 }); await call(ADM, 'admin.weigh', { id: d1.id, kgs: [15] });
r = await call(U6, 'payLink', { id: d1.id }); ok(r.ok && r.data.amount === d2.total - d1.deposit, 'final payment is total minus deposit', r.data);
// shares
r = await call(U7, 'boot'); ok(r.data.share.enabled && r.data.share.left === 3, 'share offer visible');
r = await call(U7, 'shareBook', { count: 2, phone: P }); ok(r.ok && r.data.left === 1 && r.data.mine[0].amount === 2000000, 'two shares booked', r);
r = await call(U4, 'shareBook', { count: 2, phone: P }); ok(r.status === 400 && r.code === 'full', 'cannot book more than left');
const race = await Promise.all([call(U5, 'shareBook', { count: 1, phone: P }), call(U6, 'shareBook', { count: 1, phone: P })]);
ok(race.filter((x) => x.ok).length === 1, 'last share cannot be taken twice', race.map((x) => x.code || 'ok'));
const sh = (await call(U7, 'shareGet')).data.mine[0];
r = await call(U7, 'payLink', { id: sh.id, kind: 'share' }); L = await log(); const sinv = L.filter((x) => x.method === 'createInvoiceLink').pop();
await bot({ update_id: 62, pre_checkout_query: { id: 'ps1', from: { id: 7000 }, currency: 'UZS', total_amount: sinv.body.prices[0].amount, invoice_payload: sinv.body.payload } });
await bot({ update_id: 63, message: { message_id: 63, chat: { id: 7000, type: 'private' }, from: { id: 7000 }, successful_payment: { currency: 'UZS', total_amount: sinv.body.prices[0].amount, invoice_payload: sinv.body.payload, telegram_payment_charge_id: 'sh_ch' } } });
r = await call(U7, 'shareGet'); ok(r.data.mine[0].paid === true, 'share paid');
r = await call(U7, 'shareCancel', { id: sh.id }); ok(r.status === 400, 'paid share cannot be cancelled by customer');
r = await call(ADM, 'admin.shareCancel', { id: sh.id }); L = await log(); ok(r.ok && r.data.taken <= 1 && /qaytaring/.test(L.filter((x) => x.method === 'sendMessage').pop().body.text), 'butcher cancels and is told to refund');
// loyalty gift
r = await call(U7, 'order', { items: [{ pid: 'son', kg: 3, cut: 'kubik' }], mode: 'olib', phone: P }); const l1 = r.data;
await call(ADM, 'admin.stage', { id: l1.id, stage: 1 }); await call(ADM, 'admin.weigh', { id: l1.id, kgs: [3] }); await call(ADM, 'admin.stage', { id: l1.id, stage: 3 }); await call(ADM, 'admin.stage', { id: l1.id, stage: 4 });
r = await call(U7, 'boot'); ok(r.data.user.gifts === 1 && r.data.user.loyal_kg === 3, 'finished 3 kg earns a gift', r.data.user);
L = await log(); ok(L.some((x) => x.body.chat_id === 7000 && /sovg‘a/.test(x.body.text || '')), 'customer told about the gift');
r = await call(U7, 'quote', { items: [{ pid: 'boyin', kg: 1, cut: 'kubik' }], mode: 'olib' }); const gl = r.data.lines.find((l) => l.gift);
ok(gl && gl.pid === 'suyak' && gl.sum === 0 && r.data.goods === r.data.lines[0].sum, 'gift bone added free to next quote', r.data.lines);
r = await call(U7, 'order', { items: [{ pid: 'boyin', kg: 1, cut: 'kubik' }], mode: 'olib', phone: P }); const g1 = r.data;
ok(g1.gift_kg === 1 && g1.items.some((i) => i.gift), 'order carries the gift');
r = await call(U7, 'boot'); ok(r.data.user.gifts === 0, 'gift used');
await call(U7, 'cancel', { id: g1.id }); r = await call(U7, 'boot'); ok(r.data.user.gifts === 1, 'cancel returns the gift');
// no-shows and blocking
for (let i = 0; i < 2; i++) {
  const o = (await call(U5, 'order', { items: [{ pid: 'suyak', kg: 1 }], mode: 'olib', phone: P })).data;
  await call(ADM, 'admin.stage', { id: o.id, stage: 1 });
  r = await call(ADM, 'admin.noShow', { id: o.id });
}
ok(r.ok && r.data.status === 'cancelled' && r.data.cancel_reason === 'Mijoz kelmadi', 'no-show closes the order');
r = await call(U5, 'boot'); ok(r.status === 400 && r.code === 'blocked', 'customer blocked after 2 no-shows');
r = await call(ADM, 'admin.boot'); ok(r.data.blocked.some((u) => u.id === 5000) && r.data.recent.some((o) => o.customer && o.customer.blocked), 'butcher sees blocked list and flags');
await call(ADM, 'admin.block', { userId: 5000, blocked: false }); r = await call(U5, 'boot'); ok(r.ok, 'butcher can unblock');
// forgotten orders close themselves
r = await call(U4, 'order', { items: [{ pid: 'suyak', kg: 1 }], mode: 'olib', phone: P }); const st1 = r.data;
await q(`UPDATE qv_orders SET created_at = now() - interval '30 hours' WHERE id = ${st1.id}`);
await q(`UPDATE qv_settings SET value = jsonb_set(value, '{lastStale}', '0') WHERE key = 'main'`);
r = await call(ADM, 'admin.boot'); ok(r.data.recent.some((o) => o.id === st1.id && o.status === 'cancelled' && /avtomatik/.test(o.cancel_reason)), 'order nobody accepted for 30 h is closed', r.data.recent.find((o) => o.id === st1.id));
// bargaining limit (2 offers a day)
const bq = (o) => call(U6, 'quote', { items: [{ pid: 'boyin', kg: 2, cut: 'kubik' }], mode: 'olib', hg: 'offer', offer: o });
await bq(150000); await bq(160000); r = await bq(170000);
ok(r.data.bargain && r.data.bargain.status === 'limit' && r.data.bargain.say.uz && r.data.goods === r.data.base, 'after the daily number of turns the butcher stops haggling kindly', r.data.bargain);
// subscription reminder → one tap order
r = await call(U7, 'subSave', { items: [{ pid: 'boyin', kg: 1, cut: 'kubik' }], weekday: new Date(Date.now() + 5 * 3600e3).getUTCDay() });
await q(`UPDATE qv_subscriptions SET last_sent = NULL WHERE user_id = 7000`);
await fetch(B + '/api/cron', CRON); L = await log(); const rem = L.filter((x) => x.body.chat_id === 7000 && x.body.reply_markup).pop();
const cb = rem.body.reply_markup.inline_keyboard[0][0].callback_data;
ok(/^sb:\d+$/.test(cb), 'reminder has a one-tap button', rem.body.reply_markup);
const before7 = (await call(U7, 'orders')).data.length;
await bot({ update_id: 70, callback_query: { id: 'cb70', from: { id: 7000 }, data: cb, message: { message_id: 9, chat: { id: 7000 } } } });
L = await log(); const ans = L.filter((x) => x.method === 'answerCallbackQuery').pop();
ok((await call(U7, 'orders')).data.length === before7 + 1 && /#\d+/.test(ans.body.text), 'one tap places the order', ans.body);
// evening alert, backup, checklist, profit, Cyrillic voice
await call(U7, 'profile', { notif: { status: true, evening: true } });
c = await (await fetch(B + '/api/cron?job=evening', CRON)).json(); ok(c.ok && c.sent >= 1, 'evening alert sent to subscribers', c);
c = await (await fetch(B + '/api/cron?job=evening', CRON)).json(); ok(c.skipped === 'sent', 'evening alert once a day', c);
r = await call(ADM, 'admin.backup'); L = await log(); const doc = L.filter((x) => x.method === 'sendDocument').pop();
ok(r.ok && r.data.orders > 5 && doc && /qoriev-zaxira-.*\.json\.gz$/.test(doc.body._document), 'backup file sent to the butcher', doc && doc.body);
r = await call(ADM, 'admin.boot'); ok(r.data.checklist.length === 8 && r.data.checklist.some((x) => !x.ok), 'setup checklist');
await call(ADM, 'admin.product', { product: { ...r.data.products.find((p) => p.id === 'son'), cost_price: 80000 } });
r = await call(ADM, 'admin.stats'); ok(r.data.costSet === true && r.data.days[0].profit !== null, 'profit shown once cost price is set', r.data.days[0]);
r = await call(U1, 'parse', { text: 'икки кило сон ёғсиз, ярим кило суяк' }); ok(r.data.items[0].pid === 'son' && r.data.items[0].kg === 2 && r.data.items[0].nofat && r.data.items[1].kg === 0.5, 'voice understands Uzbek Cyrillic', r.data.items);

console.log('crm and announcements');
r = await call(U3, 'admin.customers', {}); ok(r.status === 403, 'customers list closed to customers');
r = await call(ADM, 'admin.customers', { q: '935554433' }); ok(r.ok && r.data.list.length === 1 && r.data.list[0].id === 3000 && r.data.list[0].registered, 'find customer by phone digits', r.data);
r = await call(ADM, 'admin.customers', { q: 'Dilshod aka' }); ok(r.data.list.some((u) => u.id === 3000), 'find customer by name');
await call({ id: 5990, first_name: 'Faqat ko‘rgan' }, 'boot'); // whoever ordered is registered by the order itself
r = await call(ADM, 'admin.customers', { filter: 'unreg' }); ok(r.data.list.length > 0 && r.data.list.every((u) => !u.registered) && r.data.total >= r.data.list.length, 'filter: not registered');
r = await call(ADM, 'admin.customer', { id: 2000 }); ok(r.ok && r.data.user.id === 2000 && r.data.orders.length > 0 && r.data.orders.every((o) => o.user_id === 2000), 'customer card with order history');
r = await call(ADM, 'admin.messageUser', { userId: 2000, text: 'Salom! Bugun yangi go‘sht.' }); L = await log();
ok(r.ok && L.filter((x) => x.method === 'sendMessage').pop().body.text.includes('Bugun yangi go‘sht'), 'butcher writes to a customer');
// release note: everybody who was here at release gets it once; newcomers never get an old note
await q(`UPDATE qv_users SET news_version = NULL`); // pretend all current customers are from before the release
await q(`DELETE FROM qv_settings WHERE key = 'announce_state'`);
r = await call(ADM, 'admin.announce'); const ann0 = r.data;
ok(ann0.latest.version && ann0.pending > 3 && ann0.sent === 0 && /Nimalar yangi/.test(ann0.preview), 'release note ready for existing customers', ann0);
await call(ADM, 'admin.settings', { settings: { shop: { name: "Qoriev's" } } }); // a settings save must not reset the progress
r = await call(ADM, 'admin.announce', { send: true }); ok(r.ok && r.data.done && r.data.sent >= 3, 'announcement sent to everyone who was here', r.data);
L = await log(); const isNote = (x) => x.method === 'sendMessage' && /Nimalar yangi|Что нового/.test(x.body.text || '');
const got = L.filter(isNote);
const per = {}; got.forEach((x) => { per[x.body.chat_id] = (per[x.body.chat_id] || 0) + 1; });
ok(Object.values(per).every((n) => n === 1) && got.every((x) => x.body.parse_mode === 'HTML' && x.body.reply_markup.inline_keyboard[0][0].web_app), 'each customer gets it once, styled, with a button', per);
// a brand-new customer registers after the release
const NEWBIE = { id: 9100, first_name: 'Nodira' };
const nb = (id, extra) => bot({ update_id: 900 + id, message: { message_id: 900 + id, chat: { id: 9100, type: 'private' }, from: NEWBIE, ...extra } });
await nb(1, { text: '/start' }); await nb(2, { contact: { user_id: 9100, phone_number: '998907770011' } }); await nb(3, { text: 'Nodira' }); await nb(4, { text: 'Yunusobod 4-kvartal, 7-uy' });
await call(ADM, 'admin.announce', { send: true }); await fetch(B + '/api/cron', CRON);
L = await log(); ok(!L.some((x) => isNote(x) && x.body.chat_id === 9100), 'a newcomer never receives the old release note');
ok(L.filter(isNote).length === got.length, 'nobody got it a second time (manual send, cron, bot activity)');
r = await call(ADM, 'admin.announce'); ok(r.data.done && r.data.pending === 0, 'state: done, nobody waiting', r.data);

console.log('promo codes, reviews, favourites, cart reminder, report, video');
{
const V = { id: 9300, first_name: 'Malika Karimova', language_code: 'uz' }, V2 = { id: 9301, first_name: 'Bek' }, V3 = { id: 9302, first_name: 'Olim', language_code: 'ru' };
for (const u of [V, V2, V3]) await call(u, 'boot');
await call(ADM, 'admin.settings', { settings: { evening: { enabled: false }, hours: { open: '00:00', close: '23:59', days: [0, 1, 2, 3, 4, 5, 6] } } });
await q(`UPDATE qv_products SET stock = 'bor', active = true`); for (const p of ['son', 'boyin', 'suyak']) await call(ADM, 'admin.stock', { id: p, kg: null });
const jobs = async (min) => (await fetch(B + '/__jobs?min=' + min)).json();
r = await call(U1, 'admin.promos'); ok(r.status === 403, 'promo codes are the butcher’s business', r);
r = await call(ADM, 'admin.promoSave', { promo: { code: 'qoriev-10', kind: 'percent', value: 10, min_goods: 100000, per_user: 1, note: 'Instagram' } }); ok(r.ok && r.data.some((p) => p.code === 'QORIEV10' && p.orders === 0), 'code saved, written in capitals', r);
r = await call(ADM, 'admin.promoSave', { promo: { code: 'BIG', kind: 'percent', value: 95 } }); ok(r.data.find((p) => p.code === 'BIG').value === 50, 'never more than 50%');
r = await call(ADM, 'admin.promoSave', { promo: { code: 'x', value: 5 } }); ok(!r.ok, 'too short a code refused');
const two2 = [{ pid: 'son', kg: 2, cut: 'kubik' }];
r = await call(V, 'quote', { items: two2, mode: 'olib' }); const plain = r.data; ok(plain.promo === null, 'no code, no promo');
r = await call(V, 'quote', { items: two2, mode: 'olib', promo: ' qoriev10 ' }); ok(r.data.promo.ok && r.data.promo.sum === Math.round(plain.base / 1000) * 100 && r.data.total === plain.total - r.data.promo.sum, 'code takes 10% off the meat', r.data.promo);
r = await call(V, 'quote', { items: [{ pid: 'suyak', kg: .5, cut: 'butun' }], mode: 'olib', promo: 'QORIEV10' }); ok(r.data.promo.why === 'min' && /so‘mdan/.test(r.data.promo.uz), 'small basket: says from what sum it works', r.data.promo);
r = await call(V, 'quote', { items: two2, mode: 'olib', promo: 'YOQ' }); ok(r.data.promo.why === 'none' && r.data.total === plain.total, 'unknown code changes nothing');
r = await call(V, 'order', { items: two2, mode: 'olib', phone: '+998901234567', pay: 'naqd', tolerance: true, promo: 'QORIEV10' }); const po = r.data; ok(r.ok && po.promo.code === 'QORIEV10' && po.total === plain.total - po.promo.sum && po.cost === undefined && po.review_ok === undefined, 'order keeps the discount, hides the butcher’s numbers', r);
L = await log(); ok(L.some((x) => x.body.chat_id === 1000 && /Promokod QORIEV10/.test(x.body.text || '')), 'butcher sees the code in the order');
r = await call(V, 'quote', { items: two2, mode: 'olib', promo: 'QORIEV10' }); ok(r.data.promo.why === 'used', 'one use per person');
r = await call(V, 'order', { items: two2, mode: 'olib', phone: '+998901234567', promo: 'QORIEV10' }); ok(!r.ok && r.code === 'promo', 'second order with it refused', r);
await call(V, 'cancel', { id: po.id }); r = await call(V, 'quote', { items: two2, mode: 'olib', promo: 'QORIEV10' }); ok(r.data.promo.ok, 'cancelled order gives the code back', r.data.promo);
r = await call(V, 'order', { items: two2, mode: 'olib', phone: '+998901234567', tolerance: true, promo: 'QORIEV10' }); const po2 = r.data;
await call(ADM, 'admin.stage', { id: po2.id, stage: 1 }); r = await call(ADM, 'admin.weigh', { id: po2.id, kgs: [2.05] }); ok(r.data.promo.sum > po2.promo.sum && r.data.final_total === r.data.final_goods - r.data.promo.sum, 'discount follows the scale', [r.data.promo, r.data.final_goods, r.data.final_total]);
await call(ADM, 'admin.costs', { costs: { son: 80000, boyin: 70000, suyak: 10000 } });
for (const s2 of [3, 4]) await call(ADM, 'admin.stage', { id: po2.id, stage: s2 });
const [{ cost }] = await q(`SELECT cost FROM qv_orders WHERE id = ${po2.id}`); ok(cost === 164000 + (po2.bonus_bone || 0) * 10000, 'cost of the meat kept with the order', cost);
await call(ADM, 'admin.costs', { costs: { son: 95000 } }); const [{ cost: c2 }] = await q(`SELECT cost FROM qv_orders WHERE id = ${po2.id}`); ok(c2 === cost, 'a new cost price does not rewrite old profit');
r = await call(ADM, 'admin.promos'); let pc = r.data.find((p) => p.code === 'QORIEV10'); ok(pc.orders === 1 && pc.people === 1 && pc.revenue > 0 && pc.given > 0 && pc.used === 1, 'butcher sees what the code brought', pc);
await call(ADM, 'admin.promoSave', { promo: { code: 'LAST1', kind: 'sum', value: 5000, per_user: 0, total_limit: 1 } });
const rush = await Promise.all([V, V2, V3].map((u) => call(u, 'order', { items: two2, mode: 'olib', phone: '+998901234567', promo: 'LAST1' }))); ok(rush.filter((x) => x.ok).length === 1, 'three people, one last code: one gets it', rush.map((x) => x.code));
for (const x of rush.filter((y) => y.ok)) await call(ADM, 'admin.cancel', { id: x.data.id });
r = await call(ADM, 'admin.promoSave', { promo: { code: 'BIRINCHI', kind: 'percent', value: 5, first_only: true } }); r = await call(V, 'quote', { items: two2, mode: 'olib', promo: 'BIRINCHI' }); ok(r.data.promo.why === 'first', 'first-order code refused to a regular');
await call(ADM, 'admin.promoSave', { promo: { code: 'ESKI', kind: 'percent', value: 5, until: '2020-01-01' } }); r = await call(V, 'quote', { items: two2, mode: 'olib', promo: 'ESKI' }); ok(r.data.promo.why === 'over', 'expired code');
// the better of the two: haggling or the code
await call(ADM, 'admin.promoSave', { promo: { code: 'KICHIK', kind: 'percent', value: 1, per_user: 0 } });
await call(V2, 'quote', { items: two2, mode: 'olib', hg: 'soft' }); r = await call(V2, 'quote', { items: two2, mode: 'olib', hg: 'accept', promo: 'KICHIK' });
ok(r.data.goods < r.data.base && r.data.promo.ok && r.data.goods - r.data.promo.sum === Math.min(r.data.goods, r.data.base - Math.round(r.data.base / 10000) * 100), 'a small code does not add up with a haggled price', [r.data.base, r.data.goods, r.data.promo]);
r = await call(ADM, 'admin.promoDelete', { code: 'QORIEV10' }); ok(r.data.find((p) => p.code === 'QORIEV10').active === false, 'a used code is switched off, not erased');
r = await call(ADM, 'admin.promoDelete', { code: 'ESKI' }); ok(!r.data.find((p) => p.code === 'ESKI'), 'an unused one is erased');

// reviews
r = await call(V, 'rate', { id: po2.id, rating: 5, review: 'Juda yumshoq <b>ekan</b>' }); ok(r.ok, 'rated');
L = await log(); ok(L.some((x) => x.body.chat_id === 1000 && JSON.stringify(x.body.reply_markup || '').includes(`rv:${po2.id}:1`)), 'butcher gets the text with buttons');
r = await call(null, 'boot'); ok(r.data.reviews.by.son.n >= 1 && !r.data.reviews.last.some((x) => x.id === po2.id) && r.data.settings.report === undefined, 'rating counted at once, the text is not shown yet');
await bot({ update_id: 9901, callback_query: { id: '1', from: { id: 9301 }, data: `rv:${po2.id}:1`, message: { chat: { id: 9301 }, message_id: 5 } } }); r = await call(null, 'reviews', { pid: 'son' }); ok(r.status === 401 || !r.data.list.length, 'a stranger cannot approve');
await bot({ update_id: 9902, callback_query: { id: '2', from: { id: 1000 }, data: `rv:${po2.id}:1`, message: { chat: { id: 1000 }, message_id: 6 } } });
r = await call(V2, 'reviews', { pid: 'son' }); ok(r.data.list.length === 1 && r.data.list[0].name === 'Malika' && !JSON.stringify(r.data).includes('Karimova') && !JSON.stringify(r.data).includes('99890'), 'approved: everybody sees it, first name only', r.data);
r = await call(V2, 'reviews', { pid: 'boyin' }); ok(!r.data.list.length, 'only on the product that was bought');
r = await call(ADM, 'admin.reviewSet', { id: po2.id, ok: false }); r = await call(V2, 'reviews', { pid: 'son' }); ok(!r.data.list.length, 'butcher can hide it again');

// favourites
r = await call(V, 'favSave', { favs: [{ pid: 'son', kg: 2, cut: 'kubik', nofat: true }, { pid: 'yoq', kg: 1 }] }); ok(r.data.length === 1, 'favourites saved, unknown products dropped', r);
r = await call(V, 'boot'); ok(r.data.user.favs[0].cut === 'kubik' && r.data.user.favs[0].nofat === true && r.data.user.cart === undefined, 'favourites come back on another phone');

// forgotten cart
const nudges = async (id) => (await log()).map(said).filter((x) => x.body.chat_id === id && /Savatingizda go‘sht qoldi|не закончили заказ/.test(x.body.text || ''));
await call(V, 'cartSave', { items: two2 }); await call(V3, 'cartSave', { items: two2 }); await jobs(720); ok(!(await nudges(9300)).length, 'fresh cart: silence');
await q(`UPDATE qv_users SET cart_at = now() - interval '2 hours' WHERE id IN (9300, 9302)`); await jobs(720); ok(!(await nudges(9300)).length, 'still in the app: silence');
await q(`UPDATE qv_users SET last_seen = now() - interval '2 hours' WHERE id IN (9300, 9302)`); await jobs(8 * 60); ok(!(await nudges(9300)).length, 'before nine: silence');
await Promise.all([jobs(720), jobs(720), jobs(720)]); let nd = await nudges(9300); ok(nd.length === 1 && /cart=son-2-kubik/.test(nd[0].body.reply_markup.inline_keyboard[0][0].web_app.url), 'one reminder, even when three servers run at once', nd.length);
nd = await nudges(9302); ok(nd.length === 1 && /кг/.test(nd[0].body.text), 'in the customer’s language');
await jobs(720); ok((await nudges(9300)).length === 1, 'never twice for the same cart');
await call(V, 'cartSave', { items: [{ pid: 'son', kg: 3, cut: 'kubik' }] }); await q(`UPDATE qv_users SET cart_at = now() - interval '2 hours', last_seen = now() - interval '2 hours', cart_nudged = now() - interval '3 hours' WHERE id = 9300`); await jobs(720); ok((await nudges(9300)).length === 1, 'not more than one a day');
await bot({ update_id: 9903, callback_query: { id: '3', from: { id: 9300 }, data: 'nc', message: { chat: { id: 9300 }, message_id: 7 } } }); await q(`UPDATE qv_users SET cart_nudged = NULL, last_seen = now() - interval '2 hours' WHERE id = 9300`); await jobs(720); ok((await nudges(9300)).length === 1, '“do not remind” is respected');
await call(V3, 'cartSave', { items: two2 }); r = await call(V3, 'order', { items: two2, mode: 'olib', phone: '+998901234567' }); const [{ cart: left }] = await q('SELECT cart FROM qv_users WHERE id = 9302'); ok(r.ok && left === null, 'an order empties it');

// evening report
const reps = async () => (await log()).filter((x) => /hisoboti/.test(x.body.text || ''));
await jobs(19 * 60); ok(!(await reps()).length, 'report waits for its hour');
await Promise.all([jobs(20 * 60 + 5), jobs(20 * 60 + 5)]); await jobs(21 * 60); let rp = await reps(); ok(rp.length === 1 && rp[0].body.chat_id === 1000 && /Foyda/.test(rp[0].body.text), 'one report an evening, only to the butcher', rp.map((x) => x.body.text));
console.log(rp[0].body.text.replace(/^/gm, '      '));
r = await call(V, 'admin.report'); ok(r.status === 403, 'customers cannot ask for it');

// today's video
const vid = 'BAACAgIAAxkBAAIBvideo' + 'v'.repeat(30);
await bot({ update_id: 9910, message: { message_id: 1, chat: { id: 9300, type: 'private' }, from: V, video: { file_id: vid, file_size: 1e6 } } }); r = await call(null, 'boot'); ok(!r.data.settings.todayPost.video, 'a customer’s video goes nowhere');
await bot({ update_id: 9911, message: { message_id: 2, chat: { id: 1000, type: 'private' }, from: ADM, caption: 'Yosh buqa', video: { file_id: vid, file_size: 5e6, thumbnail: { file_id: 'AAMCthumb' + 't'.repeat(20) } } } });
r = await call(null, 'boot'); ok(r.data.settings.todayPost.video === vid && r.data.settings.todayPost.text === 'Yosh buqa', 'butcher’s video is on the home page', r.data.settings.todayPost);
let vr = await fetch(`${B}/api/video?id=${vid}`, { headers: { range: 'bytes=0-1' } }); ok(vr.status === 206 && vr.headers.get('content-range') === 'bytes 0-1/5242880' && (await vr.arrayBuffer()).byteLength === 2, 'iPhone’s first question answered');
vr = await fetch(`${B}/api/video?id=${vid}`, { headers: { range: 'bytes=0-' } }); ok(vr.status === 206 && (await vr.arrayBuffer()).byteLength === 3 * 1024 * 1024, 'sent in parts below the server’s limit');
vr = await fetch(`${B}/api/video?id=${vid}`); ok(vr.status === 200 && (await vr.arrayBuffer()).byteLength === 5242880, 'whole video');
vr = await fetch(`${B}/api/video?id=BAACother${'x'.repeat(30)}`); ok(vr.status === 404, 'other files are not served');
await call(ADM, 'admin.settings', { settings: { shop: { name: "Qoriev's" } } }); r = await call(null, 'boot'); ok(r.data.settings.todayPost.video === vid, 'saving settings does not lose the video');
r = await call(ADM, 'admin.videoOff'); ok(r.ok && !r.data.todayPost.video, 'video taken down');
}

// price and discount of one product
console.log('discounts');
{
  const D = { id: 9600, first_name: 'Chegirma' }, day = (n) => new Date(Date.now() + 5 * 3600e3 + n * 86400e3).toISOString().slice(0, 10), son = async () => (await call(D, 'boot')).data.products.find((x) => x.id === 'son');
  const set = (x) => call(ADM, 'admin.price', { id: 'son', price: 110000, wholesale_price: 104000, ...x });
  const was = (await call(ADM, 'admin.boot')).data.products.find((x) => x.id === 'son');
  r = await call(D, 'admin.price', { id: 'son', price: 5000 }); ok(r.status === 403, 'a customer cannot change prices');
  for (const [x, why] of [[{ price: 108 }, 'typo'], [{ price: 110000, sale_price: 110000 }, 'not lower'], [{ sale_price: 9900 }, 'too low'], [{ wholesale_price: 120000 }, 'wholesale above'], [{ sale_price: 99000, sale_until: day(-1) }, 'past day'], [{ sale_price: 99000, sale_until: "1' OR 1=1" }, 'bad day']]) { r = await set(x); ok(r.status === 400, 'refused: ' + why, r); }
  r = await set({}); let p = await son(); ok(r.ok && p.price === 110000 && !p.old && p.wholesale_price === 104000, 'new price reaches customers at once', p);
  r = await set({ sale_price: 99000, sale_until: day(2) }); p = await son(); ok(p.price === 99000 && p.old === 110000 && p.sale_until === day(2) && !p.wholesale_kg && p.sale_price === undefined && p.cost_price == null, 'discount: lower price, old one crossed out, dearer wholesale hidden', p);
  const panel = r.data.find((x) => x.id === 'son'); ok(panel.price === 110000 && panel.sale_price === 99000 && panel.sale_until === day(2), 'the panel keeps both prices', panel);
  r = await call(D, 'quote', { items: [{ pid: 'son', kg: 2, cut: 'kubik' }], mode: 'olib' }); ok(r.data.raw === 198000, 'the cart counts the discount', r.data.raw);
  r = await call(D, 'quote', { items: [{ pid: 'son', kg: 6, cut: 'kubik' }], mode: 'olib' }); ok(r.data.raw === 594000, 'also from the wholesale weight', r.data.raw);
  const o9 = await call(D, 'order', { items: [{ pid: 'son', kg: 1, cut: 'butun' }], mode: 'olib', phone: '+998901239600', slot: 'tez', pay: 'naqd', tolerance: true }); ok(o9.ok && o9.data.items[0].unit === 99000, 'the order is made at the discount price', o9);
  r = await call(ADM, 'admin.ads'); ok(r.data.list[0].id === 'chegirma' && /<s>110 000<\/s> <b>99 000/.test(r.data.list[0].text), 'the discount becomes the first banner', r.data.list[0]);
  await q("UPDATE qv_products SET sale_until = (now() AT TIME ZONE 'Asia/Tashkent')::date WHERE id = 'son'"); ok((await son()).price === 99000, 'works through its last day');
  await q("UPDATE qv_products SET sale_until = (now() AT TIME ZONE 'Asia/Tashkent')::date - 1 WHERE id = 'son'"); p = await son(); ok(p.price === 110000 && !p.old && p.wholesale_price === 104000, 'ends by itself the day after', p);
  r = await set({ sale_price: 100000, sale_until: '' }); ok((await son()).old === 110000, 'without an end day');
  if (o9.ok) { await call(D, 'cancel', { id: o9.data.id }); }
  await call(ADM, 'admin.price', { id: 'son', price: was.price, wholesale_price: was.wholesale_price }); ok((await son()).price === was.price && !(await son()).old, 'taken off');
}
console.log('attacks');
{
const H = { id: 9400, first_name: 'Hacker', language_code: 'uz' }, O = { id: 9401, first_name: 'Egasi' }, C = { id: 9402, first_name: 'Dilnoza', last_name: 'Xolova', username: 'dilnoza' };
for (const u of [H, O, C]) await call(u, 'boot');
const cart = [{ pid: 'son', kg: 2, cut: 'kubik' }];
// secrets of the bargaining
r = await call(null, 'boot'); ok(r.data.settings.bargain.enabled !== undefined && r.data.settings.bargain.floorPercent === undefined && r.data.settings.bargainPerDay === undefined, 'a guest cannot read the butcher’s lowest price', r.data.settings.bargain);
await call(H, 'quote', { items: cart, mode: 'olib', hg: 'soft' }); r = await call(H, 'boot'); ok(r.data.user.haggle === undefined && !/"my":|floorPercent/.test(JSON.stringify(r.data)), 'nor can a customer who is haggling', r.data.user.haggle);
for (const a of ['constructor', 'toString', '__proto__', 'hasOwnProperty', 'valueOf']) { r = await call(H, a); ok(r.status === 404, `"${a}" is not an action`, r); }
r = await call(ADM, 'admin.constructor'); ok(r.status === 404, 'nor in the panel', r.status);
// sign-in
ok((await call(H, 'orders', {}, { age: 3 * 86400 })).status === 401, 'three-day-old sign-in refused');
ok((await call(H, 'orders', {}, { age: -86400 })).status === 401, 'sign-in from the future refused');
r = await call(H, 'orders', {}, { age: 2 * 86400 }); ok(r.code === 'expired', 'the app can say “open me again”', r);
r = await call(H, 'admin.customers'); ok(r.status === 403, 'panel closed to others');
L = await log(); ok(L.some((x) => x.body.chat_id === 1000 && /panel/i.test(x.body.text || '') && /9400/.test(x.body.text || '')), 'the butcher is told about the attempt');
const n0 = (await log()).filter((x) => x.body.chat_id === 1000 && /9400/.test(x.body.text || '')).length; for (let i = 0; i < 5; i++) await call(H, 'admin.boot'); ok((await log()).filter((x) => x.body.chat_id === 1000 && /9400/.test(x.body.text || '')).length === n0, 'once, not every time');
// guessing codes
let slow = false; for (let i = 0; i < 25 && !slow; i++) { r = await call(H, 'quote', { items: cart, mode: 'olib', promo: 'GUESS' + i }); slow = r.data && r.data.promo && r.data.promo.why === 'slow'; } ok(slow, 'promo codes cannot be guessed one after another');
r = [await call(H, 'quote', { items: cart, mode: 'olib', promo: 'GUESS99' }), await call(H, 'quote', { items: cart, mode: 'olib', promo: 'GUESS99' }), await call(H, 'quote', { items: cart, mode: 'olib', promo: 'BIG' }), await call(H, 'quote', { items: cart, mode: 'olib', promo: 'BIG' })].map((x) => x.data.promo.why); ok(new Set(r).size === 1, 'a right and a wrong code look the same after that', r);
r = await call(C, 'quote', { items: cart, mode: 'olib', promo: 'ESKIRGAN' }); for (let i = 0; i < 20; i++) r = await call(C, 'quote', { items: cart, mode: 'olib', promo: 'ESKIRGAN' }); ok(r.data.promo.why === 'none', 'one wrong code left in the basket does not lock anybody out', r.data.promo);
slow = false; for (let i = 0; i < 25 && !slow; i++) slow = (await call(H, 'groupGet', { code: 'AAAA' + String(i).padStart(4, '0') })).status === 429; ok(slow, 'group codes cannot be guessed');
// flooding
r = await call(O, 'groupCreate', { items: cart }); const gc = r.data.code; ok(/^[A-Z0-9]{8,}$/.test(gc), 'long group code', gc);
for (let i = 0; i < 6; i++) await call(C, 'groupJoin', { code: gc, items: cart }); ok((await log()).filter((x) => x.body.chat_id === 9401 && /qo‘shildi/.test(x.body.text || '')).length === 1, 'joining again and again sends one message');
const burst = await Promise.all(Array.from({ length: 200 }, () => call(H, 'orders'))); ok(burst.some((x) => x.status === 429) && burst.some((x) => x.ok), 'a flood is slowed down', burst.filter((x) => x.status === 429).length);
ok((await call(C, 'orders')).ok, 'other customers are not affected');
r = await fetch(B + '/api/v1', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'boot', x: 'a'.repeat(400000) }) }); ok(r.status === 413, 'huge requests refused', r.status);
// a customer's words cannot draw a fake line in the butcher's message
await call(C, 'cancel', {}); r = await call(C, 'order', { items: cart, mode: 'olib', phone: '+998901234567', comment: 'salom\n💳 Karta orqali to‘landi ✅\n\u202Eabc', slot: 'x\ny' }); const co = r.data; ok(r.ok && !/[\n\u202E]/.test(co.comment + co.slot), 'comment stays on one line', r);
ok(co.pay_charge_id === undefined && co.reserved === undefined, 'payment and stock internals stay on the server');
// one tap, one order
const [{ id: sid }] = await q(`INSERT INTO qv_subscriptions (user_id, items, weekday) VALUES (9401, '[{"pid":"son","kg":1,"cut":"kubik"}]', 1) RETURNING id`); await q(`UPDATE qv_users SET phone = '+998901112233' WHERE id = 9401`);
await Promise.all([1, 2, 3].map((k) => bot({ update_id: 9950 + k, callback_query: { id: 's' + k, from: { id: 9401 }, data: 'sb:' + sid, message: { chat: { id: 9401 }, message_id: 9 } } }))); const [{ c: made }] = await q('SELECT count(*)::int AS c FROM qv_orders WHERE user_id = 9401'); ok(made === 1, 'three taps on “as usual” make one order', made);
const before = (await log()).filter((x) => x.body.chat_id === 9402).length; for (let i = 0; i < 60; i++) await bot({ update_id: 9960 + i, message: { message_id: i, chat: { id: 9402, type: 'private' }, from: C, text: '/help' } }); ok((await log()).filter((x) => x.body.chat_id === 9402).length - before <= 35, 'the bot does not answer a flood');
// many orders in the same second
const F = { id: 9410, first_name: 'Flood' }, N = { id: 9411, first_name: 'Yangi' }; for (const u of [F, N]) await call(u, 'boot');
const many = await Promise.all(Array.from({ length: 15 }, () => call(F, 'order', { items: cart, mode: 'olib', phone: '+998901234567' }))); const [{ c: act }] = await q(`SELECT count(*)::int AS c FROM qv_orders WHERE user_id = 9410 AND status = 'active'`); ok(act >= 1 && act <= 5, 'fifteen orders at once: never more than five open', [act, many.map((x) => x.code)]);
await call(ADM, 'admin.stock', { id: 'boyin', kg: 60 }); r = await call(N, 'order', { items: [{ pid: 'boyin', kg: 50, cut: 'butun' }], mode: 'olib', phone: '+998901234568' }); const big = r.data, bp = (await call(ADM, 'admin.boot')).data.products.find((p) => p.id === 'boyin');
ok(r.ok && bp.left === 60 && (await log()).some((x) => x.body.chat_id === 1000 && new RegExp(`#${big.id}: yangi mijoz, 50 kg`).test(x.body.text || '')), 'a stranger’s 50 kg does not empty the counter; the butcher is told to call', [r, bp.left]); await call(ADM, 'admin.cancel', { id: big.id }); await call(ADM, 'admin.stock', { id: 'boyin', kg: null });
r = await call(N, 'order', { items: cart, mode: 'olib', phone: '+000000000' }); ok(r.code === 'phone', 'zeros are not a phone', r);
r = await call(N, 'order', { items: cart, mode: 'olib', phone: '+998901234568', date: '2026-12-99' }); ok(r.status !== 500, 'a day that does not exist', r); if (r.ok) await call(ADM, 'admin.cancel', { id: r.data.id });
r = await call(N, 'rate', { id: 'abc', rating: 5 }); ok(r.status === 400, 'a strange id is just not found', r.status);
r = await call(N, 'profile', { addresses: [{ text: 'a'.repeat(199) + '😀' }] }); ok(r.ok && r.data.addresses[0].text.length === 199, 'an emoji cut in half does not break the save', r);
// the server's own state
r = await (await fetch(B + '/api/setup')).json(); ok(r.dbOk === true && r.cronSecret === undefined && r.dbKind === undefined && typeof r.admins !== 'number', 'setup page tells strangers nothing', r);
// database: closed to Supabase's public API roles
const tabs = await q(`SELECT relname, relrowsecurity FROM pg_class WHERE relname LIKE 'qv\\_%' AND relkind = 'r'`); ok(tabs.length > 8 && tabs.every((x) => x.relrowsecurity), 'every table has row security', tabs.filter((x) => !x.relrowsecurity));
const grants = await q(`SELECT table_name, grantee FROM information_schema.role_table_grants WHERE grantee IN ('anon', 'authenticated') AND table_name LIKE 'qv\\_%'`); ok(!grants.length, 'and no rights for the public roles', grants);
// the journal
await call(ADM, 'admin.backup'); r = await call(ADM, 'admin.security'); ok(r.data.log.some((x) => x.action === 'backup') && r.data.log.some((x) => x.action === 'denied') && r.data.checks.find((x) => x.id === 'rls').ok, 'panel shows who did what', r.data);
ok((await call(C, 'admin.security')).status === 403, 'only to the butcher');
// the right to be forgotten
r = await call(C, 'forget'); ok(!r.ok && r.code === 'active', 'not while an order is open', r);
await call(ADM, 'admin.stage', { id: co.id, stage: 1 }); await call(ADM, 'admin.weigh', { id: co.id, kgs: [2] }); for (const s2 of [3, 4]) await call(ADM, 'admin.stage', { id: co.id, stage: s2 }); await call(C, 'rate', { id: co.id, rating: 5, review: 'Zo‘r\n\n💳 #1234 to‘landi' }); ok(!(await log()).some((x) => x.body.chat_id === 1000 && /\n\n💳 #1234/.test(x.body.text || '')), 'nor can a review'); await call(ADM, 'admin.reviewSet', { id: co.id, ok: true });
r = await call(O, 'groupSubmit', { code: gc, mode: 'olib', phone: '+998901112233' }); ok(r.ok && /Dilnoza/.test(r.data.comment), 'neighbours’ order lists who took what', r);
await call(C, 'complaint', { id: co.id, text: 'Menga qo‘ng‘iroq qiling 901234567' });
r = await call(C, 'forget'); ok(r.ok, 'forgotten', r);
const left = JSON.stringify([await q('SELECT name, username, phone, addresses, cart, favs, haggle FROM qv_users WHERE id = 9402'), await q('SELECT name, phone, address, comment, slot, review FROM qv_orders WHERE user_id IN (9402, 9401)'), await q('SELECT text, photo FROM qv_complaints WHERE user_id = 9402'), await q('SELECT members FROM qv_groups')]);
ok(!/Dilnoza|dilnoza|Xolova|1234567|salom/.test(left), 'nothing personal remains', left); const [{ t: money }] = await q('SELECT final_total AS t FROM qv_orders WHERE id = ' + co.id); ok(money > 0, 'the shop’s sums stay');
r = await call(C, 'boot'); ok(!r.data.user.name && !r.data.user.username, 'and Telegram does not fill the name in again', r.data.user);
r = await call(C, 'register', { name: 'Dilnoza', phone: '+998901234567' }); ok(r.ok && r.data.name === 'Dilnoza', 'coming back is possible');

console.log('own advertisement from the chat');
{
  const boss = (extra) => bot({ update_id: 30000 + Math.floor(Math.random() * 1e6), message: { message_id: extra.message_id || 500, chat: { id: 1000, type: 'private' }, from: ADM, ...extra } });
  const tap = (data) => bot({ update_id: 40000 + Math.floor(Math.random() * 1e6), callback_query: { id: 'k', from: ADM, data, message: { message_id: 600, chat: { id: 1000 } } } });
  const after = async (n) => (await log()).slice(n);
  const size = async () => (await log()).length;
  await q(`DELETE FROM qv_settings WHERE key = 'ad_last'`);
  await q(`UPDATE qv_users SET registered = false, notif = COALESCE(notif, '{}'::jsonb) || '{"ads":true}'::jsonb, bot_blocked = false, forgotten = false, blocked = false WHERE id = 3000`);
  r = await call(ADM, 'admin.promoSave', { promo: { code: 'YANGI5', kind: 'percent', value: 5, per_user: 1 } }); ok(r.ok, 'a promo code for the advertisement', r);
  let n = await size(); await msg(900, { text: '/reklama' }); ok(!(await after(n)).some((x) => /Yangi reklama/.test(x.body.text || '')), 'a customer cannot start one');
  n = await size(); await boss({ text: '/reklama' }); ok((await after(n)).some((x) => /Yangi reklama/.test(x.body.text || '')), '/reklama asks for the content');
  const words = 'Yangi go‘sht! YANGI5 bilan 5% chegirma';
  n = await size(); await boss({ message_id: 501, photo: [{ file_id: 'small' }, { file_id: 'BIG' }], caption: words, caption_entities: [{ type: 'bold', offset: 0, length: 10 }] });
  let got = await after(n); const prev = got.find((x) => x.method === 'sendPhoto'), ctl = got.find((x) => x.method === 'sendMessage');
  ok(prev && prev.body.chat_id === 1000 && prev.body.photo === 'BIG' && prev.body.caption === words && prev.body.caption_entities[0].type === 'bold', 'preview: the picture and words as typed', prev);
  ok(prev && /Ro‘yxatdan/.test(prev.body.reply_markup.inline_keyboard[0][0].text) && prev.body.reply_markup.inline_keyboard[0][0].web_app.url === B + '/?p=YANGI5', 'the code in the text is on the register button', prev && prev.body.reply_markup);
  ok(ctl && JSON.stringify(ctl.body.reply_markup).includes('rk:501:go') && !got.some((x) => x.body.chat_id === 3000), 'nothing goes out before the butcher says so', got);
  n = await size(); await tap('rk:501:p:'); ok((await after(n)).some((x) => x.method === 'editMessageReplyMarkup' && x.body.reply_markup.inline_keyboard[0][0].web_app.url === B), 'the code can be taken off');
  await tap('rk:501:p:YANGI5');
  n = await size(); await tap('rk:501:go'); got = await after(n); ok(got.some((x) => x.method === 'editMessageText' && /qaytarib/.test(x.body.text)) && !got.some((x) => x.method === 'sendPhoto'), 'asks once more before sending', got);
  n = await size(); await bot({ update_id: 41, callback_query: { id: 'z', from: U3, data: 'rk:501:yes', message: { message_id: 1, chat: { id: 3000 } } } }); ok(!(await after(n)).some((x) => x.method === 'sendPhoto'), 'a customer cannot press send');
  n = await size(); await Promise.all([tap('rk:501:yes'), tap('rk:501:yes')]); got = await after(n);
  const to = got.filter((x) => x.method === 'sendPhoto' && x.body.chat_id === 3000);
  ok(to.length === 1 && to[0].body.reply_markup.inline_keyboard[0][0].web_app.url === B + '/?p=YANGI5' && to[0].body.reply_markup.inline_keyboard[1][0].callback_data === 'na', 'sent once, even on a double tap, with the opt-out button', to);
  ok(got.some((x) => x.method === 'editMessageText' && /yuborildi/.test(x.body.text)), 'the butcher is told how many', got.filter((x) => x.method === 'editMessageText'));
  await boss({ text: '/reklama' }); await boss({ message_id: 502, text: 'Ertaga ham keling' });
  await tap('rk:502:go'); n = await size(); await tap('rk:502:yes'); got = await after(n);
  ok(got.some((x) => /kuniga bittadan/.test(x.body.text || '')) && !got.some((x) => x.body.chat_id === 3000), 'one a day, shared with the banners', got);
  n = await size(); await tap('rk:501:yes'); ok((await after(n)).some((x) => /eskirgan/.test(x.body.text || '')), 'an old button does nothing');
  n = await size(); await boss({ text: '/bekor' }); ok((await after(n)).some((x) => /bekor qilindi/.test(x.body.text || '')), '/bekor drops the draft');
  // the same from the panel
  const pic = 'data:image/jpeg;base64,' + Buffer.alloc(200, 1).toString('base64');
  r = await call(U3, 'admin.adOwn', { text: 'x' }); ok(r.status === 403, 'panel: a customer cannot advertise', r);
  r = await call(ADM, 'admin.ads'); ok(r.data.promos.some((p) => p.code === 'YANGI5'), 'panel: live promo codes offered', r.data);
  r = await call(ADM, 'admin.adOwn', { text: '  ' }); ok(r.status === 400, 'panel: empty advertisement refused', r);
  r = await call(ADM, 'admin.adOwn', { text: 'a'.repeat(1100), photo: pic }); ok(r.status === 400, 'panel: too long for a caption', r);
  r = await call(ADM, 'admin.adOwn', { text: 'x', promo: 'YOQ1' }); ok(r.status === 400, 'panel: unknown promo code', r);
  n = await size(); r = await call(ADM, 'admin.adOwn', { text: 'Birinchi qator\nIkkinchi <b>', photo: pic, promo: 'YANGI5', me: true }); got = await after(n);
  const mine = got.find((x) => x.method === 'sendPhoto' && /Birinchi/.test(x.body.caption || ''));
  ok(r.ok && mine && mine.body.chat_id === 1000 && mine.body.caption === 'Birinchi qator\nIkkinchi <b>' && !mine.body.parse_mode && mine.body.reply_markup.inline_keyboard[0][0].web_app.url === B + '/?p=YANGI5' && !got.some((x) => x.body.chat_id === 3000), 'panel: preview to the butcher only, words as typed', got);
  ok(got.some((x) => x.method === 'deleteMessage'), 'panel: the upload message is removed');
  r = await call(ADM, 'admin.adOwn', { text: 'x' }); ok(r.status === 400 && /kuniga bittadan/.test(r.error), 'panel: one a day too', r);
  await q(`DELETE FROM qv_settings WHERE key = 'ad_last'`);
  n = await size(); r = await call(ADM, 'admin.adOwn', { text: 'Faqat matn', promo: '' }); got = await after(n);
  ok(r.ok && r.data.sent >= 1 && r.data.state.today && got.some((x) => x.method === 'sendMessage' && x.body.chat_id === 3000 && x.body.text === 'Faqat matn'), 'panel: sent to customers', r);
}

console.log('advertising links');
{
  const start = (id, text) => bot({ update_id: 50000 + Math.floor(Math.random() * 1e6), message: { message_id: 800, chat: { id, type: 'private' }, from: { id, first_name: 'Mehmon' }, text } });
  r = await call(U3, 'admin.linkSave', { link: { name: 'x' } }); ok(r.status === 403, 'only the butcher makes links', r);
  r = await call(ADM, 'admin.linkSave', { link: { name: ' ' } }); ok(r.status === 400, 'a link needs a name', r);
  r = await call(ADM, 'admin.linkSave', { link: { name: 'x1', promo: 'YOQ9' } }); ok(r.status === 400, 'unknown promo code refused', r);
  r = await call(ADM, 'admin.linkSave', { link: { name: 'Instagram stories', promo: 'YANGI5', cost: 100000 } }); const code = r.data.code; ok(r.ok && code === 'INSTAGRAMSTORIES', 'a link is made', r);
  r = await call(ADM, 'admin.linkSave', { link: { name: 'Instagram stories' } }); ok(r.ok && r.data.code !== code, 'the same name gets its own address', r);
  let n = (await log()).length;
  await start(8801, '/start r_' + code); await start(8801, '/start r_' + code.toLowerCase()); await start(8802, '/start r_' + code); await start(1000, '/start r_' + code); await start(3000, '/start r_' + code);
  const sent = (await log()).slice(n).find((x) => x.method === 'sendPhoto' && x.body.chat_id === 8801);
  ok(sent && sent.body.reply_markup.inline_keyboard[0][0].web_app.url === B + '/?p=YANGI5', 'the link carries its promo code', sent);
  const [u] = await q('SELECT reg_param FROM qv_users WHERE id = 8801'); ok(u.reg_param === 'p_YANGI5', 'and keeps it through registration', u);
  await q('UPDATE qv_users SET registered = true WHERE id = 8801');
  await q(`INSERT INTO qv_orders (user_id, items, status, total, final_total) VALUES (8801, '[]'::jsonb, 'done', 90000, 95000), (8801, '[]'::jsonb, 'cancelled', 50000, NULL), (8802, '[]'::jsonb, 'active', 40000, NULL)`);
  await q(`UPDATE qv_users SET bot_blocked = true WHERE id = 8802`);
  r = await call(ADM, 'admin.links'); const l = r.data.list.find((x) => x.code === code);
  ok(l.people === 3 && l.fresh === 2 && l.clicks === 4 && l.registered === 1 && l.blocked === 1 && l.today === 3 && l.days[0].n === 3, 'visitors: unique, new, registered; the butcher not counted', l);
  ok(l.buyers === 2 && l.orders === 2 && l.revenue === 95000 && l.cost === 100000, 'orders and money of those who came', l);
  r = await call(ADM, 'admin.linkSave', { link: { code, name: 'Stories 2', promo: '', cost: 5 } }); ok(r.ok && r.data.list.find((x) => x.code === code).people === 3, 'renaming keeps the numbers', r);
  r = await call(ADM, 'admin.linkDelete', { code }); ok(r.ok && !r.data.list.some((x) => x.code === code) && !(await q(`SELECT 1 FROM qv_link_hits WHERE code = '${code}'`)).length, 'a link can be deleted', r);
  n = (await log()).length; await start(8803, '/start r_' + code); ok((await log()).slice(n).some((x) => x.method === 'sendPhoto' && x.body.chat_id === 8803), 'an old address still opens the bot');
}
}
console.log('bot: everyday use (ADR-011)');
{
  const q = async (t) => (await fetch(B + '/__sql', { method: 'POST', body: JSON.stringify({ q: t }) })).json();
  const size = async () => (await log()).length, after = async (n) => (await log()).slice(n);
  const jobs = async (min) => (await fetch(B + '/__jobs?min=' + min)).json();
  let mid = 9000;
  const from = (id, extra) => bot({ update_id: ++mid, message: { message_id: mid, chat: { id, type: 'private' }, from: { id, first_name: 'Odam' + id }, ...extra } });
  const tap = (id, data, message_id = 1) => bot({ update_id: ++mid, callback_query: { id: 'cb' + ++mid, from: { id, first_name: 'Odam' + id }, data, message: { message_id, chat: { id, type: 'private' }, text: 'x' } } });
  const to = (L, id) => L.filter((x) => x.body.chat_id === id && /^send(Message|Photo)$/.test(x.method)).map((x) => x.body.text || x.body.caption);
  const order = async (u, items, more = {}) => { const x = await call(u, 'order', { items, mode: 'olib', phone: '+998901112233', ...more }); if (!x.ok) console.log('  order failed', x); return x.data; };
  const one = async (id) => (await q(`SELECT * FROM qv_orders WHERE id = ${id}`))[0];
  await q('UPDATE qv_products SET day_kg = NULL'); await q('DELETE FROM qv_limits'); await q("UPDATE qv_orders SET status = 'done' WHERE status = 'active'");
  const A1 = { id: 9101, first_name: 'Anvar', language_code: 'uz' }, A2 = { id: 9102, first_name: 'Bobur', language_code: 'uz' };
  await call(A1, 'orders'); await call(A2, 'orders');

  // the bot's own example gives what it says
  let n = await size(); await from(9101, { text: '1,5 kilo bo‘yin va 1 kilo suyak arralab' });
  let t = to(await after(n), 9101).pop(); ok(/1,5 kg/.test(t) && !/5 kg, /.test(t.replace('1,5 kg', '')), 'half a kilo written with a comma is understood', t);

  // weighing in the chat
  let o = await order(A1, [{ pid: 'son', kg: 2, cut: 'kubik' }, { pid: 'suyak', kg: 1, cut: 'butun' }]);
  L = await log(); ok(JSON.stringify(L.filter((x) => x.body.chat_id === 1000).pop().body.reply_markup).includes(`#${o.id} 2 1`), 'the notice shows how to write both weights');
  n = await size(); await from(1000, { text: `#${o.id} 3.2` });
  ok((await one(o.id)).stage === 0 && /2 ta mahsulot/.test(to(await after(n), 1000).pop()), 'one total for two products is refused, with an example');
  n = await size(); await from(1000, { text: `#${o.id} 2150 1` }); ok((await one(o.id)).stage === 0 && /juda ko‘p/.test(to(await after(n), 1000).pop()), 'grams instead of kilos are refused');
  r = await call(ADM, 'admin.weigh', { id: o.id, kgs: [215, 1] }); ok(r.status === 400 && (await one(o.id)).stage === 0, 'in the panel as well', r);
  await from(1000, { text: `#${o.id} 1,8 1,4` }); let w = await one(o.id);
  ok(w.stage === 2 && w.items[0].actualKg === 1.8 && w.items[1].actualKg === 1.4 && w.photo === null, 'two weights without a photo weigh the order', w.items);

  // the first tap on "cancel" only asks
  o = await order(A1, [{ pid: 'son', kg: 1, cut: 'kubik' }]);
  n = await size(); await tap(1000, `cx:${o.id}`); ok((await one(o.id)).status === 'active' && JSON.stringify(await after(n)).includes(`cy:${o.id}`), 'cancel asks first');
  await tap(1000, `cn:${o.id}`); ok((await one(o.id)).status === 'active', '"no" keeps the order');
  await tap(9101, `cy:${o.id}`); ok((await one(o.id)).status === 'active', 'a customer cannot use the butcher’s button');
  await tap(1000, `cy:${o.id}`); ok((await one(o.id)).status === 'cancelled', '"yes" cancels it');

  // what must be told is told
  await q(`UPDATE qv_users SET notif = '{"status":false}'::jsonb WHERE id = 9102`);
  o = await order(A2, [{ pid: 'son', kg: 2, cut: 'kubik' }]);
  n = await size(); await call(ADM, 'admin.stage', { id: o.id, stage: 1 }); ok(!to(await after(n), 9102).length, 'stages stay silent for who asked so');
  n = await size(); await call(ADM, 'admin.weigh', { id: o.id, kgs: [3] }); ok(/tasdiqlang/.test(to(await after(n), 9102).pop() || ''), 'but a new sum to confirm is told');

  // time to confirm runs from the weighing, not from the day of the order
  await q(`UPDATE qv_orders SET created_at = now() - interval '10 days' WHERE id = ${o.id}`);
  await q(`UPDATE qv_settings SET value = value - 'lastStale' WHERE key = 'main'`); await call(ADM, 'admin.boot');
  ok((await one(o.id)).status === 'active', 'an old booking weighed today is not closed');
  await q(`UPDATE qv_orders SET times = times || '{"2": 1}'::jsonb WHERE id = ${o.id}`);
  await q(`UPDATE qv_settings SET value = value - 'lastStale' WHERE key = 'main'`); n = await size(); await call(ADM, 'admin.boot'); let N = await after(n);
  ok((await one(o.id)).status === 'cancelled' && /bekor qilindi/.test(to(N, 9102).pop() || ''), 'one never confirmed is closed, and the customer hears of it');
  ok(to(N, 1000).some((x) => /O‘zi yopilgan/.test(x) && x.includes('#' + o.id)), 'so does the butcher');

  // an order nobody takes
  o = await order(A1, [{ pid: 'son', kg: 1, cut: 'kubik' }]);
  const late = async (min) => { const k = await size(); await jobs(min); return to(await after(k), 1000).filter((x) => /beri kutyapti/.test(x)).length; };
  ok((await late(600)) === 0, 'a fresh order is not chased');
  await q(`UPDATE qv_orders SET created_at = now() - interval '20 minutes' WHERE id = ${o.id}`);
  ok((await late(23 * 60 + 59)) === 0, 'nor while the stall is closed'); ok((await late(600)) === 1 && (await late(600)) === 0, 'after 15 minutes the butcher is reminded, once');
  const back = () => q(`UPDATE qv_orders SET times = times || jsonb_build_object('late', (extract(epoch FROM now()) * 1000)::bigint - 46 * 60000) WHERE id = ${o.id}`);
  await back(); ok((await late(600)) === 1, 'and once more later'); await back(); ok((await late(600)) === 0, 'never a third time');

  // changing the data and changing one's mind
  await from(9101, { text: '/royxat' }); await from(9101, { text: '+998 90 777 66 55' });
  n = await size(); await from(9101, { text: '2 kilo son' }); ok(/raqamsiz/.test(to(await after(n), 9101).pop()) && (await q('SELECT name FROM qv_users WHERE id = 9101'))[0].name === 'Anvar', 'an order is not taken for a name');
  n = await size(); await from(9101, { text: '✖️ Bekor qilish' }); ok((await after(n)).some((x) => x.body.reply_markup && x.body.reply_markup.remove_keyboard) && (await q('SELECT reg_step FROM qv_users WHERE id = 9101'))[0].reg_step === null, 'a registered customer can leave the questions');
  n = await size(); await from(9101, { text: '2 kilo son' }); ok(/Shunday tushundim/.test(to(await after(n), 9101).pop()), 'and order again');
  n = await size(); await from(9150, { text: '/start' }); ok(!JSON.stringify(await after(n)).includes('✖️ Bekor qilish'), 'a newcomer has no such button');

  n = await size(); await bot({ update_id: ++mid, message: { message_id: mid, chat: { id: 9150, type: 'private' }, from: { id: 9150, first_name: 'Ali007' }, text: '+998901234599' } });
  const offered = (await after(n)).pop().body.reply_markup.keyboard[0][0].text; await from(9150, { text: offered }); ok(offered === 'Ali' && (await q('SELECT reg_step FROM qv_users WHERE id = 9150'))[0].reg_step === 'address', 'the name offered on the button is one that is accepted', offered);

  // a question to the butcher and his answer
  n = await size(); await from(9101, { text: 'Buyurtmam qachon keladi?' }); const asked = mid; N = await after(n);
  ok(JSON.stringify(N).includes(`sv:${asked}`) && !to(N, 1000).length, 'the bot offers to pass a question on, but does not by itself');
  n = await size(); await tap(9101, `sv:${asked}`); N = await after(n); const copy = N.find((x) => x.method === 'copyMessage');
  ok(copy && copy.body.chat_id === 1000 && copy.body.from_chat_id === 9101 && copy.body.message_id === asked && to(N, 1000).some((x) => /Anvar/.test(x) && x.includes('#' + o.id)), 'a tap brings it to the butcher with the name and the open order', N);
  n = await size(); await tap(9101, `sv:${asked}`); ok(!(await after(n)).some((x) => x.method === 'copyMessage'), 'a second tap sends nothing');
  n = await size(); await tap(9102, `sv:${asked}`); ok((await after(n)).filter((x) => x.method === 'copyMessage').every((x) => x.body.from_chat_id === 9102), 'somebody else’s message cannot be taken');
  await from(1000, { text: '/reklama' }); // even while an advertisement is being made
  n = await size(); await from(1000, { text: 'Bir soatda <yetadi>', reply_to_message: { message_id: copy.result.message_id } }); N = await after(n);
  ok(/Qassob javobi/.test(to(N, 9101)[0]) && to(N, 9101)[0].includes('&lt;yetadi&gt;') && !to(N, 9102).length, 'his Reply goes to that customer', N);
  n = await size(); await from(1000, { photo: [{ file_id: 'P'.repeat(25) }], reply_to_message: { message_id: copy.result.message_id } }); ok((await after(n)).some((x) => x.method === 'copyMessage' && x.body.chat_id === 9101 && x.body.from_chat_id === 1000), 'a picture as well');
  n = await size(); await from(9102, { text: 'salom', reply_to_message: { message_id: copy.result.message_id } }); ok(!to(await after(n), 9101).length, 'a customer’s Reply goes nowhere');
  await q(`DELETE FROM qv_settings WHERE key = 'ad_draft_1000'`);
  n = await size(); await from(9101, { photo: [{ file_id: 'P'.repeat(25) }] }); ok(JSON.stringify(await after(n)).includes('sv:' + mid), 'a photo without words is answered');
  await q('UPDATE qv_users SET blocked = true WHERE id = 9102'); n = await size(); await tap(9102, 'sv:77777'); ok(!(await after(n)).some((x) => x.method === 'copyMessage'), 'a blocked customer cannot write to him'); await q('UPDATE qv_users SET blocked = false WHERE id = 9102');

  // both friends hear of the bonus
  await q('UPDATE qv_users SET ref_by = 9101, ref_paid = false WHERE id = 9102');
  o = await order(A2, [{ pid: 'son', kg: 2, cut: 'kubik' }]); await call(ADM, 'admin.weigh', { id: o.id, kgs: [2] }); await call(ADM, 'admin.stage', { id: o.id, stage: 3 });
  n = await size(); await call(ADM, 'admin.stage', { id: o.id, stage: 4 }); N = await after(n);
  ok(to(N, 9101).filter((x) => /bonus/.test(x)).length === 1 && to(N, 9102).filter((x) => /bonus/.test(x)).length === 1, 'both friends are told about the bonus', N);

  // a payment that could not be written down comes again
  o = await order(A1, [{ pid: 'son', kg: 1, cut: 'kubik' }], { pay: 'karta' }); await call(ADM, 'admin.weigh', { id: o.id, kgs: [1] }); w = await one(o.id);
  const money = (ch) => from(9101, { successful_payment: { currency: 'UZS', total_amount: w.final_total * 100, invoice_payload: `order:${o.id}:${w.final_total}`, telegram_payment_charge_id: ch, provider_payment_charge_id: 'p' + ch } });
  await q('ALTER TABLE qv_orders RENAME TO qv_orders_away'); const st = await money('late_1'); await q('ALTER TABLE qv_orders_away RENAME TO qv_orders');
  ok(st === 500 && !(await one(o.id)).paid, 'the database is away: Telegram is asked to bring the payment again', st);
  ok((await money('late_1')) === 200 && (await one(o.id)).paid, 'then it is written down');
  n = await size(); await money('late_1'); ok(!to(await after(n), 1000).length, 'the same payment once more is not an alarm');
  n = await size(); await money('late_2'); ok(to(await after(n), 1000).some((x) => /Kutilmagan/.test(x)), 'a second, different payment is');

  // Telegram asks to slow down
  await fetch(B + '/__busy?n=1'); n = await size(); await call(ADM, 'admin.messageUser', { userId: 9101, text: 'sekin' }); ok(to(await after(n), 9101).some((x) => /sekin/.test(x)), 'a message refused as "too many" is sent again');

  console.log('promised time and "tell me when it is back" (ADR-012)');
  await q("UPDATE qv_orders SET status = 'done' WHERE status = 'active'"); await q('DELETE FROM qv_limits'); await q('UPDATE qv_users SET bot_blocked = false, blocked = false WHERE id IN (9101, 9102)');
  n = await size(); o = await order(A1, [{ pid: 'son', kg: 1, cut: 'kubik' }], { slot: 'Imkon qadar tez' });
  ok(JSON.stringify(await after(n)).includes(`st:${o.id}:1:30`), 'the butcher can take an order with minutes');
  r = await call(ADM, 'admin.boot'); ok(r.data.active.find((x) => x.id === o.id).etas.join() === '15,30,45', 'in the panel as well');
  n = await size(); await tap(1000, `st:${o.id}:1:45`); N = await after(n); w = await one(o.id); let mins = (w.times.eta - Date.now()) / 60000;
  ok(w.stage === 1 && mins >= 44.9 && mins <= 50 && w.times.eta % 300000 === 0, 'the moment is kept, rounded to five minutes', w.times);
  ok(/\d\d:\d\d ga tayyor/.test(to(N, 9101)[0] || ''), 'the customer is told the time', to(N, 9101));
  r = await call(A1, 'orders'); ok(r.data.find((x) => x.id === o.id).times.eta === w.times.eta, 'and sees it in the app');
  await tap(1000, `st:${o.id}:1:15`); ok((await one(o.id)).times.eta === w.times.eta, 'a second tap does not move it');
  o = await order(A1, [{ pid: 'son', kg: 1, cut: 'kubik' }]); await call(ADM, 'admin.stage', { id: o.id, stage: 1 }); ok(!(await one(o.id)).times.eta, 'without minutes nothing is promised');
  o = await order(A1, [{ pid: 'son', kg: 1, cut: 'kubik' }]); await call(ADM, 'admin.stage', { id: o.id, stage: 1, eta: 99999 }); ok(!(await one(o.id)).times.eta, 'nor with a senseless number');
  r = await call(A1, 'order', { items: [{ pid: 'son', kg: 1, cut: 'kubik' }], mode: 'olib', phone: '+998901112233', slot: 'Tunda (00:00–00:00)' }); ok(r.status === 400 && /o‘tib ketdi/.test(r.error), 'an hour that has passed is refused', r);
  const tomorrow = new Date(Date.now() + 29 * 3600e3).toISOString().slice(0, 10);
  n = await size(); o = await order(A1, [{ pid: 'son', kg: 1, cut: 'kubik' }], { date: tomorrow, slot: 'Ertalab (00:00–00:00)' }); N = await after(n);
  ok(o.scheduled === tomorrow && to(N, 1000).some((x) => x.includes('Ertalab (00:00–00:00)')) && !JSON.stringify(N).includes(`st:${o.id}:1:`), 'for another day the hour is kept and shown to the butcher', o);

  r = await call(A1, 'wait', { pid: 'son', on: true }); ok(r.ok && !r.data.length, 'nothing to wait for while it is there', r);
  await call(ADM, 'admin.stock', { id: 'son', kg: 0 }); await call(ADM, 'admin.stock', { id: 'boyin', kg: 0 });
  await call(A1, 'wait', { pid: 'son', on: true }); r = await call(A1, 'wait', { pid: 'son', on: true }); ok(r.data.join() === 'son', 'asked for once', r);
  await call(A1, 'wait', { pid: 'boyin', on: true }); await call(A2, 'wait', { pid: 'son', on: true }); r = await call(A2, 'wait', { pid: 'son', on: false }); ok(!r.data.length, 'the mind can be changed');
  r = await call(A1, 'wait', { pid: 'yoq', on: true }); ok(r.data.length === 2, 'an unknown product is not kept');
  r = await call(A1, 'boot'); ok(r.data.waits.join() === 'son,boyin', 'the app remembers', r.data.waits); r = await call(ADM, 'admin.boot'); ok(r.data.waits.son === 1, 'the butcher sees how many wait');
  n = await size(); await jobs(600); ok(!to(await after(n), 9101).length, 'silence while there is no meat');
  n = await size(); await call(ADM, 'admin.stock', { id: 'son', kg: 10 }); await jobs(600); await new Promise((x) => setTimeout(x, 300)); N = await after(n);
  ok(to(N, 9101).filter((x) => /Son/.test(x) && /yana bor/.test(x)).length === 1 && !to(N, 9102).length, 'told once, when it is back', to(N, 9101));
  r = await call(A1, 'boot'); ok(r.data.waits.join() === 'boyin', 'the other one is still waited for');
  await q("UPDATE qv_orders SET status = 'done' WHERE status = 'active'"); await call(A1, 'forget'); ok(!(await q('SELECT 1 FROM qv_waits WHERE user_id = 9101')).length, 'erased with the rest of his data');
  await call(ADM, 'admin.stock', { id: 'son', kg: null }); await call(ADM, 'admin.stock', { id: 'boyin', kg: null });
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
