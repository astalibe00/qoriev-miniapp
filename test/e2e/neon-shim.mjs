// Same calling style as @neondatabase/serverless (tagged template), backed by PGlite in memory.
import { PGlite } from '@electric-sql/pglite';
let db;
export function neon() {
  db = db || new PGlite();
  return async (strings, ...vals) => {
    let text = strings[0];
    vals.forEach((v, i) => { text += '$' + (i + 1) + strings[i + 1]; });
    const r = await db.query(text, vals.map((v) => (v === undefined ? null : v)), { parsers: { 20: (x) => x, 1700: (x) => x } });
    return r.rows;
  };
}
