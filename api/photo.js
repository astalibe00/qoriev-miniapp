import { tg, BOT_TOKEN } from '../lib/tg.js';

// Streams a Telegram photo by file_id without exposing the bot token to the browser.
export default async function handler(req, res) {
  const id = String((req.query && req.query.id) || '');
  if (!/^[A-Za-z0-9_-]{20,200}$/.test(id)) return res.status(400).end();
  try {
    const f = await tg('getFile', { file_id: id });
    // only pictures: a document file_id must never be served as a page from our domain
    if (!/^(?:photos|thumbnails|video_thumbnails)\/[\w.-]+\.(jpe?g|png|webp)$/i.test(String(f.file_path || '')) || Number(f.file_size) > 8 * 1024 * 1024) return res.status(404).end();
    const r = await fetch(`https://api.telegram.org/file/bot${BOT_TOKEN}/${f.file_path}`);
    if (!r.ok) return res.status(404).end();
    const buf = Buffer.from(await r.arrayBuffer());
    const ext = f.file_path.split('.').pop().toLowerCase();
    res.setHeader('content-type', ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg');
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('content-security-policy', "default-src 'none'; sandbox");
    res.setHeader('cache-control', 'public, max-age=31536000, immutable');
    return res.status(200).send(buf);
  } catch (e) {
    return res.status(404).end();
  }
}
