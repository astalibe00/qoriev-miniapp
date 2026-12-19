// Qoriev's — Telegram Mini App (mijoz tomoni). Build step yo‘q: oddiy ES module.
const TG = window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initData ? window.Telegram.WebApp : null;
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmt = (n) => (n == null || isNaN(n) ? '—' : String(Math.round(Number(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ' '));
const kgT = (n) => String(Math.round(Number(n) * 1000) / 1000).replace('.', ',');
const r1000 = (n) => Math.round(n / 1000) * 1000;
const store = {
  get(k, d) { try { const v = localStorage.getItem('qv1-' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('qv1-' + k, JSON.stringify(v)); } catch (e) {} }
};
const REDUCE = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const haptic = (type = 'light') => { try { if (!TG || !TG.HapticFeedback) return; if (['success', 'error', 'warning'].includes(type)) TG.HapticFeedback.notificationOccurred(type); else if (type === 'select') TG.HapticFeedback.selectionChanged(); else TG.HapticFeedback.impactOccurred(type); } catch (e) {} };

const TABS = ['bosh', 'katalog', 'savat', 'profil'];
// dates spelled out by us: many Telegram webviews have no Uzbek locale data
const MON = { uz: ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'], ru: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'] };
function dateT(d) { const x = new Date(new Date(d).getTime() + 5 * 3600e3); const ru = S.lang === 'ru'; return ru ? `${x.getUTCDate()} ${MON.ru[x.getUTCMonth()]}` : `${x.getUTCDate()}-${MON.uz[x.getUTCMonth()]}`; }
const S = {
  ready: false, fatal: '', settings: null, products: [], user: null, orders: [], subs: [], isAdmin: false, payments: false, bot: '', doneCount: 0,
  lang: store.get('lang', 'uz'), screen: 'bosh', params: {}, stack: [],
  cart: store.get('cart', []), cat: 'all', q: '',
  draft: null,
  co: { mode: 'yetkazish', addr: store.get('addr', null), slot: 'tez', date: '', pay: 'naqd', tolerance: true, useBonus: false, comment: '', offer: null, custom: '', groupCode: '' },
  quote: null, quoteKey: '', quoting: false,
  sheet: null, voice: { state: '', live: '', err: '', text: '', result: null },
  group: null, wedding: { dish: 'osh', guests: 100, pid: 'son', date: '' }, rate: {}, placing: false
};
const t = (uz, ru) => (S.lang === 'ru' && ru != null ? ru : uz);
const P = (pid) => S.products.find((p) => p.id === pid);
const pname = (p) => (p ? t(p.name_uz, p.name_ru) : '');
const CUTS = { kubik: ['Kubik', 'Кубиками'], qiyma: ['Qiyma', 'Фарш'], steyk: ['Steyk', 'Стейк'], butun: ['Butun', 'Куском'], arra: ['Arralangan', 'Распил'] };
const cutName = (c) => { const x = CUTS[c] || ['', '']; return t(x[0], x[1]); };
const photoUrl = (id) => (id ? '/api/photo?id=' + encodeURIComponent(id) : '');
const isTab = (s) => TABS.includes(s);
const saveCart = () => store.set('cart', S.cart);
const cartCount = () => S.cart.length;
const activeOrders = () => S.orders.filter((o) => o.status === 'active');

// ---------------- icons ----------------
const I = {
  home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  bag: 'M4.5 8h15l-1.3 12.2a1 1 0 0 1-1 .8H6.8a1 1 0 0 1-1-.8zM8.5 10V7a3.5 3.5 0 0 1 7 0v3', bksp: 'M9 5h11a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9l-6-7zM12 9l6 6M18 9l-6 6',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  cart: 'M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6.2M10 21a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM17 21a1 1 0 1 0 0-2 1 1 0 0 0 0 2z',
  back: 'M15 18l-6-6 6-6', chev: 'M9 5l7 7-7 7', x: 'M6 6l12 12M18 6L6 18', check: 'M5 12l5 5 9-10',
  mic: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3',
  pin: 'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-4.3-4.3', arrow: 'M5 12h14M13 6l6 6-6 6',
  heart: 'M12 20s-7-4.4-9.2-9A5 5 0 0 1 12 6a5 5 0 0 1 9.2 5c-2.2 4.6-9.2 9-9.2 9z',
  chat: 'M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z', phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2',
  users: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M16 3.1a4 4 0 0 1 0 7.8M22 21a7 7 0 0 0-4-6.3',
  cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', pot: 'M4 10h16v3a8 8 0 0 1-16 0zM2 10h20M9 6c0-1.5 1-2 1-3M14 6c0-1.5 1-2 1-3',
  repeat: 'M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z M9 12l2 2 4-4', star: 'M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z',
  gift: 'M4 11h16v10H4zM2 7h20v4H2zM12 7v14M12 7S10 3 7.5 3 5 6 7.5 7M12 7s2-4 4.5-4S19 6 16.5 7',
  cam: 'M4 8h3l2-3h6l2 3h3v11H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', locate: 'M12 2v3M12 19v3M2 12h3M19 12h3M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  share: 'M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v13', trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2', walk: 'M13 4a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM10 22l2-7 3 3v6M8 12l2-5 4 1 2 4 3 1M8 12l-2 4',
  card: 'M3 6h18v12H3zM3 10h18', alert: 'M12 3l10 18H2zM12 10v4M12 17v.5'
};
const ic = (name, size = 22, color = 'currentColor', sw = 2) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"><path d="${I[name]}"/></svg>`;
const logo = (size = 46) => `<img class="logo" src="/logo.png" alt="Qoriev's" width="${size}" height="${size}" style="width:${size}px;height:${size}px;border-radius:50%">`;
// Product pictures: a butcher's cut chart with the bought part filled in (used when the butcher has no photo).
const COW = {
  bosh: 'M34 30L45 31L47 48L38 60L24 72L15 72L11 66L14 58L24 42Z', boyin: 'M45 31L60 26L67 29L68 66L52 64L38 60L47 48Z',
  kurak: 'M67 29L96 26L97 69L68 66Z', qovurga: 'M96 26L128 27L128 71L97 69Z', bel: 'M128 27L158 28L159 69L128 71Z',
  son: 'M158 28L178 28L190 35L195 48L195 66L190 82L178 90L166 88L159 69Z', tosh: 'M68 66L97 69L97 88L82 91L70 86L60 76L52 64Z',
  qorin: 'M97 69L128 71L159 69L166 88L148 90L97 88Z', oldoyoq: 'M70 86L82 91L86 91L85 121L75 121L74 100Z', orqaoyoq: 'M166 88L178 90L187 86L186 121L177 121L174 100Z'
};
const COW_X = '<path class="o" d="M36 30C33 26 33 22 36 19M43 31C45 27 48 25 51 25M45 33L55 35L48 39M191 38C201 44 203 56 200 70M200 70L198 76L203 75M75 121H85M177 121H186"/><circle class="eye" cx="30" cy="44" r="1.5"/>';
const CUT_WORDS = [[/son|окорок|bud|round/i, ['son']], [/bo.?yin|boyin|шея|шей/i, ['boyin']], [/qovurg|рёбр|ребр|rib/i, ['qovurga']], [/suyak|кост|bone/i, ['oldoyoq', 'orqaoyoq']],
  [/lahm|file|филе|вырез|bel\b|поясн/i, ['bel']], [/to.?sh|грудин/i, ['tosh']], [/kurak|лопат/i, ['kurak']], [/qorin|пашин/i, ['qorin']], [/bosh|til|голов|язык/i, ['bosh']]];
function cutsOf(p) {
  if (!p) return [];
  const txt = `${p.id} ${p.name_uz || ''} ${p.name_ru || ''}`;
  const hit = CUT_WORDS.find(([re]) => re.test(txt));
  return hit ? hit[1] : [];
}
function cow(parts = [], label = '') {
  return `<svg class="cow" viewBox="4 17 202 109" ${label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"'}>${Object.entries(COW).map(([k, dd]) => `<path class="r${parts.includes(k) ? ' on' : ''}" d="${dd}"/>`).join('')}${COW_X}</svg>`;
}
// One bright colour per cut, so a glance tells son from bo'yin (docs/adr-002-ui-layout.md).
const CUT_COLOR = { son: 'son', kurak: 'son', boyin: 'boyin', qorin: 'boyin', qovurga: 'qovurga', tosh: 'qovurga', oldoyoq: 'suyak', bel: 'bel', bosh: 'other' };
const cutColor = (p) => `var(--c-${p && p.is_bone ? 'suyak' : CUT_COLOR[cutsOf(p)[0]] || 'other'})`;
// A product's picture: the butcher's photo when there is one, otherwise the cut chart.
const pPic = (p) => (p && p.photo ? `<img src="${photoUrl(p.photo)}" alt="${esc(pname(p))}" loading="lazy">` : cow(cutsOf(p), pname(p)));
const d = (n) => `class="a" style="--d:${(n * 0.05).toFixed(2)}s"`;

// ---------------- API ----------------
async function api(action, data = {}, opts = {}) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), opts.timeout || 20000);
  let r;
  try {
    r = await fetch('/api/v1', { signal: ctl.signal, method: 'POST', headers: { 'content-type': 'application/json', 'x-init-data': TG ? TG.initData : '' }, body: JSON.stringify({ action, ...data }) });
  } catch (e) {
    clearTimeout(timer);
    const err = new Error(e.name === 'AbortError' ? t('Server uzoq javob bermadi. Internetni tekshirib, qayta urinib ko‘ring.', 'Сервер долго не отвечает. Проверьте интернет и повторите.') : t('Internet aloqasi yo‘q', 'Нет интернета'));
    if (!opts.silent) { toast(err.message); haptic('error'); }
    throw err;
  }
  clearTimeout(timer);
  let j = {};
  try { j = await r.json(); } catch (e) { j = { error: t('Server javob bermadi', 'Сервер не ответил') }; }
  if (!r.ok || !j.ok) { const e = new Error((j.error || t('Xatolik', 'Ошибка')) + (j.detail ? ` [${j.detail}]` : '')); e.code = j.code; if (!opts.silent) { toast(e.message); haptic('error'); } throw e; }
  return j.data;
}

let toastT;
function toast(msg) {
  clearTimeout(toastT);
  $('#toast').innerHTML = `<div>${esc(msg)}</div>`;
  toastT = setTimeout(() => { $('#toast').innerHTML = ''; }, 2800);
}

// ---------------- rendering & navigation ----------------
let curL = $('#L0'), othL = $('#L1'), anim = { busy: false };

function html(screen = S.screen, params = S.params) {
  if (!S.ready) return S.fatal ? SCREENS.fatal() : SCREENS.loading();
  const f = SCREENS[screen] || SCREENS.bosh;
  try { return f(params || {}); } catch (e) { console.error(e); return `<div class="scr dark"><div class="empty"><div class="t">${t('Xatolik', 'Ошибка')}</div><div class="s">${esc(e.message)}</div></div></div>`; }
}

function update() {
  if (!S.ready) return;
  if (anim.busy) { anim.dirty = true; return; }
  const sc = curL.querySelector('.scr'), top = sc ? sc.scrollTop : 0;
  curL.dataset.anim = '0';
  curL.innerHTML = html();
  const nsc = curL.querySelector('.scr');
  if (nsc) nsc.scrollTop = top;
  renderNav(); renderOverlay(); afterRender();
}

function syncBack() {
  if (!TG || !TG.BackButton) return;
  if (S.stack.length || S.sheet) TG.BackButton.show(); else TG.BackButton.hide();
}

function navigate(screen, params = {}, opts = {}) {
  const fromTab = isTab(S.screen);
  let dir = opts.dir;
  if (dir == null) {
    if (isTab(screen) && fromTab) dir = TABS.indexOf(screen) >= TABS.indexOf(S.screen) ? 1 : -1;
    else dir = 1;
  }
  if (opts.push !== false && !opts.back) {
    if (isTab(screen)) S.stack = [];
    else S.stack.push({ screen: S.screen, params: S.params });
  }
  if (opts.resetStack) S.stack = opts.resetStack;
  if (!S.ready) return;
  if (screen === S.screen && JSON.stringify(params) === JSON.stringify(S.params)) { update(); return; }
  S.screen = screen; S.params = params; S.sheet = null;
  onEnter(screen);
  slide(dir);
}

function slide(dir, fromOffset = 0, dur = 0.36) {
  const a = curL, b = othL;
  b.dataset.anim = '1';
  b.innerHTML = html();
  if (REDUCE || anim.busy) {
    a.style.visibility = 'hidden'; a.innerHTML = '';
    b.style.transition = 'none'; b.style.transform = 'none'; b.style.visibility = 'visible';
    curL = b; othL = a; renderNav(); renderOverlay(); afterRender(); syncBack(); return;
  }
  anim.busy = true;
  const W = $('#app').offsetWidth || 390;
  b.style.transition = 'none'; b.style.visibility = 'visible'; b.style.transform = `translate3d(${dir * W + fromOffset}px,0,0)`;
  b.getBoundingClientRect();
  const tr = `transform ${dur}s cubic-bezier(.22,.8,.22,1)`;
  a.style.transition = tr; b.style.transition = tr;
  a.style.transform = `translate3d(${-dir * W}px,0,0)`; b.style.transform = 'translate3d(0,0,0)';
  renderNav(); renderOverlay(); syncBack();
  setTimeout(() => {
    a.style.visibility = 'hidden'; a.style.transition = 'none'; a.style.transform = 'none'; a.innerHTML = '';
    b.style.transition = 'none';
    curL = b; othL = a; anim.busy = false;
    afterRender();
    if (anim.dirty) { anim.dirty = false; update(); }
  }, dur * 1000 + 20);
}

function back() {
  if (S.sheet) { closeSheet(); return; }
  const prev = S.stack.pop();
  if (!prev) { if (S.screen !== 'bosh') navigate('bosh', {}, { dir: -1 }); else if (TG) TG.close(); return; }
  S.screen = prev.screen; S.params = prev.params; S.sheet = null;
  onEnter(S.screen);
  slide(-1);
}

function onEnter(screen) {
  if (screen === 'savat' || screen === 'tasdiq') requestQuote(true);
  if (screen === 'buyurtmalar' || screen === 'buyurtma') refreshOrders();
}

function renderNav() {
  const n = $('#nav');
  const show = isTab(S.screen) && !S.sheet;
  n.classList.toggle('hide', !show);
  const tabs = [['bosh', I.home, t('Bosh', 'Главная')], ['katalog', I.grid, t('Katalog', 'Каталог')], ['savat', I.bag, t('Savat', 'Корзина')], ['profil', I.user, t('Profil', 'Профиль')]];
  const act = activeOrders().length, inCart = cartCount();
  n.innerHTML = tabs.map(([id, path, label]) => `<button data-a="tab" data-v="${id}" class="${S.screen === id ? 'on' : ''}" aria-label="${esc(label)}" ${S.screen === id ? 'aria-current="page"' : ''}>
    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg><span>${esc(label)}</span>
    ${id === 'savat' && inCart ? `<i class="cnt">${inCart}</i>` : ''}${id === 'profil' && act ? `<i class="cnt dot" aria-label="${t('faol buyurtma', 'активный заказ')}"></i>` : ''}</button>`).join('');
}

// ---------------- swipe between sections ----------------
const sw = { start: null };
function neighbor(dir) {
  const i = TABS.indexOf(S.screen);
  if (i >= 0) return TABS[i + dir] ? { screen: TABS[i + dir], params: {}, tab: true } : null;
  if (dir === -1 && S.stack.length) return { ...S.stack[S.stack.length - 1], back: true };
  return null;
}
$('#pager').addEventListener('pointerdown', (e) => {
  if (!S.ready || anim.busy || S.sheet || sw.start || (e.button != null && e.button > 0)) return;
  if (e.target.closest('input, textarea, select, .swipe, .map, [data-noswipe]')) return;
  sw.start = { x: e.clientX, y: e.clientY, t: e.target, id: e.pointerId };
  sw.mode = 'pending';
  window.addEventListener('pointermove', swMove, { passive: true });
  window.addEventListener('pointerup', swUp);
  window.addEventListener('pointercancel', swUp);
});
function swUnbind() { window.removeEventListener('pointermove', swMove); window.removeEventListener('pointerup', swUp); window.removeEventListener('pointercancel', swUp); }
function swMove(e) {
  const st = sw.start;
  if (!st || e.pointerId !== st.id) return;
  const dx = e.clientX - st.x, dy = e.clientY - st.y;
  if (sw.mode === 'pending') {
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
    if (Math.abs(dx) < Math.abs(dy) * 1.15) { sw.start = null; swUnbind(); return; }
    for (let el = st.t; el && el !== $('#pager'); el = el.parentElement) {
      const max = el.scrollWidth - el.clientWidth;
      if (max > 24) { const ox = getComputedStyle(el).overflowX; if ((ox === 'auto' || ox === 'scroll') && (dx < 0 ? el.scrollLeft < max - 1 : el.scrollLeft > 1)) { sw.start = null; swUnbind(); return; } }
    }
    const dir = dx < 0 ? 1 : -1, nb = neighbor(dir);
    Object.assign(sw, { mode: 'drag', dir, nb, W: $('#app').offsetWidth || 390, lastX: dx, lastT: Date.now(), vx: 0, x0: dx, dragged: true });
    curL.style.transition = 'none';
    if (nb) {
      othL.dataset.anim = '1';
      othL.innerHTML = html(nb.screen, nb.params);
      othL.style.transition = 'none'; othL.style.visibility = 'visible'; othL.style.transform = `translate3d(${dir * sw.W}px,0,0)`;
    }
  }
  const now = Date.now(), dt = now - sw.lastT;
  if (dt > 0) sw.vx = 0.6 * sw.vx + 0.4 * ((dx - sw.lastX) / dt);
  sw.lastX = dx; sw.lastT = now;
  const dd = dx - (sw.x0 > 0 ? 8 : -8);
  sw.off = sw.nb ? (sw.dir === 1 ? Math.max(-sw.W, Math.min(0, dd)) : Math.min(sw.W, Math.max(0, dd))) : Math.max(-56, Math.min(56, dd * 0.2));
  if (!sw.raf) sw.raf = requestAnimationFrame(() => {
    sw.raf = 0;
    if (sw.mode !== 'drag') return;
    curL.style.transform = `translate3d(${sw.off}px,0,0)`;
    if (sw.nb) othL.style.transform = `translate3d(${sw.dir * sw.W + sw.off}px,0,0)`;
  });
}
function swUp(e) {
  if (sw.start && e && e.pointerId !== sw.start.id) return;
  swUnbind(); sw.start = null;
  if (sw.mode !== 'drag') { sw.mode = null; return; }
  sw.mode = null;
  if (sw.raf) { cancelAnimationFrame(sw.raf); sw.raf = 0; }
  setTimeout(() => { sw.dragged = false; }, 80);
  const fling = Math.abs(sw.vx) > 0.3 && Math.sign(sw.vx) === -sw.dir && Math.abs(sw.off) > 16;
  const commit = !!sw.nb && (Math.abs(sw.off) > sw.W * 0.25 || fling);
  const left = commit ? sw.W - Math.abs(sw.off) : Math.abs(sw.off);
  const dur = Math.max(0.16, Math.min(0.34, (left / sw.W) * 0.5));
  const tr = `transform ${dur.toFixed(2)}s cubic-bezier(.2,.8,.25,1)`;
  const a = curL, b = othL, nb = sw.nb, dir = sw.dir;
  anim.busy = true;
  a.style.transition = tr; a.style.transform = `translate3d(${commit ? -dir * sw.W : 0}px,0,0)`;
  if (nb) { b.style.transition = tr; b.style.transform = `translate3d(${commit ? 0 : dir * sw.W}px,0,0)`; }
  if (commit) {
    if (nb.back) S.stack.pop(); else S.stack = [];
    S.screen = nb.screen; S.params = nb.params || {};
    onEnter(S.screen); haptic('select');
  }
  renderNav(); syncBack();
  setTimeout(() => {
    a.style.transition = 'none'; b.style.transition = 'none';
    if (commit) { a.style.visibility = 'hidden'; a.style.transform = 'none'; a.innerHTML = ''; curL = b; othL = a; }
    else { b.style.visibility = 'hidden'; b.innerHTML = ''; a.style.transform = 'none'; }
    anim.busy = false; afterRender();
    if (anim.dirty) { anim.dirty = false; update(); }
  }, dur * 1000 + 30);
}
$('#pager').addEventListener('click', (e) => { if (sw.dragged) { e.stopPropagation(); e.preventDefault(); sw.dragged = false; } }, true);
$('#pager').addEventListener('dragstart', (e) => e.preventDefault());

