import { tg, BOT_TOKEN } from '../lib/tg.js';

// Streams a Telegram photo by file_id without exposing the bot token to the browser.
export default async function handler(req, res) {
  const id = String((req.query && req.query.id) || '');
  if (!/^[A-Za-z0-9_-]{20,200}$/.test(id)) return res.status(400).end();
  try {
    const f = await tg('getFile', { file_id: id });
    const r = await fetch(`https://api.telegram.org/file/bot${BOT_TOKEN}/${f.file_path}`);
    if (!r.ok) return res.status(404).end();
    const buf = Buffer.from(await r.arrayBuffer());
    res.setHeader('content-type', r.headers.get('content-type') || 'image/jpeg');
    res.setHeader('cache-control', 'public, max-age=31536000, immutable');
    return res.status(200).send(buf);
  } catch (e) {
    return res.status(404).end();
  }
}
