// Hayit: neighbours book shares of one bull. The number of free shares is kept in one settings row
// and changed with a single conditional UPDATE, so two people can never take the last share at once.
import { sql, getSettings } from './db.js';
import { notifyAdminsText, fmt } from './notify.js';
import { UserError, cleanPhone } from './orders.js';
import { esc } from './esc.js';
import { must } from './guard.js';

const key = (id) => `share_taken:${id}`;

async function taken(id) {
  const r = await sql`SELECT value FROM qv_settings WHERE key = ${key(id)}`;
  return r[0] ? Number(r[0].value) || 0 : 0;
}

async function take(id, n, max) {
  await sql`INSERT INTO qv_settings (key, value) VALUES (${key(id)}, '0'::jsonb) ON CONFLICT (key) DO NOTHING`;
  const r = await sql`UPDATE qv_settings SET value = to_jsonb((value #>> '{}')::int + ${n}::int)
    WHERE key = ${key(id)} AND (value #>> '{}')::int + ${n}::int <= ${max}::int AND (value #>> '{}')::int + ${n}::int >= 0 RETURNING value`;
  return r.length > 0;
}

export async function shareState(userId) {
  const s = (await getSettings()).share;
  if (!s.enabled) return { enabled: false };
  const used = await taken(s.id);
  const mine = userId ? await sql`SELECT id, count, amount, paid, status, created_at FROM qv_shares WHERE event = ${s.id} AND user_id = ${userId} AND status = 'active' ORDER BY id` : [];
  return { enabled: true, id: s.id, title_uz: s.title_uz, title_ru: s.title_ru, note_uz: s.note_uz, note_ru: s.note_ru, date: s.date,
    price: Number(s.price), shares: Number(s.shares), left: Math.max(0, Number(s.shares) - used), mine };
}

export async function bookShare(user, b) {
  const s = (await getSettings()).share;
  if (!s.enabled) throw new UserError('closed', 'Hissaga yozilish hozir yopiq');
  const n = Math.round(Number(b.count));
  if (!(n >= 1 && n <= 3)) throw new UserError('count', '1 dan 3 tagacha hissa olish mumkin');
  const phone = cleanPhone(b.phone || user.phone);
  if (!phone) throw new UserError('phone', 'Telefon raqamingizni to‘g‘ri kiriting');
  await must(`share:${user.id}`, 1, 3); // two taps at once could pass the check below together
  const [{ c }] = await sql`SELECT COALESCE(sum(count), 0)::int AS c FROM qv_shares WHERE event = ${s.id} AND user_id = ${user.id} AND status = 'active'`;
  if (c + n > 3) throw new UserError('count', 'Bir kishiga ko‘pi bilan 3 ta hissa');
  if (!(await take(s.id, n, Number(s.shares)))) throw new UserError('full', 'Bo‘sh hissa qolmadi');
  let row;
  try {
    row = (await sql`INSERT INTO qv_shares (event, user_id, name, phone, count, amount) VALUES (${s.id}, ${user.id}, ${user.name || ''}, ${phone}, ${n}, ${n * Number(s.price)}) RETURNING *`)[0];
  } catch (e) { await take(s.id, -n, Number(s.shares)); throw e; }
  await notifyAdminsText(`🐂 Yangi hissa: ${esc(user.name || '')} · ${esc(phone)} · ${n} ta${Number(s.price) ? ` · ${fmt(n * Number(s.price))} so‘m` : ''}`);
  return shareState(user.id);
}

// Customers may cancel only unpaid bookings; the butcher may cancel any (and is reminded to refund).
export async function cancelShare(id, userId = null) {
  const s = (await getSettings()).share;
  const r = userId != null
    ? await sql`UPDATE qv_shares SET status = 'cancelled' WHERE id = ${Number(id)} AND user_id = ${userId} AND status = 'active' AND NOT paid RETURNING *`
    : await sql`UPDATE qv_shares SET status = 'cancelled' WHERE id = ${Number(id)} AND status = 'active' RETURNING *`;
  if (!r.length) throw new UserError('closed', userId != null ? 'To‘langan hissani bekor qilish uchun qassobga yozing' : 'Bron topilmadi');
  const x = r[0];
  await take(x.event, -Number(x.count), Number(s.shares) + 1000);
  if (x.paid) await notifyAdminsText(`💰 Hissa #${x.id} bekor qilindi, ${fmt(x.amount)} so‘m to‘langan edi — Click/Payme kabineti orqali qaytaring.`);
  else if (userId != null) await notifyAdminsText(`❌ Hissa #${x.id} (${esc(x.name)}, ${x.count} ta) mijoz tomonidan bekor qilindi`);
  return userId != null ? shareState(userId) : adminShares();
}

export async function adminShares() {
  const s = (await getSettings()).share;
  const list = await sql`SELECT * FROM qv_shares WHERE event = ${s.id} AND status = 'active' ORDER BY id`;
  return { id: s.id, taken: await taken(s.id), shares: Number(s.shares), list: list.map((x) => ({ ...x, user_id: Number(x.user_id) })) };
}