// ---------------- helpers for screens ----------------
function topbar(title, light = true, right = '') {
  if (isTab(S.screen)) return `<div class="topbar a" style="--d:0s"><h1 class="h1" style="flex:1">${title}</h1>${right}</div>`;
  return `<div class="topbar a" style="--d:0s"><button class="back" data-a="back" aria-label="${t('Orqaga', 'Назад')}">${ic('back', 20, 'currentColor', 2.2)}</button><h1 class="h1" style="flex:1">${title}</h1>${right}</div>`;
}
function phImg(id, label = '') {
  return id ? `<img src="${photoUrl(id)}" alt="${esc(label)}" loading="lazy">` : `<img class="phlogo" src="/logo.png" alt="">`;
}
const isOut = (p) => !p || p.stock === 'tugadi' || !(p.price > 0) || (p.left != null && p.left < 0.5);
function stockBadge(p) {
  if (isOut(p)) return `<span class="badge grey">${t('Tugadi', 'Нет')}</span>`;
  if (p.left != null && p.left <= 10) return `<span class="badge red">${t(`${kgT(p.left)} kg qoldi`, `Осталось ${kgT(p.left)} кг`)}</span>`;
  if (p.stock === 'kam') return `<span class="badge red">${t('Kam qoldi', 'Мало')}</span>`;
  if (p.wholesale_kg > 0 && p.wholesale_price > 0) return `<span class="badge">${t(`${kgT(p.wholesale_kg)} kg dan ulgurji`, `Опт от ${kgT(p.wholesale_kg)} кг`)}</span>`;
  return '';
}
function itemLine(i) {
  const p = P(i.pid);
  return `${pname(p) || i.name_uz || i.pid} · ${kgT(i.kg)} kg · ${cutName(i.cut).toLowerCase()}${i.nofat ? t(', yog‘siz', ', без жира') : ''}${i.saw && i.cut !== 'arra' ? t(', arralab', ', распил') : ''}${i.gift ? t(' · sovg‘a', ' · подарок') : ''}`;
}
const stageNames = (o) => (o.mode === 'olib'
  ? [t('Qabul qilindi', 'Принят'), t('Qassob tasdiqladi', 'Подтверждён'), t('Tortildi', 'Взвешено'), t('Tayyor', 'Готово'), t('Olib ketildi', 'Получено')]
  : [t('Qabul qilindi', 'Принят'), t('Qassob tasdiqladi', 'Подтверждён'), t('Tortildi', 'Взвешено'), t('Yo‘lda', 'В пути'), t('Yetkazildi', 'Доставлено')]);
