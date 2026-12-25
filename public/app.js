// Qoriev's Mini App, the customer's side: talks to the server, moves between screens, answers taps.
// No build step: plain ES modules. Screens are in screens.js, motion in fx.js, "back" rules in nav.js.
import {
  S, TG, t, esc, store, haptic, som, kgT, low, pname, P, CUTS, isOut, isTab, defaultCut, unitPrice, checkoutItems, itemsKey, activeOrders, orderOf, phoneOf, slotText, weddingKg, padState, evening, clock, orderSum, itemLine, weekdays, now, favs, favAt, cookMeat, myCut, likeCut, weekItems, dayLimit
} from './core.js?v=20261225a';
import { go as stepTo, back as stepBack, neighbor, locked, allowed, INTRO, TABS } from './nav.js?v=20261225a';
import { render, FX, DRAG, BOOT } from './fx.js?v=20261225a';
import { RECIPES } from './recipes.js?v=20261225a';
import { page, screenHtml, blocked } from './screens.js?v=20261225a';

const app = document.getElementById('app'), $ = (s, r = document) => r.querySelector(s);

/* ---------- drawing ---------- */
let queued = false, dirty = false;
function draw() { if (queued) return; queued = true; queueMicrotask(() => { queued = false; paint(); }); }
function paint() {
  if (drag.on) { dirty = true; return; }
  render(page()); syncBack(); paintTop();
}
let toastT;
function toast(msg) { S.toast = msg; draw(); clearTimeout(toastT); toastT = setTimeout(() => { S.toast = ''; draw(); }, 2800); }
// Telegram's own header follows the screen: black under the black pages, white elsewhere
let topColor = '';
function paintTop() {
  const c = INTRO.includes(S.screen) ? '#111111' : '#FFFFFF';
  if (!TG || c === topColor) return; topColor = c;
  try { TG.setHeaderColor(c); } catch (e) {} try { TG.setBackgroundColor(c); } catch (e) {} try { if (TG.setBottomBarColor) TG.setBottomBarColor(c); } catch (e) {}
}

/* ---------- moving between screens ---------- */
const place = () => ({ screen: S.screen, params: S.params, hist: S.hist });
function enter(at, kind) {
  const from = S.screen;
  if (!allowed(at.screen, S.user, S.isAdmin)) at = { screen: 'tanish', params: {}, hist: [] };
  if (at.screen !== from || kind) FX.next(kind || 'push', FX.pid);
  Object.assign(S, at); S.sheet = S.win = null;
  onEnter(from); draw();
}
function navigate(screen, params = {}, kind) {
  const at = stepTo(place(), screen, params), a = TABS.indexOf(S.screen), b = TABS.indexOf(screen);
  if (at.screen === S.screen && at.hist === S.hist) { S.sheet = S.win = null; if (isTab(screen)) { const m = $('.scr:not([inert]) [data-scroll]', app); if (m) m.scrollTo({ top: 0, behavior: 'smooth' }); } draw(); return; }
  if (!kind) kind = b < 0 ? (at.hist.length < S.hist.length ? 'back' : 'push') : a < 0 ? (INTRO.includes(S.screen) || S.screen === 'malumot' ? 'push' : 'back') : b > a ? 'left' : 'right';
  enter(at, kind);
}
const canBack = () => !!(S.win || S.sheet || (S.ready && stepBack(place())));
// one step back: message -> sheet -> previous screen -> home. false = nothing left, the app may close.
function back() {
  if (S.win) { closeWin(); return true; }
  if (S.sheet) { closeSheet(); return true; }
  const at = S.ready && stepBack(place()); if (!at) return false;
  const a = TABS.indexOf(S.screen), b = TABS.indexOf(at.screen);
  if (S.screen === 'mahsulot' && S.d.edit < 0) { FX.next('unhero', S.params.pid); enterBack(at, 'unhero'); } else enterBack(at, a >= 0 && b >= 0 ? (b > a ? 'left' : 'right') : 'back');
  return true;
}
function enterBack(at, kind) { if (!allowed(at.screen, S.user, S.isAdmin)) return enter(at, kind); FX.kind = kind; const from = S.screen; Object.assign(S, at); onEnter(from); draw(); }
function onEnter(from) {
  const s = S.screen;
  if (from === 'ovoz' && s !== 'ovoz') stopVoice();
  if (s === 'mahsulot') draft(S.params);
  if (s === 'mahsulot' || s === 'fikrlar') loadReviews(S.params.pid);
  if (s === 'savat') S.co.groupCode = '';
  if (['savat', 'rasmiy', 'savdo', 'narx'].includes(s)) requestQuote(true);
  if (['buyurtmalar', 'kuzatish', 'chek'].includes(s)) refreshOrders();
  if (s === 'guruh') refreshGroup();
  if (s === 'hissa') refreshShare();
}
function draft({ pid, edit = -1 }) { const p = P(pid); if (p && (S.d.pid !== pid || S.d.edit !== edit)) S.d = { pid, kg: 1, cut: myCut(p), nofat: false, edit: -1 }; }

/* ---------- the phone's own "back" ---------- */
// Telegram sends Android's back gesture to the app only while its back button is visible, otherwise it closes the app.
// So the button is shown on every screen that has something behind it. Browsers get the same through history.
let guard = false;
function syncBack() {
  const can = canBack();
  try { if (TG && TG.BackButton) { if (can) TG.BackButton.show(); else TG.BackButton.hide(); } } catch (e) {}
  if (can && !guard) { guard = true; try { history.pushState({ qv: 1 }, ''); } catch (e) {} }
}
window.addEventListener('popstate', () => { guard = false; if (canBack()) { back(); syncBack(); } });

/* ---------- swiping: the screen follows the finger ---------- */
const drag = { on: false, st: null, moved: false };
app.addEventListener('pointerdown', (e) => {
  drag.moved = false;
  if (!S.ready || S.sheet || S.win || S.placing || drag.st || drag.on || !e.isPrimary || (e.pointerType === 'mouse' && e.button)) return;
  if (e.target.closest('input, textarea, select, .mapw, .bcard, [data-hold]')) return;
  drag.st = { x: e.clientX, y: e.clientY, id: e.pointerId, t: e.target };
  window.addEventListener('pointermove', dragMove, { passive: true }); window.addEventListener('pointerup', dragUp); window.addEventListener('pointercancel', dragUp);
});
function dragMove(e) {
  const st = drag.st; if (!st || e.pointerId !== st.id) return;
  const dx = e.clientX - st.x, dy = e.clientY - st.y;
  if (!drag.on) {
    if (Math.abs(dx) < 9 && Math.abs(dy) < 9) return;
    if (Math.abs(dx) < Math.abs(dy) * 1.2) return dragEnd();
    const dir = dx < 0 ? 1 : -1;
    // a row that can still scroll this way keeps the gesture
    for (let el = st.t; el && el !== app; el = el.parentElement) { const max = el.scrollWidth - el.clientWidth; if (max > 8 && /auto|scroll/.test(getComputedStyle(el).overflowX) && (dir === 1 ? el.scrollLeft < max - 1 : el.scrollLeft > 1)) return dragEnd(); }
    const nb = neighbor(place(), dir);
    if (!nb && !isTab(S.screen)) return dragEnd();
    if (nb && nb.screen === 'mahsulot') draft(nb.params);
    Object.assign(drag, { on: true, moved: true, dir, nb, x0: dx, vx: 0, px: e.clientX, pt: e.timeStamp });
    DRAG.start(nb ? screenHtml(nb.screen, nb.params) : '', nb ? nb.how : 'slide', dir);
  }
  const dt = e.timeStamp - drag.pt; if (dt > 0) { drag.vx = .6 * drag.vx + .4 * (e.clientX - drag.px) / dt; drag.px = e.clientX; drag.pt = e.timeStamp; }
  DRAG.move(dx - drag.x0);
}
function dragEnd() { drag.st = null; window.removeEventListener('pointermove', dragMove); window.removeEventListener('pointerup', dragUp); window.removeEventListener('pointercancel', dragUp); }
function dragUp(e) {
  if (!drag.st || e.pointerId !== drag.st.id) return; dragEnd(); if (!drag.on) return;
  const { nb, dir, vx } = drag, off = DRAG.off, far = Math.abs(off) > DRAG.W * .28, flick = Math.abs(vx) > .35 && Math.sign(vx) === -dir && Math.abs(off) > 20 && e.timeStamp - drag.pt < 90;
  const against = Math.abs(vx) > .35 && Math.sign(vx) === dir;
  drag.on = false; setTimeout(() => { drag.moved = false; }, 60);
  if (nb && e.type === 'pointerup' && (flick || (far && !against))) {
    haptic('select');
    const at = nb.how === 'back' ? stepBack(place()) : stepTo(place(), nb.screen, nb.params);
    FX.kind = 'drag'; const from = S.screen; Object.assign(S, at); onEnter(from); queued = false; paint();
  } else { DRAG.cancel(); if (dirty) draw(); }
  dirty = false;
}
app.addEventListener('click', (e) => { if (drag.moved || hold.used) { e.stopPropagation(); e.preventDefault(); drag.moved = hold.used = false; } }, true);
app.addEventListener('dragstart', (e) => e.preventDefault());

