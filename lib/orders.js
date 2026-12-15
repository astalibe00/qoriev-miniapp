import { sql, ensureDb, getSettings, getProducts, getUser, orderOut } from './db.js';
import { price, finalAfterWeighing, needsConfirmation, isOpen, nextOpening, localNow } from './logic.js';
import { notifyAdmins, notifyClient, notifyAdminsText, fmt } from './notify.js';

export class UserError extends Error {
  constructor(code, message) { super(message || code); this.code = code; }
}

const ERR = {
  empty: 'Savat bo‘sh',
  out_of_stock: 'Savatdagi mahsulot tugagan',
  no_location: 'Yetkazish uchun manzilni xaritada belgilang',
  too_far: 'Bu manzilga yetkazib bera olmaymiz, olib ketishni tanlang',
  delivery_off: 'Hozir yetkazib berish o‘chirilgan',
  min_order: 'Yetkazish uchun eng kam summa yetmayapti'
};

export async function quote(user, body) {
  const [settings, products] = await Promise.all([getSettings(), getProducts()]);
  const coords = body.address && body.address.lat != null ? { lat: Number(body.address.lat), lng: Number(body.address.lng) } : null;
  const q = price({ items: body.items, products, settings, mode: body.mode === 'olib' ? 'olib' : 'yetkazish', coords, offer: body.offer, bonusBalance: user ? user.bonus : 0, useBonus: !!body.useBonus });
  return { ...q, open: isOpen(settings), next: nextOpening(settings), messages: q.errors.map((e) => ERR[e] || e) };
}

export async function createOrder(user, body) {
  await ensureDb();
  const settings = await getSettings();
  const q = await quote(user, body);
  // An offer below the floor is never silently accepted: the client must re-send with the counter price.
  if (q.bargain && q.bargain.status === 'counter') throw new UserError('counter', `Qassob ${fmt(q.bargain.counter)} so‘mdan pastga tushmaydi`);
  if (q.errors.length) throw new UserError(q.errors[0], q.messages[0]);
  const phone = String(body.phone || user.phone || '').trim().slice(0, 32);
  if (!phone) throw new UserError('phone', 'Telefon raqamingizni kiriting');

  let scheduled = null;
  const today = localNow().ymd;
  if (body.date && /^\d{4}-\d{2}-\d{2}$/.test(body.date) && body.date > today) scheduled = body.date;
  if (!scheduled && !q.open) scheduled = q.next ? q.next.ymd : null;

  const items = q.lines.map(({ out, ...l }) => l);
  const addr = body.mode === 'olib' ? null : {
    text: String((body.address && body.address.text) || '').slice(0, 200),
    note: String((body.address && body.address.note) || '').slice(0, 200),
    lat: q.delivery && body.address ? Number(body.address.lat) : null,
    lng: q.delivery && body.address ? Number(body.address.lng) : null,
    km: q.delivery ? q.delivery.km : null
  };
  const rows = await sql`INSERT INTO qv_orders (user_id, items, mode, address, slot, scheduled, pay, raw, base, goods, extras, fee, bonus_used, bonus_bone, evening, offer, total,
      tolerance, comment, phone, name, times, group_code)
    VALUES (${user.id}, ${JSON.stringify(items)}::jsonb, ${body.mode === 'olib' ? 'olib' : 'yetkazish'}, ${addr ? JSON.stringify(addr) : null}::jsonb,
      ${String(body.slot || '').slice(0, 60)}, ${scheduled}, ${body.pay === 'karta' ? 'karta' : 'naqd'}, ${q.raw}, ${q.base}, ${q.goods}, ${q.extras}, ${q.fee},
      ${q.bonusUsed}, ${q.bonusBoneKg}, ${q.eveningPercent}, ${q.bargain && q.bargain.status === 'accepted' ? q.bargain.offer : null}, ${q.total},
      ${body.tolerance !== false}, ${String(body.comment || '').slice(0, 300)}, ${phone}, ${user.name || ''}, ${JSON.stringify({ '0': Date.now() })}::jsonb, ${body.groupCode || null})
    RETURNING *`;
  if (q.bonusUsed) await sql`UPDATE qv_users SET bonus = GREATEST(0, bonus - ${q.bonusUsed}) WHERE id = ${user.id}`;
  if (phone && phone !== user.phone) await sql`UPDATE qv_users SET phone = ${phone} WHERE id = ${user.id}`;
  const order = orderOut(rows[0]);
  await notifyAdmins(order, body.appUrl);
  return order;
}

async function loadOrder(id) {
  await ensureDb();
  const rows = await sql`SELECT * FROM qv_orders WHERE id = ${Number(id)}`;
  if (!rows[0]) throw new UserError('not_found', 'Buyurtma topilmadi');
  return orderOut(rows[0]);
}

async function saveTimes(o, stage) {
  const times = Object.assign({}, o.times || {}, { [stage]: Date.now() });
  return times;
}