function statusWord(o) {
  if (o.status === 'cancelled') return t('Bekor qilindi', 'Отменён');
  if (o.confirm_needed) return t('Tasdiqlang', 'Подтвердите');
  return stageNames(o)[Math.min(o.stage, 4)];
}
const hhmm = (ms) => { const x = new Date(ms); return String(x.getHours()).padStart(2, '0') + ':' + String(x.getMinutes()).padStart(2, '0'); };
const shop = () => (S.settings ? S.settings.shop : {});
const real = (v) => (v && !/^\s*\[.*\]\s*$/.test(String(v)) ? String(v) : '');
const hmToMin = (s) => { const [h, m] = String(s || '0:0').split(':').map(Number); return h * 60 + (m || 0); };
function tashkentNow() { const x = new Date(Date.now() + 300 * 60000); return { day: x.getUTCDay(), min: x.getUTCHours() * 60 + x.getUTCMinutes(), sec: x.getUTCSeconds(), ymd: x.toISOString().slice(0, 10) }; }
function eveningState() {
  const e = S.settings && S.settings.evening;
  if (!e || !e.enabled) return null;
  const n = tashkentNow(), from = hmToMin(e.from), to = hmToMin(e.to);
  if (n.min >= from && n.min < to) { const left = (to - n.min) * 60 - n.sec; return { on: true, left, percent: e.percent }; }
  if (n.min < from) { const left = (from - n.min) * 60 - n.sec; return { on: false, left, percent: e.percent }; }
  return null;
}
const clock = (sec) => { const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60; return (h ? h + ':' : '') + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0'); };
function isOpenNow() { const h = S.settings && S.settings.hours; if (!h) return true; const n = tashkentNow(); return (h.days || []).includes(n.day) && n.min >= hmToMin(h.open) && n.min < hmToMin(h.close); }
function needTelegram() {
  return TG ? '' : `<div class="note a" style="--d:.02s">${t('Buyurtma berish uchun ilovani Telegram’da oching', 'Чтобы заказать, откройте приложение в Telegram')}${S.bot ? ` — <a href="https://t.me/${esc(S.bot)}">@${esc(S.bot)}</a>` : ''}.</div>`;
}

// ---------------- screens ----------------
const SCREENS = {
  loading() {
    return `<div class="scr splash">${logo(76)}<div class="tag">${t('Xalq ishonchida', 'Народное доверие')}</div><div class="spinner" style="color:var(--bordo);margin-top:6px"></div></div>`;
  },
  fatal() {
    return `<div class="scr dark"><div class="empty">${logo(72)}<div class="t">${t('Ilova ochilmadi', 'Не удалось открыть')}</div><div class="s">${esc(S.fatal)}</div><button class="btn bordo" data-a="reload">${t('Qayta urinish', 'Повторить')}</button></div></div>`;
  },

  bosh() {
    const s = S.settings, sh = s.shop;
    const act = activeOrders()[0];
    const ev = eveningState();
    const open = isOpenNow();
    const tp = s.todayPost && s.todayPost.date === tashkentNow().ymd && (s.todayPost.photo || s.todayPost.text) ? s.todayPost : null;
    const board = S.products.filter((p) => p.price > 0);
    const bundles = (s.bundles || []).slice(0, 6);
    const place = [real(sh.bazaar), real(sh.stall)].filter(Boolean).join(' · ');
    const last = !act ? S.orders.find((o) => o.status === 'done') : null;
    const lastItems = last ? last.items.filter((i) => !i.gift && P(i.pid) && !isOut(P(i.pid))) : [];
    const sh2 = S.share || {};
    const n = cartCount(), est = cartEstimate(), feat = board[0];
    return `<div class="scr home">
      <div class="top a" style="--d:0s">
        <header class="hdr">${logo(44)}
          <button class="who" data-a="contact"><b>${esc(sh.name)}</b><span class="status ${open ? 'on' : ''}"><i></i>${open ? t(`Ochiq · ${esc(s.hours.close)} gacha`, `Открыто до ${esc(s.hours.close)}`) : t(`Yopiq · ${esc(s.hours.open)} da ochiladi`, `Закрыто · откроется в ${esc(s.hours.open)}`)}</span></button>
          <button class="icon-btn" data-a="go" data-v="savat" aria-label="${t('Savat', 'Корзина')}">${ic('bag', 22)}${n ? `<span class="cnt">${n}</span>` : ''}</button>
        </header>
        <div class="fan" aria-hidden="true"><i></i><i></i><i></i></div>
        <div style="margin-top:22px">${n
          ? `<div class="lab">${t(`Savatingizda ${n} ta mahsulot`, `В корзине: ${n}`)}</div><div class="big"><span data-count="${est}">${fmt(est)}</span><small>${t('so‘m', 'сум')}</small></div>`
          : feat ? `<div class="lab">${t(`Bugun · ${esc(pname(feat))}`, `Сегодня · ${esc(pname(feat))}`)}</div><div class="big"><span data-count="${feat.price}">${fmt(feat.price)}</span><small>${t('so‘m/kg', 'сум/кг')}</small></div>` : ''}</div>
        <div class="pills">${n
          ? `<button class="pbtn w" data-a="go" data-v="savat">${t('Savatga o‘tish', 'В корзину')}</button>`
          : `<button class="pbtn w" data-a="tab" data-v="katalog">${t('Go‘sht tanlash', 'Выбрать мясо')}</button>`}
          <button class="pbtn" data-a="voice">${ic('mic', 18)}${t('Aytib buyurtma', 'Заказ голосом')}</button></div>
        ${act ? `<button class="dcard" data-a="order" data-v="${act.id}"><span><b>${esc(statusWord(act))}</b><small>${t('Buyurtma', 'Заказ')} #${act.id} · ${esc(act.items.filter((x) => !x.gift).map((x) => pname(P(x.pid)) || x.name_uz).join(', '))}</small></span><span class="mo-dot" aria-hidden="true"></span>${ic('chev', 18)}</button>` : ''}
        ${ev ? `<div class="dcard"><span><b>${ev.on ? t(`Kechki bozor: −${ev.percent}%`, `Вечерний базар: −${ev.percent}%`) : t(`${esc(s.evening.from)} dan −${ev.percent}%`, `С ${esc(s.evening.from)} −${ev.percent}%`)}</b><small>${ev.on ? t('Chegirma tugashiga', 'До конца скидки') : t('Chegirma boshlanishiga', 'До начала скидки')}</small></span><span class="tmr num" data-live="evening">${clock(ev.left)}</span></div>` : ''}
      </div>
      ${regPrompt('.02s')}
      <section class="a" style="--d:.05s" aria-label="${t('Bugungi narxlar', 'Цены сегодня')}"><div class="sec"><h2 class="h2">${t('Bugungi narxlar', 'Цены сегодня')}</h2><button class="link" data-a="tab" data-v="katalog">${t('Katalog', 'Каталог')}</button></div>
        <div class="plist">${board.map((p) => `<button class="pr-row" data-a="product" data-v="${esc(p.id)}"><span class="dot" style="background:${cutColor(p)}">${cow(cutsOf(p))}</span><span class="nm"><b>${esc(pname(p))}</b><span>${esc(t(p.desc_uz, p.desc_ru) || '')}</span></span><span class="pv"><b class="num">${fmt(p.price)}</b><span>${isOut(p) ? t('tugadi', 'нет') : t('so‘m/kg', 'сум/кг')}</span></span></button>`).join('')}</div>
        ${place ? `<div class="sub" style="font-size:13px;margin-top:4px">${esc(place)}</div>` : ''}</section>
      ${lastItems.length ? `<button class="again a" style="--d:.08s" data-a="repeat" data-v="${last.id}">${ic('repeat', 20)}<span><b>${t('Yana shuni', 'Как в прошлый раз')}</b><span>${esc(lastItems.map((i) => `${pname(P(i.pid))} ${kgT(i.kg)} kg`).join(', '))}</span></span>${ic('chev', 16)}</button>` : ''}
      ${sh2.enabled ? `<button class="hayit a" style="--d:.09s" data-a="go" data-v="hissa"><span class="hd">${esc(t(sh2.title_uz, sh2.title_ru))}</span><span class="row" style="gap:10px;align-items:center"><span class="dots7">${Array.from({ length: sh2.shares }, (_, i) => `<i class="${i < sh2.shares - sh2.left ? 'on' : ''}"></i>`).join('')}</span><b class="num">${sh2.left ? t(`${sh2.left} ta bo‘sh`, `свободно ${sh2.left}`) : t('Hammasi band', 'Всё занято')}</b></span></button>` : ''}
      ${s.preorder && s.preorder.enabled ? `<button class="banner pre a" style="--d:.12s" data-a="toy"><div class="t" style="margin-top:0">${esc(t(s.preorder.title_uz, s.preorder.title_ru))}</div></button>` : ''}
      ${tp ? `<div class="today a" style="--d:.13s">${tp.photo ? `<div class="ph">${phImg(tp.photo, 'Bugungi go‘sht')}</div>` : ''}${tp.text ? `<div class="txt">${esc(tp.text)}</div>` : ''}</div>` : ''}
      ${bundles.length ? `<div class="a" style="--d:.15s"><h2 class="h2" style="margin-bottom:10px">${t('Tayyor to‘plamlar', 'Наборы')}</h2>
        <div class="rail hs">${bundles.map((b) => { const kg = b.items.reduce((x, y) => x + Number(y.kg), 0); return `<button class="ccard mini" style="background:var(--c-toplam)" data-a="bundle" data-v="${esc(b.id)}">${cow(bundleCuts(b), t(b.name_uz, b.name_ru))}<span><span class="nm" style="display:block">${esc(t(b.name_uz, b.name_ru))}</span><span class="ds num">${kgT(kg)} kg</span></span><span class="pr num">${fmt(bundlePrice(b))}</span></button>`; }).join('')}</div></div>` : ''}
      <nav class="shortcuts a" style="--d:.2s" aria-label="${t('Yana', 'Ещё')}">
        <button data-a="toy">${ic('pot', 20)}<span>${t('To‘y va osh uchun hisoblash', 'Расчёт на той и плов')}</span>${ic('chev', 16)}</button>
        <button data-a="groupNew">${ic('users', 20)}<span>${t('Qo‘shnilar bilan ulgurji olish', 'Опт вместе с соседями')}</span>${ic('chev', 16)}</button>
        <button data-a="go" data-v="profil">${ic('repeat', 20)}<span>${t('Har hafta takrorlanadigan buyurtma', 'Еженедельный заказ')}</span>${ic('chev', 16)}</button>
        <button data-a="contact">${ic('phone', 20)}<span>${t('Qassob bilan bog‘lanish', 'Связаться с мясником')}</span>${ic('chev', 16)}</button>
      </nav>
      <button class="trust-line a" style="--d:.24s" data-a="${s.trust.certPhoto ? 'cert' : 'contact'}">${ic('shield', 18)}<span>${t('Halol · har kuni ertalab so‘yiladi', 'Халяль · забой каждое утро')}</span></button>
      ${needTelegram()}
    </div>`;
  },

  katalog() {
    return `<div class="scr">
      <div class="top a" style="--d:0s">
        <header class="between"><h1 class="h1" style="color:#fff">${t('Katalog', 'Каталог')}</h1><button class="icon-btn" data-a="go" data-v="savat" aria-label="${t('Savat', 'Корзина')}">${ic('bag', 22)}${cartCount() ? `<span class="cnt">${cartCount()}</span>` : ''}</button></header>
        <label class="sr" for="q">${t('Qidirish', 'Поиск')}</label>
        <div class="search" style="margin-top:14px">${ic('search', 18)}<input id="q" data-m="q" data-live="kat" value="${esc(S.q)}" placeholder="${t('Son, bo‘yin, suyak…', 'Окорок, шея, кости…')}" autocomplete="off"></div>
        <div class="chips hs" style="margin-top:12px">${[['all', t('Hammasi', 'Всё')], ['gosht', t('Go‘sht', 'Мясо')], ['suyak', t('Suyak', 'Кости')], ['toplam', t('To‘plamlar', 'Наборы')]].map(([id, l]) => `<button class="chip ${S.cat === id ? 'on' : ''}" data-a="cat" data-v="${id}" aria-pressed="${S.cat === id}">${l}</button>`).join('')}</div>
      </div>
      <div id="kat" class="col" style="gap:22px">${katList()}</div>
    </div>`;
  },

  mahsulot(pr) {
    const p = P(pr.pid);
    if (!p) return `<div class="scr">${topbar('', false)}<div class="empty"><div class="t">${t('Mahsulot topilmadi', 'Товар не найден')}</div></div></div>`;
    const dft = S.draft && S.draft.pid === p.id ? S.draft : (S.kgFresh = true, S.draft = { pid: p.id, kg: p.is_bone ? 1 : 2, cut: (p.cuts || ['butun'])[0], nofat: false, saw: p.is_bone });
    const kg = dft.kg, tooFew = !(kg >= 0.5);
    const unit = unitPrice(p, Math.max(kg, 0.5)), over = p.left != null && kg > p.left + 1e-9, out = isOut(p) || over || tooFew;
    const fees = S.settings.fees;
    const meatInCart = S.cart.filter((i) => P(i.pid) && !P(i.pid).is_bone).reduce((a, i) => a + Number(i.kg), 0) + (p.is_bone ? 0 : kg);
    const rule = (S.settings.bonus || []).slice().sort((a, b) => b.overKg - a.overKg).find((r) => meatInCart > r.overKg);
    const total = tooFew ? 0 : unit * kg + (dft.nofat ? fees.nofat : 0) + (dft.saw ? fees.saw : 0);
    const per = t(`${kgT(p.wholesale_kg)} kg dan ${fmt(p.wholesale_price)}`, `от ${kgT(p.wholesale_kg)} кг — ${fmt(p.wholesale_price)}`);
    const note = tooFew ? `<span class="err">${t('Kamida 0,5 kg', 'Минимум 0,5 кг')}</span>` : over ? `<span class="err">${t(`Bugun faqat ${kgT(p.left)} kg bor`, `Сегодня есть только ${kgT(p.left)} кг`)}</span>` : S.kgMsg ? `<span class="err">${esc(S.kgMsg)}</span>` : `${fmt(total)} ${t('so‘m', 'сум')}${unit !== p.price ? t(' · ulgurji narx', ' · оптовая цена') : ''}`;
    return `<div class="scr bordo">
      <div class="top tint" style="background:${cutColor(p)}">
        <div class="bar between"><button class="back" data-a="back" aria-label="${t('Orqaga', 'Назад')}">${ic('back', 20, 'currentColor', 2.2)}</button>${stockBadge(p)}</div>
        <div class="pic2 a" style="--d:.02s">${p.photo ? phImg(p.photo, pname(p)) : cow(cutsOf(p), pname(p))}</div>
        <div class="prod-head"><h1 class="h1">${esc(pname(p))}</h1><div class="per"><b class="num">${fmt(p.price)} <small style="font-size:13px;font-weight:500">${t('so‘m/kg', 'сум/кг')}</small></b>${p.wholesale_kg > 0 && p.wholesale_price > 0 ? `<span>${per}</span>` : ''}</div></div>
        ${t(p.desc_uz, p.desc_ru) ? `<div class="sub" style="margin-top:4px">${esc(t(p.desc_uz, p.desc_ru))}</div>` : ''}
      </div>
      <div class="prod-body" style="padding-top:6px">
        <div class="a" style="--d:.06s"><span class="lbl">${t('Qanday kesamiz', 'Как нарезать')}</span>
          <div class="seg">${(p.cuts || ['butun']).map((c) => `<button class="${dft.cut === c ? 'on' : ''}" data-a="cut" data-v="${c}" aria-pressed="${dft.cut === c}">${cutName(c)}</button>`).join('')}</div></div>
        ${p.is_bone
          ? `<button class="opt a" style="--d:.1s" data-a="saw" aria-pressed="${dft.saw}"><span class="check ${dft.saw ? 'on' : ''}">${dft.saw ? ic('check', 14, '#fff', 3.4) : ''}</span><span class="l">${t('Arralab berish', 'Распилить')}</span><span class="r num">+${fmt(fees.saw)}</span></button>`
          : `<button class="opt a" style="--d:.1s" data-a="nofat" aria-pressed="${dft.nofat}"><span class="check ${dft.nofat ? 'on' : ''}">${dft.nofat ? ic('check', 14, '#fff', 3.4) : ''}</span><span class="l">${t('Yog‘siz qilish', 'Без жира')}</span><span class="r num">+${fmt(fees.nofat)}</span></button>`}
        <div class="a" style="--d:.14s">
          <div class="kgd" aria-live="polite"><span class="lbl" style="margin:0">${t('Necha kilo?', 'Сколько килограммов?')}</span>
            <div class="v num ${S.kgFresh ? '' : 'typing'}">${tooFew ? '0' : kgT(kg)}<small>kg</small></div><div class="s">${note}</div></div>
          <div class="ops"><button data-a="kgStep" data-v="-0.5" aria-label="${t('0,5 kg kamaytirish', 'Минус 0,5 кг')}">−0,5</button><button data-a="kgStep" data-v="0.5" aria-label="${t('0,5 kg qo‘shish', 'Плюс 0,5 кг')}">+0,5</button><button data-a="kgTimes" aria-label="${t('Ikki barobar', 'Вдвое больше')}">×2</button></div>
          <div class="keys">${['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((k) => `<button data-a="kgKey" data-v="${k}">${k}</button>`).join('')}<button data-a="kgKey" data-v="half" aria-label="${t('Yarim kilo', 'Полкило')}">½</button><button data-a="kgKey" data-v="0">0</button><button data-a="kgKey" data-v="del" aria-label="${t('O‘chirish', 'Стереть')}">${ic('bksp', 24, 'currentColor', 1.8)}</button></div>
        </div>
        ${rule ? `<div class="gift a" style="--d:.2s">${ic('gift', 20)}${t(`${kgT(rule.boneKg)} kg suyak sovg‘a qilamiz`, `${kgT(rule.boneKg)} кг костей в подарок`)}</div>` : ''}
      </div>
    </div>
      <div class="buybar a" style="--d:.24s"><div class="sum"><b class="num tick" data-k="${kg}${dft.cut}${dft.nofat}${dft.saw}">${fmt(total)}</b><span>${t('savdolashsa bo‘ladi', 'можно торговаться')}</span></div>
        <button class="btn ghost" data-a="addCart" ${out ? 'disabled' : ''} aria-label="${t('Savatga qo‘shish', 'В корзину')}">${ic('bag', 20)}</button>
        <button class="btn red" data-a="buyNow" ${out ? 'disabled' : ''}>${isOut(p) ? t('Tugadi', 'Нет') : t('Olish', 'Купить')}</button></div>`;
  },

  savat() {
    const q = S.quote;
    const items = S.cart;
    if (!items.length) return `<div class="scr cartscr">${topbar(t('Savat', 'Корзина'))}<div class="empty"><span style="color:var(--ink-3)">${ic('bag', 48, 'currentColor', 1.5)}</span><div class="t">${t('Savat bo‘sh', 'Корзина пуста')}</div><div class="s">${t('Katalogdan go‘sht tanlang yoki aytib buyurtma bering.', 'Выберите мясо в каталоге или закажите голосом.')}</div><button class="btn bordo" data-a="tab" data-v="katalog">${t('Katalogga', 'В каталог')}</button></div></div>`;
    const b = S.settings.bargain;
    const base = q ? q.base : null;
    const sum = q ? q.goods + q.extras : cartEstimate();
    return `<div class="scr stack cartscr">
      <div class="top a" style="--d:0s">${topbar(t('Savat', 'Корзина'), false, `<button class="icon-btn" data-a="clearCart" aria-label="${t('Savatni tozalash', 'Очистить')}">${ic('trash', 20)}</button>`)}
        <div style="margin-top:16px"><div class="lab">${t('Go‘sht va xizmatlar', 'Мясо и услуги')}</div><div class="big"><span class="tick" data-k="${sum}">${fmt(sum)}</span><small>${t('so‘m', 'сум')}</small></div>
        <div class="lab" style="margin-top:4px">${q && q.goods < q.base ? t(`Tarozida ${fmt(q.base)} edi · yetkazish alohida`, `На весах было ${fmt(q.base)} · доставка отдельно`) : t('Yetkazish alohida hisoblanadi', 'Доставка считается отдельно')}</div></div>
        ${b && b.enabled && base ? `<div class="pills"><button class="pbtn w" data-a="offerSheet">${t('O‘z narxingizni ayting', 'Предложить свою цену')}</button></div>` : ''}
      </div>
      <div class="col a" style="--d:.04s">${items.map((i, idx) => { const p = P(i.pid); const line = q && q.lines[idx]; return `<div class="citem"><div class="ph" style="background:${cutColor(p)}">${p && p.photo ? pPic(p) : `<span class="dot">${cow(cutsOf(p))}</span>`}</div>
        <div class="info"><b>${esc(pname(p) || i.pid)}</b><span>${cutName(i.cut)}${i.nofat ? t(' · yog‘siz', ' · без жира') : ''}${i.saw ? t(' · arralab', ' · распил') : ''}</span><span class="sum num">${line ? fmt(line.sum) + t(' so‘m', ' сум') + (line.wholesale ? t(' · ulgurji', ' · опт') : '') : '…'}</span>${line && line.out && line.left != null ? `<span class="warn">${t(`Bugun ${kgT(line.left)} kg qoldi`, `Сегодня осталось ${kgT(line.left)} кг`)}</span>` : ''}</div>
        <div class="stepper"><button data-a="cartKg" data-i="${idx}" data-v="-0.5" aria-label="${t(`${esc(pname(p))}: 0,5 kg kamaytirish`, `${esc(pname(p))}: −0,5 кг`)}">−</button><span class="val num">${kgT(i.kg)} kg</span><button data-a="cartKg" data-i="${idx}" data-v="0.5" aria-label="${t(`${esc(pname(p))}: 0,5 kg qo‘shish`, `${esc(pname(p))}: +0,5 кг`)}">+</button></div></div>`; }).join('')}</div>
      ${q && q.lines.some((l) => l.gift) ? `<div class="gift a" style="--d:.05s">${ic('gift', 20)}${(() => { const g = q.lines.find((l) => l.gift); return t(`Sodiqlik sovg‘asi: ${kgT(g.kg)} kg ${esc(g.name_uz).toLowerCase()} — bepul`, `Подарок за верность: ${kgT(g.kg)} кг ${esc(g.name_ru).toLowerCase()} — бесплатно`); })()}</div>` : ''}
      ${q && q.bonusBoneKg ? `<div class="gift a" style="--d:.06s">${ic('gift', 20)}${t(`${kgT(q.bonusBoneKg)} kg suyak — sovg‘a`, `${kgT(q.bonusBoneKg)} кг костей — подарок`)}</div>` : ''}
      ${q && q.eveningPercent ? `<div class="ok-note a" style="--d:.07s">${t(`Kechki bozor: −${q.eveningPercent}% hisoblandi`, `Вечерний базар: −${q.eveningPercent}% учтено`)}</div>` : ''}
      ${b && b.enabled && base ? haggleHtml(q, base) : ''}
      <div class="grid2 a" style="--d:.12s">
        <button class="btn ghost sm" data-a="groupNew">${ic('users', 18)} ${t('Qo‘shnilar bilan', 'С соседями')}</button>
        <button class="btn ghost sm" data-a="subNew">${ic('repeat', 18)} ${t('Har hafta', 'Каждую неделю')}</button>
      </div>
    </div>
      <div class="buybar over-nav a" style="--d:.16s"><div class="sum"><b class="num">${fmt(sum)}</b><span>${t('so‘m · yetkazishsiz', 'сум · без доставки')}</span></div>
        <button class="btn red" data-a="checkout" ${q && q.lines.some((l) => l.out) ? 'disabled' : ''}>${t('Rasmiylashtirish', 'Оформить')}</button></div>`;
  },

  tasdiq() {
    const q = S.quote, co = S.co, s = S.settings;
    const del = co.mode === 'yetkazish';
    const items = checkoutItems();
    const user = S.user || {};
    const slots = slotList();
    const slotLbl = (slots.find((x) => x[0] === co.slot) || slots[0])[1];
    const errs = q ? q.messages : [];
    const phone = co.phone || user.phone || '';
    return `<div class="scr light stack" style="padding-bottom:calc(100px + var(--safe-b))">
      <div class="top">${topbar(t('Tasdiqlash', 'Оформление'), false)}
        <div style="margin-top:16px"><div class="lab">${t('Jami to‘lov', 'Итого к оплате')}</div><div class="big">${q ? `<span class="tick" data-k="${q.total}">${fmt(q.total)}</span>` : '…'}<small>${t('so‘m', 'сум')}</small></div>
        <div class="lab" style="margin-top:4px">${del ? (q && q.delivery && q.delivery.ok ? t('yetkazish bilan', 'с доставкой') : t('yetkazish manzildan keyin qo‘shiladi', 'доставка добавится после адреса')) : t('rastadan olib ketasiz', 'самовывоз с прилавка')}</div></div></div>
      ${co.groupCode ? `<div class="note a" style="--d:.02s">${ic('users', 16)} ${t(`Guruh buyurtmasi ${esc(co.groupCode)} · ${items.length} ta mahsulot`, `Общий заказ ${esc(co.groupCode)} · ${items.length} поз.`)}</div>` : ''}
      <div class="seg a" style="--d:.04s"><button class="${del ? 'on' : ''}" data-a="mode" data-v="yetkazish">${t('Yetkazish', 'Доставка')}</button><button class="${!del ? 'on' : ''}" data-a="mode" data-v="olib">${t('O‘zim olaman', 'Самовывоз')}</button></div>
      ${del ? `<button class="addr ${co.addr && co.addr.lat != null ? '' : 'need'} a" style="--d:.06s" data-a="addrSheet"><span class="ic">${ic('pin', 20)}</span>
          <span style="flex:1;min-width:0"><b>${co.addr && co.addr.lat != null ? esc(co.addr.text || t('Xaritadagi nuqta', 'Точка на карте')) : t('Manzilni belgilang', 'Укажите адрес')}</b><span>${co.addr && co.addr.lat != null ? (q && q.delivery && q.delivery.ok ? t(`~${kgT(q.delivery.km)} km · yetkazish ${q.delivery.free ? 'bepul' : fmt(q.delivery.fee) + ' so‘m'}`, `~${kgT(q.delivery.km)} км · доставка ${q.delivery.free ? 'бесплатно' : fmt(q.delivery.fee) + ' сум'}`) : esc(co.addr.note || '')) : t('Narx masofaga qarab hisoblanadi', 'Цена зависит от расстояния')}</span></span>${ic('chev', 16, 'currentColor')}</button>`
        : `<div class="card pickup a" style="--d:.06s">${logo(42)}<span><b>${t('Rastadan olib ketasiz', 'Заберёте с прилавка')}</b><span class="sub">${esc(shop().bazaar)}, ${esc(shop().stall)} · ${esc(s.hours.open)}–${esc(s.hours.close)}</span></span></div>`}
      <div class="lines a" style="--d:.08s">
        <button class="ln" data-a="slotSheet"><span class="k">${t('Vaqt', 'Время')}</span><span class="v">${esc(co.date ? co.date : slotLbl)}${ic('chev', 16)}</span></button>
        <button class="ln" data-a="paySheet"><span class="k">${t('To‘lov', 'Оплата')}</span><span class="v">${co.pay === 'karta' ? t('Karta (Click/Payme)', 'Карта (Click/Payme)') : t('Naqd', 'Наличные')}${ic('chev', 16)}</span></button>
        <button class="ln" data-a="phoneSheet"><span class="k">${t('Telefon', 'Телефон')}</span><span class="v" style="color:${phone ? 'var(--ink)' : 'var(--alert)'}">${phone ? esc(phone) : t('Kiriting', 'Укажите')}${ic('chev', 16)}</span></button>
      </div>
      <button class="opt a" style="--d:.1s" data-a="tolerance" aria-pressed="${co.tolerance}"><span class="check ${co.tolerance ? 'on' : ''}">${co.tolerance ? ic('check', 14, '#fff', 3.4) : ''}</span><span class="l">${t(`±${s.tolerancePercent}% vazn farqiga roziman`, `Согласен на разницу веса ±${s.tolerancePercent}%`)}</span></button>
      ${user.bonus > 0 ? `<button class="opt a" style="--d:.11s" data-a="useBonus" aria-pressed="${co.useBonus}"><span class="toggle ${co.useBonus ? 'on' : ''}"></span><span class="l">${t('Bonusdan foydalanish', 'Списать бонусы')}</span><span class="r num">${fmt(user.bonus)}</span></button>` : ''}
      <div class="field a" style="--d:.12s"><label for="cm">${t('Izoh qassobga', 'Комментарий мяснику')}</label><input id="cm" class="input" data-m="co.comment" value="${esc(co.comment)}" placeholder="${t('Masalan: suyagini alohida qo‘ying', 'Например: кости отдельно')}" maxlength="200"></div>
      ${q ? `<div class="lines a" style="--d:.14s">
        <div class="ln"><span class="k">${t('Go‘sht', 'Мясо')}${q.bargain && q.bargain.agreed ? t(' (kelishilgan)', ' (договорная)') : ''}</span><span class="v num">${q.bargain && q.bargain.status === 'accepted' ? `<s style="color:var(--ink-3);font-weight:400">${fmt(q.base)}</s> ` : ''}${fmt(q.goods)}</span></div>
        ${q.extras ? `<div class="ln"><span class="k">${[q.anyNofat ? t('yog‘siz', 'без жира') : '', q.anySaw ? t('arralash', 'распил') : ''].filter(Boolean).join(', ')}</span><span class="v num">+${fmt(q.extras)}</span></div>` : ''}
        ${del ? `<div class="ln"><span class="k">${t('Yetkazish', 'Доставка')}</span><span class="v num">${q.delivery && q.delivery.ok ? (q.fee ? '+' + fmt(q.fee) : t('Bepul', 'Бесплатно')) : '—'}</span></div>` : ''}
        ${q.bonusUsed ? `<div class="ln"><span class="k">${t('Bonus', 'Бонус')}</span><span class="v num" style="color:var(--ok)">−${fmt(q.bonusUsed)}</span></div>` : ''}
        <div class="total"><span style="font-size:16px;font-weight:600">${t('Jami', 'Итого')}</span><span class="v num tick" data-k="${q.total}">${fmt(q.total)} <span style="font-size:15px;font-weight:500">${t('so‘m', 'сум')}</span></span></div>
      </div>` : `<div class="skel" style="height:140px"></div>`}
      ${q && q.bonusBoneKg ? `<div class="gift">${ic('gift', 20)}${t(`+ ${kgT(q.bonusBoneKg)} kg suyak sovg‘a`, `+ ${kgT(q.bonusBoneKg)} кг костей в подарок`)}</div>` : ''}
      ${q && q.deposit ? `<div class="card a" style="--d:.15s"><b style="font-size:15px">${t(`Zaklad: ${fmt(q.deposit)} so‘m`, `Предоплата: ${fmt(q.deposit)} сум`)}</b>
        <div class="sub" style="margin-top:6px;line-height:1.45">${t(`Katta buyurtmani band qilish uchun buyurtmadan keyin karta bilan to‘lanadi. Qolgani go‘sht tortilgach. ${q.depositRule.refundDays} kundan oldin bekor qilsangiz, zaklad qaytariladi. 24 soat ichida to‘lanmasa, bron bekor bo‘ladi.`, `Для брони большого заказа оплачивается картой после оформления, остальное — после взвешивания. Отмена раньше чем за ${q.depositRule.refundDays} дн. — предоплата возвращается. Без оплаты за 24 ч бронь снимается.`)}</div></div>` : ''}
      ${errs.length ? `<div class="err">${errs.map(esc).join('<br>')}</div>` : ''}
      ${q && !q.open && !co.date ? `<div class="note">${t(`Rasta yopiq — buyurtma ${q.next ? q.next.ymd : 'ertaga'} kuni ertalab tayyorlanadi.`, `Сейчас закрыто — заказ подготовим ${q.next ? q.next.ymd : 'завтра'} утром.`)}</div>` : ''}
      ${needTelegram()}
      <p class="sub" style="text-align:center;margin:0">${t('Buyurtma berib,', 'Оформляя заказ, вы принимаете')} <button style="text-decoration:underline;color:inherit;font-size:14px;min-height:32px" data-a="legal" data-v="offer">${t('ofertaga', 'оферту')}</button> ${t('rozilik bildirasiz', '')}</p>
    </div>
    ${swipeHtml()}`;
  },

  buyurtmalar() {
    const act = activeOrders(), past = S.orders.filter((o) => o.status !== 'active');
    if (!S.orders.length) return `<div class="scr light">${topbar(t('Buyurtmalarim', 'Мои заказы'))}<div class="empty"><span style="color:var(--ink-3)">${ic('bag', 48, 'currentColor', 1.5)}</span><div class="t">${t('Hali buyurtma yo‘q', 'Заказов пока нет')}</div><div class="s">${t('Birinchi buyurtmangizni bering — har bir bosqichni shu yerda kuzatasiz.', 'Сделайте первый заказ — здесь будет видно каждый этап.')}</div><button class="btn bordo" data-a="tab" data-v="katalog">${t('Katalogga', 'В каталог')}</button></div>${needTelegram()}</div>`;
    return `<div class="scr light">
      ${topbar(t('Buyurtmalarim', 'Мои заказы'))}
      ${act.map((o, i) => heroHtml(o, i, true)).join('')}
      ${past.length ? `<h2 class="h2 a" style="--d:.15s;margin-top:6px">${t('Oldingi buyurtmalar', 'Прошлые заказы')}</h2>
        <div class="col a" style="--d:.18s">${past.map((o) => `<button class="ocard" data-a="order" data-v="${o.id}"><span style="flex:1;min-width:0"><b>#${o.id} · ${esc(o.items.map((i) => pname(P(i.pid)) || i.name_uz).join(', '))}</b><span class="${o.status === 'cancelled' ? 'gone' : ''}">${dateT(o.created_at)} · ${o.status === 'cancelled' ? t('bekor qilingan', 'отменён') : fmt(o.final_total || o.total) + t(' so‘m', ' сум')}${o.rating ? ' · ' + o.rating + '/5' : ''}</span></span><span class="pill" data-a="repeat" data-v="${o.id}">${t('Takrorlash', 'Повторить')}</span></button>`).join('')}</div>` : ''}
    </div>`;
  },

  buyurtma(pr) {
    const o = S.orders.find((x) => x.id === Number(pr.id));
    if (!o) return `<div class="scr light">${topbar('#' + esc(pr.id))}<div class="empty"><div class="spinner" style="color:var(--bordo)"></div></div></div>`;
    const names = stageNames(o), n = names.length - 1, times = o.times || {};
    const cancelled = o.status === 'cancelled';
    const contactName = o.mode === 'yetkazish' && o.stage === 3 ? t('Kuryer bilan bog‘lanish', 'Связаться с курьером') : t('Qassobga yozish', 'Написать мяснику');
    const notes = [t('Qassob buyurtmani ko‘rdi', 'Мясник увидел заказ'), t('Go‘shtni tayyorlayapti', 'Готовит мясо'), t('Tarozi rasmi yuborildi', 'Фото весов отправлено'), o.mode === 'olib' ? t('Rastada kutyapmiz', 'Ждём на рынке') : t('Go‘sht sizga kelyapti', 'Мясо едет к вам'), t('Yoqimli ishtaha!', 'Приятного аппетита!')];
    const total = o.final_total || o.total;
    const due = Math.max(0, total - (o.deposit_paid || 0));
    const depDue = !cancelled && o.status === 'active' && o.deposit > 0 && !o.deposit_paid;
    return `<div class="scr">
      <div class="top">${topbar(t('Buyurtma', 'Заказ') + ` <span class="num" style="color:var(--ink-3);font-weight:500">#${o.id}</span>`)}
      ${heroHtml(o, 0, false)}</div>
      ${o.confirm_needed && !cancelled ? `<div class="card alert-card a" style="--d:.05s"><b style="font-size:16px">${t('Vazn buyurtmadan farq qildi', 'Вес отличается от заказа')}</b>
        <div class="sub" style="margin:6px 0 10px;line-height:1.45">${t(`Tarozida ${o.deviation}% farq chiqdi. Yangi summa:`, `Разница ${o.deviation}%. Новая сумма:`)} <b style="color:var(--ink)">${fmt(o.final_total)} ${t('so‘m', 'сум')}</b> (${t('avval', 'было')} ${fmt(o.total)})</div>
        <div class="grid2"><button class="btn ghost sm" data-a="confirmW" data-v="0">${t('Bekor qilish', 'Отменить')}</button><button class="btn red sm" data-a="confirmW" data-v="1">${t('Roziman', 'Согласен')}</button></div></div>` : ''}
      ${depDue && S.payments ? `<div class="card alert-card a" style="--d:.05s"><b style="font-size:16px">${t('Bronni zaklad bilan tasdiqlang', 'Подтвердите бронь предоплатой')}</b><div class="sub" style="margin:6px 0 10px">${t('24 soat ichida to‘lanmasa, bron bekor bo‘ladi.', 'Без оплаты за 24 ч бронь снимается.')}</div><button class="btn red w" data-a="payNow" data-k="dep" data-v="${o.id}">${ic('card', 20, '#fff')} ${t(`Zaklad ${fmt(o.deposit)} so‘m`, `Предоплата ${fmt(o.deposit)} сум`)}</button></div>` : ''}
      ${!cancelled && o.pay === 'karta' && !o.paid && o.stage >= 2 && !o.confirm_needed && S.payments && due > 0 ? `<button class="btn red w a" style="--d:.06s" data-a="payNow" data-v="${o.id}">${ic('card', 20, '#fff')} ${t(`${fmt(due)} so‘m to‘lash`, `Оплатить ${fmt(due)} сум`)}</button>` : ''}
      ${o.paid ? `<div class="ok-note a" style="--d:.06s">${t('To‘langan ✓', 'Оплачено ✓')}</div>` : ''}
      ${!cancelled && o.mode === 'olib' && o.status === 'active' && (!o.scheduled || o.scheduled <= tashkentNow().ymd) ? `<button class="mini-order a" style="--d:.08s" data-a="comingSheet" data-v="${o.id}"><span class="walk">${ic('walk', 22, '#fff')}</span><span style="flex:1"><b>${t('Kelyapman', 'Я иду')}</b><span>${t('Qassob go‘shtni tayyorlab qo‘yadi', 'Мясник подготовит мясо к приходу')}</span></span></button>` : ''}
      ${!cancelled ? `<div class="card timeline a" style="--d:.1s"><h2 class="h2" style="margin-bottom:10px">${t('Buyurtma qayerda', 'Где заказ')}</h2>
        ${names.map((nm, i) => { const done = o.stage > i || o.status === 'done'; const cur = o.stage === i && o.status === 'active'; return `<div class="step"><div class="dotcol"><span class="dot ${done ? 'done' : cur ? 'cur' : ''}">${done ? ic('check', 12, '#fff', 4) : ''}</span>${i < n ? `<span class="bar ${done ? 'done' : ''}"></span>` : ''}</div>
          <div class="txt"><span><b class="${cur ? 'now' : done ? '' : 'off'}">${esc(nm)}</b>${cur ? `<span>${esc(notes[i])}</span>` : ''}</span><span class="tm num">${times[i] ? hhmm(times[i]) : ''}</span></div></div>`; }).join('')}
        ${o.photo ? `<div class="scalephoto" style="margin-top:4px"><img src="${photoUrl(o.photo)}" alt="${t('Tarozi rasmi', 'Фото весов')}" loading="lazy"></div>` : ''}
      </div>` : `<div class="note">${esc(o.cancel_reason || t('Buyurtma bekor qilingan. Pul yechilmagan.', 'Заказ отменён. Деньги не списаны.'))}</div>`}
      <div class="col a" style="--d:.14s">
        <button class="btn dark sm w" data-a="contact">${ic('chat', 18, '#fff')} ${contactName}</button>
        ${o.status === 'active' && o.stage < 2 ? `<button class="btn ghost sm w" style="color:var(--alert)" data-a="cancelSheet" data-v="${o.id}">${t('Buyurtmani bekor qilish', 'Отменить заказ')}</button>` : `<button class="btn bordo sm w" data-a="repeat" data-v="${o.id}">${ic('repeat', 18, '#fff')} ${t('Yana shuni buyurtma qilish', 'Заказать то же')}</button>`}
      </div>
      ${o.status === 'active' && o.stage >= 2 ? `<div class="sub" style="text-align:center">${t('Go‘sht tortilgach bekor qilib bo‘lmaydi — savol bo‘lsa, qassobga yozing.', 'После взвешивания отменить нельзя — пишите мяснику.')}</div>` : ''}
      ${o.status === 'done' ? `<div class="card a" style="--d:.16s;text-align:center"><b style="font-size:16px;font-weight:600">${o.rating ? t('Bahoingiz uchun rahmat!', 'Спасибо за оценку!') : t('Go‘sht yoqdimi?', 'Понравилось мясо?')}</b>
        <div class="stars" style="margin-top:8px">${[1, 2, 3, 4, 5].map((k) => `<button data-a="rate" data-v="${k}" aria-label="${k} ${t('yulduz', 'звезда')}">${`<svg aria-hidden="true" width="30" height="30" viewBox="0 0 24 24" fill="${(o.rating || S.rate[o.id] || 0) >= k ? '#D9984E' : 'none'}" stroke="#D9984E" stroke-width="1.8" stroke-linejoin="round"><path d="${I.star}"/></svg>`}</button>`).join('')}</div></div>` : ''}
      <div class="card a" style="--d:.2s"><h2 class="h2" style="margin-bottom:4px">${t('Tafsilotlar', 'Детали')}</h2><div class="lines">
        ${o.items.map((i) => `<div class="ln"><span class="k" style="font-size:14px">${esc(itemLine(i))}${i.actualKg != null ? `<br><span class="sub">${t('tortildi', 'взвешено')}: ${kgT(i.actualKg)} kg</span>` : ''}</span><span class="v num">${fmt(i.actualSum != null ? i.actualSum : i.sum)}</span></div>`).join('')}
        ${o.offer ? `<div class="ln"><span class="k">${t('Kelishilgan narx', 'Договорная цена')}</span><span class="v num">${fmt(o.final_goods || o.goods)}</span></div>` : ''}
        ${o.extras ? `<div class="ln"><span class="k">${t('Xizmatlar', 'Услуги')}</span><span class="v num">+${fmt(o.extras)}</span></div>` : ''}
        ${o.mode === 'yetkazish' ? `<div class="ln"><span class="k">${t('Yetkazish', 'Доставка')}</span><span class="v num">${o.fee ? '+' + fmt(o.fee) : t('Bepul', 'Бесплатно')}</span></div>` : ''}
        ${o.bonus_used ? `<div class="ln"><span class="k">${t('Bonus', 'Бонус')}</span><span class="v num">−${fmt(o.bonus_used)}</span></div>` : ''}
        ${o.bonus_bone ? `<div class="ln"><span class="k">${t('Sovg‘a suyak', 'Кости в подарок')}</span><span class="v num">${kgT(o.bonus_bone)} kg</span></div>` : ''}
        <div class="ln"><span class="k">${t('To‘lov', 'Оплата')}</span><span class="v">${o.pay === 'karta' ? t('Karta', 'Карта') : t('Naqd', 'Наличные')}</span></div>
        <div class="ln"><span class="k">${o.mode === 'olib' ? t('Olish', 'Получение') : t('Manzil', 'Адрес')}</span><span class="v" style="font-size:13px">${o.mode === 'olib' ? t('Rastadan', 'С прилавка') : esc((o.address && o.address.text) || '')}${o.scheduled ? ' · ' + esc(o.scheduled) : ''}${o.slot ? ' · ' + esc(o.slot) : ''}</span></div>
        ${o.deposit_paid ? `<div class="ln"><span class="k">${t('Zaklad to‘langan', 'Предоплата внесена')}</span><span class="v num" style="color:var(--ok)">−${fmt(o.deposit_paid)}</span></div>` : ''}
        <div class="total"><span style="font-weight:600">${o.deposit_paid ? t('Qoldi', 'Осталось') : t('Jami', 'Итого')}</span><span class="v num" style="font-size:22px">${fmt(o.deposit_paid ? due : total)} ${t('so‘m', 'сум')}</span></div></div></div>
      <div class="grid2 a" style="--d:.24s">
        <button class="btn ghost sm" data-a="complaintSheet" data-v="${o.id}">${ic('alert', 18)} ${t('Muammo bor', 'Проблема')}</button>
        <button class="btn ghost sm" data-a="subFromOrder" data-v="${o.id}">${ic('repeat', 18)} ${t('Har hafta', 'Еженедельно')}</button>
      </div>
    </div>`;
  },

  hissa() {
    const x = S.share || {};
    if (!x.enabled) return `<div class="scr dark">${topbar(t('Hissa', 'Доля'), false)}<div class="empty"><div class="t">${t('Hozir hissaga yozilish yo‘q', 'Сейчас запись на доли закрыта')}</div></div></div>`;
    const n = S.shareN || 1, maxN = Math.max(1, Math.min(3, x.left));
    const user = S.user || {};
    return `<div class="scr dark stack" style="padding-bottom:calc(110px + var(--safe-b))">
      ${topbar(t('Hissa', 'Доля'), false)}
      <div class="a" style="--d:.03s"><h1 class="h1" style="font-size:28px">${esc(t(x.title_uz, x.title_ru))}</h1>${x.date ? `<div class="sub" style="margin-top:6px">${esc(x.date)}</div>` : ''}</div>
      <div class="board a" style="--d:.06s"><div class="board-top"><span>${t('Hissalar', 'Доли')}</span><span>${x.shares - x.left} / ${x.shares}</span></div>
        <div class="dots7 big">${Array.from({ length: x.shares }, (_, i) => `<i class="${i < x.shares - x.left ? 'on' : ''}"></i>`).join('')}</div>
        <div class="board-row" style="cursor:default"><span class="bn">${t('1 hissa', '1 доля')}</span><span class="dots" aria-hidden="true"></span><span class="lcd num">${x.price ? fmt(x.price) : t('kelishiladi', 'договорная')}</span></div></div>
      ${(x.note_uz || x.note_ru) ? `<div class="sub a" style="--d:.08s">${esc(t(x.note_uz, x.note_ru))}</div>` : ''}
      ${x.mine && x.mine.length ? `<h2 class="h2 a" style="--d:.1s">${t('Mening bronim', 'Моя бронь')}</h2>${x.mine.map((m) => `<div class="card a" style="--d:.12s"><div class="between"><b>${t(`${m.count} ta hissa`, `${m.count} доли`)}</b><span class="num">${m.amount ? fmt(m.amount) + t(' so‘m', ' сум') : ''}</span></div>
          <div class="sub" style="margin:6px 0 10px">${m.paid ? t('To‘langan', 'Оплачено') : t('To‘lanmagan', 'Не оплачено')}</div>
          <div class="grid2">${!m.paid && m.amount && S.payments ? `<button class="btn red sm" data-a="payNow" data-k="share" data-v="${m.id}">${ic('card', 18, '#fff')} ${t('To‘lash', 'Оплатить')}</button>` : ''}${!m.paid ? `<button class="btn ghost sm" style="color:var(--alert)" data-a="shareCancel" data-v="${m.id}">${t('Bekor qilish', 'Отменить')}</button>` : ''}</div></div>`).join('')}` : ''}
      ${x.left > 0 ? `<div class="card a" style="--d:.14s"><div class="between"><b style="font-size:15px">${t('Nechta hissa?', 'Сколько долей?')}</b>
          <div class="stepper"><button data-a="shareN" data-v="-1" aria-label="−">−</button><span class="val num">${Math.min(n, maxN)}</span><button data-a="shareN" data-v="1" aria-label="+">+</button></div></div>
          ${x.price ? `<div class="sub" style="margin-top:8px">${t('Jami', 'Итого')}: <b class="num" style="color:var(--ink)">${fmt(Math.min(n, maxN) * x.price)} ${t('so‘m', 'сум')}</b></div>` : ''}
          ${!user.phone ? `<div class="field" style="margin-top:10px"><label for="shph">${t('Telefon', 'Телефон')}</label><input id="shph" class="input" inputmode="tel" data-m="sharePhone" value="${esc(S.sharePhone || '')}" placeholder="+998"></div>` : ''}</div>` : `<div class="note">${t('Barcha hissalar band. Qassob bilan bog‘lanib, navbatga yoziling.', 'Все доли заняты. Свяжитесь с мясником, чтобы встать в очередь.')}</div>`}
      ${needTelegram()}
    </div>
    ${x.left > 0 ? `<div class="buybar a" style="--d:.2s"><div class="sum"><b class="num">${t(`${Math.min(n, maxN)} ta`, `${Math.min(n, maxN)} шт`)}</b><span>${t('hissa band qilinadi', 'доли в бронь')}</span></div><button class="btn red" data-a="shareBook" ${S.placing ? 'disabled' : ''}>${t('Band qilish', 'Забронировать')}</button></div>` : ''}`;
  },

  profil() {
    const u = S.user || {}, s = S.settings;
    const L = s.loyalty || {}, every = Number(L.everyKg) || 20;
    const have = Math.round(((u.loyal_kg || 0) % every) * 10) / 10;
    const refLink = S.bot && u.id ? `https://t.me/${S.bot}?start=ref${u.id}` : '';
    const notif = u.notif || {};
    const days = weekdays();
    return `<div class="scr">
      <div class="top prof a" style="--d:0s"><span class="av">${esc((u.name || 'Q').slice(0, 1).toUpperCase())}</span><div style="min-width:0"><h1 class="h1" style="font-size:24px">${esc(u.name || t('Mehmon', 'Гость'))}</h1><div class="ph-no num">${u.phone ? esc(u.phone) : t('Raqam ulanmagan', 'Номер не привязан')}</div></div></div>
      ${regPrompt('.02s')}
      ${myOrders()}
      ${!u.phone && TG ? `<button class="btn dark w a" style="--d:.03s" data-a="reqPhone">${ic('phone', 18, '#fff')} ${t('Telegram raqamini ulash', 'Привязать номер Telegram')}</button>` : ''}
      ${L.enabled ? `<div class="loyal a" style="--d:.06s"><div class="between"><span class="k">${t('Sovg‘agacha', 'До подарка')}</span><span class="v num">${kgT(have)} / ${every} kg</span></div>
        <div class="meter"><span style="width:${Math.min(100, (have / every) * 100).toFixed(1)}%"></span></div>
        <div class="s ${u.gifts > 0 ? 'got' : ''}">${u.gifts > 0 ? `${t(`Keyingi buyurtmangizga ${kgT(L.giftKg)} kg suyak sovg‘a!`, `К следующему заказу — ${kgT(L.giftKg)} кг костей в подарок!`)}` : t(`Har ${every} kg go‘sht uchun ${kgT(L.giftKg)} kg suyak sovg‘a`, `За каждые ${every} кг мяса — ${kgT(L.giftKg)} кг костей в подарок`)}</div></div>` : ''}
      ${s.referral && s.referral.enabled ? `<div class="card a" style="--d:.1s"><div class="between"><b style="font-size:15px;font-weight:600">${t('Bonus hisobingiz', 'Бонусный счёт')}</b><b class="num" style="font-size:20px">${fmt(u.bonus || 0)}</b></div>
        <div class="sub" style="margin:6px 0 10px;line-height:1.45">${t(`Do‘st taklif qiling — ikkalangizga ${fmt(s.referral.bonus)} so‘m.`, `Пригласите друга — обоим по ${fmt(s.referral.bonus)} сум.`)}</div>
        ${refLink ? `<button class="btn bordo sm w" data-a="share" data-v="${esc(refLink)}">${ic('share', 18, '#fff')} ${t('Taklif havolasini yuborish', 'Отправить приглашение')}</button>` : ''}</div>` : ''}
      <div class="menu a" style="--d:.14s">
        <div><span class="l">${t('Til', 'Язык')}</span><div class="seg"><button class="${S.lang === 'uz' ? 'on' : ''}" data-a="lang" data-v="uz" aria-pressed="${S.lang === 'uz'}">O‘zbekcha</button><button class="${S.lang === 'ru' ? 'on' : ''}" data-a="lang" data-v="ru" aria-pressed="${S.lang === 'ru'}">Русский</button></div></div>
        ${[['status', t('Buyurtma holati', 'Статус заказа')], ['fresh', t('Yangi go‘sht kelganda', 'Когда свежее мясо')], ['friday', t('Juma — osh kuni eslatmasi', 'Пятница — напоминание про плов')], ['evening', t('Kechki chegirma boshlanganda', 'Когда начинается вечерняя скидка')]].map(([k, l]) => `<button data-a="notif" data-v="${k}" aria-pressed="${notif[k] !== false && (k === 'status' || notif[k])}"><span class="l">${l}</span><span class="toggle ${(k === 'status' ? notif[k] !== false : notif[k]) ? 'on' : ''}"></span></button>`).join('')}
      </div>
      ${S.subs.length ? `<h2 class="h2 a" style="--d:.16s">${t('Doimiy buyurtmalar', 'Регулярные заказы')}</h2><div class="menu a" style="--d:.17s">${S.subs.map((x) => `<div><span class="l">${esc(days[x.weekday])}: ${esc(x.items.map(itemLine).join('; '))}</span><button class="icon-btn" data-a="subDel" data-v="${x.id}" aria-label="${t('O‘chirish', 'Удалить')}">${ic('trash', 18, '#B0331A')}</button></div>`).join('')}</div>` : `<div class="note a" style="--d:.16s">${t('Savatda «Har hafta» ni bosing — har hafta eslatamiz.', 'Нажмите «Каждую неделю» в корзине — будем напоминать.')}</div>`}
      ${(u.addresses || []).length ? `<h2 class="h2 a" style="--d:.18s">${t('Manzillarim', 'Мои адреса')}</h2><div class="menu a" style="--d:.19s">${u.addresses.map((a, i) => `<div><span class="l">${esc(a.text || t('Xaritadagi nuqta', 'Точка на карте'))}${a.note ? `<br><span class="sub">${esc(a.note)}</span>` : ''}</span><button class="icon-btn" data-a="addrDel" data-v="${i}" aria-label="${t('O‘chirish', 'Удалить')}">${ic('trash', 18, '#B0331A')}</button></div>`).join('')}</div>` : ''}
      <div class="menu a" style="--d:.2s">
        <button data-a="contact"><span class="l">${t('Qassob bilan bog‘lanish', 'Связаться с мясником')}</span>${ic('chev', 16, 'currentColor')}</button>
        <button data-a="toy"><span class="l">${t('To‘y va osh kalkulyatori', 'Калькулятор на той')}</span>${ic('chev', 16, 'currentColor')}</button>
        <button data-a="legal" data-v="offer"><span class="l">${t('Ommaviy oferta', 'Публичная оферта')}</span>${ic('chev', 16, 'currentColor')}</button>
        <button data-a="legal" data-v="privacy"><span class="l">${t('Maxfiylik siyosati', 'Политика конфиденциальности')}</span>${ic('chev', 16, 'currentColor')}</button>

      </div>
      ${needTelegram()}
    </div>`;
  },

  toy() {
    const w = S.wedding, s = S.settings;
    const dishes = [['osh', t('Osh', 'Плов')], ['shorva', t('Sho‘rva', 'Шурпа')], ['kabob', t('Kabob', 'Шашлык')], ['manti', t('Manti', 'Манты')], ['qovurma', t('Qovurma', 'Жаркое')]];
    const kg = weddingKg(w.dish, w.guests);
    const p = P(w.pid) || S.products.find((x) => !x.is_bone);
    const unit = p ? unitPrice(p, kg) : 0;
    return `<div class="scr light">
      ${topbar(t('To‘y kalkulyatori', 'Калькулятор на той'))}
      <div class="chips hs a" style="--d:.06s">${dishes.map(([id, l]) => `<button class="chip ${w.dish === id ? 'on' : ''}" data-a="wDish" data-v="${id}">${l}</button>`).join('')}</div>
      <div class="card a" style="--d:.09s"><div class="between"><span style="font-weight:600">${t('Mehmonlar', 'Гостей')}</span><div class="stepper"><button data-a="wGuests" data-v="-10" aria-label="−10">−</button><span class="val num">${w.guests}</span><button data-a="wGuests" data-v="10" aria-label="+10">+</button></div></div></div>
      <div class="seg a" style="--d:.12s">${S.products.filter((x) => !x.is_bone).map((x) => `<button class="${w.pid === x.id ? 'on' : ''}" data-a="wPid" data-v="${esc(x.id)}">${esc(pname(x))}</button>`).join('')}</div>
      <div class="price-duo a" style="--d:.15s"><div class="scale"><span class="sub">${t('Kerak bo‘ladi', 'Понадобится')}</span><span class="v num tick" data-k="${kg}">${kgT(kg)} kg</span></div><div class="mine"><span class="sub">${t('Taxminan', 'Примерно')}</span><span class="v num tick" data-k="${kg}${w.pid}">${fmt(unit * kg)}</span></div></div>
      ${p && unit !== p.price ? `<div class="ok-note a" style="--d:.17s">${t(`Ulgurji narx: ${fmt(unit)} so‘m/kg. Katta hajmda yana savdolashish mumkin.`, `Оптовая цена: ${fmt(unit)} сум/кг. На большой объём можно торговаться.`)}</div>` : ''}
      <div class="field a" style="--d:.19s"><label for="wd">${t('Qaysi kunga?', 'На какую дату?')}</label><input id="wd" type="date" class="input" data-m="wedding.date" value="${esc(w.date)}" min="${tashkentNow().ymd}"></div>
      <div class="sub a" style="--d:.21s;text-align:center">${t('Taxminiy me’yor — qassob aniqlab beradi', 'Норма примерная — мясник уточнит')}</div>
      <button class="btn red w a" style="--d:.24s" data-a="wAdd">${t('Savatga qo‘shish', 'Добавить в корзину')}</button>
    </div>`;
  },

  guruh(pr) {
    const g = S.group;
    if (!g || g.code !== pr.code) return `<div class="scr light">${topbar(t('Guruh buyurtmasi', 'Общий заказ'))}<div class="empty"><div class="spinner" style="color:var(--bordo)"></div></div></div>`;
    const me = g.members.find((m) => m.me);
    const q = g.quote;
    const link = S.bot ? `https://t.me/${S.bot}?start=g_${g.code}` : '';
    const raw = q ? q.raw : 0;
    return `<div class="scr light">
      ${topbar(t('Guruh buyurtmasi', 'Общий заказ'), true, `<span class="pill num">${esc(g.code)}</span>`)}
      <p class="sub a" style="--d:.03s;margin:0">${t('Birga olsangiz — ulgurji narx. Bitta manzilga.', 'Вместе — по оптовой цене. На один адрес.')}</p>
      ${g.status !== 'open' ? `<div class="ok-note">${t(`Buyurtma berilgan: #${g.orderId}`, `Заказ оформлен: #${g.orderId}`)}</div>` : ''}
      <div class="col a" style="--d:.06s">${g.members.map((m) => { return `<div class="citem"><span class="ph" style="border-radius:50%;width:44px;height:44px;font-weight:600;color:var(--bordo)">${esc((m.name || '?').slice(0, 1))}</span><div class="info"><b>${esc(m.name)}${m.owner ? t(' · egasi', ' · создатель') : ''}</b><span>${esc(m.items.map(itemLine).join('; '))}</span></div></div>`; }).join('')}</div>
      ${q ? `<div class="lines a" style="--d:.1s">${q.lines.map((l) => `<div class="ln"><span class="k" style="font-size:14px">${esc(t(l.name_uz, l.name_ru))} · ${kgT(l.kg)} kg${l.wholesale ? t(' · ulgurji', ' · опт') : ''}</span><span class="v num">${fmt(l.sum)}</span></div>`).join('')}
        <div class="total"><span style="font-weight:600">${t('Umumiy', 'Всего')}</span><span class="v num" style="font-size:22px">${fmt(q.base)}</span></div></div>` : ''}
      ${g.status === 'open' ? `
        ${link ? `<button class="btn dark w a" style="--d:.12s" data-a="share" data-v="${esc(link)}">${ic('share', 18, '#fff')} ${t('Qo‘shnilarga havola yuborish', 'Отправить ссылку соседям')}</button>` : ''}
        <button class="btn ghost w a" style="--d:.14s" data-a="groupJoin" ${S.cart.length ? '' : 'disabled'}>${me ? t('Ulushimni savatdagiga almashtirish', 'Заменить мою долю корзиной') : t('Savatimdagini qo‘shish', 'Добавить мою корзину')}</button>
        ${!S.cart.length ? `<div class="sub" style="text-align:center">${t('Qo‘shilish uchun avval savatga mahsulot soling.', 'Чтобы присоединиться, сначала добавьте товары в корзину.')}</div>` : ''}
        ${g.isOwner ? `<button class="btn red w a" style="--d:.16s" data-a="groupCheckout">${t('Hammasini buyurtma qilish', 'Оформить общий заказ')}</button>` : `<div class="note">${t('Buyurtmani guruh egasi beradi.', 'Заказ оформит создатель группы.')}</div>`}` : ''}
    </div>`;
  },

  matn(pr) {
    const kind = pr.kind === 'privacy' ? 'privacy' : 'offer';
    const s = S.settings, sh = s.shop;
    const custom = t(s.legal[kind + '_uz'], s.legal[kind + '_ru']);
    const def = kind === 'offer'
      ? t(`Ushbu oferta ${sh.name} (${sh.bazaar}, ${sh.stall}) va xaridor o‘rtasidagi shartlarni belgilaydi.\n\n1. Narx. Mahsulot narxi kilogramm uchun ko‘rsatiladi. Yakuniy summa tarozida aniq vazn bo‘yicha hisoblanadi. Kelishilgan chegirma saqlanadi.\n\n2. Vazn farqi. Buyurtmada «±${s.tolerancePercent}% farqqa roziman» belgisi qo‘yilgan bo‘lsa, shu chegarada yangi summa avtomatik qabul qilinadi; aks holda xaridordan tasdiq so‘raladi.\n\n3. Bekor qilish. Go‘sht tortilgunga qadar buyurtmani bepul bekor qilish mumkin. Tortilgan va kesilgan go‘sht qaytarib olinmaydi, sifat bo‘yicha e’tirozlar bundan mustasno.\n\n4. Sifat. Mahsulot sifati bo‘yicha e’tiroz bo‘lsa, ilovadagi «Muammo bor» tugmasi orqali rasm bilan murojaat qiling. Murojaat 24 soat ichida ko‘rib chiqiladi.\n\n5. To‘lov. Naqd yoki Telegram orqali karta bilan (Click/Payme). Karta to‘lovi go‘sht tortilgandan keyin ochiladi.\n\n6. Yetkazish. Narx masofaga qarab hisoblanadi va buyurtmadan oldin ko‘rsatiladi.\n\n[TO‘LIQ YURIDIK MATNNI YURIST BILAN TASDIQLANG]`, `Настоящая оферта определяет условия между ${sh.name} (${sh.bazaar}, ${sh.stall}) и покупателем.\n\n1. Цена указана за килограмм. Итог считается по фактическому весу, договорная скидка сохраняется.\n\n2. Разница веса: при согласии «±${s.tolerancePercent}%» новая сумма принимается автоматически, иначе запрашивается подтверждение.\n\n3. Отмена бесплатна до взвешивания. Нарезанное мясо не возвращается, кроме претензий по качеству.\n\n4. Претензии по качеству — кнопкой «Проблема» с фото, рассмотрение в течение 24 часов.\n\n5. Оплата наличными или картой через Telegram (Click/Payme) после взвешивания.\n\n6. Стоимость доставки зависит от расстояния и показывается до заказа.\n\n[УТВЕРДИТЕ ПОЛНЫЙ ТЕКСТ С ЮРИСТОМ]`)
      : t(`${sh.name} quyidagi ma’lumotlarni faqat buyurtmani bajarish uchun saqlaydi: Telegram ismingiz va ID, telefon raqamingiz, yetkazish manzili, buyurtmalar tarixi.\n\nMa’lumotlar uchinchi shaxslarga berilmaydi. Kuryer faqat manzil va telefon raqamini ko‘radi. Karta ma’lumotlari bizga kelmaydi — to‘lov Telegram va to‘lov tizimi orqali o‘tadi.\n\nMa’lumotlaringizni o‘chirishni so‘rash uchun qassobga yozing.\n\n[YURIST BILAN TASDIQLANG]`, `${sh.name} хранит только данные, нужные для заказа: имя и ID в Telegram, телефон, адрес доставки, историю заказов.\n\nДанные не передаются третьим лицам. Курьер видит только адрес и телефон. Данные карты к нам не попадают — оплата идёт через Telegram и платёжную систему.\n\nЧтобы удалить данные, напишите мяснику.\n\n[УТВЕРДИТЕ С ЮРИСТОМ]`);
    return `<div class="scr light">${topbar(kind === 'offer' ? t('Ommaviy oferta', 'Публичная оферта') : t('Maxfiylik', 'Конфиденциальность'))}<div class="legal a" style="--d:.05s">${esc(custom || def)}</div></div>`;
  }
};

function heroHtml(o, i, link) {
  const names = stageNames(o), n = names.length;
  const frac = o.status === 'done' ? 1 : (Math.min(o.stage, n - 1) + 1) / n;
  const cls = o.status === 'done' ? 'done' : o.status === 'cancelled' ? 'cancelled' : '';
  const word = statusWord(o);
  const eta = o.status !== 'active' ? '' : o.scheduled ? ic('cal', 15) + ' ' + esc(o.scheduled) : o.mode === 'olib' ? t('Taxminan 15–20 daqiqada tayyor', 'Будет готово через 15–20 минут') : t('Odatda 45–60 daqiqada yetkaziladi', 'Обычно доставка 45–60 минут');
  const tag = link ? 'button' : 'div';
  return `<${tag} class="hero ${cls} a" style="--d:${0.03 + i * 0.05}s" ${link ? `data-a="order" data-v="${o.id}"` : ''}>
    <div style="min-width:0"><div class="what clamp2">#${o.id} · ${esc(o.items.filter((x) => !x.gift).map((x) => pname(P(x.pid)) || x.name_uz).join(', '))}</div>
      <div class="st" role="status" style="font-size:${word.length > 13 ? 22 : 26}px">${esc(word)}</div>
      <div class="sum num">${fmt(o.final_total || o.total)} ${t('so‘m', 'сум')}</div>
      ${eta ? `<div class="eta">${eta}</div>` : ''}</div>
    <div class="ring"><svg aria-hidden="true" width="84" height="84" viewBox="0 0 108 108"><circle cx="54" cy="54" r="44" fill="none" stroke="${link ? 'rgba(0,0,0,.08)' : 'rgba(255,255,255,.14)'}" stroke-width="9"/><circle cx="54" cy="54" r="44" fill="none" stroke="${o.status === 'done' ? (link ? '#18753C' : '#22DD4C') : o.status === 'cancelled' ? '#C2361B' : (link ? '#111111' : '#FFFFFF')}" stroke-width="9" stroke-linecap="round" stroke-dasharray="276" stroke-dashoffset="${Math.round(276 * (1 - frac))}" transform="rotate(-90 54 54)" style="transition:stroke-dashoffset .8s cubic-bezier(.2,.8,.2,1)"/></svg>
      <span><b class="num">${o.status === 'cancelled' ? '—' : Math.min(o.stage + 1, n) + '/' + n}</b>${t('bosqich', 'этап')}</span></div>
  </${tag}>`;
}

function katList() {
  const q = S.q.trim().toLowerCase();
  const match = (p) => !q || [p.name_uz, p.name_ru, p.desc_uz, p.desc_ru].join(' ').toLowerCase().includes(q);
  const meat = S.products.filter((p) => !p.is_bone && match(p)), bone = S.products.filter((p) => p.is_bone && match(p));
  const bundles = (S.settings.bundles || []).filter((b) => !q || (b.name_uz + ' ' + b.name_ru).toLowerCase().includes(q));
  const show = (c) => S.cat === 'all' || S.cat === c;
  const card = (p, i) => `<button class="ccard ${isOut(p) ? 'out' : ''} a" style="--d:${(0.06 + i * 0.05).toFixed(2)}s;background:${cutColor(p)}" data-a="product" data-v="${esc(p.id)}">${p.photo ? '' : cow(cutsOf(p), pname(p))}${stockBadge(p) ? `<span class="bdg">${stockBadge(p)}</span>` : ''}
    <span><span class="nm" style="display:block">${esc(pname(p))}</span><span class="ds" style="display:block">${esc(t(p.desc_uz, p.desc_ru) || '')}</span></span>
    <span class="pr num">${p.price > 0 ? fmt(p.price) : '—'} <small>${t('so‘m/kg', 'сум/кг')}</small></span></button>`;
  const brow = (b, i) => { const kg = b.items.reduce((a, x) => a + Number(x.kg), 0); return `<button class="ccard a" style="--d:${(0.12 + i * 0.05).toFixed(2)}s;background:var(--c-toplam)" data-a="bundle" data-v="${esc(b.id)}">${cow(bundleCuts(b), t(b.name_uz, b.name_ru))}
    <span><span class="nm" style="display:block">${esc(t(b.name_uz, b.name_ru))}</span><span class="ds" style="display:block">${esc(b.items.map(itemLine).join('; '))}</span></span>
    <span class="pr num">≈ ${fmt(bundlePrice(b))} <small>· ${kgT(kg)} kg</small></span></button>`; };
  let out = '';
  if (show('gosht') && meat.length) out += `<section class="col"><h2 class="h2">${t('Go‘sht', 'Мясо')}</h2><div class="stackc">${meat.map(card).join('')}</div></section>`;
  if (show('suyak') && bone.length) out += `<section class="col"><h2 class="h2">${t('Suyak', 'Кости')}</h2><div class="stackc">${bone.map(card).join('')}</div><div class="sub">${t('Suyak faqat sotib olinganda arralab beriladi.', 'Кости пилим только при покупке.')}</div></section>`;
  if (show('toplam') && bundles.length) out += `<section class="col"><h2 class="h2">${t('Tayyor to‘plamlar', 'Готовые наборы')}</h2><div class="stackc">${bundles.map(brow).join('')}</div></section>`;
  return out || `<div class="empty"><div class="t">${t('Hech narsa topilmadi', 'Ничего не найдено')}</div><button class="btn ghost sm" data-a="resetKat">${t('Filtrni tozalash', 'Сбросить')}</button></div>`;
}

const cartEstimate = () => S.cart.reduce((a, i) => { const p = P(i.pid); return p ? a + unitPrice(p, i.kg) * i.kg : a; }, 0)
  + (S.cart.some((i) => i.nofat && P(i.pid) && !P(i.pid).is_bone) ? S.settings.fees.nofat : 0) + (S.cart.some((i) => i.saw && P(i.pid) && P(i.pid).is_bone) ? S.settings.fees.saw : 0);
function unitPrice(p, kg) { return p.wholesale_kg > 0 && p.wholesale_price > 0 && kg >= p.wholesale_kg ? p.wholesale_price : p.price; }
const bundleCuts = (b) => [...new Set(b.items.flatMap((i) => cutsOf(P(i.pid))))];
function bundlePrice(b) {
  let sum = 0, nf = false, sawB = false;
  for (const i of b.items) { const p = P(i.pid); if (!p) continue; sum += unitPrice(p, i.kg) * i.kg; nf = nf || (i.nofat && !p.is_bone); sawB = sawB || (i.saw && p.is_bone); }
  return sum + (nf ? S.settings.fees.nofat : 0) + (sawB ? S.settings.fees.saw : 0);
}
function weddingKg(dish, guests) { const per = Number((S.settings.wedding || {})[dish]) || 0.1; return Math.max(1, Math.round(per * Math.max(1, guests) * 2) / 2); }
function weekdays() { return S.lang === 'ru' ? ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'] : ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba']; }
function slotList() {
  const open = isOpenNow();
  return [
    ['tez', open ? t('Imkon qadar tez', 'Как можно скорее') : t('Ertalab, ochilishi bilan', 'Утром, к открытию')],
    ['tush', t('Tushlikka (12:00–14:00)', 'К обеду (12:00–14:00)')],
    ['kech', t('Kechki ovqatga (17:00–19:00)', 'К ужину (17:00–19:00)')]
  ];
}
function checkoutItems() { return S.co.groupCode && S.group && S.group.code === S.co.groupCode ? S.group.merged : S.cart; }

function swipeHtml() {
  const q = S.quote;
  const blocked = !q || q.errors.length > 0 || !TG || !(S.co.phone || (S.user && S.user.phone));
  const why = !TG ? t('Telegram’da oching', 'Откройте в Telegram') : !q ? t('Hisoblanmoqda…', 'Считаем…') : q.errors.length ? q.messages[0] : !(S.co.phone || (S.user && S.user.phone)) ? t('Telefon raqamini kiriting', 'Укажите телефон') : q.bargain && q.bargain.status === 'counter' ? t('Narx bo‘yicha kelishing', 'Договоритесь о цене') : '';
  return `<div class="swipe ${blocked ? 'blocked' : ''} ${S.placing ? 'done busy' : ''}" data-noswipe>
    <div class="fill"></div>
    <div class="lbl"><span class="clamp2">${S.placing ? t('Yuborilmoqda…', 'Отправляем…') : blocked ? esc(why) : t('Buyurtma uchun o‘ngga suring', 'Проведите вправо для заказа')}</span>${S.placing || blocked ? '' : '<i aria-hidden="true">›››</i>'}</div>
    <button class="thumb" aria-label="${blocked ? esc(why) : t('Buyurtma berish', 'Оформить заказ')}">${S.placing ? '<span class="spinner"></span>' : ic('arrow', 22, 'currentColor', 2.4)}</button>
  </div>`;
}

// ---------------- sheets ----------------
function openSheet(sheet) { S.sheet = sheet; renderOverlay(true); renderNav(); syncBack(); }
function closeSheet() {
  if (S.sheet && S.sheet.type === 'voice') stopVoice(true);
  S.sheet = null; renderOverlay(); renderNav(); syncBack();
}
let lastSheetType = '';
function renderOverlay(fresh) {
  const o = $('#overlay');
  if (!S.sheet) { o.innerHTML = ''; lastSheetType = ''; return; }
  const same = !fresh && lastSheetType === S.sheet.type;
  lastSheetType = S.sheet.type;
  if (S.sheet.type === 'addr' && same) return; // keep the map alive
  const body = (SHEETS[S.sheet.type] || (() => ''))(S.sheet);
  o.innerHTML = `<div class="scrim" data-a="closeSheet"></div><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title" style="${same ? 'animation:none' : ''}"><span class="grab"></span>${body}</div>`;
  if (S.sheet.type === 'addr') initMap();
  const first = o.querySelector('[autofocus]');
  if (first && !same) setTimeout(() => first.focus(), 350);
}
const shead = (title) => `<div class="shead"><h2 id="sheet-title">${title}</h2><button class="x" data-a="closeSheet" aria-label="${t('Yopish', 'Закрыть')}">${ic('x', 18, 'currentColor', 2.4)}</button></div>`;
const optRows = (list, cur, act) => `<div class="opts">${list.map(([id, label, sub]) => `<button class="${id === cur ? 'on' : ''}" data-a="${act}" data-v="${esc(id)}" aria-pressed="${id === cur}"><span style="flex:1"><b style="display:block;font-size:15px">${esc(label)}</b>${sub ? `<span class="sub">${esc(sub)}</span>` : ''}</span><span class="radio"></span></button>`).join('')}</div>`;

const SHEETS = {
  contact() {
    const sh = shop();
    return `${shead(t('Qassob bilan bog‘lanish', 'Связь с мясником'))}
      <div class="col">${sh.phone ? `<a class="btn dark w" href="tel:${esc(sh.phone.replace(/[^+\d]/g, ''))}">${ic('phone', 18, '#fff')} ${esc(sh.phone)}</a>` : ''}
      ${sh.username ? `<button class="btn bordo w" data-a="openTg" data-v="${esc(sh.username.replace('@', ''))}">${ic('chat', 18, '#fff')} @${esc(sh.username.replace('@', ''))}</button>` : ''}
      ${!sh.phone && !sh.username ? `<div class="note">${t('Qassob hali telefon va Telegram manzilini kiritmagan.', 'Мясник ещё не указал контакты.')}</div>` : ''}
      <div class="note">${esc(sh.bazaar)}, ${esc(sh.stall)} · ${esc(S.settings.hours.open)}–${esc(S.settings.hours.close)}</div>
      ${sh.lat ? `<a class="btn ghost w" href="https://maps.google.com/?q=${sh.lat},${sh.lng}" target="_blank" rel="noopener">${ic('pin', 18)} ${t('Rastani xaritada ko‘rish', 'Прилавок на карте')}</a>` : ''}</div>`;
  },
  slot() {
    const today = tashkentNow().ymd;
    return `${shead(t('Qachon kerak?', 'Когда нужно?'))}${optRows(slotList(), S.co.date ? '' : S.co.slot, 'slot')}
      <div class="field"><label for="sdate">${t('Yoki boshqa kunga (oldindan bron)', 'Или на другую дату (предзаказ)')}</label><input id="sdate" type="date" class="input" min="${today}" value="${esc(S.co.date)}" data-m="co.date" data-change="date"></div>
      ${S.co.date ? `<button class="btn ghost sm" data-a="clearDate">${t('Bugunga qaytarish', 'Вернуть на сегодня')}</button>` : ''}`;
  },
  pay() {
    const list = [['naqd', t('Naqd', 'Наличные'), S.co.mode === 'olib' ? t('Rastada', 'На месте') : t('Kuryerga', 'Курьеру')]];
    if (S.payments) list.push(['karta', t('Karta — Click / Payme', 'Карта — Click / Payme'), t('Go‘sht tortilgach, aniq summani Telegram ichida to‘laysiz', 'Оплата точной суммы в Telegram после взвешивания')]);
    return `${shead(t('To‘lov usuli', 'Способ оплаты'))}${optRows(list, S.co.pay, 'payPick')}${!S.payments ? `<div class="note">${t('Karta orqali to‘lov tez orada ulanadi.', 'Оплата картой скоро появится.')}</div>` : ''}`;
  },
  phone() {
    return `${shead(t('Telefon raqami', 'Телефон'))}
      ${TG && TG.requestContact ? `<button class="btn dark w" data-a="reqPhone">${ic('phone', 18, '#fff')} ${t('Telegram raqamini yuborish', 'Отправить номер из Telegram')}</button><div class="sub" style="text-align:center">${t('yoki qo‘lda yozing', 'или введите вручную')}</div>` : ''}
      <div class="field"><label for="ph">${t('Raqam', 'Номер')}</label><input id="ph" type="tel" class="input" inputmode="tel" data-m="co.phone" value="${esc(S.co.phone || (S.user && S.user.phone) || '')}" placeholder="+998 90 123 45 67" autofocus></div>
      <button class="btn bordo w" data-a="phoneSave">${t('Saqlash', 'Сохранить')}</button>`;
  },
  addr(s) {
    const saved = (S.user && S.user.addresses) || [];
    return `${shead(t('Yetkazish manzili', 'Адрес доставки'))}
      ${saved.length ? `<div class="opts">${saved.map((a, i) => `<button data-a="addrPick" data-v="${i}"><span style="flex:1;min-width:0"><b style="display:block;font-size:15px">${esc(a.text || t('Xaritadagi nuqta', 'Точка на карте'))}</b>${a.note ? `<span class="sub">${esc(a.note)}</span>` : ''}</span>${ic('chev', 16, 'currentColor')}</button>`).join('')}</div><div class="sub" style="font-weight:700">${t('Yangi manzil', 'Новый адрес')}</div>` : ''}
      <div class="map" data-noswipe><div id="map" style="position:absolute;inset:0"></div><span class="pin">${`<svg aria-hidden="true" width="40" height="48" viewBox="0 0 24 28"><path d="M12 27s-9-8-9-15a9 9 0 0 1 18 0c0 7-9 15-9 15z" fill="#63121E" stroke="#fff" stroke-width="1.5"/><circle cx="12" cy="12" r="3.5" fill="#fff"/></svg>`}</span><button class="locate" data-a="locate" aria-label="${t('Joylashuvim', 'Моё местоположение')}">${ic('locate', 20, '#63121E')}</button></div>
      <div class="sub" id="mapinfo">${t('Xaritani surib, uyingizni nuqta ostiga keltiring', 'Двигайте карту, чтобы точка была на вашем доме')}</div>
      <div class="field"><label for="at">${t('Ko‘cha va uy', 'Улица и дом')}</label><input id="at" class="input" data-m="sheet.text" value="${esc(s.text || '')}" placeholder="${t('Masalan: Navoiy ko‘chasi, 12-uy', 'Например: ул. Навои, 12')}"></div>
      <div class="field"><label for="an">${t('Xonadon, qavat, mo‘ljal', 'Квартира, этаж, ориентир')}</label><input id="an" class="input" data-m="sheet.note" value="${esc(s.note || '')}" placeholder="${t('Masalan: 3-podyezd, 4-qavat', 'Например: 3 подъезд, 4 этаж')}"></div>
      <button class="btn bordo w" data-a="addrSave">${t('Manzilni saqlash', 'Сохранить адрес')}</button>`;
  },
  voice() {
    const v = S.voice;
    const H = [22, 46, 70, 80, 58, 40, 24];
    const bars = `<div class="bars-v ${v.state === 'listening' ? 'live' : ''}" aria-hidden="true">${H.map((h, i) => `<span class="${i === 3 ? 'red' : ''}" style="height:${h}px;animation-delay:-${(i * 0.13).toFixed(2)}s;animation-duration:${(0.8 + (i % 3) * 0.15).toFixed(2)}s"></span>`).join('')}</div>`;
    const typed = `<div class="row" style="margin-top:6px"><label class="sr" for="vt">${t('Buyurtmani yozing', 'Напишите заказ')}</label><input id="vt" class="input" data-m="voice.text" data-enter="voiceSend" value="${esc(v.text)}" placeholder="${t('Yoki yozing: 2 kilo son, yog‘siz', 'Или напишите: 2 кг окорока без жира')}" enterkeyhint="send"><button class="icon-btn" style="background:var(--ink);border-color:var(--ink);width:48px;height:48px" data-a="voiceSend" aria-label="${t('Yuborish', 'Отправить')}">${ic('arrow', 20, '#fff', 2.4)}</button></div>`;
    if (v.state === 'heard' && v.result) {
      return `${shead(v.result.typed ? t('Siz yozdingiz', 'Вы написали') : t('Eshitdim', 'Услышал'))}
        <div class="quote-big">«${esc(v.result.raw)}»</div>
        ${v.result.items.length ? `<div class="col">${v.result.items.map((i) => `<div class="citem" style="padding:10px">${ic('check', 18, '#1F7545', 3)}<div class="info"><b>${esc(itemLine(i))}</b></div></div>`).join('')}</div>` : `<div class="err">${t('Mahsulotni tushunmadim. «2 kilo son» kabi aytib ko‘ring.', 'Не понял товар. Скажите, например, «2 кг окорока».')}</div>`}
        ${v.result.mode ? `<div class="note">${v.result.mode === 'olib' ? t('O‘zingiz olib ketasiz', 'Самовывоз') : t('Yetkazib berish', 'Доставка')}</div>` : ''}
        <button class="btn red w" data-a="voiceApply" ${v.result.items.length ? '' : 'disabled'}>${t('Savatga qo‘shib, rasmiylashtirish', 'В корзину и оформить')}</button>
        <div class="grid2"><button class="btn ghost sm" data-a="voiceStart">${t('Qayta aytish', 'Сказать снова')}</button><button class="btn ghost sm" data-a="closeSheet">${t('Yopish', 'Закрыть')}</button></div>`;
    }
    if (v.state === 'error') {
      return `${shead(esc(v.err[0]))}${bars}<div class="sub" style="text-align:center;line-height:1.45">${esc(v.err[1])}</div>${typed}<button class="btn red w" data-a="voiceStart">${t('Yana aytish', 'Сказать ещё раз')}</button>`;
    }
    return `${shead(t('Gapiring…', 'Говорите…'))}${bars}
      <div role="status" aria-live="polite" style="min-height:48px;text-align:center;font-size:${v.live ? 20 : 15}px;color:${v.live ? 'var(--ink)' : 'var(--ink-2)'};font-weight:${v.live ? 600 : 400}">${v.live ? '«' + esc(v.live) + '»' : t('Masalan: «Ikki kilo son, kubik, yog‘siz»', 'Например: «Два кило окорока, кубиками, без жира»')}</div>
      ${typed}<button class="btn red w" data-a="voiceStop">${t('Tayyor', 'Готово')}</button>`;
  },
  cancel(s) {
    return `${shead(t('Buyurtmani bekor qilasizmi?', 'Отменить заказ?'))}<p class="sub" style="margin:0;line-height:1.45">${t('Qassobga xabar boradi. Go‘sht hali tortilmagan — hech narsa to‘lamaysiz.', 'Мясник получит уведомление. Мясо ещё не взвешено — вы ничего не платите.')}</p>
      <div class="grid2"><button class="btn ghost sm" data-a="closeSheet">${t('Qoldirish', 'Оставить')}</button><button class="btn sm" style="background:var(--alert);color:#fff" data-a="cancelDo" data-v="${s.id}">${t('Bekor qilish', 'Отменить')}</button></div>`;
  },
  coming(s) {
    return `${shead(t('Qachon yetib kelasiz?', 'Когда будете?'))}<div class="grid3">${[10, 20, 30].map((m) => `<button class="btn ghost sm" data-a="comingDo" data-v="${m}">${m} ${t('daqiqa', 'мин')}</button>`).join('')}</div>`;
  },
  complaint(s) {
    return `${shead(t('Muammo haqida yozing', 'Опишите проблему'))}
      <div class="field"><label for="ct">${t('Nima bo‘ldi?', 'Что случилось?')}</label><textarea id="ct" class="input" data-m="sheet.text" placeholder="${t('Masalan: go‘sht yog‘li chiqdi', 'Например: мясо оказалось жирным')}">${esc(s.text || '')}</textarea></div>
      <label class="btn ghost w" style="cursor:pointer">${ic('cam', 18)} ${s.photo ? t('Rasm qo‘shildi ✓', 'Фото добавлено ✓') : t('Rasm qo‘shish', 'Добавить фото')}<input type="file" accept="image/*" data-change="complaintPhoto" class="sr"></label>
      <button class="btn bordo w" data-a="complaintSend" ${s.sending ? 'disabled' : ''}>${s.sending ? t('Yuborilmoqda…', 'Отправляем…') : t('Yuborish', 'Отправить')}</button>`;
  },
  sub(s) {
    const days = weekdays();
    return `${shead(t('Har hafta qaysi kuni?', 'В какой день недели?'))}<p class="sub" style="margin:0">${esc(s.items.map(itemLine).join('; '))}</p>
      <div class="opts">${[1, 2, 3, 4, 5, 6, 0].map((i) => `<button data-a="subDo" data-v="${i}"><span style="flex:1;font-weight:500">${days[i]}</span>${ic('chev', 16, 'currentColor')}</button>`).join('')}</div>
      <div class="note">${t('O‘sha kuni ertalab botdan eslatma keladi — bir tugma bilan rasmiylashtirasiz.', 'В этот день утром бот напомнит — оформите одной кнопкой.')}</div>`;
  },
  offer(sh) {
    const q = S.quote || {}, h = q.bargain || {};
    const v = Number(sh.v || 0), base = q.base || 0, pct = v && base ? Math.round((1 - v / base) * 100) : 0;
    return `${shead(t('Qassobga taklif', 'Ваша цена мяснику'))}<div class="offer-sheet">
      <div class="kgd" aria-live="polite"><div class="v num">${v ? fmt(v) : '0'}<small>${t('so‘m', 'сум')}</small></div>
        <div class="s ${sh.err ? 'err' : ''}">${sh.err ? esc(sh.err) : v && pct > 0 ? t(`Tarozidagidan ${pct}% arzon`, `На ${pct}% дешевле, чем на весах`) : t(`Tarozida ${fmt(base)}${h.ask && h.ask < base ? ` · qassob ${fmt(h.ask)} dedi` : ''}`, `На весах ${fmt(base)}${h.ask && h.ask < base ? ` · мясник просит ${fmt(h.ask)}` : ''}`)}</div></div>
      <div class="keys" style="margin-top:8px">${['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((k) => `<button data-a="offKey" data-v="${k}">${k}</button>`).join('')}<button data-a="offKey" data-v="000">000</button><button data-a="offKey" data-v="0">0</button><button data-a="offKey" data-v="del" aria-label="${t('O‘chirish', 'Стереть')}">${ic('bksp', 24, 'currentColor', 1.8)}</button></div>
      <button class="btn red w" style="margin-top:12px" data-a="offSend">${t('Taklifni yuborish', 'Отправить цену')}</button></div>`;
  },
  cert() {
    return `${shead(t('Veterinariya ma’lumotnomasi', 'Ветеринарная справка'))}<div class="scalephoto"><img src="${photoUrl(S.settings.trust.certPhoto)}" alt=""></div>`;
  }
};

// ---------------- map ----------------
let map = null;
function loadLeaflet() {
  if (window.L && window.L.map) return Promise.resolve();
  return new Promise((res, rej) => {
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = '/vendor/leaflet/leaflet.css'; document.head.appendChild(css);
    const js = document.createElement('script'); js.src = '/vendor/leaflet/leaflet.js'; js.onload = res; js.onerror = rej; document.head.appendChild(js);
  });
}
async function initMap() {
  const el = $('#map');
  if (!el) return;
  try { await loadLeaflet(); } catch (e) {}
  const s = S.sheet; if (!s || !$('#map')) return;
  if (!window.L || !window.L.map) { const mi = $('#mapinfo'); if (mi) mi.textContent = t('Xarita yuklanmadi. «Joylashuvim» tugmasi bilan joylashuvni yuboring.', 'Карта не загрузилась. Отправьте геолокацию кнопкой «Моё местоположение».'); return; }
  const start = s.lat != null ? [s.lat, s.lng] : [shop().lat, shop().lng];
  map = window.L.map(el, { zoomControl: false, attributionControl: true }).setView(start, s.lat != null ? 16 : 13);
  window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);
  const sync = () => { const c = map.getCenter(); if (S.sheet) { S.sheet.lat = c.lat; S.sheet.lng = c.lng; S.sheet.picked = true; } };
  map.on('moveend', sync);
  if (s.lat == null) locate();
}
function locate() {
  const done = (lat, lng) => { if (map) map.setView([lat, lng], 17); if (S.sheet) { S.sheet.lat = lat; S.sheet.lng = lng; S.sheet.picked = true; } };
  const fail = () => toast(t('Joylashuvni aniqlab bo‘lmadi — xaritada o‘zingiz belgilang', 'Не удалось определить — отметьте на карте'));
  if (navigator.geolocation) navigator.geolocation.getCurrentPosition((p) => done(p.coords.latitude, p.coords.longitude), () => {
    try { const lm = TG && TG.LocationManager; if (lm) lm.init(() => lm.getLocation((loc) => (loc ? done(loc.latitude, loc.longitude) : fail()))); else fail(); } catch (e) { fail(); }
  }, { enableHighAccuracy: true, timeout: 8000 });
  else fail();
}

// ---------------- voice ----------------
let rec = null, recT = null;
function voiceErr(code) {
  const E = {
    'not-allowed': [t('Mikrofonga ruxsat berilmadi', 'Нет доступа к микрофону'), t('Telegram sozlamalarida mikrofonga ruxsat bering yoki pastga yozing.', 'Разрешите микрофон в настройках Telegram или напишите ниже.')],
    'no-sr': [t('Bu yerda ovoz tanilmaydi', 'Здесь голос не распознаётся'), t('Telegram’ning bu versiyasi ovozni matnga aylantirmaydi. Buyurtmani pastga yozing — xuddi ovozdagidek tushunamiz.', 'Эта версия Telegram не распознаёт речь. Напишите заказ ниже — поймём так же.')],
    'no-speech': [t('Ovozingiz eshitilmadi', 'Голос не услышан'), t('Telefonni yaqinroq tutib, yana ayting yoki yozing.', 'Поднесите телефон ближе и повторите или напишите.')],
    network: [t('Internet aloqasi yo‘q', 'Нет интернета'), t('Ovozni tanish uchun internet kerak.', 'Для распознавания нужен интернет.')],
    'language-not-supported': [t('O‘zbek tili tanilmayapti', 'Язык не поддерживается'), t('Profilda tilni almashtiring yoki yozib yuboring.', 'Смените язык в профиле или напишите.')]
  };
  E['service-not-allowed'] = E['not-allowed']; E['audio-capture'] = E['not-allowed']; E.aborted = E['no-speech'];
  return E[code] || [t('Ovoz tanilmadi', 'Не распознано'), t('Yana urinib ko‘ring yoki yozing.', 'Попробуйте ещё раз или напишите.')];
}
function startVoice() {
  stopVoice(true);
  S.voice = { state: 'listening', live: '', err: '', text: S.voice.text || '', result: null };
  if (S.sheet && S.sheet.type === 'voice') renderOverlay(); else openSheet({ type: 'voice' });
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let r = null;
  try { if (SR) r = new SR(); } catch (e) { r = null; }
  if (!r) { voiceFail('no-sr'); return; }
  rec = r; let best = '', done = false;
  const fin = (fn) => { if (done) return; done = true; clearTimeout(recT); try { r.onresult = r.onerror = r.onend = null; r.abort(); } catch (e) {} rec = null; fn(); };
  r.lang = S.lang === 'ru' ? 'ru-RU' : 'uz-UZ'; r.interimResults = true; r.continuous = false;
  r.onresult = (e) => {
    let txt = '', fl = false;
    for (let i = 0; i < e.results.length; i++) { txt += e.results[i][0].transcript; if (e.results[i].isFinal) fl = true; }
    best = txt.trim(); S.voice.live = best; renderOverlay();
    if (fl && best) fin(() => voiceParse(best, false));
  };
  r.onerror = (e) => fin(() => voiceFail(e && e.error));
  r.onend = () => fin(() => (best ? voiceParse(best, false) : voiceFail('no-speech')));
  rec.finish = () => fin(() => (best ? voiceParse(best, false) : voiceFail('no-speech')));
  try { r.start(); } catch (e) { fin(() => voiceFail('no-sr')); return; }
  recT = setTimeout(() => rec && rec.finish(), 10000);
}
function stopVoice(silent) { clearTimeout(recT); if (rec) { try { rec.onresult = rec.onerror = rec.onend = null; rec.abort(); } catch (e) {} rec = null; } if (!silent && S.voice.state === 'listening') S.voice.state = ''; }
function voiceFail(code) { S.voice.state = 'error'; S.voice.err = voiceErr(code || 'error'); haptic('warning'); renderOverlay(); }
async function voiceParse(text, typed) {
  try {
    const r = await api('parse', { text });
    S.voice = { ...S.voice, state: 'heard', live: '', result: { raw: text, typed, items: r.items, mode: r.mode } };
    haptic(r.items.length ? 'success' : 'warning');
  } catch (e) { S.voice.state = 'error'; S.voice.err = [t('Tushunmadim', 'Не понял'), e.message]; }
  renderOverlay();
}

// ---------------- quote ----------------
let quoteT = null, quoteSeq = 0;
function requestQuote(now) {
  clearTimeout(quoteT);
  quoteT = setTimeout(doQuote, now ? 0 : 280);
}
async function doQuote() {
  const items = checkoutItems();
  if (!items.length) { S.quote = null; update(); return; }
  const co = S.co, seq = ++quoteSeq;
  const body = { items, mode: co.mode, address: co.addr, offer: co.offer, useBonus: co.useBonus, date: co.date || undefined };
  try {
    const q = await api('quote', body, { silent: true });
    if (seq !== quoteSeq) return;
    S.quote = q;
  } catch (e) { if (seq === quoteSeq) S.quote = { lines: [], errors: ['x'], messages: [e.message], goods: 0, extras: 0, base: 0, total: 0 }; }
  if (S.screen === 'savat' || S.screen === 'tasdiq') update();
}

// ---------------- orders polling ----------------
let pollT = null;
async function refreshOrders(silent = true) {
  if (!TG) return;
  try {
    const list = await api('orders', {}, { silent });
    const before = JSON.stringify(S.orders.map((o) => [o.id, o.stage, o.status, o.confirm_needed, o.paid]));
    const changed = before !== JSON.stringify(list.map((o) => [o.id, o.stage, o.status, o.confirm_needed, o.paid]));
    S.orders = list;
    if (changed) { if (before !== '[]') haptic('success'); update(); }
  } catch (e) {}
}
function schedulePoll() {
  clearInterval(pollT);
  pollT = setInterval(() => {
    if (document.hidden || !activeOrders().length) return;
    if (['buyurtmalar', 'buyurtma', 'bosh'].includes(S.screen)) refreshOrders();
  }, 8000);
}

// ---------------- swipe-to-order control ----------------
function bindSwipeOrder() {
  const el = curL.querySelector('.swipe'); if (!el) return;
  const thumb = el.querySelector('.thumb'), fill = el.querySelector('.fill'), lbl = el.querySelector('.lbl');
  let st = null;
  const max = () => el.clientWidth - 66;
  // spring-back on release only; while dragging the thumb follows the finger 1:1
  const set = (x, tr) => {
    const t = tr ? '300ms var(--ease-out)' : '0s';
    thumb.style.transition = `transform ${t}`; fill.style.transition = `transform ${t}`; lbl.style.transition = `opacity ${tr ? '200ms' : '0s'}`;
    thumb.style.transform = `translateX(${x}px)`; fill.style.transform = `translateX(calc(${x + 66}px - 100%))`; lbl.style.opacity = String(Math.max(0, 1 - x / 150));
  };
  const blockedHint = () => {
    const q = S.quote;
    el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); haptic('warning');
    if (!TG) return toast(t('Ilovani Telegram’da oching', 'Откройте в Telegram'));
    if (q && q.errors.includes('no_location')) return openSheet({ type: 'addr', text: '', note: '' });
    if (!(S.co.phone || (S.user && S.user.phone))) return openSheet({ type: 'phone' });
    if (q && q.messages && q.messages[0]) toast(q.messages[0]);
  };
  thumb.addEventListener('pointerdown', (e) => {
    if (S.placing) return;
    if (el.classList.contains('blocked')) { blockedHint(); return; }
    st = { x: e.clientX, k: (thumb.getBoundingClientRect().width / 52) || 1 };
    try { thumb.setPointerCapture(e.pointerId); } catch (er) {}
  });
  thumb.addEventListener('pointermove', (e) => { if (!st) return; const x = Math.max(0, Math.min(max(), (e.clientX - st.x) / st.k)); st.cur = x; set(x, false); });
  const up = () => {
    if (!st) return;
    const x = st.cur || 0; st = null;
    if (x > max() * 0.82) { set(max(), true); el.classList.add('done'); haptic('success'); setTimeout(placeOrder, 450); }
    else set(0, true);
  };
  thumb.addEventListener('pointerup', up); thumb.addEventListener('pointercancel', up);
  thumb.addEventListener('click', (e) => { if (e.detail === 0 && !el.classList.contains('blocked')) placeOrder(); else if (!el.classList.contains('blocked') && !S.placing) { set(48, true); setTimeout(() => set(0, true), 300); toast(t('Tugmani o‘ngga suring', 'Проведите кнопку вправо')); } });
}

// Full green "done" screen (the order page is already open underneath).
function showWin(o) {
  const old = $('#win'); if (old) old.remove();
  const w = document.createElement('div');
  w.id = 'win'; w.className = 'win'; w.setAttribute('role', 'alertdialog'); w.setAttribute('aria-label', t('Buyurtma yuborildi', 'Заказ отправлен'));
  w.innerHTML = `<span class="ck">${ic('check', 40, 'currentColor', 2.6)}</span><div class="amt num">${fmt(o.total)} ${t('so‘m', 'сум')}</div><div class="t">${t(`Buyurtma #${o.id} qassobga yuborildi`, `Заказ #${o.id} отправлен мяснику`)}</div><div class="s">${t('Qassob qabul qilishi bilan Telegram’ga xabar keladi.', 'Когда мясник примет заказ, придёт сообщение в Telegram.')}</div><button class="btn" data-a="winClose" autofocus>${t('Buyurtmani kuzatish', 'Следить за заказом')}</button>`;
  $('#app').appendChild(w);
  setTimeout(() => { const b = w.querySelector('button'); if (b) b.focus(); }, 50);
}
async function placeOrder() {
  if (S.placing) return;
  S.placing = true; update();
  const co = S.co;
  const payload = { items: checkoutItems(), mode: co.mode, address: co.mode === 'yetkazish' ? co.addr : null, slot: co.date ? '' : (slotList().find((x) => x[0] === co.slot) || [])[1], date: co.date, pay: co.pay, offer: co.offer, useBonus: co.useBonus, tolerance: co.tolerance, comment: co.comment, phone: co.phone || (S.user && S.user.phone) || '' };
  try {
    const o = co.groupCode ? await api('groupSubmit', { ...payload, code: co.groupCode }) : await api('order', payload);
    if (!co.groupCode) { S.cart = []; saveCart(); }
    S.orders = [o, ...S.orders.filter((x) => x.id !== o.id)];
    S.co.offer = null; S.co.custom = ''; S.co.comment = ''; S.co.groupCode = ''; S.co.date = ''; S.co.useBonus = false; S.quote = null;
    if (S.user && o.bonus_used) S.user.bonus = Math.max(0, S.user.bonus - o.bonus_used);
    if (S.user && o.gift_kg > 0) S.user.gifts = Math.max(0, (S.user.gifts || 0) - 1);
    S.placing = false;
    haptic('success'); showWin(o);
    S.stack = [{ screen: 'buyurtmalar', params: {} }];
    navigate('buyurtma', { id: o.id }, { push: false, dir: 1 });
  } catch (e) {
    S.placing = false;
    if (e.code === 'counter') requestQuote(true);
    update();
  }
}

// ---------------- photos ----------------
function compress(file, max = 1280) {
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      res(c.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('img')); };
    img.src = url;
  });
}