// − and + keep going while they are held
const hold = { used: false };
app.addEventListener('pointerdown', (e) => {
  const el = e.target.closest('[data-hold]'); hold.used = false; if (!el) return;
  let n = 0, timer = setTimeout(function again() { if (!el.isConnected || S.sheet) return stop(); hold.used = true; A[el.dataset.a](el); timer = setTimeout(again, Math.max(55, 190 - 12 * ++n)); }, 420);
  const stop = () => { clearTimeout(timer); for (const k of ['pointerup', 'pointercancel']) window.removeEventListener(k, stop); };
  for (const k of ['pointerup', 'pointercancel']) window.addEventListener(k, stop);
});

/* ---------- server ---------- */
const WHY = (c) => ({ slow: t('Juda tez-tez bosildi. Bir daqiqadan keyin urinib ko‘ring.', 'Слишком часто. Попробуйте через минуту.'), expired: t('Ilova uzoq ochiq turdi. Uni yopib, qayta oching.', 'Приложение долго было открыто. Закройте и откройте его снова.') })[c];
async function api(action, data = {}, opts = {}) {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), opts.timeout || 20000);
  const fail = (e) => { if (!opts.silent) { toast(e.message); haptic('error'); } throw e; };
  let r;
  try { r = await fetch('/api/v1', { signal: ctl.signal, method: 'POST', headers: { 'content-type': 'application/json', 'x-init-data': TG ? TG.initData : '' }, body: JSON.stringify({ action, ...data }) }); }
  catch (e) { fail(new Error(e.name === 'AbortError' ? t('Server uzoq javob bermadi. Internetni tekshirib, qayta urinib ko‘ring.', 'Сервер долго не отвечает. Проверьте интернет и повторите.') : t('Internet aloqasi yo‘q', 'Нет интернета'))); }
  finally { clearTimeout(timer); }
  let j; try { j = await r.json(); } catch (e) { j = { error: t('Server javob bermadi', 'Сервер не ответил') }; }
  if (!r.ok || !j.ok) { const e = new Error(WHY(j.code) || j.error || t('Xatolik', 'Ошибка')); e.code = j.code; fail(e); }
  return j.data;
}
const quiet = async (f) => {
  try { return await f(); } catch (e) { // the message was already shown by api()
    if (e && e.code === 'register' && S.user && S.user.registered) { S.user.registered = false; enter({ screen: 'tanish', params: {}, hist: [] }, 'fade'); } // erased on another phone
    return undefined;
  }
};

let quoteT, quoteSeq = 0;
function requestQuote(fast) { clearTimeout(quoteT); if (S.user) quoteT = setTimeout(getQuote, fast ? 0 : 260); }
const quoteBody = () => ({ items: checkoutItems(), mode: S.co.mode, address: S.co.addr, useBonus: S.co.useBonus, date: S.co.date || undefined, promo: S.co.promo || undefined });
async function getQuote() {
  const items = checkoutItems(); if (!items.length) { S.quote = null; return; }
  const seq = ++quoteSeq, key = itemsKey(items);
  const q = await quiet(() => api('quote', { ...quoteBody(), offer: S.co.offer }, { silent: true }));
  if (seq !== quoteSeq) return;
  if (!q) { setTimeout(() => { if (seq === quoteSeq && ['savat', 'rasmiy', 'savdo'].includes(S.screen)) getQuote(); }, 4000); return; }
  S.quote = q; S.quoteKey = key; draw();
}
// One turn of the talk with the butcher. His words and the agreed price come from the server (lib/haggle.js);
// he "types" for as long as his sentence needs.
async function haggle(kind, value) {
  if (S.typing || !S.user) return;
  const items = checkoutItems(), h = (S.quote && S.quote.bargain) || {}, key = itemsKey(items), t0 = Date.now(), seq = ++quoteSeq;
  S.pending = kind === 'reset' ? null : { who: 'me', kind, p: kind === 'accept' ? h.ask : value }; S.typing = kind !== 'reset'; haptic('select'); draw();
  const q = await quiet(() => api('quote', { ...quoteBody(), hg: kind, offer: value }));
  if (q) {
    const him = q.bargain && [...(q.bargain.log || [])].reverse().find((x) => x.who === 'him'), wait = kind === 'reset' ? 0 : Math.min(2000, Math.max(800, 500 + (him ? t(him.uz, him.ru).length : 20) * 20)) - (Date.now() - t0);
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  }
  S.pending = null; S.typing = false;
  if (q && seq === quoteSeq) {
    S.quote = q; S.quoteKey = key; const b = q.bargain; S.co.offer = b && b.agreed ? b.agreed : null;
    if (b && b.agreed && kind !== 'reset' && S.screen === 'savdo' && q.goods < q.base) { S.win = { type: 'kelishdik', p: q.goods, save: q.base - q.goods }; haptic('success'); }
  }
  draw();
}

let ordersBusy = false;
async function refreshOrders() {
  if (!S.user || ordersBusy) return; ordersBusy = true;
  const list = await quiet(() => api('orders', {}, { silent: true })); ordersBusy = false; if (!list) return;
  const look = (a) => JSON.stringify(a.map((o) => [o.id, o.stage, o.status, o.confirm_needed, o.paid, o.deposit_paid, o.photo, o.rating])), was = look(S.orders), old = orderOf(S.params.id); if (was === look(list)) return;
  S.orders = list; if (was !== '[]') haptic('success');
  const o = S.screen === 'kuzatish' && orderOf(S.params.id);
  if (o && old && o.confirm_needed && !old.confirm_needed && !S.sheet && !S.win) S.sheet = { type: 'vazn' };
  if (o && old && o.status === 'done' && old.status !== 'done') setTimeout(() => FX.done(), 500);
  draw();
}
const putOrder = (o) => { S.orders = S.orders.map((x) => (x.id === o.id ? o : x)); };
async function refreshGroup() { const code = S.params.code; if (!code || !S.user) return; const g = await quiet(() => api('groupGet', { code }, { silent: true })); if (g) { S.group = g; draw(); } }
async function refreshShare() { if (!S.user) return; const x = await quiet(() => api('shareGet', {}, { silent: true })); if (x) { S.share = x; draw(); } }
setInterval(() => {
  if (document.hidden || !S.ready || drag.on) return;
  if (activeOrders().length && ['bosh', 'buyurtmalar', 'kuzatish', 'chek'].includes(S.screen)) refreshOrders();
  if (S.screen === 'guruh' && S.group && S.group.status === 'open') refreshGroup();
}, 8000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.ready) { if (activeOrders().length) refreshOrders(); draw(); } });
// evening bazaar: seconds run on the card, the prices change when it starts and ends
let evOn = null;
setInterval(() => {
  if (!S.ready || document.hidden) return; const ev = evening(), on = !!(ev && ev.on);
  if (evOn !== null && evOn !== on) { requestQuote(true); draw(); } evOn = on;
  if (on) app.querySelectorAll('[data-live="evening"]').forEach((el) => { el.textContent = clock(ev.left); });
}, 1000);

