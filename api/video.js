import { tg, BOT_TOKEN } from '../lib/tg.js';
import { getSettings, hasDb } from '../lib/db.js';

// Today's video, straight from Telegram. Phones ask for a video in pieces (Range); each answer is at most
// 3 MB, which also keeps it under Vercel's response limit. Only the video the butcher put up is served.
const PART = 3 * 1024 * 1024, MAX = 20 * 1024 * 1024;
let kept = { id: '', buf: null };

async function load(id) {
  const s = await getSettings();
  if (!s.todayPost || s.todayPost.video !== id) return null; // also when it was taken down a minute ago
  if (kept.id === id) return kept.buf;
  const f = await tg('getFile', { file_id: id });
  if (!/^(videos|video_notes|animations|documents)\/[\w.-]+\.(mp4|mov|m4v)$/i.test(String(f.file_path || '')) || Number(f.file_size) > MAX) return null;
  const r = await fetch(`https://api.telegram.org/file/bot${BOT_TOKEN}/${f.file_path}`);
  if (!r.ok) return null;
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length > MAX) return null;
  kept = { id, buf }; return buf;
}
export default async function handler(req, res) {
  const id = String((req.query && req.query.id) || '');
  if (!hasDb || !/^[A-Za-z0-9_-]{20,200}$/.test(id)) return res.status(400).end();
  try {
    const buf = await load(id); if (!buf) return res.status(404).end();
    res.setHeader('content-type', 'video/mp4'); res.setHeader('x-content-type-options', 'nosniff'); res.setHeader('content-security-policy', "default-src 'none'; sandbox");
    res.setHeader('accept-ranges', 'bytes'); res.setHeader('cache-control', 'public, max-age=86400');
    const m = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range || '')), n = buf.length;
    if (!m || (!m[1] && !m[2])) {
      if (n <= PART) { res.setHeader('content-length', n); return res.status(200).send(buf); }
      res.status(200); for (let i = 0; i < n; i += 256 * 1024) res.write(buf.subarray(i, i + 256 * 1024));
      return res.end();
    }
    const from = m[1] ? Number(m[1]) : Math.max(0, n - Number(m[2])), to = Math.min(n - 1, m[1] && m[2] ? Number(m[2]) : n - 1, from + PART - 1);
    if (from >= n || to < from) { res.setHeader('content-range', `bytes */${n}`); return res.status(416).end(); }
    res.setHeader('content-range', `bytes ${from}-${to}/${n}`); res.setHeader('content-length', to - from + 1);
    return res.status(206).send(buf.subarray(from, to + 1));
  } catch (e) { return res.status(404).end(); }
}