// ---------------- actions ----------------
const addToCart = (items) => {
  for (const it of items) {
    const same = S.cart.find((c) => c.pid === it.pid && c.cut === it.cut && !!c.nofat === !!it.nofat && !!c.saw === !!it.saw);
    if (same) same.kg = Math.min(200, Math.round((same.kg + Number(it.kg)) * 2) / 2);
    else S.cart.push({ pid: it.pid, kg: Number(it.kg), cut: it.cut, nofat: !!it.nofat, saw: !!it.saw });
  }
  S.co.offer = null; S.co.custom = '';
  saveCart();
};
const saveProfile = async (patch = {}) => {
  if (!TG || !S.user) return;
  const u = Object.assign({}, S.user, patch);
  try { S.user = await api('profile', { lang: S.lang, notif: u.notif, phone: u.phone, addresses: u.addresses }); } catch (e) {}
};
const shareLink = (url, text) => {
  const share = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text || '')}`;
  if (TG && TG.openTelegramLink) TG.openTelegramLink(share); else window.open(share, '_blank');
};

const A = {
  tab: (el) => { haptic('select'); navigate(el.dataset.v); },
  go: (el) => navigate(el.dataset.v),
  back: () => back(),
  reload: () => location.reload(),
  closeSheet: () => closeSheet(),
  product: (el) => { S.draft = null; navigate('mahsulot', { pid: el.dataset.v }); },
  order: (el, e) => { if (e.target.closest('[data-a="repeat"]')) return; navigate('buyurtma', { id: Number(el.dataset.v) }); },
  cat: (el) => { S.cat = el.dataset.v; haptic('select'); update(); },
  resetKat: () => { S.cat = 'all'; S.q = ''; update(); },
  cut: (el) => { S.draft.cut = el.dataset.v; if (P(S.draft.pid).is_bone) S.draft.saw = el.dataset.v === 'arra' || S.draft.saw; haptic('select'); update(); },
  nofat: () => { S.draft.nofat = !S.draft.nofat; haptic('select'); update(); },
  saw: () => { S.draft.saw = !S.draft.saw; haptic('select'); update(); },
  kg: (el) => { S.draft.kg = Number(el.dataset.v); S.kgFresh = true; S.kgMsg = ''; haptic('select'); update(); },
  kgStep: (el) => { S.draft.kg = Math.max(0.5, Math.min(100, (S.draft.kg || 0) + Number(el.dataset.v))); S.kgFresh = true; S.kgMsg = ''; haptic('select'); update(); },
  kgTimes: () => { const v = Math.min(100, Math.max(0.5, (S.draft.kg || 0.5) * 2)); S.kgMsg = (S.draft.kg || 0) * 2 > 100 ? t('Ilovadan 100 kg gacha. Ko‘prog‘ini qassob bilan kelishing.', 'В приложении до 100 кг. Больше — договоритесь с мясником.') : ''; S.draft.kg = v; S.kgFresh = true; haptic('select'); update(); },
  // keypad: whole kilos plus a "½" key, so the value always fits the scale's 0,5 kg step
  kgKey: (el) => {
    const k = el.dataset.v, d = S.draft; let whole = Math.floor(d.kg || 0), half = (d.kg || 0) - whole >= 0.5;
    S.kgMsg = '';
    if (k === 'del') { if (half) half = false; else whole = Math.floor(whole / 10); }
    else if (k === 'half') { if (S.kgFresh) { whole = 0; half = true; } else half = !half; }
    else { const n = S.kgFresh ? Number(k) : whole * 10 + Number(k); if (n > 100) { S.kgMsg = t('Ilovadan 100 kg gacha. Ko‘prog‘ini qassob bilan kelishing.', 'В приложении до 100 кг. Больше — договоритесь с мясником.'); haptic('error'); update(); return; } whole = n; if (S.kgFresh) half = false; }
    S.kgFresh = false; d.kg = whole + (half ? 0.5 : 0); haptic('select'); update();
  },
  offerSheet: () => { if (!S.quote || !S.quote.base) return; openSheet({ type: 'offer', v: '', err: '' }); },
  offKey: (el) => { const sh = S.sheet, k = el.dataset.v; sh.err = ''; if (k === 'del') sh.v = sh.v.slice(0, -1); else if ((sh.v + k).replace(/^0+/, '').length <= 8) sh.v = (sh.v + k).replace(/^0+/, ''); haptic('select'); renderOverlay(); },
  offSend: () => {
    const sh = S.sheet, v = Number(sh.v || 0), base = S.quote ? S.quote.base : 0;
    if (!v) { sh.err = t('Narxni yozing', 'Введите цену'); haptic('error'); return renderOverlay(); }
    if (base && v >= base) { sh.err = t(`Taklif ${fmt(base)} so‘mdan kam bo‘lsin`, `Предложите меньше ${fmt(base)} сум`); haptic('error'); return renderOverlay(); }
    closeSheet(); haggle('offer', v);
  },
  winClose: () => { const w = $('#win'); if (w) w.remove(); },
  addCart: () => { addToCart([S.draft]); haptic('success'); toast(t('Savatga qo‘shildi', 'Добавлено в корзину')); update(); },
  buyNow: () => { addToCart([S.draft]); haptic('medium'); navigate('savat'); },
  bundle: (el) => { const b = S.settings.bundles.find((x) => x.id === el.dataset.v); if (b) { addToCart(b.items); haptic('success'); navigate('savat'); } },
  cartKg: (el) => { const i = Number(el.dataset.i); const it = S.cart[i]; if (!it) return; it.kg = Math.round((it.kg + Number(el.dataset.v)) * 2) / 2; if (it.kg < 0.5) S.cart.splice(i, 1); saveCart(); S.co.offer = null; S.co.custom = ''; haptic('select'); update(); requestQuote(); },
  clearCart: () => { if (!confirm(t('Savatni tozalaymizmi?', 'Очистить корзину?'))) return; S.cart = []; saveCart(); S.quote = null; update(); },
  hgSoft: () => haggle('soft'),
  hgAccept: () => haggle('accept'),
  hgReset: () => haggle('reset'),
  offerCustom: () => { const v = Number(String(S.co.custom).replace(/\D/g, '')); if (!v) return toast(t('Narxni raqamda yozing', 'Введите цену цифрами')); S.co.custom = ''; haggle('offer', v < 1000 ? v * 1000 : v); },
  checkout: () => { if (!S.cart.length) return; S.co.groupCode = ''; navigate('tasdiq'); },
  mode: (el) => { S.co.mode = el.dataset.v; if (S.co.mode === 'olib' && S.co.pay === 'karta' && !S.payments) S.co.pay = 'naqd'; haptic('select'); update(); requestQuote(true); },
  addrSheet: () => { const a = S.co.addr || {}; openSheet({ type: 'addr', text: a.text || '', note: a.note || '', lat: a.lat, lng: a.lng }); },
  addrPick: (el) => { const a = S.user.addresses[Number(el.dataset.v)]; if (!a) return; S.co.addr = a; store.set('addr', a); closeSheet(); update(); requestQuote(true); },
  locate: () => locate(),
  addrSave: async () => {
    const s = S.sheet;
    if (s.lat == null) return toast(t('Xaritada nuqtani belgilang', 'Отметьте точку на карте'));
    const a = { text: String(s.text || '').trim(), note: String(s.note || '').trim(), lat: Math.round(s.lat * 1e6) / 1e6, lng: Math.round(s.lng * 1e6) / 1e6 };
    if (!a.text) return toast(t('Ko‘cha va uyni yozing', 'Укажите улицу и дом'));
    S.co.addr = a; store.set('addr', a);
    closeSheet(); update(); requestQuote(true);
    if (S.user) { const list = [a, ...(S.user.addresses || []).filter((x) => x.text !== a.text)].slice(0, 5); saveProfile({ addresses: list }); }
  },
  addrDel: (el) => { const list = (S.user.addresses || []).slice(); list.splice(Number(el.dataset.v), 1); S.user.addresses = list; update(); saveProfile({ addresses: list }); },
  slotSheet: () => openSheet({ type: 'slot' }),
  slot: (el) => { S.co.slot = el.dataset.v; S.co.date = ''; closeSheet(); update(); },
  clearDate: () => { S.co.date = ''; closeSheet(); update(); },
  paySheet: () => openSheet({ type: 'pay' }),
  payPick: (el) => { S.co.pay = el.dataset.v; closeSheet(); update(); },
  phoneSheet: () => openSheet({ type: 'phone' }),
  phoneSave: () => { const p = String(S.co.phone || '').trim(); if (p.replace(/\D/g, '').length < 9) return toast(t('Raqamni to‘liq yozing', 'Введите номер полностью')); if (S.user) { S.user.phone = p; saveProfile({ phone: p }); } closeSheet(); update(); },
  reqPhone: () => {
    if (!TG || !TG.requestContact) return;
    TG.requestContact((ok, res) => {
      const ph = ok && res && res.responseUnsafe && res.responseUnsafe.contact && res.responseUnsafe.contact.phone_number;
      if (ph) { const p = ph.startsWith('+') ? ph : '+' + ph; S.co.phone = p; if (S.user) S.user.phone = p; if (S.sheet) closeSheet(); update(); toast(t('Raqam ulandi', 'Номер привязан')); }
      else if (ok) setTimeout(async () => { try { const b = await api('boot', {}, { silent: true }); S.user = b.user; update(); } catch (e) {} }, 1500);
    });
  },
  tolerance: () => { S.co.tolerance = !S.co.tolerance; haptic('select'); update(); },
  useBonus: () => { S.co.useBonus = !S.co.useBonus; haptic('select'); requestQuote(true); },
  legal: (el) => navigate('matn', { kind: el.dataset.v }),
  contact: () => openSheet({ type: 'contact' }),
  openTg: (el) => { const url = 'https://t.me/' + el.dataset.v; if (TG) TG.openTelegramLink(url); else window.open(url, '_blank'); },
  cert: () => openSheet({ type: 'cert' }),
  voice: () => startVoice(),
  voiceStart: () => startVoice(),
  voiceStop: () => { if (rec && rec.finish) rec.finish(); else voiceFail('no-speech'); },
  voiceSend: () => { const txt = String(S.voice.text || '').trim(); if (txt.length < 2) return toast(t('Buyurtmani yozing', 'Напишите заказ')); stopVoice(true); S.voice.text = ''; voiceParse(txt, true); },
  voiceApply: () => { const r = S.voice.result; if (!r || !r.items.length) return; addToCart(r.items); if (r.mode) S.co.mode = r.mode; S.voice = { state: '', live: '', err: '', text: '', result: null }; S.sheet = null; renderOverlay(); navigate('savat'); },
  register: () => { const url = `https://t.me/${S.bot}?start=reg`; try { if (TG && TG.openTelegramLink) { TG.openTelegramLink(url); setTimeout(() => { try { TG.close(); } catch (e) {} }, 300); } else window.open(url, '_blank'); } catch (e) { window.open(url, '_blank'); } },
  shareN: (el) => { const x = S.share || {}; S.shareN = Math.max(1, Math.min(Math.min(3, x.left || 1), (S.shareN || 1) + Number(el.dataset.v))); update(); },
  shareBook: async () => {
    if (!S.user) return toast(t('Ilovani Telegram orqali oching', 'Откройте через Telegram'));
    S.placing = true; update();
    try { S.share = await api('shareBook', { count: S.shareN || 1, phone: S.sharePhone || (S.user && S.user.phone) }); haptic('success'); toast(t('Hissa band qilindi', 'Доля забронирована')); }
    catch (e) { refreshShare(); }
    S.placing = false; update();
  },
  shareCancel: async (el) => { try { S.share = await api('shareCancel', { id: Number(el.dataset.v) }); toast(t('Bron bekor qilindi', 'Бронь отменена')); update(); } catch (e) {} },
  repeat: (el) => { const o = S.orders.find((x) => x.id === Number(el.dataset.v)); if (!o) return; addToCart(o.items.filter((i) => !i.gift && P(i.pid)).map((i) => ({ pid: i.pid, kg: i.kg, cut: i.cut, nofat: i.nofat, saw: i.saw }))); haptic('success'); navigate('savat'); },
  cancelSheet: (el) => openSheet({ type: 'cancel', id: Number(el.dataset.v) }),
  cancelDo: async (el) => { try { const o = await api('cancel', { id: Number(el.dataset.v) }); S.orders = S.orders.map((x) => (x.id === o.id ? o : x)); closeSheet(); update(); toast(t('Buyurtma bekor qilindi', 'Заказ отменён')); } catch (e) {} },
  confirmW: async (el) => { try { const o = await api('confirm', { id: Number(S.params.id), accept: el.dataset.v === '1' }); S.orders = S.orders.map((x) => (x.id === o.id ? o : x)); haptic('success'); update(); } catch (e) {} },
  payNow: async (el) => {
    try {
      const { link } = await api('payLink', { id: Number(el.dataset.v), kind: el.dataset.k || 'order' });
      TG.openInvoice(link, (status) => { if (status === 'paid') { toast(t('To‘lov qabul qilindi', 'Оплата принята')); haptic('success'); setTimeout(() => (el.dataset.k === 'share' ? refreshShare() : refreshOrders()), 1500); } });
    } catch (e) {}
  },
  comingSheet: (el) => openSheet({ type: 'coming', id: Number(el.dataset.v) }),
  comingDo: async (el) => { try { await api('coming', { id: S.sheet.id, minutes: Number(el.dataset.v) }); closeSheet(); haptic('success'); toast(t('Qassobga xabar berildi — kutib turadi', 'Мясник предупреждён — ждёт вас')); } catch (e) {} },
  rate: async (el) => { const id = Number(S.params.id), r = Number(el.dataset.v); S.rate[id] = r; update(); try { const o = await api('rate', { id, rating: r }); S.orders = S.orders.map((x) => (x.id === o.id ? o : x)); haptic('success'); if (r <= 3) openSheet({ type: 'complaint', id, text: '' }); update(); } catch (e) {} },
  complaintSheet: (el) => openSheet({ type: 'complaint', id: Number(el.dataset.v), text: '' }),
  complaintSend: async () => {
    const s = S.sheet; if (!s) return;
    if (String(s.text || '').trim().length < 3 && !s.photo) return toast(t('Muammoni yozing yoki rasm qo‘shing', 'Опишите проблему или добавьте фото'));
    s.sending = true; renderOverlay();
    try { await api('complaint', { id: s.id, text: s.text, photo: s.photo }); closeSheet(); haptic('success'); toast(t('Qassobga yuborildi. Tez orada javob beradi.', 'Отправлено мяснику. Скоро ответит.')); } catch (e) { s.sending = false; renderOverlay(); }
  },
  subNew: () => { if (!S.cart.length) return toast(t('Avval savatga mahsulot qo‘shing', 'Сначала добавьте товары')); if (!TG) return toast(t('Telegram’da oching', 'Откройте в Telegram')); openSheet({ type: 'sub', items: S.cart.slice() }); },
  subFromOrder: (el) => { const o = S.orders.find((x) => x.id === Number(el.dataset.v)); if (o) openSheet({ type: 'sub', items: o.items.map((i) => ({ pid: i.pid, kg: i.kg, cut: i.cut, nofat: i.nofat, saw: i.saw })) }); },
  subDo: async (el) => { try { S.subs = await api('subSave', { items: S.sheet.items, weekday: Number(el.dataset.v) }); closeSheet(); haptic('success'); toast(t('Doimiy buyurtma saqlandi', 'Регулярный заказ сохранён')); update(); } catch (e) {} },
  subDel: async (el) => { try { S.subs = await api('subDelete', { id: Number(el.dataset.v) }); update(); } catch (e) {} },
  lang: (el) => { S.lang = el.dataset.v; store.set('lang', S.lang); document.documentElement.lang = S.lang; update(); saveProfile(); },
  notif: (el) => { if (!S.user) return; const n = Object.assign({ status: true }, S.user.notif || {}); const k = el.dataset.v; n[k] = k === 'status' ? n[k] === false : !n[k]; S.user.notif = n; haptic('select'); update(); saveProfile({ notif: n }); },
  share: (el) => shareLink(el.dataset.v, t('Qoriev’s — bozordan mol go‘shti, uyga yetkazib beradi', 'Qoriev’s — говядина с рынка с доставкой')),
  toy: () => navigate('toy'),
  wDish: (el) => { S.wedding.dish = el.dataset.v; haptic('select'); update(); },
  wGuests: (el) => { S.wedding.guests = Math.max(10, Math.min(2000, S.wedding.guests + Number(el.dataset.v))); haptic('select'); update(); },
  wPid: (el) => { S.wedding.pid = el.dataset.v; update(); },
  wAdd: () => { const w = S.wedding; addToCart([{ pid: w.pid, kg: weddingKg(w.dish, w.guests), cut: 'kubik', nofat: false }]); if (w.date) S.co.date = w.date; haptic('success'); navigate('savat'); },
  groupNew: async () => {
    if (!TG) return toast(t('Telegram’da oching', 'Откройте в Telegram'));
    if (!S.cart.length) { toast(t('Avval savatga o‘zingizga kerakli go‘shtni soling', 'Сначала положите в корзину своё')); return navigate('katalog'); }
    try { S.group = await api('groupCreate', { items: S.cart }); navigate('guruh', { code: S.group.code }); } catch (e) {}
  },
  groupJoin: async () => { try { S.group = await api('groupJoin', { code: S.group.code, items: S.cart }); haptic('success'); toast(t('Guruhga qo‘shildingiz', 'Вы в группе')); update(); } catch (e) {} },
  groupCheckout: () => { S.co.groupCode = S.group.code; navigate('tasdiq'); }
};

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-a]');
  if (!el) return;
  const f = A[el.dataset.a];
  if (!f) return;
  if (el.tagName === 'A' && el.getAttribute('href') === '#') e.preventDefault();
  e.stopPropagation();
  f(el, e);
});
document.addEventListener('input', (e) => {
  const el = e.target;
  if (!el.dataset || !el.dataset.m) return;
  const path = el.dataset.m.split('.');
  let o = S;
  if (path[0] === 'sheet') o = S.sheet || {}, path.shift();
  while (path.length > 1) o = o[path.shift()];
  o[path[0]] = el.value;
  if (el.dataset.live === 'kat') { const box = $('#kat', curL); if (box) box.innerHTML = katList(); }
});
document.addEventListener('change', async (e) => {
  const el = e.target;
  if (el.dataset.change === 'date') { S.co.date = el.value; closeSheet(); update(); }
  if (el.dataset.m === 'wedding.date') update();
  if (el.dataset.change === 'complaintPhoto' && el.files && el.files[0]) {
    try { S.sheet.photo = await compress(el.files[0]); renderOverlay(); } catch (er) { toast(t('Rasm ochilmadi', 'Фото не открылось')); }
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.dataset && e.target.dataset.enter) { e.preventDefault(); (A[e.target.dataset.enter] || (() => {}))(e.target, e); }
  if (e.key === 'Escape' && S.sheet) closeSheet();
});