/* ---------- small helpers of the actions ---------- */
const saveCart = () => { S.co.offer = null; store.set('cart', S.cart); syncCart(); };
// the server knows what is waiting in the cart, so the bot can remind about it once (lib/jobs.js)
let cartT, cartSent = '[]';
const cartNow = () => S.cart.map(({ pid, kg, cut, nofat, saw }) => ({ pid, kg, cut, nofat, saw }));
function syncCart(ms = 2500) { clearTimeout(cartT); if (S.user) cartT = setTimeout(sendCart, ms); }
function sendCart(last) {
  clearTimeout(cartT); const k = JSON.stringify(cartNow()); if (!S.user || k === cartSent) return; cartSent = k;
  fetch('/api/v1', { method: 'POST', keepalive: !!last, headers: { 'content-type': 'application/json', 'x-init-data': TG ? TG.initData : '' }, body: JSON.stringify({ action: 'cartSave', items: cartNow() }) }).then((r) => { if (!r.ok) cartSent = ''; }, () => { cartSent = ''; });
}
document.addEventListener('visibilitychange', () => { if (document.hidden && S.ready) sendCart(true); });
async function loadReviews(pid, more) {
  if (!(S.reviews.by || {})[pid] || (S.rev[pid] && !more)) return;
  const had = more ? S.rev[pid].list : [], r = await quiet(() => api('reviews', { pid, before: had.length ? had[had.length - 1].id : undefined }, { silent: true }));
  if (r) { S.rev[pid] = { list: had.concat(r.list), more: r.more }; draw(); }
}
const favOf = (k) => favs().find((f) => `f-${f.pid}-${f.cut}-${f.nofat ? 1 : 0}` === k);
function askHome() {
  try {
    if (!TG || !TG.addToHomeScreen || !TG.checkHomeScreenStatus || !TG.isVersionAtLeast('8.0')) return;
    TG.onEvent('homeScreenAdded', () => { S.home = 'added'; store.set('hs', 1); haptic('success'); toast(t('Ekranga qo‘yildi', 'Добавлено на экран')); });
    TG.checkHomeScreenStatus((st) => { S.home = st; draw(); });
  } catch (e) {}
}
function addItems(items) {
  for (const i of items) {
    const it = { pid: i.pid, kg: Number(i.kg), cut: i.cut, nofat: !!i.nofat, saw: !!i.saw || i.cut === 'arra' };
    const same = S.cart.find((c) => c.pid === it.pid && c.cut === it.cut && !!c.nofat === it.nofat && !!c.saw === it.saw);
    if (same) same.kg = Math.min(200, Math.round((same.kg + it.kg) * 2) / 2); else S.cart.push(it);
  }
  saveCart();
}
const toCart = (items, el) => { addItems(items); haptic('success'); if (el) FX.lead(el); navigate('savat', {}, el ? 'tocart' : undefined); };
function closeSheet() { S.sheet = null; draw(); }
function closeWin() { S.win = null; draw(); }
const openSheet = (o) => { S.sheet = o; S.win = null; draw(); };
async function saveProfile(patch = {}) { if (!S.user) return; const u = Object.assign({}, S.user, patch), r = await quiet(() => api('profile', { lang: S.lang, notif: u.notif, phone: u.phone, addresses: u.addresses })); if (r) { S.user = r; draw(); } }
function openUrl(url) { try { if (TG && /^https:\/\/t\.me\//.test(url)) return TG.openTelegramLink(url); if (TG && TG.openLink) return TG.openLink(url); } catch (e) {} window.open(url, '_blank', 'noopener'); }
const shareLink = (url, text) => openUrl(`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text || '')}`);
const digits = (s) => String(s || '').replace(/\D/g, '');
const digitsOk = (s) => digits(s).length >= 9;
// Telegram's own "share my number" window
function askContact(done) {
  try {
    TG.requestContact((ok, res) => {
      const c = ok && res && res.responseUnsafe && res.responseUnsafe.contact, ph = c && c.phone_number;
      if (ph) return done(ph.startsWith('+') ? ph : '+' + ph);
      if (ok) setTimeout(async () => { const b = await quiet(() => api('boot', {}, { silent: true })); if (b && b.user && b.user.phone) done(b.user.phone); }, 1500);
    });
  } catch (e) { toast(t('Raqamni qo‘lda yozing', 'Введите номер вручную')); }
}
// after picking an address, time or payment: show the choice for a moment, then return where the customer was
function pickedBack(...from) { const s = S.screen, prev = S.hist[S.hist.length - 1]; if (from.length && !(prev && from.includes(prev.screen))) return draw(); draw(); setTimeout(() => { if (S.screen === s && !S.sheet) back(); }, 280); }
const typeKey = (v, k, max) => (k === 'del' ? v.slice(0, -1) : k === '.' ? (v.includes('.') ? v : (v || '0') + '.') : v.includes('.') && v.split('.')[1].length ? v : (v + k).replace(/^0+(?=\d)/, '').slice(0, max));

/* ---------- what each tap does ---------- */
const val = (el) => el.dataset.v, idx = (el) => Number(el.dataset.v);
const A = {
  back: () => back(),
  reload: () => location.reload(),
  tab: (el) => { haptic('select'); navigate(val(el)); },
  go: (el) => {
    const v = val(el), id = el.dataset.id; haptic('select');
    if (v === 'fikrlar') return navigate('fikrlar', { pid: S.params.pid });
    if (v === 'malumot') S.form = { name: (S.user && S.user.name) || '', phone: S.form.phone || (S.user && S.user.phone) || '' };
    if (v === 'manzil' && ['rasmiy', 'malumot', 'savat'].includes(S.screen) && !((S.user && S.user.addresses) || []).length) return A.addrNew();
    if (v === 'guruh') return navigate('guruh', S.group && S.group.status === 'open' ? { code: S.group.code } : {});
    if (v === 'narx') S.offer = '';
    navigate(v, id ? { id: Number(id) } : {});
  },
  sheet: (el) => { haptic('select'); openSheet({ type: val(el), text: '' }); },
  closeSheet: () => closeSheet(),
  winClose: () => closeWin(),
  open: (el) => openUrl(val(el)),

  // introduction and registration
  regOpen: () => { S.form = { ...S.form, name: S.form.name || S.user.name || '', phone: S.form.phone || S.user.phone || '' }; haptic('select'); navigate('malumot'); },
  regPhone: () => askContact((p) => { S.form.phone = p; haptic('success'); draw(); }),
  regSave: async () => {
    const f = S.form, first = !S.user.registered;
    if (String(f.name).trim().length < 2) { FX.shake('#ism'); return toast(t('Ismingizni yozing', 'Напишите имя')); }
    if (!digitsOk(f.phone)) { FX.shake('#tel2'); return toast(t('Raqamni to‘liq yozing', 'Введите номер полностью')); }
    S.placing = true; draw();
    const u = await quiet(() => api('register', { name: f.name, phone: f.phone, address: S.co.addr || undefined })); S.placing = false;
    if (!u) return draw();
    S.user = u; S.co.phone = ''; haptic('success');
    if (!first) { back(); return toast(t('Saqlandi', 'Сохранено')); }
    S.win = { type: 'xush' }; draw(); setTimeout(openShop, 1500);
  },

  // catalogue
  cat: (el) => { S.cat = val(el); haptic('select'); draw(); },
  setQ: (el) => { S.q = val(el); draw(); },
  clearQ: () => { S.q = ''; draw(); },
  product: (el) => { const p = P(val(el)); if (!p) return; haptic('select'); S.d = { pid: p.id, kg: p.is_bone ? 1 : 2, cut: myCut(p), nofat: false, edit: -1 }; if (p.left != null && p.left >= .5) S.d.kg = Math.min(S.d.kg, Math.floor(p.left * 2) / 2); navigate('mahsulot', { pid: p.id }, FX.lead(el) ? 'hero' : 'push'); },
  // favourites
  favTog: (el) => {
    const d = S.d, at = favAt(d), list = favs().slice(), old = S.user.favs;
    if (at >= 0) list.splice(at, 1); else { list.unshift({ pid: d.pid, kg: d.kg, cut: d.cut, nofat: !!d.nofat, saw: d.cut === 'arra' }); list.length = Math.min(list.length, 12); }
    S.user.favs = list; haptic(at >= 0 ? 'select' : 'success'); if (at < 0) FX.burst(el); toast(at >= 0 ? t('Sevimlilardan olindi', 'Убрано из избранного') : t('Bosh sahifada turadi', 'Теперь на главной'));
    api('favSave', { favs: list }).catch(() => { S.user.favs = old; draw(); });
  },
  fav: (el) => { const f = favOf(val(el)); if (!f) return; haptic('select'); S.d = { ...f, edit: -1 }; navigate('mahsulot', { pid: f.pid }, FX.lead(el) ? 'hero' : 'push'); },
  favAdd: (el) => { const f = favOf(val(el)); if (f) added(el, val(el), [f]); },
  revMore: () => loadReviews(S.params.pid, true),
  // recipes
  cook: (el) => { const r = RECIPES.find((x) => x.id === val(el)); if (!r) return; if (S.cook.id !== r.id) S.cook = { id: r.id, n: S.cook.set ? S.cook.n : r.start, set: S.cook.set }; haptic('select'); navigate('taom', { id: r.id }); },
  cookN: (el) => { const n = Math.max(1, Math.min(60, S.cook.n + idx(el))); if (n === S.cook.n) return; S.cook.n = n; S.cook.set = true; haptic('select'); draw(); },
  cookAdd: (el) => { const r = RECIPES.find((x) => x.id === S.params.id); if (r) toCart(cookMeat(r, S.cook.n)); },
  // the shop's icon on the phone's screen, today's video
  homeAdd: () => { haptic('select'); try { TG.addToHomeScreen(); } catch (e) { toast(t('Bu telefonda ishlamadi', 'На этом телефоне не получилось')); } },
  homeNo: () => { store.set('hs', 1); haptic('select'); draw(); },
  sound: (el) => { const v = el.parentNode.querySelector('video'); v.muted = !v.muted; el.classList.toggle('on', !v.muted); haptic('select'); v.play().catch(() => {}); },
  // "tell me when it is back" (lib/waits.js)
  wait: async (el) => {
    const id = val(el), on = !S.waits.includes(id), old = S.waits; S.waits = on ? [...old, id] : old.filter((x) => x !== id); haptic(on ? 'success' : 'select'); draw();
    if (on) try { if (TG.requestWriteAccess && !((TG.initDataUnsafe || {}).user || {}).allows_write_to_pm) TG.requestWriteAccess(); } catch (e) {}
    const list = await quiet(() => api('wait', { pid: id, on })); S.waits = list || old; draw();
    if (list && on) toast(list.includes(id) ? t('Kelganda bot yozadi', 'Бот напишет, когда появится') : t('Bu go‘sht hozir bor', 'Это мясо уже есть'));
  },
  quick: (el) => { const p = P(val(el)); if (!p || isOut(p)) return; added(el, p.id, [{ pid: p.id, kg: 1, cut: myCut(p, true) }]); },
  quickSet: (el) => { const b = S.settings.bundles.find((x) => x.id === val(el)); if (b) added(el, b.id, b.items); },
  bundle: (el) => { const b = S.settings.bundles.find((x) => x.id === val(el)); if (b) toCart(b.items, el); },
  cut: (el) => { S.d.cut = val(el); haptic('select'); draw(); },
  nofat: () => { S.d.nofat = !S.d.nofat; haptic('select'); draw(); },
  kgSet: (el) => { if (S.d.kg === idx(el)) return; S.d.kg = idx(el); haptic('select'); draw(); },
  kg: (el) => { const n = Math.min(100, Math.max(.5, S.d.kg + idx(el))); if (n === S.d.kg) return; S.d.kg = n; haptic('select'); draw(); },
  addD: (el) => {
    const d = S.d, p = P(d.pid); if (!p || isOut(p)) return; likeCut(p.id, d.cut);
    if (d.edit >= 0) { const n = S.cart.length; S.cart.splice(d.edit, 1); addItems([d]); if (S.cart.length === n) S.cart.splice(d.edit, 0, S.cart.pop()); saveCart(); haptic('success'); return back(); }
    addItems([d]); haptic('success'); FX.leadHero(); navigate('savat', {}, 'tocart');
  },
  pad: (el) => { S.pad = { mode: 'kg', v: '', row: el.dataset.id == null ? -1 : Number(el.dataset.id) }; haptic('select'); navigate('miqdor'); },
  padMode: (el) => { S.pad.mode = val(el); S.pad.v = ''; haptic('select'); draw(); },
  padKey: (el) => { S.pad.v = typeKey(S.pad.v, val(el), 8); haptic('select'); draw(); },
  padSet: (el) => { S.pad.v = val(el); haptic('select'); draw(); },
  padOk: () => { const s = padState(); if (!s.ok) { FX.shake('[data-offer]'); return haptic('error'); } if (S.pad.row >= 0) { S.cart[S.pad.row].kg = s.kg; saveCart(); } else S.d.kg = s.kg; haptic('success'); back(); },

  // cart
  cartEdit: (el) => { const i = S.cart[idx(el)]; if (!i || !P(i.pid)) return; S.d = { ...i, cut: i.saw ? 'arra' : i.cut, edit: idx(el) }; haptic('select'); navigate('mahsulot', { pid: i.pid, edit: idx(el) }); },
  cartKg: (el) => { const n = Number(el.dataset.id), i = S.cart[n]; if (!i) return; const kg = Math.round((i.kg + idx(el)) * 2) / 2; if (kg < .5) return openSheet({ type: 'ochir', i: n }); i.kg = Math.min(200, kg); saveCart(); haptic('select'); requestQuote(); draw(); },
  askDel: (el) => openSheet({ type: 'ochir', i: idx(el) }),
  doDel: () => { S.cart.splice(S.sheet.i, 1); saveCart(); haptic('medium'); requestQuote(true); closeSheet(); },
  clearCart: () => { S.cart = []; S.quote = null; saveCart(); haptic('medium'); closeSheet(); },
  haggleOpen: () => { haptic('select'); navigate('savdo'); },
  hgSoft: () => haggle('soft'), hgAccept: () => haggle('accept'), hgReset: () => haggle('reset'),
  offKey: (el) => { S.offer = typeKey(S.offer, val(el), 9); haptic('select'); draw(); },
  offSet: (el) => { S.offer = val(el); haptic('select'); draw(); },
  offSend: () => { const v = Number(S.offer || 0), base = S.quote ? S.quote.base : 0; if (!v || (base && v >= base)) { FX.shake('[data-offer]'); return haptic('error'); } S.offer = ''; back(); haggle('offer', v); },
  checkout: (el) => { if (val(el) !== 'group') S.co.groupCode = ''; if (!checkoutItems().length) return; haptic('select'); navigate('rasmiy'); },

  // checkout
  mode: (el) => { S.co.mode = val(el); haptic('select'); requestQuote(true); draw(); },
  tolerance: () => { S.co.tolerance = !S.co.tolerance; haptic('select'); draw(); },
  useBonus: () => { S.co.useBonus = !S.co.useBonus; haptic('select'); requestQuote(true); draw(); },
  slot: (el) => { S.co.slot = val(el); S.co.date = ''; haptic('select'); requestQuote(true); pickedBack(); },
  calOpen: (el) => { const m = val(el), cur = m === 'co.date' ? S.co.date : S.wedding.date; haptic('select'); openSheet({ type: 'kun', m, ym: (cur || dayLimit()[0]).slice(0, 7) }); },
  calMove: (el) => { const s = S.sheet, d = new Date(s.ym + '-01T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() + idx(el)); s.ym = d.toISOString().slice(0, 7); haptic('select'); draw(); },
  day2: (el) => {
    haptic('select'); S.sheet = null;
    if (el.dataset.id !== 'co.date') { S.wedding.date = S.wedding.date === val(el) ? '' : val(el); return draw(); }
    S.co.date = val(el); requestQuote(true); draw(); // the hour is still to be chosen
  },
  part: (el) => { S.co.slot = val(el); haptic('select'); pickedBack(); },
  payPick: (el) => { S.co.pay = val(el); haptic('select'); pickedBack(); },
  phoneSave: () => { const p = String(S.co.phone || phoneOf()).trim(); if (!digitsOk(p)) { FX.shake('#ph'); haptic('error'); return toast(t('Raqamni to‘liq yozing', 'Введите номер полностью')); } S.co.phone = p; closeSheet(); if (S.user && S.user.phone !== p) saveProfile({ phone: p }); },
  reqPhone: () => askContact((p) => { S.co.phone = p; if (S.user) S.user.phone = p; haptic('success'); S.sheet = null; toast(t('Raqam ulandi', 'Номер привязан')); }),
  place: () => {
    if (S.placing) return; const why = blocked(), q = S.quote; if (!why) return placeOrder();
    FX.shake('.place'); haptic('warning');
    if (!S.user) return toast(t('Buyurtma uchun ilovani Telegram’da oching', 'Чтобы заказать, откройте приложение в Telegram'));
    if (S.co.mode === 'yetkazish' && !(S.co.addr && S.co.addr.lat != null)) return navigate('manzil');
    if (q && q.errors.length) return toast(q.errors.includes('min_order') ? why : S.lang === 'ru' ? why : q.messages[0]);
    if (q && !phoneOf()) openSheet({ type: 'telefon' });
  },

  // the customer's own data, erased at once (lib/guard.js on the server)
  forgetAsk: () => { haptic('warning'); openSheet({ type: 'unut', err: '' }); },
  forgetDo: async () => {
    const s = S.sheet; if (s.busy) return; s.busy = true; s.err = ''; draw();
    try { await api('forget', {}, { silent: true }); } catch (e) { s.busy = false; s.err = e.message; haptic('error'); return draw(); }
    try { for (const k of Object.keys(localStorage)) if (k.startsWith('qv1-')) localStorage.removeItem(k); } catch (e) {}
    clearTimeout(cartT); S.user = null; S.cart = []; closeSheet(); haptic('success'); toast(t('Ma’lumotlaringiz o‘chirildi', 'Ваши данные удалены'));
    setTimeout(() => { if (TG) TG.close(); }, 1800);
  },

  // promo code
  promoOpen: () => { S.form.promo = S.co.promo; haptic('select'); openSheet({ type: 'promo', err: '' }); },
  promoOff: () => { setPromo(''); closeSheet(); requestQuote(true); },
  promoSet: async () => {
    const s = S.sheet, code = cleanCode(S.form.promo); if (!code || s.busy) return; s.busy = true; s.err = ''; draw();
    const q = await quiet(() => api('quote', { ...quoteBody(), offer: S.co.offer, promo: code })), items = checkoutItems(); s.busy = false;
    if (!q || S.sheet !== s) return draw();
    if (!q.promo || !q.promo.ok) { s.err = q.promo ? t(q.promo.uz, q.promo.ru) : t('Bunday promokod yo‘q', 'Такого промокода нет'); haptic('error'); draw(); return FX.shake('#pk'); }
    setPromo(code); S.quote = q; S.quoteKey = itemsKey(items); haptic('success'); closeSheet(); toast(t('Promokod qo‘llandi', 'Промокод применён'));
  },

  // addresses
  addrNew: () => { S.place = { text: '', note: '', lat: null, lng: null }; navigate('xarita'); },
  addrPick: (el) => {
    const a = S.user.addresses[idx(el)]; if (!a) return; haptic('select');
    if (a.lat == null) { S.place = { ...a }; navigate('xarita'); return toast(t('Endi xaritada belgilang', 'Теперь отметьте на карте')); }
    S.co.addr = a; store.set('addr', a); requestQuote(true); pickedBack('rasmiy', 'malumot', 'savat');
  },
  addrDel: (el) => { const list = S.user.addresses.slice(), [x] = list.splice(idx(el), 1); S.user.addresses = list; if (S.co.addr && x && S.co.addr.lat === x.lat && S.co.addr.lng === x.lng) { S.co.addr = null; store.set('addr', null); } haptic('medium'); draw(); saveProfile({ addresses: list }); },
  locate: () => locate(),
  addrSave: () => {
    const p = S.place; if (!p || !String(p.text || '').trim()) { FX.shake('#kocha'); haptic('error'); return toast(t('Ko‘cha va uyni yozing', 'Укажите улицу и дом')); }
    if (p.lat == null) return toast(t('Xaritada nuqtani belgilang', 'Отметьте точку на карте'));
    const r6 = (n) => Math.round(n * 1e6) / 1e6, a = { text: p.text.trim(), note: String(p.note || '').trim(), lat: r6(p.lat), lng: r6(p.lng) };
    S.co.addr = a; store.set('addr', a); haptic('success');
    const list = [a, ...((S.user && S.user.addresses) || []).filter((x) => x.text !== a.text)].slice(0, 5);
    if (S.user) S.user.addresses = list;
    const h = S.hist; if (h.length > 1 && h[h.length - 1].screen === 'manzil' && ['rasmiy', 'malumot', 'savat'].includes(h[h.length - 2].screen)) S.hist = h.slice(0, -1);
    back(); if (S.user) saveProfile({ addresses: list });
  },

  // orders
  order: (el) => { FX.lead(el); haptic('select'); navigate('kuzatish', { id: idx(el) }); },
  ordTab: (el) => { S.tab = val(el); haptic('select'); draw(); },
  repeat: (el) => { const o = orderOf(val(el)); if (!o) return; const items = o.items.filter((i) => !i.gift && P(i.pid) && !isOut(P(i.pid))); if (!items.length) return toast(t('Bu go‘sht bugun tugagan', 'Сегодня этого мяса нет')); toCart(items, el); },
  cancelDo: async () => { S.sheet.busy = true; draw(); const o = await quiet(() => api('cancel', { id: S.params.id })); if (o) { putOrder(o); toast(t('Buyurtma bekor qilindi', 'Заказ отменён')); haptic('success'); } closeSheet(); },
  confirmW: async (el) => { const yes = val(el) === '1'; S.sheet.busy = true; draw(); const o = await quiet(() => api('confirm', { id: S.params.id, accept: yes })); if (o) { putOrder(o); toast(yes ? t('Yangi summa qabul qilindi', 'Новая сумма принята') : t('Buyurtma bekor qilindi', 'Заказ отменён')); haptic('success'); } closeSheet(); },
  coming: async (el) => { const r = await quiet(() => api('coming', { id: S.params.id, minutes: idx(el) })); if (r) { haptic('success'); toast(r.skipped ? t('Qassobga boya aytganmiz', 'Мяснику уже сообщили') : t('Qassobga aytdik, kutib turadi', 'Мясник знает, ждёт вас')); } closeSheet(); },
  pay: async (el) => {
    const kind = el.dataset.id, r = await quiet(() => api('payLink', { id: idx(el), kind })); if (!r) return;
    try { TG.openInvoice(r.link, (st) => { if (st === 'paid') { haptic('success'); toast(t('To‘lov qabul qilindi', 'Оплата принята')); setTimeout(() => (kind === 'share' ? refreshShare() : refreshOrders()), 1500); } }); } catch (e) { openUrl(r.link); }
  },
  rateOpen: (el) => { const id = idx(el); if (S.screen !== 'kuzatish') navigate('kuzatish', { id }); openSheet({ type: 'baho', id, n: 0, text: '' }); },
  star: (el) => { S.sheet.n = idx(el); haptic('select'); draw(); if (S.sheet.n === 5) FX.burst(el); },
  rateSend: async () => {
    const s = S.sheet; if (!s.n) { FX.shake('.stars'); return haptic('error'); } s.busy = true; draw();
    const o = await quiet(() => api('rate', { id: s.id, rating: s.n, review: s.text })); if (!o) return closeSheet();
    putOrder(o); haptic('success'); if (s.n <= 3) return openSheet({ type: 'muammo', text: s.text || '' }); S.sheet = null; S.win = { type: 'rahmat' }; draw();
  },
  complain: async () => {
    const s = S.sheet; if (String(s.text || '').trim().length < 3 && !s.photo) { FX.shake('#muam'); haptic('error'); return toast(t('Muammoni yozing yoki rasm qo‘shing', 'Опишите проблему или добавьте фото')); }
    s.busy = true; draw(); const r = await quiet(() => api('complaint', { id: S.params.id, text: s.text, photo: s.photo }, { timeout: 45000 }));
    if (!r) { s.busy = false; return draw(); } haptic('success'); closeSheet(); toast(t('Qassobga yuborildi, tez orada javob beradi', 'Отправлено, мясник скоро ответит'));
  },
  weekFrom: (el) => { const o = orderOf(val(el)); if (o) navigate('haftalik', { items: o.items.filter((i) => !i.gift).map(({ pid, kg, cut, nofat, saw }) => ({ pid, kg, cut, nofat, saw })) }); },
  shareChek: (el) => { const o = orderOf(val(el)); if (o) shareLink(S.bot ? `https://t.me/${S.bot}` : location.origin, `Qoriev’s, #${o.id}: ${o.items.map(itemLine).join('; ')}. ${t('Jami', 'Итого')} ${som(orderSum(o))}`); },

  // voice
  voice: () => { S.voice = { state: '', live: '', err: SR() ? '' : voiceErr('no-sr'), text: '', result: null }; haptic('select'); navigate('ovoz'); },
  voiceStart: () => startVoice(),
  voiceStop: () => { if (rec) rec.finish(); },
  voiceAgain: () => { S.voice = { state: '', live: '', err: '', text: '', result: null }; draw(); if (SR()) startVoice(); },
  voiceSend: () => { const x = S.voice.text.trim(); if (x.length < 2) { FX.shake('.typebox'); return; } stopVoice(); parseVoice(x); },
  voiceApply: (el) => { const r = S.voice.result; if (r.mode && S.settings.delivery.enabled) S.co.mode = r.mode; S.voice = { state: '', live: '', err: '', text: '', result: null }; toCart(r.items, app.querySelector('.ohead')); },

  // wedding, neighbours, every week, Hayit
  wDish: (el) => { S.wedding.dish = val(el); haptic('select'); draw(); },
  wGuests: (el) => { S.wedding.guests = Math.max(10, Math.min(2000, S.wedding.guests + idx(el))); haptic('select'); draw(); },
  wPid: (el) => { S.wedding.pid = val(el); haptic('select'); draw(); },
  wAdd: (el) => { const w = S.wedding, p = P(w.pid) || S.products.find((x) => !x.is_bone), cut = w.dish === 'manti' ? 'qiyma' : 'kubik'; if (w.date > now().ymd) S.co.date = w.date; toCart([{ pid: p.id, kg: Math.min(200, weddingKg()), cut: (p.cuts || []).includes(cut) ? cut : defaultCut(p) }]); },
  groupNew: () => groupDo(async () => { S.group = await api('groupCreate', { items: S.cart }); haptic('success'); navigate('guruh', { code: S.group.code }, 'fade'); S.hist = S.hist.filter((h) => h.screen !== 'guruh'); }),
  groupJoin: () => groupDo(async () => { S.group = await api('groupJoin', { code: S.group.code, items: S.cart }); haptic('success'); toast(t('Guruhga qo‘shildingiz', 'Вы в группе')); }),
  groupShare: () => shareLink(`https://t.me/${S.bot}?start=g_${S.group.code}`, t('Birga olsak, go‘sht ulgurji narxda tushadi. Qo‘shiling!', 'Возьмём мясо вместе по оптовой цене. Присоединяйтесь!')),
  groupCheckout: () => { S.co.groupCode = S.group.code; S.co.offer = null; navigate('rasmiy'); },
  day: (el) => { S.day = idx(el); haptic('select'); draw(); },
  subSave: async () => { const { items } = weekItems(), r = await quiet(() => api('subSave', { items, weekday: S.day })); if (!r) return; S.subs = r; haptic('success'); back(); toast(t(`${weekdays()[S.day]} kunlari eslatamiz`, `Напомним: ${low(weekdays()[S.day])}`)); },
  subDel: async (el) => { const r = await quiet(() => api('subDelete', { id: idx(el) })); if (r) { S.subs = r; haptic('medium'); draw(); } },
  shareN: (el) => { S.shareN = Math.max(1, Math.min(3, (S.share && S.share.left) || 1, S.shareN + idx(el))); haptic('select'); draw(); },
  shareBook: async () => { if (!phoneOf()) return openSheet({ type: 'telefon' }); S.placing = true; draw(); const r = await quiet(() => api('shareBook', { count: Math.min(S.shareN, S.share.left), phone: phoneOf() })); S.placing = false; if (r) { S.share = r; S.shareN = 1; haptic('success'); toast(t('Hissa band qilindi', 'Доля забронирована')); } else refreshShare(); draw(); },
  shareCancel: async (el) => { const r = await quiet(() => api('shareCancel', { id: idx(el) })); if (r) { S.share = r; toast(t('Bron bekor qilindi', 'Бронь отменена')); } },

  // profile
  invite: () => shareLink(`https://t.me/${S.bot}?start=ref${S.user.id}`, t('Qoriev’s: bozordan mol go‘shti, uyga yetkazib beradi', 'Qoriev’s: говядина с рынка с доставкой')),
  notif: (el) => { const k = val(el), n = Object.assign({ status: true }, S.user.notif || {}); n[k] = ['status', 'cart', 'ads'].includes(k) ? n[k] === false : !n[k]; S.user.notif = n; haptic('select'); draw(); saveProfile({ notif: n }); },
  lang: (el) => { S.lang = val(el); store.set('lang', S.lang); document.documentElement.lang = S.lang; haptic('select'); draw(); saveProfile(); }
};
const cleanCode = (v) => String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20);
function setPromo(c) { S.co.promo = c; store.set('promo', c); }
let addedT;
function added(el, id, items) { FX.fly(el); addItems(items); S.added = id; haptic('success'); clearTimeout(addedT); addedT = setTimeout(() => { S.added = ''; draw(); }, 1300); if (!isTab(S.screen)) toast(t('Savatga qo‘shildi', 'Добавлено в корзину')); else draw(); }
async function groupDo(f) { if (S.groupBusy) return; if (!S.user) return toast(t('Ilovani Telegram’da oching', 'Откройте в Telegram')); S.groupBusy = true; draw(); await quiet(f); S.groupBusy = false; draw(); }

async function placeOrder() {
  const co = S.co, t0 = Date.now(); S.placing = true; haptic('medium'); draw();
  const body = { items: checkoutItems(), mode: co.mode, address: co.mode === 'yetkazish' ? co.addr : null, slot: slotText(), date: co.date, pay: co.pay, offer: co.offer, useBonus: co.useBonus, tolerance: co.tolerance, comment: co.comment, phone: phoneOf(), promo: S.quote && S.quote.promo && S.quote.promo.ok ? S.quote.promo.code : undefined };
  let o;
  try { o = co.groupCode ? await api('groupSubmit', { ...body, code: co.groupCode }) : await api('order', body); }
  catch (e) { S.placing = false; requestQuote(true); return draw(); }
  const rest = 700 - (Date.now() - t0); if (rest > 0) await new Promise((r) => setTimeout(r, rest));
  if (co.groupCode) S.group = null; else { S.cart = []; saveCart(); }
  S.orders = [o, ...S.orders.filter((x) => x.id !== o.id)];
  Object.assign(co, { offer: null, comment: '', groupCode: '', date: '', slot: 'tez', useBonus: false }); S.quote = null; S.placing = false; S.tab = 'faol';
  if (o.promo) setPromo('');
  if (o.bonus_used) S.user.bonus = Math.max(0, S.user.bonus - o.bonus_used);
  if (o.gift_kg > 0) S.user.gifts = Math.max(0, S.user.gifts - 1);
  haptic('success');
  // the empty checkout must not stay behind the order
  FX.next('fade'); Object.assign(S, { screen: 'kuzatish', params: { id: o.id }, hist: [{ screen: 'buyurtmalar', params: {} }], sheet: null, win: { type: 'berildi', id: o.id, sum: o.total } }); draw();
}

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-a]'); if (!el || el.disabled || el.closest('[inert]')) return;
  const f = A[el.dataset.a]; if (f) f(el, e);
});
document.addEventListener('input', (e) => {
  const el = e.target, path = el.dataset && el.dataset.m && el.dataset.m.split('.'); if (!path) return;
  let o = S; while (path.length > 1) { o = o[path.shift()]; if (!o) return; }
  o[path[0]] = el.value; draw();
});
document.addEventListener('change', async (e) => {
  const el = e.target, k = el.dataset && el.dataset.change;
  if (k === 'photo' && el.files && el.files[0]) { try { const ph = await compress(el.files[0]); if (S.sheet) S.sheet.photo = ph; draw(); } catch (er) { toast(t('Rasm ochilmadi', 'Фото не открылось')); } }
});
// a photo that Telegram no longer gives: the drawn meat stands in for it, never an empty frame
document.addEventListener('error', (e) => {
  const src = (e.target && e.target.tagName === 'IMG' && e.target.getAttribute('src')) || ''; if (!src.startsWith('/api/photo?id=')) return;
  const id = decodeURIComponent(src.slice(14)), lost = S.products.filter((p) => p.photo === id);
  if (lost.length) { for (const p of lost) p.photo = ''; draw(); } else e.target.style.display = 'none';
}, true);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.dataset && e.target.dataset.enter) { e.preventDefault(); A[e.target.dataset.enter](e.target, e); }
  if (e.key === 'Escape') back();
});
function compress(file, max = 1280) {
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', .82)); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('img')); }; img.src = url;
  });
}

