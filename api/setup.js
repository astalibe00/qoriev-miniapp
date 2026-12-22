import { allow, visitor } from '../lib/guard.js';
import { ensureDb, hasDb, dbKind, dbErrorText } from '../lib/db.js';
import { tg, appUrl, webhookSecret, safeEqual, BOT_TOKEN, ADMIN_IDS, PAY_TOKEN } from '../lib/tg.js';

// GET: only whether the shop is ready (anybody can open it); the details come with the right token. POST {token}: connects the bot to this deployment.
export default async function handler(req, res) {
  res.setHeader('cache-control', 'no-store');
  const status = { botToken: !!BOT_TOKEN, database: hasDb, dbKind, admins: ADMIN_IDS.length, payments: !!PAY_TOKEN, cronSecret: !!process.env.CRON_SECRET, url: appUrl(req) };
  if (req.method === 'GET') {
    if (hasDb) { try { await ensureDb(); status.dbOk = true; } catch (e) { status.dbOk = false; status.dbError = dbErrorText(e) || 'Bazaga ulanib bo‘lmadi. Batafsil: Vercel → Logs'; console.error('setup', e.message); } }
    return res.status(200).json({ botToken: status.botToken, database: status.database, dbOk: status.dbOk, dbError: status.dbError, admins: status.admins > 0 });
  }
  if (req.method !== 'POST') return res.status(405).end();
  const token = String((req.body && req.body.token) || '').trim();
  if (!BOT_TOKEN) return res.status(400).json({ ...status, error: 'Vercel’da BOT_TOKEN o‘zgaruvchisi yo‘q. Qo‘shing va Redeploy qiling.' });
  if (hasDb) { try { await ensureDb(); if (!(await allow('setup:' + visitor(req), 10, 3600))) return res.status(429).json({ error: 'Juda ko‘p urinish. Bir soatdan keyin qayta urinib ko‘ring.' }); } catch (e) { /* the database may be what is being set up */ } }
  if (!token || !safeEqual(token, BOT_TOKEN)) return res.status(403).json({ error: 'Token mos kelmadi. BotFather bergan tokenni kiriting.' });
  const steps = [];
  try {
    if (hasDb) { await ensureDb(); steps.push('Ma’lumotlar bazasi tayyor'); } else steps.push('⚠️ Ma’lumotlar bazasi ulanmagan');
    const base = status.url;
    const me = await tg('getMe');
    await tg('setWebhook', { url: base + '/api/bot', secret_token: webhookSecret(), allowed_updates: ['message', 'callback_query', 'pre_checkout_query', 'my_chat_member'], drop_pending_updates: true });
    steps.push('Webhook ulandi: ' + base + '/api/bot');
    await tg('setChatMenuButton', { menu_button: { type: 'web_app', text: 'Buyurtma', web_app: { url: base } } });
    steps.push('Menyu tugmasi «Buyurtma» qo‘yildi');
    const cmds = [{ command: 'start', description: 'Do‘konni ochish' }, { command: 'royxat', description: 'Raqam, ism va manzilni o‘zgartirish' }, { command: 'help', description: 'Qanday buyurtma berish' }, { command: 'id', description: 'Telegram ID’ni bilish' }];
    await tg('setMyCommands', { commands: cmds });
    await tg('setMyCommands', { commands: [{ command: 'start', description: 'Открыть магазин' }, { command: 'royxat', description: 'Изменить номер, имя и адрес' }, { command: 'help', description: 'Как заказать' }, { command: 'id', description: 'Узнать свой ID' }], language_code: 'ru' });
    for (const id of ADMIN_IDS) {
      await tg('setMyCommands', { commands: cmds.concat([{ command: 'admin', description: 'Qassob paneli' }, { command: 'orders', description: 'Faol buyurtmalar' }]), scope: { type: 'chat', chat_id: id } }).catch(() => {});
      // the butcher's own chat gets a separate menu button that opens the panel, not the shop
      await tg('setChatMenuButton', { chat_id: id, menu_button: { type: 'web_app', text: 'Qassob paneli', web_app: { url: base + '/admin.html' } } }).catch(() => {});
    }
    if (ADMIN_IDS.length) steps.push('Qassob chatida menyu tugmasi «Qassob paneli» qo‘yildi');
    await tg('setMyDescription', { description: 'Bozordan mol go‘shti: savdolashing, kestiring, uyingizga yetkazamiz.' }).catch(() => {});
    steps.push('Buyruqlar qo‘yildi');
    return res.status(200).json({ ...status, ok: true, bot: me.username, steps });
  } catch (e) {
    return res.status(500).json({ ...status, error: e.message, steps });
  }
}