let boardDone = false;
function settleBoard() {
  if (boardDone || S.screen !== 'bosh' || REDUCE) return;
  const els = curL.querySelectorAll('[data-count]');
  if (!els.length) return;
  boardDone = true;
  const t0 = performance.now(), dur = 700;
  const ease = (x) => 1 - Math.pow(1 - x, 4);
  const step = (now) => {
    const k = Math.min(1, (now - t0) / dur);
    els.forEach((el) => { const v = Number(el.dataset.count); el.textContent = fmt(Math.round((v * ease(k)) / 1000) * 1000); });
    if (k < 1) requestAnimationFrame(step); else els.forEach((el) => { el.textContent = fmt(Number(el.dataset.count)); });
  };
  requestAnimationFrame(step);
}
function afterRender() {
  settleBoard();
  bindSwipeOrder();
  syncBack();
}

// evening countdown + light live refresh
setInterval(() => {
  const el = curL.querySelector('[data-live="evening"]');
  if (el) { const ev = eveningState(); if (ev) el.textContent = clock(ev.left); }
}, 1000);

// ---------------- boot ----------------
async function boot() {
  curL.dataset.anim = '1'; curL.innerHTML = SCREENS.loading(); renderNav(); $('#nav').classList.add('hide');
  if (TG) {
    try {
      TG.ready(); TG.expand();
      if (TG.disableVerticalSwipes) TG.disableVerticalSwipes();
      if (TG.setHeaderColor) TG.setHeaderColor('#111111');
      if (TG.setBackgroundColor) TG.setBackgroundColor('#111111');
      if (TG.setBottomBarColor) TG.setBottomBarColor('#FFFFFF');
      TG.BackButton.onClick(back);
    } catch (e) {}
  }
  try {
    const b = await api('boot', {}, { silent: true });
    Object.assign(S, { settings: b.settings, products: b.products, payments: b.payments, bot: b.bot || '' });
    if (b.user) {
      S.user = b.user; S.orders = b.orders || [];
      if (!S.co.addr && S.user && (S.user.addresses || [])[0]) S.co.addr = S.user.addresses[0]; S.subs = b.subs || []; S.isAdmin = !!b.isAdmin; S.doneCount = b.doneCount || 0; S.share = b.share || { enabled: false };
      if (!store.get('lang', null)) S.lang = b.user.lang || 'uz';
    }
    S.ready = true;
  } catch (e) {
    S.fatal = e.message; curL.innerHTML = SCREENS.fatal(); $('#nav').classList.add('hide'); return;
  }
  document.documentElement.lang = S.lang;
  S.wedding.pid = (S.products.find((p) => !p.is_bone) || {}).id || 'son';
  // links: ?cart=… (bot text order / weekly reminder), ?g=CODE (group), ?o=ID (order), startapp params
  const qs = new URLSearchParams(location.search);
  const sp = (TG && TG.initDataUnsafe && TG.initDataUnsafe.start_param) || '';
  let target = null;
  const cart = qs.get('cart') || (sp.startsWith('c_') ? sp.slice(2) : '');
  if (cart) {
    const items = cart.split('.').filter(Boolean).map((p) => { const [pid, kg, cut, a, b] = p.split('-'); return { pid, kg: Number(String(kg || '1').replace('_', '.')) || 1, cut, nofat: a === 'f' || b === 'f', saw: a === 's' || b === 's' }; }).filter((i) => P(i.pid));
    if (items.length) { S.cart = []; addToCart(items); target = { screen: 'savat' }; }
    if (qs.get('mode') === 'olib' || qs.get('mode') === 'yetkazish') S.co.mode = qs.get('mode');
  }
  const g = qs.get('g') || (sp.startsWith('g_') ? sp.slice(2) : '');
  if (g && TG) { try { S.group = await api('groupGet', { code: g }); target = { screen: 'guruh', params: { code: S.group.code } }; } catch (e) {} }
  const oid = qs.get('o') || (sp.startsWith('o_') ? sp.slice(2) : '');
  if (oid && S.orders.find((o) => o.id === Number(oid))) target = { screen: 'buyurtma', params: { id: Number(oid) }, stack: [{ screen: 'buyurtmalar', params: {} }] };
  if (location.hash === '#katalog') target = { screen: 'katalog' };

  S.screen = 'bosh'; S.params = {};
  othL.style.visibility = 'hidden';
  curL.dataset.anim = '1'; curL.innerHTML = html(); renderNav(); afterRender();
  if (target) { S.stack = target.stack || (isTab(target.screen) ? [] : [{ screen: 'bosh', params: {} }]); S.screen = target.screen; S.params = target.params || {}; onEnter(S.screen); slide(1); }
  schedulePoll();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && activeOrders().length) refreshOrders(); });
