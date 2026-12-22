// Where "back" goes. Pure functions, no DOM: tested in test/nav.test.js.
// A place is { screen, params }; `hist` is the list of places the customer came through, oldest first.
export const TABS = ['bosh', 'savat', 'buyurtmalar', 'profil'];
export const INTRO = ['tanish'];
export const isTab = (s) => TABS.includes(s);
const same = (a, b) => a.screen === b.screen && JSON.stringify(a.params || {}) === JSON.stringify(b.params || {});

// Go somewhere. Coming back to a section that is already in the history cuts the history there,
// so "back" never walks in circles between two sections.
export function go(at, screen, params = {}) {
  const next = { screen, params }, cur = { screen: at.screen, params: at.params || {} };
  if (same(cur, next)) return { ...next, hist: at.hist };
  if (screen === 'bosh') return { ...next, hist: [] };
  const i = at.hist.findIndex((h) => (isTab(screen) ? h.screen === screen : same(h, next)));
  if (i >= 0) return { ...next, hist: at.hist.slice(0, i) };
  return { ...next, hist: at.hist.concat(cur).slice(-20) };
}

// One step back; null means there is nowhere left to go and the app may close.
export function back(at) {
  if (at.hist.length) { const p = at.hist[at.hist.length - 1]; return { screen: p.screen, params: p.params || {}, hist: at.hist.slice(0, -1) }; }
  if (at.screen === 'bosh' || INTRO.includes(at.screen)) return null;
  return { screen: 'bosh', params: {}, hist: [] };
}

// What the finger uncovers: dir 1 = swipe to the left (next), -1 = swipe to the right (previous).
export function neighbor(at, dir) {
  const i = TABS.indexOf(at.screen);
  if (i >= 0) return TABS[i + dir] ? { screen: TABS[i + dir], params: {}, how: 'slide' } : null;
  if (dir === 1) return null;
  const b = back(at);
  return b ? { screen: b.screen, params: b.params, how: 'back' } : null;
}

// The shop is only for registered customers (ADR-008); the server refuses the rest as well (api/v1.js).
// Before that: the welcome page, the form, the map for its address, and the texts one agrees to.
const FREE = [...INTRO, 'malumot', 'manzil', 'xarita', 'maxfiy', 'oferta'];
export const locked = (user, admin = false) => !admin && !(user && user.registered);
export const allowed = (screen, user, admin) => !locked(user, admin) || FREE.includes(screen);
