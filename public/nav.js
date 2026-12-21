// Where "back" goes. Pure functions, no DOM: tested in test/nav.test.js.
// A place is { screen, params }; `hist` is the list of places the customer came through, oldest first.
export const TABS = ['bosh', 'katalog', 'savat', 'buyurtmalar', 'profil'];
export const INTRO = ['ob1', 'ob2', 'ob3', 'ob4', 'kirish'];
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
  if (INTRO.includes(cur.screen) && !INTRO.includes(screen) && isTab(screen)) return { ...next, hist: [] };
  return { ...next, hist: at.hist.concat(cur).slice(-20) };
}

// One step back; null means there is nowhere left to go and the app may close.
export function back(at) {
  if (at.hist.length) { const p = at.hist[at.hist.length - 1]; return { screen: p.screen, params: p.params || {}, hist: at.hist.slice(0, -1) }; }
  if (['bosh', 'splash'].includes(at.screen) || INTRO.includes(at.screen)) return null;
  return { screen: 'bosh', params: {}, hist: [] };
}

// What the finger uncovers: dir 1 = swipe to the left (next), -1 = swipe to the right (previous).
export function neighbor(at, dir) {
  for (const row of [TABS, INTRO]) {
    const i = row.indexOf(at.screen);
    if (i < 0) continue;
    const s = row[i + dir];
    return s ? { screen: s, params: {}, how: 'slide' } : null;
  }
  if (dir === 1) return null;
  const b = back(at);
  return b ? { screen: b.screen, params: b.params, how: 'back' } : null;
}

// Introduction is only for people the shop does not know yet.
export function needsIntro(user, orders = [], seen = false) {
  return !!user && !user.registered && !user.phone && !orders.length && !seen;
}