boot();

async function refreshShare() { try { S.share = await api('shareGet', {}, { silent: true }); update(); } catch (e) {} }

// Orders now live in the profile: what is in progress first, then the last finished ones.
function myOrders() {
  const act = activeOrders(), past = S.orders.filter((o) => o.status !== 'active').slice(0, 3);
  if (!S.orders.length) return '';
  const row = (o) => `<button class="ocard" data-a="order" data-v="${o.id}"><span style="flex:1;min-width:0"><b>#${o.id} · ${esc(o.items.filter((i) => !i.gift).map((i) => pname(P(i.pid)) || i.name_uz).join(', '))}</b><span class="${o.status === 'cancelled' ? 'gone' : o.status === 'active' ? 'live' : ''}">${esc(statusWord(o))} · ${fmt(o.final_total || o.total)} ${t('so‘m', 'сум')}</span></span>${ic('chev', 16)}</button>`;
  return `<div class="a" style="--d:.04s"><div class="between" style="margin-bottom:10px"><h2 class="h2">${t('Buyurtmalarim', 'Мои заказы')}</h2><button class="link" data-a="go" data-v="buyurtmalar">${t('Hammasi', 'Все')} (${S.orders.length})</button></div>
    <div class="col">${act.map(row).join('')}${past.map(row).join('')}</div></div>`;
}