/* ---------- today's video ---------- */
// plays without sound while it is on the screen; phones that save data or motion show the first frame and wait for a tap
BOOT.video = (el) => {
  const v = el.querySelector('video'); v.muted = true; // the attribute alone does not count when the page is built from text
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches || (navigator.connection && navigator.connection.saveData);
  v.addEventListener('click', () => (v.paused ? v.play().catch(() => {}) : v.pause()));
  v.addEventListener('error', () => { el.style.display = 'none'; });
  if (calm || !window.IntersectionObserver) return;
  const io = new IntersectionObserver(([x]) => { if (!el.isConnected) return io.disconnect(); if (x.isIntersecting) v.play().catch(() => {}); else v.pause(); }, { threshold: .4 }); io.observe(el);
};

/* ---------- map ---------- */
let map = null;
function leaflet() {
  if (window.L && window.L.map) return Promise.resolve();
  return new Promise((res, rej) => {
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = '/vendor/leaflet/leaflet.css'; document.head.appendChild(css);
    const js = document.createElement('script'); js.src = '/vendor/leaflet/leaflet.js'; js.onload = res; js.onerror = rej; document.head.appendChild(js);
  });
}
BOOT.map = async (el) => {
  map = null; try { await leaflet(); } catch (e) {}
  if (!el.isConnected || !S.place) return;
  if (!window.L || !window.L.map) { toast(t('Xarita yuklanmadi, joylashuv tugmasini bosing', 'Карта не загрузилась, нажмите кнопку местоположения')); return; }
  const s = S.place, sh = S.settings.shop, known = s.lat != null, pin = $('.mpin', el.parentNode);
  map = window.L.map(el, { zoomControl: false }).setView(known ? [s.lat, s.lng] : [sh.lat, sh.lng], known ? 16 : 13);
  window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);
  map.on('movestart', () => { pin.classList.remove('land'); pin.classList.add('lift'); });
  map.on('moveend', () => { const c = map.getCenter(); if (S.place) { S.place.lat = c.lat; S.place.lng = c.lng; } pin.classList.remove('lift'); void pin.offsetWidth; pin.classList.add('land'); });
  setTimeout(() => { if (map && el.isConnected) map.invalidateSize(); }, 480);
  if (!known) locate(true);
};
function locate(soft) {
  const done = (lat, lng) => { if (!S.place) return; S.place.lat = lat; S.place.lng = lng; if (map) map.setView([lat, lng], 17); else toast(t('Joylashuvingiz olindi', 'Местоположение получено')); };
  const fail = () => { if (!soft) toast(t('Joylashuv aniqlanmadi, xaritada o‘zingiz belgilang', 'Не удалось определить, отметьте на карте')); };
  const viaTg = () => { try { const lm = TG && TG.LocationManager; if (!lm) return fail(); lm.init(() => lm.getLocation((l) => (l ? done(l.latitude, l.longitude) : fail()))); } catch (e) { fail(); } };
  if (navigator.geolocation) navigator.geolocation.getCurrentPosition((p) => done(p.coords.latitude, p.coords.longitude), viaTg, { enableHighAccuracy: true, timeout: 8000 }); else viaTg();
}

