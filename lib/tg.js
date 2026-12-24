import crypto from 'node:crypto';

export const BOT_TOKEN = process.env.BOT_TOKEN || '';
export const ADMIN_IDS = String(process.env.ADMIN_IDS || '').split(/[,\s]+/).map((s) => Number(s)).filter(Boolean);
export const PAY_TOKEN = process.env.PAYMENT_PROVIDER_TOKEN || '';

export const isAdmin = (id) => ADMIN_IDS.includes(Number(id));

export function appUrl(req) {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, '');
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return 'https://' + process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const host = req && req.headers && (req.headers['x-forwarded-host'] || req.headers.host);
  return host ? 'https://' + host : '';
}

// A stable secret derived from the bot token, so the user only has to set BOT_TOKEN.
export function webhookSecret() {
  return crypto.createHash('sha256').update('qoriev-webhook:' + BOT_TOKEN).digest('hex').slice(0, 48);
}

export function safeEqual(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

// https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
export function verifyInitData(initData, maxAgeSec = 24 * 3600) {
  if (!initData || !BOT_TOKEN) return null;
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) return null;
  params.delete('hash');
  const check = [...params.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([k, v]) => k + '=' + v).join('\n');
  const secret = crypto.createHmac('sha256', 'WebAppData').update(BOT_TOKEN).digest();
  const calc = crypto.createHmac('sha256', secret).update(check).digest('hex');
  if (!safeEqual(calc, hash)) return null;
  const authDate = Number(params.get('auth_date'));
  const age = Date.now() / 1000 - authDate;
  if (!authDate || age > maxAgeSec || age < -300) return null;
  try {
    const user = JSON.parse(params.get('user') || 'null');
    if (!user || !user.id) return null;
    return { user, startParam: params.get('start_param') || '' };
  } catch (e) {
    return null;
  }
}

export async function tg(method, payload = {}, again = true) {
  if (!BOT_TOKEN) throw new Error('BOT_TOKEN o‘rnatilmagan');
  // A call that hangs would hold the whole function. It is not repeated: the message may have gone out already.
  const r = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(15000)
  });
  const j = await r.json().catch(() => ({ ok: false, description: 'bad json' }));
  // "Too Many Requests": this one was surely not delivered, so wait as long as Telegram asks and send it once more
  const wait = j.ok ? 0 : Number(j.parameters && j.parameters.retry_after) || 0;
  if (again && wait > 0 && wait <= 10) { await new Promise((ok) => setTimeout(ok, wait * 1000 + 100)); return tg(method, payload, false); }
  if (!j.ok) { const e = new Error(`Telegram ${method}: ${j.description}`); e.tg = j; throw e; }
  return j.result;
}

// Never throws: notifications must not break an order.
export async function tgSafe(method, payload) {
  try { return await tg(method, payload); } catch (e) { console.error(e.message); return null; }
}

let me = null;
export async function getMe() {
  if (me) return me;
  const r = await Promise.race([tg('getMe'), new Promise((_, rej) => setTimeout(() => rej(new Error('getMe timeout')), 3000))]);
  me = r;
  return me;
}

// Photos are stored in Telegram itself: we send the picture to the first admin's chat silently and keep its file_id.
export async function uploadPhoto(dataUrl, caption = '') {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(String(dataUrl || ''));
  if (!m) throw new Error('Rasm formati noto‘g‘ri');
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > 6 * 1024 * 1024) throw new Error('Rasm juda katta');
  const chat = ADMIN_IDS[0];
  if (!chat) throw new Error('ADMIN_IDS o‘rnatilmagan');
  const fd = new FormData();
  fd.append('chat_id', String(chat));
  fd.append('disable_notification', 'true');
  if (caption) fd.append('caption', caption.slice(0, 1000));
  fd.append('photo', new Blob([buf], { type: m[1] }), 'photo.jpg');
  const r = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendPhoto`, { method: 'POST', body: fd });
  const j = await r.json();
  if (!j.ok) throw new Error('Rasm yuklanmadi: ' + j.description);
  const sizes = j.result.photo || [];
  return { fileId: sizes[sizes.length - 1].file_id, messageId: j.result.message_id };
}

export const webAppButton = (text, url) => ({ text, web_app: { url } });

// Sends a file (e.g. the weekly backup) to one chat.
export async function sendDocument(chatId, filename, buf, caption = '', type = 'application/gzip') {
  const fd = new FormData();
  fd.append('chat_id', String(chatId));
  if (caption) fd.append('caption', caption.slice(0, 1000));
  fd.append('document', new Blob([buf], { type }), filename);
  const r = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendDocument`, { method: 'POST', body: fd });
  const j = await r.json();
  if (!j.ok) throw new Error('Fayl yuborilmadi: ' + j.description);
  return true;
}
