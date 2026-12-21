// Rendering and motion. A screen is an HTML string; render() compares it with the page and changes only what differs,
// so everything that stays on screen keeps its place and moves smoothly. No library, no build step.
export const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const OUT = 'cubic-bezier(.22,1,.36,1)', SPRING = 'cubic-bezier(.34,1.5,.5,1)', IOS = 'cubic-bezier(.32,.72,0,1)';
export const anim = (el, frames, o) => el.animate(frames, RM ? { ...o, duration: 1, delay: 0 } : { easing: OUT, fill: 'none', ...o });
const app = document.getElementById('app');
const live = (sel) => app.querySelector('.scr:not([inert]) ' + sel);

/* ---------- HTML string -> page ---------- */
const tpl = document.createElement('template');
// parts that draw themselves: only their attributes are compared
const OPAQUE = new Set(['q-num', 'q-txt', 'q-pic', 'q-words', 'textarea']);
let gone = null, came = null;

// Every node gets a stable name among its siblings: data-key, or tag + first class + number.
function index(p) {
  const n = {};
  for (const c of p.childNodes) {
    let sig = '#';
    if (c.nodeType === 1) {
      sig = c.dataset.key ? '=' + c.dataset.key : c.localName + '.' + (c.classList[0] || '');
      c._a = {}; for (const a of c.attributes) c._a[a.name] = a.value;
    }
    n[sig] = (n[sig] || 0) + 1; c._k = sig + ':' + n[sig];
    if (c.nodeType === 1 && !OPAQUE.has(c.localName)) index(c);
  }
}
function update(o, n) {
  if (o.nodeType !== 1) { if (o.data !== n.data) o.data = n.data; return; }
  for (const k in n._a) if (o._a[k] !== n._a[k]) {
    o.setAttribute(k, n._a[k]);
    if (k === 'value' && o.value !== n._a[k]) o.value = n._a[k];
    if (k === 'data-bump') anim(o, [{ transform: 'scale(1)' }, { transform: 'scale(1.45)' }, { transform: 'scale(1)' }], { duration: 420, delay: FX.flying ? 420 : 0, easing: SPRING });
  }
  for (const k in o._a) if (!(k in n._a)) { o.removeAttribute(k); if (k === 'value') o.value = ''; }
  o._a = n._a;
  if (!OPAQUE.has(o.localName) && !('own' in o.dataset)) patch(o, n);
}
function patch(p, np) {
  const now = [...p.childNodes].filter((c) => !c._out && c._k !== undefined), old = new Map(now.map((c) => [c._k, c]));
  const next = [...np.childNodes], keep = new Set(next.map((c) => c._k)), flip = p.nodeType === 1 && p.hasAttribute('data-flip');
  const was = flip ? new Map(now.map((c) => [c, c.nodeType === 1 && c.getBoundingClientRect()])) : null;
  for (const c of now) if (!keep.has(c._k)) leave(c);
  const skip = (r) => { while (r && (r._out || r._k === undefined)) r = r.nextSibling; return r; };
  let ref = skip(p.firstChild); const added = [];
  for (const n of next) {
    let o = old.get(n._k);
    if (o && o.nodeName === n.nodeName) update(o, n); else { o = n; if (n.nodeType === 1) added.push(n); }
    if (o === ref) ref = skip(ref.nextSibling); else p.insertBefore(o, ref);
  }
  added.forEach((n, i) => enter(n, flip, i));
  if (flip) for (const [c, r] of was) {
    if (!r || c._out || !c.isConnected) continue;
    const b = c.getBoundingClientRect(), dx = r.left - b.left, dy = r.top - b.top;
    if (Math.abs(dx) + Math.abs(dy) > 1) anim(c, [{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 420, easing: IOS });
  }
}
const fold = (n) => -(parseFloat(getComputedStyle(n.parentNode).rowGap) || 0) + 'px';
function enter(n, flip, i) {
  if (n.classList.contains('scr')) { came = n; boot(n); return; }
  if (n.dataset.fx === 'h') {
    const h = n.offsetHeight; n.style.flexShrink = 0;
    anim(n, [{ height: 0, minHeight: 0, paddingBlock: 0, marginBottom: fold(n), opacity: 0, overflow: 'hidden' }, { opacity: 0, offset: .4 }, { height: h + 'px', marginBottom: 0, opacity: 1, overflow: 'hidden' }], { duration: 380, easing: IOS });
  } else if (flip) anim(n, [{ opacity: 0, transform: 'scale(.86)' }, { opacity: 1, transform: 'none' }], { duration: 360, delay: 60 + Math.min(i, 8) * 45, fill: 'backwards', easing: SPRING });
  boot(n);
}
function leave(n) {
  if (n.nodeType !== 1) { n.remove(); return; }
  if (n.classList.contains('scr')) { n._out = true; gone = n; return; }
  const fx = n.dataset.fx; if (!fx) { n.remove(); return; }
  n._out = true; n.inert = true; let a;
  if (fx === 'h') {
    const h = n.offsetHeight;
    a = anim(n, [{ height: h + 'px', opacity: 1, overflow: 'hidden' }, { opacity: 0, offset: .55 }, { height: 0, minHeight: 0, paddingBlock: 0, marginBottom: fold(n), opacity: 0, overflow: 'hidden' }], { duration: 300, easing: IOS, fill: 'forwards' });
  } else if (fx === 'ov') {
    const s = n.querySelector('.sht'), d = n.querySelector('.dlg');
    if (s) anim(s, [{ transform: s._y ? `translateY(${s._y}px)` : 'none' }, { transform: 'translateY(105%)' }], { duration: 260, easing: IOS, fill: 'forwards' });
    if (d) anim(d, [{ transform: 'none', opacity: 1 }, { transform: 'scale(.92)', opacity: 0 }], { duration: 170, fill: 'forwards' });
    a = anim(n, [{ backgroundColor: getComputedStyle(n).backgroundColor }, { backgroundColor: 'rgba(17,17,17,0)' }], { duration: s ? 260 : 200, fill: 'forwards' });
  } else a = anim(n, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: fx === 'toast' ? 'translateY(24px) scale(.94)' : 'scale(.3)' }], { duration: 200, fill: 'forwards' });
  finish(a, () => n.remove(), 420);
}
// an animation may never report its end in a hidden tab: the timer makes sure nothing stays behind
function finish(a, fn, ms) { let done = false; const f = () => { if (!done) { done = true; fn(); } }; a.onfinish = f; setTimeout(f, ms); }