/* ---------- voice ---------- */
let rec = null, recT;
const SR = () => window.SpeechRecognition || window.webkitSpeechRecognition;
function voiceErr(code) {
  const E = {
    'not-allowed': [t('Mikrofonga ruxsat yo‘q', 'Нет доступа к микрофону'), t('Telegram sozlamalarida mikrofonga ruxsat bering yoki pastga yozing.', 'Разрешите микрофон в настройках Telegram или напишите ниже.')],
    'no-sr': [t('Buyurtmani yozing', 'Напишите заказ'), t('Bu telefonda ovoz tanilmaydi. Pastga yozing, xuddi ovozdagidek tushunamiz.', 'Этот телефон не распознаёт речь. Напишите ниже, поймём так же.')],
    'no-speech': [t('Ovozingiz eshitilmadi', 'Не расслышали'), t('Telefonni yaqinroq tutib, yana ayting yoki yozing.', 'Поднесите телефон ближе и повторите или напишите.')],
    network: [t('Internet aloqasi yo‘q', 'Нет интернета'), t('Ovozni tanish uchun internet kerak.', 'Для распознавания нужен интернет.')],
    'language-not-supported': [t('O‘zbek tili tanilmayapti', 'Язык не поддерживается'), t('Profilda tilni almashtiring yoki yozing.', 'Смените язык в профиле или напишите.')]
  };
  E['service-not-allowed'] = E['audio-capture'] = E['not-allowed']; E.aborted = E['no-speech'];
  return E[code] || [t('Ovoz tanilmadi', 'Не распознано'), t('Yana urinib ko‘ring yoki yozing.', 'Попробуйте ещё раз или напишите.')];
}
function voiceFail(code) { S.voice = { state: '', live: '', err: voiceErr(code), text: S.voice.text, result: null }; haptic('warning'); draw(); }
function startVoice() {
  stopVoice(); const K = SR(); let r = null; try { if (K) r = new K(); } catch (e) {}
  if (!r) return voiceFail('no-sr');
  S.voice = { state: 'listening', live: '', err: '', text: '', result: null }; haptic('medium'); draw();
  rec = r; let best = '', done = false;
  const fin = (fn) => { if (done) return; done = true; clearTimeout(recT); try { r.onresult = r.onerror = r.onend = null; r.abort(); } catch (e) {} rec = null; fn(); };
  const end = () => fin(() => (best ? parseVoice(best) : voiceFail('no-speech')));
  r.lang = S.lang === 'ru' ? 'ru-RU' : 'uz-UZ'; r.interimResults = true; r.continuous = false;
  r.onresult = (e) => { let x = '', last = false; for (const k of e.results) { x += k[0].transcript; if (k.isFinal) last = true; } best = x.trim(); S.voice.live = best; draw(); if (last && best) end(); };
  r.onerror = (e) => fin(() => voiceFail(e && e.error)); r.onend = end; r.finish = end;
  try { r.start(); } catch (e) { return fin(() => voiceFail('no-sr')); }
  recT = setTimeout(end, 10000);
}
function stopVoice() { clearTimeout(recT); if (rec) { try { rec.onresult = rec.onerror = rec.onend = null; rec.abort(); } catch (e) {} rec = null; } if (S.voice.state === 'listening') S.voice.state = ''; }
async function parseVoice(text) {
  const r = await quiet(() => api('parse', { text })); if (!r) { S.voice.state = ''; return draw(); }
  S.voice = { state: 'heard', live: '', err: '', text: '', result: { raw: text, items: r.items, mode: r.mode } }; haptic(r.items.length ? 'success' : 'warning'); draw();
}

