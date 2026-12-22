import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Two entries with one name: the second silently replaces the first. That once turned
// "remove this meat from the cart" into "erase my account", so names are checked here.
const dupes = (file, name) => {
  const s = fs.readFileSync(new URL('../public/' + file, import.meta.url), 'utf8'), from = s.search(new RegExp(`const ${name} = \\{\\r?\\n`));
  assert.ok(from >= 0, `${name} is in ${file}`);
  const keys = [...s.slice(from, s.indexOf('\n};', from)).matchAll(/^  (\w+)(?:\(|: )/gm)].map((m) => m[1]);
  assert.ok(keys.length > 3, `${name} has entries`);
  return keys.filter((k, i) => keys.indexOf(k) !== i);
};
for (const [file, name] of [['screens.js', 'SCREENS'], ['screens.js', 'SHEETS'], ['screens.js', 'WINS'], ['app.js', 'A'], ['admin.js', 'PAGES']]) {
  test(`${file}: every name in ${name} is used once`, () => assert.deepEqual(dupes(file, name), []));
}
