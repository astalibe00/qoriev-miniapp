// Test server: runs the Vercel functions locally with a fake Telegram API (every call is logged at /__tglog).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const PORT = Number(process.env.PORT || 3999);
process.env.BOT_TOKEN = '123456:TEST_TOKEN_abcdefghijklmnopqrstuv';
process.env.ADMIN_IDS = '1000';
// E2E_DATABASE_URL runs the same checks through the real Postgres driver (e.g. a local test database)
process.env.DATABASE_URL = process.env.E2E_DATABASE_URL || 'postgres://u:p@ep-test.neon.tech/db';
process.env.PAYMENT_PROVIDER_TOKEN = 'test-pay';
process.env.QV_ANY_HOUR = '1'; process.env.QV_NO_AUTO_JOBS = '1'; // the tests run the hourly jobs themselves
process.env.APP_URL = `http://localhost:${PORT}`;
globalThis.TGLOG = [];
const realFetch = globalThis.fetch;
let fileCounter = 0, messageCounter = 5000, busy = 0; // busy: how many calls are answered "too many requests"
globalThis.fetch = async (url, opts = {}) => {
  const u = String(url);
  if (u.includes('api.telegram.org/file/') && u.endsWith('.mp4')) return new Response(process.env.TEST_VIDEO ? fs.readFileSync(process.env.TEST_VIDEO) : Buffer.alloc(5 * 1024 * 1024, 7));
  if (u.includes('api.telegram.org/file/')) return new Response(fs.readFileSync(path.join(APP, 'public', 'logo.png')), { headers: { 'content-type': 'image/png' } });
  if (u.includes('api.telegram.org')) {
    const method = u.split('/').pop();
    let body = {};
    if (opts.body && typeof opts.body === 'string') body = JSON.parse(opts.body);
    else if (opts.body instanceof FormData) { body = Object.fromEntries([...opts.body.entries()].filter(([k]) => k !== 'photo' && k !== 'document')); body._photo = opts.body.has('photo'); body._document = opts.body.has('document') ? opts.body.get('document').name : undefined; }
    if (busy > 0) { busy--; return new Response(JSON.stringify({ ok: false, error_code: 429, description: 'Too Many Requests: retry after 1', parameters: { retry_after: 1 } }), { status: 429 }); }
    TGLOG.push({ method, body });
    const R = {
      sendMessage: { message_id: ++messageCounter }, copyMessage: { message_id: ++messageCounter },
      getMe: { id: 1, username: 'qoriev_test_bot' },
      sendPhoto: { message_id: 1, photo: [{ file_id: 'AgACAgIAAxkBAAIBZmF' + 'k'.repeat(20) + (++fileCounter) }] },
      getFile: /^BAAC/.test(body.file_id || '') ? { file_path: 'videos/file_1.mp4', file_size: 5000000 } : { file_path: 'photos/x.jpg' },
      createInvoiceLink: 'https://t.me/$invoice-test'
    };
    TGLOG[TGLOG.length - 1].result = R[method];
    return new Response(JSON.stringify({ ok: true, result: R[method] ?? true }), { headers: { 'content-type': 'application/json' } });
  }
  return realFetch(url, opts);
};
const handlers = {};
for (const n of ['v1', 'bot', 'setup', 'photo', 'cron', 'video']) handlers[n] = (await import(pathToFileURL(path.join(APP, 'api', n + '.js')).href)).default;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/__tglog') { res.setHeader('content-type', 'application/json'); return res.end(JSON.stringify(TGLOG)); }
  // test-only: run one SQL statement (used to move timestamps back for the stale-order check)
  if (url.pathname === '/__sql') {
    const chunks = []; for await (const c of req) chunks.push(c);
    const { q } = JSON.parse(Buffer.concat(chunks).toString() || '{}');
    const { sql } = await import(pathToFileURL(path.join(APP, 'lib', 'db.js')).href);
    const rows = await sql(Object.assign([q], { raw: [q] })); // a real template-strings object, as postgres.js requires
    res.setHeader('content-type', 'application/json'); return res.end(JSON.stringify(rows));
  }
  if (url.pathname === '/__busy') { busy = Number(url.searchParams.get('n')); return res.end('ok'); }
  // test-only: the hourly jobs at a chosen minute of the day
  if (url.pathname === '/__jobs') {
    const { runJobs } = await import(pathToFileURL(path.join(APP, 'lib', 'jobs.js')).href), { localNow } = await import(pathToFileURL(path.join(APP, 'lib', 'logic.js')).href);
    res.setHeader('content-type', 'application/json'); return res.end(JSON.stringify(await runJobs(process.env.APP_URL, { ...localNow(), minutes: Number(url.searchParams.get('min')) })));
  }
  if (url.pathname.startsWith('/api/')) {
    const name = url.pathname.slice(5);
    const chunks = []; for await (const c of req) chunks.push(c);
    const raw = Buffer.concat(chunks).toString();
    req.body = raw ? (() => { try { return JSON.parse(raw); } catch (e) { return raw; } })() : {};
    req.query = Object.fromEntries(url.searchParams);
    res.status = (c) => { res.statusCode = c; return res; };
    res.json = (o) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(o)); return res; };
    res.send = (b) => { res.end(b); return res; };
    const h = handlers[name];
    if (!h) { res.statusCode = 404; return res.end('no'); }
    try { await h(req, res); } catch (e) { console.error(e); res.statusCode = 500; res.end(String(e)); }
    return;
  }
  let f = path.join(APP, 'public', url.pathname === '/' ? 'index.html' : url.pathname);
  if (!fs.existsSync(f)) { res.statusCode = 404; return res.end('404'); }
  // same headers as production (vercel.json), so CSP problems show up in tests
  try { for (const h of JSON.parse(fs.readFileSync(path.join(APP, 'vercel.json'), 'utf8')).headers || []) if (new RegExp('^' + h.source.replace(/\(\.\*\)/g, '.*') + '$').test(url.pathname)) for (const x of h.headers) res.setHeader(x.key, x.value); } catch (e) {}
  res.setHeader('content-type', types[path.extname(f)] || 'application/octet-stream');
  res.end(fs.readFileSync(f));
}).listen(PORT, () => console.log('listening ' + PORT));