export async function setStage(id, stage, appUrl) {
  const o = await loadOrder(id);
  if (o.status !== 'active') throw new UserError('closed', 'Buyurtma yopilgan');
  if (stage <= o.stage) return o;
  if (stage >= 3 && o.stage < 2) throw new UserError('weigh_first', 'Avval go‘shtni torting');
  if (stage >= 3 && o.confirm_needed) throw new UserError('wait_confirm', 'Mijoz yangi summani hali tasdiqlamadi');
  const times = await saveTimes(o, stage);
  const status = stage >= 4 ? 'done' : 'active';
  const rows = await sql`UPDATE qv_orders SET stage = ${stage}, status = ${status}, times = ${JSON.stringify(times)}::jsonb WHERE id = ${o.id} RETURNING *`;
  const n = orderOut(rows[0]);
  if (status === 'done') await onDone(n);
  const user = await getUser(n.user_id);
  await notifyClient(n, user, appUrl);
  return n;
}

export async function weigh(id, actualKgs, photo, appUrl) {
  const o = await loadOrder(id);
  if (o.status !== 'active') throw new UserError('closed', 'Buyurtma yopilgan');
  if (o.stage > 2) throw new UserError('late', 'Buyurtma allaqachon yo‘lda');
  const settings = await getSettings();
  const f = finalAfterWeighing(o, actualKgs);
  const confirm = needsConfirmation(o, f.deviationPercent, settings) && f.deviationPercent > 0.5;
  const times = await saveTimes(o, 2);
  if (!o.times || !o.times['1']) times['1'] = Date.now();
  const rows = await sql`UPDATE qv_orders SET items = ${JSON.stringify(f.lines)}::jsonb, final_goods = ${f.goods}, final_total = ${f.total}, deviation = ${f.deviationPercent},
      confirm_needed = ${confirm}, stage = 2, photo = COALESCE(${photo || null}, photo), times = ${JSON.stringify(times)}::jsonb WHERE id = ${o.id} RETURNING *`;
  const n = orderOut(rows[0]);
  const user = await getUser(n.user_id);
  await notifyClient(n, user, appUrl);
  return n;
}

// weigh from a single total (bot caption "#1001 2.15"): spread it over items by their ordered share
export function splitTotal(o, totalKg) {
  const ordered = o.items.reduce((a, l) => a + Number(l.kg), 0) || 1;
  return o.items.map((l) => Math.round((Number(l.kg) / ordered) * totalKg * 1000) / 1000);
}

export async function confirmWeight(user, id, accept, appUrl) {
  const o = await loadOrder(id);
  if (o.user_id !== user.id) throw new UserError('forbidden', 'Bu sizning buyurtmangiz emas');
  if (!o.confirm_needed) return o;
  if (!accept) return cancel(o.id, 'Mijoz yangi summaga rozi bo‘lmadi', appUrl, true);
  const rows = await sql`UPDATE qv_orders SET confirm_needed = false WHERE id = ${o.id} RETURNING *`;
  const n = orderOut(rows[0]);
  await notifyAdminsText(`✅ #${n.id}: mijoz yangi summani tasdiqladi — ${fmt(n.final_total)} so‘m`);
  return n;
}

export async function cancel(id, reason, appUrl, byClient = false) {
  const o = await loadOrder(id);
  if (o.status !== 'active') return o;
  const rows = await sql`UPDATE qv_orders SET status = 'cancelled', cancel_reason = ${String(reason || '').slice(0, 200)} WHERE id = ${o.id} RETURNING *`;
  if (o.bonus_used) await sql`UPDATE qv_users SET bonus = bonus + ${o.bonus_used} WHERE id = ${o.user_id}`;
  const n = orderOut(rows[0]);
  if (byClient) await notifyAdminsText(`❌ #${n.id} mijoz tomonidan bekor qilindi${reason ? ': ' + reason : ''}`);
  else await notifyClient(n, await getUser(n.user_id), appUrl);
  return n;
}

export async function clientCancel(user, id, appUrl) {
  const o = await loadOrder(id);
  if (o.user_id !== user.id) throw new UserError('forbidden', 'Bu sizning buyurtmangiz emas');
  if (o.stage >= 2) throw new UserError('weighed', 'Go‘sht tortilgach bekor qilib bo‘lmaydi, qassobga yozing');
  return cancel(o.id, '', appUrl, true);
}

// referral reward on the first finished order of an invited customer
async function onDone(o) {
  const settings = await getSettings();
  const ref = settings.referral || {};
  if (!ref.enabled || !(Number(ref.bonus) > 0)) return;
  const u = await getUser(o.user_id);
  if (!u || !u.ref_by || u.ref_paid) return;
  await sql`UPDATE qv_users SET ref_paid = true, bonus = bonus + ${Number(ref.bonus)} WHERE id = ${u.id}`;
  await sql`UPDATE qv_users SET bonus = bonus + ${Number(ref.bonus)} WHERE id = ${u.ref_by}`;
}

export async function userOrders(userId) {
  await ensureDb();
  const rows = await sql`SELECT * FROM qv_orders WHERE user_id = ${userId} ORDER BY id DESC LIMIT 20`;
  return rows.map(orderOut);
}