// Customers who have not finished registration in the bot are invited there (one tap opens the bot).
function regPrompt(d) {
  if (!S.user || S.user.registered || !S.bot) return '';
  return `<div class="reg a" style="--d:${d}"><b>${t('Ro‘yxatdan o‘ting', 'Зарегистрируйтесь')}</b><span>${t('Botda raqam, ism va manzilni yuboring — keyingi buyurtmalarda hammasi o‘zi to‘ldiriladi.', 'Отправьте боту номер, имя и адрес — в следующих заказах всё подставится само.')}</span>
    <button class="btn red sm" data-a="register">${t('Botda ro‘yxatdan o‘tish', 'Регистрация в боте')}</button></div>`;
}


// ---------------- haggling with the butcher (chat) ----------------
// The customer's line appears at once; the butcher "types" for a moment that depends on how much he says,
// then answers. The conversation itself and the agreed price live on the server (lib/haggle.js).
function meLine(e) {
  if (e.kind === 'soft') return t('Arzonroq bo‘lmaydimi?', 'А подешевле можно?');
  if (e.kind === 'accept') return t(`Mayli, ${fmt(e.p)} — olaman!`, `Хорошо, за ${fmt(e.p)} беру!`);
  return t(`${fmt(e.p)} so‘m bo‘ladimi?`, `За ${fmt(e.p)} сум отдадите?`);
}
function haggleHtml(q, base) {
  const h = (q && q.bargain) || { log: [] };
  const log = [...(h.log || [])];
  if (S.hgPending) log.push(S.hgPending);
  const lastHim = [...(h.log || [])].reverse().find((x) => x.who === 'him');
  const canTake = lastHim && !h.agreed && h.ask < base && ['counter', 'final'].includes(lastHim.status);
  const bubbles = [`<div class="msg him"><img src="/logo.png" alt=""><span>${t('Assalomu alaykum! Narxda kelishamiz — taklif qiling 🙂', 'Здравствуйте! Давайте договоримся о цене 🙂')}</span></div>`]
    .concat(log.map((e) => e.who === 'me' ? `<div class="msg me"><span>${esc(meLine(e))}</span></div>` : `<div class="msg him"><img src="/logo.png" alt=""><span>${esc(t(e.uz, e.ru))}</span></div>`));
  if (S.hgTyping) bubbles.push(`<div class="msg him typing"><img src="/logo.png" alt=""><span aria-label="${t('Qassob yozmoqda', 'Мясник печатает')}"><i></i><i></i><i></i></span></div>`);
  if (h.status === 'limit' && h.say) bubbles.push(`<div class="msg him"><img src="/logo.png" alt=""><span>${esc(t(h.say.uz, h.say.ru))}</span></div>`);
  const busy = S.hgTyping;
  return `<div class="haggle a" style="--d:.08s">
    <div class="hg-head"><div><h2 class="h2">${t('Qassob bilan savdolashing', 'Поторгуйтесь с мясником')}</h2><div class="sub" style="font-size:13px;margin-top:2px">${h.agreed ? t('Narx kelishildi', 'Цена согласована') : t('Bozordagidek — taklif bering', 'Как на базаре — предложите цену')}</div></div>
      <div class="hg-prices">${q.goods < base ? `<s class="num">${fmt(base)}</s>` : t('Tarozida', 'На весах')}<b class="num tick ${q.goods < base ? 'cut' : ''}" data-k="${q.goods}">${fmt(q.goods)}</b></div></div>
    <div class="chat" aria-live="polite" tabindex="0" aria-label="${t('Qassob bilan suhbat', 'Разговор с мясником')}">${bubbles.join('')}</div>
    ${h.agreed ? `<div class="hg-done"><span class="sub">${t('Buyurtmada shu narx turadi.', 'В заказе будет эта цена.')}</span><button class="btn ghost sm" data-a="hgReset" ${busy ? 'disabled' : ''}>${t('Boshqatdan', 'Заново')}</button></div>`
      : h.status === 'limit' ? '' : `<div class="hg-acts">
        ${canTake ? `<button class="btn red sm" data-a="hgAccept" ${busy ? 'disabled' : ''}>${t(`${fmt(h.ask)} — olaman`, `Беру за ${fmt(h.ask)}`)}</button>` : ''}
        ${!(lastHim && lastHim.status === 'final') ? `<button class="btn ghost sm" data-a="hgSoft" ${busy ? 'disabled' : ''}>${t('Arzonroq bo‘lmaydimi?', 'А подешевле?')}</button>` : ''}
        <button class="btn ghost sm" data-a="offerSheet" ${busy ? 'disabled' : ''}>${t('O‘z narxim', 'Своя цена')}</button></div>`}
  </div>`;
}
async function haggle(kind, value) {
  if (S.hgTyping) return;
  if (!S.user) return toast(t('Ilovani Telegram orqali oching', 'Откройте через Telegram'));
  const items = checkoutItems();
  if (!items.length) return;
  const h = (S.quote && S.quote.bargain) || {};
  S.hgPending = kind === 'reset' ? null : { who: 'me', kind, p: kind === 'accept' ? h.ask : value };
  S.hgTyping = kind !== 'reset';
  haptic('select');
  update();
  scrollChat();
  const t0 = Date.now(), co = S.co, seq = ++quoteSeq;
  try {
    const q = await api('quote', { items, mode: co.mode, address: co.addr, useBonus: co.useBonus, date: co.date || undefined, hg: kind, offer: value });
    const him = q.bargain && q.bargain.log && [...q.bargain.log].reverse().find((x) => x.who === 'him');
    const words = him ? t(him.uz, him.ru).length : 20;
    const wait = kind === 'reset' ? 0 : Math.min(2200, Math.max(900, 550 + words * 22 + Math.random() * 400)) - (Date.now() - t0);
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    if (seq !== quoteSeq) return;
    S.quote = q;
    S.co.offer = q.bargain && q.bargain.agreed ? q.bargain.agreed : null;
    if (q.bargain && q.bargain.agreed) haptic('success');
  } catch (e) { /* the error was already shown */ }
  S.hgPending = null; S.hgTyping = false;
  update();
  scrollChat();
}
function scrollChat() { requestAnimationFrame(() => { const c = document.querySelector('.layer:last-child .chat') || document.querySelector('.chat'); if (c) c.scrollTop = c.scrollHeight; }); }