/* ---------- one screen replaces another ---------- */
const seen = new Map(); // where each screen was scrolled to
const scroller = (s) => s.querySelector('[data-scroll]');
const remember = (s) => { const e = scroller(s); if (e) seen.set(s.dataset.scr, e.scrollTop); };
const recall = (s) => { const e = scroller(s), y = seen.get(s.dataset.scr); if (e && y) e.scrollTop = y; return y; };
function swap(old, now, kind) {
  remember(old);
  const returning = kind === 'back' || kind === 'unhero', again = (returning || kind === 'left' || kind === 'right') && recall(now);
  if (!returning && !again) { now.classList.add('fresh', 'k-' + kind); setTimeout(() => now.classList.remove('fresh', 'k-' + kind), RM ? 0 : 1500); }
  old.inert = true; old.style.zIndex = '';
  const end = (a, ms) => finish(a, () => { old.remove(); now.style.zIndex = ''; }, ms + 200);
  if (kind === 'push') {
    now.style.zIndex = 30;
    anim(old, [{ transform: 'none' }, { transform: 'translateX(-26%)' }], { duration: 420, easing: IOS, fill: 'forwards' });
    end(anim(now, [{ transform: 'translateX(100%)', boxShadow: '-20px 0 60px rgba(0,0,0,.18)' }, { transform: 'none', boxShadow: '-20px 0 60px rgba(0,0,0,0)' }], { duration: 420, easing: IOS }), 420);
  } else if (kind === 'back') {
    old.style.zIndex = 30;
    anim(now, [{ transform: 'translateX(-26%)' }, { transform: 'none' }], { duration: 380, easing: IOS });
    end(anim(old, [{ transform: 'none' }, { transform: 'translateX(100%)' }], { duration: 380, easing: IOS, fill: 'forwards' }), 380);
  } else if (kind === 'left' || kind === 'right') {
    const d = kind === 'left' ? 1 : -1; now.style.zIndex = 1;
    anim(old, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateX(${-30 * d}px)` }], { duration: 160, fill: 'forwards' });
    end(anim(now, [{ opacity: 0, transform: `translateX(${36 * d}px)` }, { opacity: 1, transform: 'none' }], { duration: 300 }), 300);
  } else {
    const up = kind !== 'unhero';
    if (up) { now.style.zIndex = 30; end(anim(now, [{ opacity: 0 }, { opacity: 1 }], { duration: kind === 'fade' ? 420 : 260, easing: 'ease-out' }), 420); }
    else { old.style.zIndex = 30; end(anim(old, [{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: 'ease-out', fill: 'forwards' }), 260); }
    FX.travel(kind, now);
  }
}

export function render(html) {
  tpl.innerHTML = html; index(tpl.content); gone = came = null;
  patch(app, tpl.content);
  const kind = FX.kind || 'push'; FX.kind = '';
  if (gone && kind === 'drag') DRAG.settle(gone);
  else if (gone && came) swap(gone, came, kind);
  else { if (gone) gone.remove(); if (came) came.classList.add('fresh', 'k-first'); }
  app.querySelectorAll('[data-stick]').forEach((e) => { if (e.scrollHeight - e.clientHeight - e.scrollTop > 4) e.scrollTo({ top: e.scrollHeight, behavior: RM ? 'auto' : 'smooth' }); });
}

/* ---------- the finger moves the screen ---------- */
// The next screen is drawn beside (or under) the current one; on release render() takes it over as the current screen.
export const DRAG = {
  cur: null, peek: null, how: '', dir: 0, off: 0, W: 0, busy: null,
  start(html, how, dir) {
    if (this.busy) this.busy();
    this.cur = [...app.children].find((c) => c.classList.contains('scr') && !c._out); this.peek = null; this.how = how; this.dir = dir; this.off = 0; this.W = app.clientWidth;
    this.pill = how === 'slide' && this.cur.classList.contains('tab') ? app.querySelector('.navp') : null;
    if (this.pill) { this.at = parseFloat(this.pill._a.style.match(/--n:\s*([\d.]+)/)[1]) || 0; this.pill.style.transition = 'none'; }
    if (!html) return;
    tpl.innerHTML = html; index(tpl.content);
    const p = this.peek = tpl.content.firstElementChild; p.inert = true;
    app.insertBefore(p, how === 'back' ? this.cur : this.cur.nextSibling); boot(p); recall(p);
    if (how === 'back') this.cur.style.zIndex = 30;
    this.move(0);
  },
  move(x) {
    const { W, dir } = this;
    this.off = !this.peek ? Math.max(-46, Math.min(46, x * .18)) : dir === 1 ? Math.max(-W, Math.min(0, x)) : Math.min(W, Math.max(0, x));
    this.put(this.off);
  },
  put(x) {
    this.cur.style.transform = `translate3d(${x}px,0,0)`;
    if (this.peek) this.peek.style.transform = this.how === 'back' ? `translate3d(${-26 + 26 * Math.abs(x) / this.W}%,0,0)` : `translate3d(${this.dir * this.W + x}px,0,0)`;
    if (this.pill) this.pill.style.setProperty('--n', this.at - (this.peek ? x / this.W : 0));
  },
  time(left) { return RM ? 1 : Math.max(170, Math.min(330, left / this.W * 480)); },
  // both screens run from where the finger left them to their places
  run(to, done) {
    const { cur, peek, how, dir, W, off, pill } = this, ms = this.time(Math.abs(to - off)), o = { duration: ms, easing: OUT, fill: 'forwards' };
    const P = (x) => how === 'back' ? `translate3d(${-26 + 26 * Math.abs(x) / W}%,0,0)` : `translate3d(${dir * W + x}px,0,0)`;
    const a = anim(cur, [{ transform: `translate3d(${off}px,0,0)` }, { transform: `translate3d(${to}px,0,0)` }], o), b = peek && anim(peek, [{ transform: P(off) }, { transform: P(to) }], o);
    if (pill) pill.style.transition = '';
    const end = () => { if (this.busy !== end) return; this.busy = null; done(); a.cancel(); if (b) b.cancel(); };
    this.busy = end; a.onfinish = end; setTimeout(end, ms + 150);
  },
  cancel() {
    const { cur, peek, pill, at } = this;
    this.run(0, () => { cur.style.transform = cur.style.zIndex = ''; if (peek) peek.remove(); });
    if (pill) pill.style.setProperty('--n', at);
  },
  // called by render(): `old` is the screen the finger pushed away, `peek` is already the current one
  settle(old) {
    const { peek } = this; remember(old); old.inert = true; peek.inert = false;
    this.run(this.dir === 1 ? -this.W : this.W, () => { old.remove(); peek.style.transform = ''; });
  }
};

/* ---------- small live parts ---------- */
const isD = (c) => c >= '0' && c <= '9', num = (s) => Number(String(s).replace(/[^\d,]/g, '').replace(',', '.')) || 0;
// a number that rolls to its new value
class QNum extends HTMLElement {
  static observedAttributes = ['v'];
  connectedCallback() {
    if (this._on) return; this._on = true; const v = this.getAttribute('v');
    if (this.hasAttribute('up') || this.hasAttribute('from')) { const from = this.getAttribute('from') || v.replace(/\d/g, '0'); this.plain(from); this._t = setTimeout(() => this.roll(this.getAttribute('v'), from), RM ? 0 : this.hasAttribute('up') ? 260 : 750); } else this.plain(v);
  }
  attributeChangedCallback(_, a, b) { if (!this._on || a === b || a === null) return; clearTimeout(this._t); this.getAttribute('mode') === 'type' ? this.type(b, a) : this.roll(b, a); }
  plain(v) { this.textContent = v; }
  type(v, a) {
    const more = v.length > a.length || (a === '0' && v !== '0'); this.plain(v); if (!more) return;
    const s = document.createElement('span'); s.style.display = 'inline-block'; s.textContent = v.slice(-1); this.textContent = v.slice(0, -1); this.append(s);
    anim(s, [{ transform: 'translateY(.35em) scale(.5)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 240, easing: SPRING });
  }
  roll(v, a) {
    if (RM) return this.plain(v);
    const words = (x) => x.replace(/[\d\s,−%]/g, '');
    if (words(v) !== words(a)) { this.plain(v); this.style.display = 'inline-block'; anim(this, [{ opacity: 0, transform: 'translateY(9px)' }, { opacity: 1, transform: 'none' }], { duration: 300 }); return; }
    const up = num(v) >= num(a) ? 1 : -1, w = document.createElement('span'), N = [...v], O = [...a], shift = O.length - N.length; w.setAttribute('aria-hidden', 'true'); w.className = 'odo';
    let k = 0, last;
    N.forEach((c, i) => {
      const o = O[i + shift], s = document.createElement('span'); s.className = 'dg'; s.textContent = c;
      if (o !== c && (isD(c) || o === undefined)) {
        const inn = document.createElement('span'); inn.textContent = c; inn.className = 'di'; s.textContent = ''; s.append(inn);
        if (o && isD(o)) { const g = document.createElement('span'); g.className = 'do'; g.textContent = o; s.append(g); anim(g, [{ transform: 'none', opacity: 1 }, { transform: `translateY(${-100 * up}%)`, opacity: 0 }], { duration: 420, delay: k * 28, easing: IOS, fill: 'both' }); }
        last = anim(inn, [{ transform: `translateY(${100 * up}%)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 460, delay: k * 28, easing: IOS, fill: 'both' }); k++;
      }
      w.append(s);
    });
    const r = document.createElement('span'); r.className = 'vh'; r.textContent = v; this.replaceChildren(r, w);
    if (last) last.onfinish = () => { if (w.isConnected) this.plain(this.getAttribute('v')); }; else this.plain(v);
  }
}
class QTxt extends HTMLElement {
  static observedAttributes = ['v'];
  connectedCallback() { if (!this._on) { this._on = true; this.textContent = this.getAttribute('v'); } }
  attributeChangedCallback(_, a, b) { if (!this._on || a === b) return; this.textContent = b; anim(this, [{ opacity: 0, transform: 'translateY(9px)', filter: 'blur(3px)' }, { opacity: 1, transform: 'none', filter: 'none' }], { duration: 320 }); }
}
class QWords extends HTMLElement {
  static observedAttributes = ['v'];
  connectedCallback() { if (!this._on) { this._on = true; this.say(); } }
  attributeChangedCallback(_, a, b) { if (this._on && a !== b) this.say(); }
  say() {
    this.replaceChildren();
    this.getAttribute('v').split(' ').forEach((x, i) => { const s = document.createElement('span'); s.textContent = x; s.style.display = 'inline-block'; this.append(s, ' '); anim(s, [{ opacity: 0, transform: 'translateY(14px)', filter: 'blur(6px)' }, { opacity: 1, transform: 'none', filter: 'none' }], { duration: 420, delay: 80 + Math.min(i, 14) * 90, fill: 'backwards' }); });
  }
}
// another way of cutting: the knife passes, the old piece falls apart, the new one appears
class QPic extends HTMLElement {
  static observedAttributes = ['src'];
  img(src) { const i = new Image(); i.src = src; i.alt = this.getAttribute('alt') || ''; i.className = 'qp' + (src.startsWith('/api/') ? ' ph' : ''); return i; }
  connectedCallback() { if (!this._on) { this._on = true; this.append(this.img(this.getAttribute('src'))); } }
  attributeChangedCallback(_, a, b) {
    if (!this._on || a === b) return; const n = this.img(b); this.replaceChildren(n); if (RM) return;
    const cuts = b.includes('qiyma') ? 6 : b.includes('steyk') ? 2 : 3;
    for (let i = 0; i < cuts; i++) {
      const s = this.img(a), l = (i / cuts) * 100, r = 100 - ((i + 1) / cuts) * 100, d = i - (cuts - 1) / 2; s.alt = ''; s.style.clipPath = `inset(0 ${r}% 0 ${l}%)`; this.append(s);
      anim(s, [{ transform: 'none', opacity: 1 }, { transform: 'none', opacity: 1, offset: .3 }, { transform: `translate(${d * (cuts > 4 ? 9 : 18)}px,0) rotate(${d * 3}deg)`, opacity: 1, offset: .68 }, { transform: `translate(${d * (cuts > 4 ? 22 : 42)}px,16px) rotate(${d * 9}deg)`, opacity: 0 }], { duration: 560, easing: 'ease-in', fill: 'forwards' }).onfinish = () => s.remove();
      if (i) { const k = document.createElement('i'); k.className = 'knife'; k.style.left = l + '%'; this.append(k); anim(k, [{ transform: 'translateY(-70%) scaleY(.2)', opacity: 0 }, { transform: 'none', opacity: 1, offset: .5 }, { transform: 'translateY(60%) scaleY(.1)', opacity: 0 }], { duration: 230, delay: i * 26, easing: 'ease-in-out', fill: 'both' }).onfinish = () => k.remove(); }
    }
    anim(n, [{ opacity: 0, transform: 'scale(.82) translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 440, delay: 390, easing: SPRING, fill: 'backwards' });
  }
}
customElements.define('q-num', QNum); customElements.define('q-txt', QTxt); customElements.define('q-words', QWords); customElements.define('q-pic', QPic);

/* ---------- effects ---------- */
export const FX = {
  kind: '', pid: '', from: null, flying: false,
  next(kind, pid) { this.kind = kind; this.pid = pid || ''; if (kind === 'unhero') this.leadHero(); },
  // remember the picture that was tapped, so it can travel to the next screen
  lead(el) { const i = el && ((el.closest('.card') || el.closest('.rise') || el).querySelector('img')); if (!i) return false; this.from = { r: i.getBoundingClientRect(), src: i.getAttribute('src') }; return true; },
  leadHero() { const i = live('[data-hero] img'); if (i) this.from = { r: i.getBoundingClientRect(), src: i.getAttribute('src') }; },
  travel(kind, now) {
    const f = this.from; this.from = null; if (!f || RM || kind === 'fade') return;
    let to;
    if (kind === 'hero') to = now.querySelector('[data-hero]');
    else if (kind === 'unhero') to = now.querySelector(`.card[data-pid="${CSS.escape(this.pid)}"] img`);
    else if (kind === 'tocart') { const all = now.querySelectorAll('[data-cart] img'); to = all[all.length - 1]; if (to) to.scrollIntoView({ block: 'nearest' }); }
    if (!to) return; const b = to.getBoundingClientRect(), a = app.getBoundingClientRect(); if (!b.width || b.bottom < a.top || b.top > a.bottom) return;
    const g = new Image(); g.src = f.src; g.alt = ''; g.className = 'flyer' + (f.src.startsWith('/api/') ? ' ph' : '');
    Object.assign(g.style, { left: b.left - a.left + 'px', top: b.top - a.top + 'px', width: b.width + 'px', height: b.height + 'px' }); app.append(g); to.style.visibility = 'hidden';
    const s = f.r.width / b.width, dx = f.r.left - b.left, dy = f.r.top - b.top;
    finish(anim(g, [{ transform: `translate(${dx}px,${dy}px) scale(${s})` }, { transform: 'none' }], { duration: 480, easing: IOS }), () => { to.style.visibility = ''; g.remove(); }, 700);
  },
  // "+" on a card: the meat flies into the cart
  fly(el) {
    const card = el.closest('.card'), i = card && card.querySelector('img'), to = app.querySelector('.bar:not(.hid) .i-bag'); if (!i || !to || RM) return;
    const a = i.getBoundingClientRect(), b = to.getBoundingClientRect(), o = app.getBoundingClientRect(), x = document.createElement('div'), g = new Image(); x.className = 'flyer'; g.src = i.getAttribute('src'); g.alt = ''; g.style.width = '100%';
    Object.assign(x.style, { left: a.left - o.left + 'px', top: a.top - o.top + 'px', width: a.width + 'px' }); x.append(g); app.append(x); this.flying = true;
    const dx = b.left + b.width / 2 - a.left - a.width / 2, dy = b.top + b.height / 2 - a.top - a.height / 2;
    anim(x, [{ transform: 'none' }, { transform: `translateX(${dx}px)` }], { duration: 620, easing: 'cubic-bezier(.4,.1,.7,.8)', fill: 'forwards' });
    finish(anim(g, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-46px) scale(.72) rotate(-8deg)', opacity: 1, offset: .32 }, { transform: `translateY(${dy}px) scale(.08) rotate(24deg)`, opacity: .9 }], { duration: 620, easing: 'cubic-bezier(.5,0,.8,.6)', fill: 'forwards' }),
      () => { x.remove(); this.flying = false; const c = to.closest('.nic'); if (c) anim(c, [{ transform: 'none' }, { transform: 'translateY(4px) scale(1.18)' }, { transform: 'none' }], { duration: 360, easing: SPRING }); }, 800);
  },
  shake(sel) { const e = live(sel) || app.querySelector('.sht ' + sel); if (e) anim(e, [0, -9, 8, -6, 4, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 380, easing: 'ease-out' }); },
  dots(x, y, n, colors, far = 1) {
    if (RM) return; const f = document.createDocumentFragment();
    for (let i = 0; i < n; i++) {
      const d = document.createElement('i'), a = Math.PI * 2 * (i / n) + Math.random() * .5, r = (70 + Math.random() * 150) * far, s = 4 + Math.random() * 11; d.className = 'cf'; Object.assign(d.style, { left: x - s / 2 + 'px', top: y - s / 2 + 'px', width: s + 'px', height: s + 'px', background: colors[i % colors.length] }); f.append(d);
      finish(anim(d, [{ transform: 'scale(.2)', opacity: 1 }, { transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r - 40 * far}px)`, opacity: 1, offset: .45, easing: 'ease-in' }, { transform: `translate(${Math.cos(a) * r * 1.15}px,${Math.sin(a) * r + 190 * far}px) scale(.5)`, opacity: 0 }], { duration: 1100 + Math.random() * 700, fill: 'forwards' }), () => d.remove(), 2000);
    }
    app.append(f);
  },
  at(el) { const b = el.getBoundingClientRect(), o = app.getBoundingClientRect(); return [b.left - o.left + b.width / 2, b.top - o.top + b.height / 2]; },
  burst(el) { this.dots(...this.at(el), 16, ['#111', '#C8323C'], .5); },
  done() { const e = live('.t3'); if (e) this.dots(...this.at(e), 30, ['#111', '#C8323C', '#BDBDBD'], 1); }
};

// behaviour that starts together with an element: data-boot="name"
export const BOOT = {
  // offers turn by themselves until a finger touches them
  car(el) {
    const dots = el.nextElementSibling.children, n = el.children.length; if (n < 2) return;
    let stop = RM, i = 0; const at = () => Math.round(el.scrollLeft / (el.scrollWidth - el.clientWidth || 1) * (n - 1));
    el.addEventListener('scroll', () => { const k = at(); if (k !== i && dots[k]) { i = k; [...dots].forEach((d, j) => d.classList.toggle('on', j === k)); } }, { passive: true });
    el.addEventListener('pointerdown', () => { stop = true; }); el.addEventListener('wheel', () => { stop = true; }, { passive: true });
    const timer = setInterval(() => { if (!el.isConnected || stop) return clearInterval(timer); if (document.hidden || el.closest('[inert]')) return; const k = (at() + 1) % n; el.scrollTo({ left: (el.scrollWidth - el.clientWidth) * k / (n - 1), behavior: 'smooth' }); }, 4200);
  },
  // a sheet can be pulled down to close
  sheet(el) {
    const s = el.querySelector('.sht'), g = s.querySelector('[data-grip]'); let y0 = null;
    g.addEventListener('pointerdown', (e) => { y0 = e.clientY; g.setPointerCapture(e.pointerId); });
    g.addEventListener('pointermove', (e) => { if (y0 === null) return; s._y = Math.max(-14, e.clientY - y0); s.style.transform = `translateY(${s._y}px)`; });
    const end = () => { if (y0 === null) return; y0 = null; if (s._y > 80) { el.querySelector('[data-close]').click(); return; } const y = s._y || 0; s.style.transform = ''; s._y = 0; if (y) anim(s, [{ transform: `translateY(${y}px)` }, { transform: 'none' }], { duration: 380, easing: SPRING }); };
    g.addEventListener('pointerup', end); g.addEventListener('pointercancel', end);
  },
  party(el) { setTimeout(() => { const c = el.querySelector('.core'); if (c && c.isConnected && !el._out) FX.dots(...FX.at(c), 40, ['#fff', '#C8323C', '#E9DCCB'], 1.25); }, 420); },
  tilt(el) {
    if (RM) return;
    const flat = () => { el.style.transform = ''; };
    el.addEventListener('pointermove', (e) => { const b = el.getBoundingClientRect(), x = (e.clientX - b.left) / b.width - .5, y = (e.clientY - b.top) / b.height - .5; el.style.transform = `perspective(800px) rotateX(${-y * 12}deg) rotateY(${x * 14}deg)`; el.style.setProperty('--sx', x * 100 + '%'); });
    for (const t of ['pointerleave', 'pointerup', 'pointercancel']) el.addEventListener(t, flat);
  }
};
const reveal = 'IntersectionObserver' in window && !RM ? new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { reveal.unobserve(e.target); e.target.style.opacity = ''; anim(e.target, [{ opacity: 0, transform: 'translateY(34px) scale(.95)' }, { opacity: 1, transform: 'none' }], { duration: 520 }); } }), { rootMargin: '0px 0px -30px 0px' }) : null;
function boot(n) {
  const all = (q) => [...(n.matches(q) ? [n] : []), ...n.querySelectorAll(q)];
  all('[data-boot]').forEach((e) => { const f = BOOT[e.dataset.boot]; if (f) f(e); });
  if (reveal && n.classList.contains('scr')) requestAnimationFrame(() => { if (seen.get(n.dataset.scr) && n.inert) return; const lim = app.getBoundingClientRect().bottom - 60; all('.card').forEach((e) => { if (e.getBoundingClientRect().top > lim) { e.style.opacity = 0; reveal.observe(e); } }); });
}

/* ---------- touch: every icon has its own little move, black buttons ripple ---------- */
app.addEventListener('pointerdown', (e) => {
  const b = e.target.closest('.b,.key'); if (!b || RM || b.disabled) return;
  const i = b.querySelector('svg.i'); if (i) { i.classList.remove('tap'); void i.getBoundingClientRect(); i.classList.add('tap'); }
  if (!b.matches('.cta,.key')) return;
  const r = b.getBoundingClientRect(), k = b.offsetWidth / r.width || 1, d = document.createElement('i'), key = b.matches('.key'), s = Math.max(r.width, r.height) * (key ? .62 : 2.1); d.className = 'rip';
  Object.assign(d.style, { width: s + 'px', height: s + 'px', left: (key ? r.width / 2 : e.clientX - r.left) * k - s / 2 + 'px', top: (key ? r.height / 2 : e.clientY - r.top) * k - s / 2 + 'px' }); b.append(d);
  finish(anim(d, [{ transform: 'scale(.1)', opacity: .26 }, { transform: 'scale(1)', opacity: 0 }], { duration: 560 }), () => d.remove(), 700);
});
app.addEventListener('animationend', (e) => { if (e.target.classList && e.target.classList.contains('tap')) e.target.classList.remove('tap'); });
app.addEventListener('scroll', (e) => {
  const s = e.target; if (!s.matches || !s.matches('[data-scroll]')) return;
  const h = s.closest('.scr').querySelector('.hd'); if (h) h.classList.toggle('sc', s.scrollTop > 6);
  const hero = s.querySelector('[data-herobox]'); if (hero && !RM) hero.style.setProperty('--sy', s.scrollTop);
}, true);