/* ---------- start ---------- */
// links from the bot: ?cart=… (order written in the chat, weekly reminder), ?g=CODE (neighbours), ?o=ID (order), ?p=CODE (promo)
async function linked() {
  const qs = new URLSearchParams(location.search), sp = (TG && TG.initDataUnsafe && TG.initDataUnsafe.start_param) || '';
  const p = cleanCode(qs.get('p') || (sp.startsWith('p_') ? sp.slice(2) : '')); if (p && p !== S.co.promo) { setPromo(p); setTimeout(() => toast(t(`Promokod ${p} savatda qo‘llanadi`, `Промокод ${p} сработает в корзине`)), 900); }
  const cart = qs.get('cart') || (sp.startsWith('c_') ? sp.slice(2) : '');
  if (cart) {
    const items = cart.split('.').filter(Boolean).slice(0, 20).map((x) => { const [pid, kg, cut, a, b] = x.split('-'); return { pid, kg: Math.min(200, Math.max(.5, Number(String(kg || '1').replace('_', '.')) || 1)), cut, nofat: a === 'f' || b === 'f', saw: a === 's' || b === 's' }; }).filter((i) => P(i.pid));
    for (const i of items) if (!CUTS[i.cut]) i.cut = defaultCut(P(i.pid));
    if (['olib', 'yetkazish'].includes(qs.get('mode')) && S.settings.delivery.enabled) S.co.mode = qs.get('mode');
    if (items.length) { S.cart = []; addItems(items); return { screen: 'savat', params: {} }; }
  }
  const g = qs.get('g') || (sp.startsWith('g_') ? sp.slice(2) : '');
  if (g && S.user) { const x = await quiet(() => api('groupGet', { code: g })); if (x) { S.group = x; return { screen: 'guruh', params: { code: x.code } }; } }
  const o = qs.get('o') || (sp.startsWith('o_') ? sp.slice(2) : '');
  if (o && orderOf(o)) return { screen: 'kuzatish', params: { id: Number(o) }, hist: [{ screen: 'buyurtmalar', params: {} }] };
  const to = qs.get('to'); // buttons of the bot's banners
  if (['toy', 'bonus', 'retsept', 'takliflar', 'buyurtmalar', 'aloqa'].includes(to)) return { screen: to, params: {} };
  return null;
}
// after registering the customer gets where the link was leading: a friend's order, a promo code, a cart
async function openShop() {
  const to = await linked(); if (S.screen !== 'malumot') return;
  enter({ screen: 'bosh', params: {}, hist: [], ...to }, 'fade'); askHome(); if (S.cart.length) syncCart();
}
async function boot() {
  document.documentElement.lang = S.lang; paint();
  if (TG) {
    try { TG.ready(); TG.expand(); } catch (e) {}
    try { if (TG.disableVerticalSwipes) TG.disableVerticalSwipes(); } catch (e) {}
    try { TG.BackButton.onClick(() => { if (!back()) TG.close(); }); } catch (e) {}
  }
  let b;
  try { b = await api('boot', {}, { silent: true }); } catch (e) { S.fatal = e.message; return draw(); }
  Object.assign(S, { settings: b.settings, products: b.products, payments: !!b.payments, bot: b.bot || '', reviews: b.reviews || S.reviews });
  if (b.user) {
    Object.assign(S, { user: b.user, orders: b.orders || [], subs: b.subs || [], waits: b.waits || [], isAdmin: !!b.isAdmin, share: b.share || { enabled: false } });
    if (!store.get('lang', null)) S.lang = b.user.lang || 'uz';
    if (!S.co.addr) S.co.addr = (b.user.addresses || []).find((a) => a.lat != null) || null;
  }
  document.documentElement.lang = S.lang;
  S.cart = S.cart.filter((i) => i && P(i.pid) && i.kg > 0 && CUTS[i.cut]);
  if (!S.settings.delivery.enabled) S.co.mode = 'olib';
  const shut = locked(S.user, S.isAdmin), to = shut ? null : await linked();
  S.ready = true; FX.next('fade');
  if (shut) S.screen = 'tanish';
  else if (to) { Object.assign(S, { screen: to.screen, params: to.params, hist: to.hist || [] }); onEnter(''); }
  else onEnter('');
  draw(); if (!shut) { askHome(); if (S.cart.length) syncCart(); }
  // pictures of the ways of cutting are ready before they are needed
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 1200)); idle(() => ['kubik', 'steyk', 'qiyma', 'kabob', 'shorva'].forEach((n) => { new Image().src = `/img/${n}.webp`; }));
}
boot();
