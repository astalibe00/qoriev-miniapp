import { sql, ensureDb, getSettings, getProducts, getUser, orderOut } from './db.js';
import { price, finalAfterWeighing, needsConfirmation, isOpen, nextOpening, localNow } from './logic.js';
import { notifyAdmins, notifyClient, notifyAdminsText, fmt } from './notify.js';

const esc = (s) => String(s == null ? '' : s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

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

// Limits that stop one account from flooding the butcher's chat or hoarding stock.
const LIMITS = { active: 5, perHour: 8 };

export function cleanPhone(v) {
  const s = String(v || '').replace(/[^\d+]/g, '').replace(/(?!^)\+/g, '');
  const digits = s.replace(/\D/g, '');
  return digits.length >= 9 && digits.length <= 15 ? s : '';
}

export async function createOrder(user, body) {
  await ensureDb();
  const [{ active, hour }] = await sql`SELECT count(*) FILTER (WHERE status = 'active')::int AS active,
      count(*) FILTER (WHERE created_at > now() - interval '1 hour')::int AS hour FROM qv_orders WHERE user_id = ${user.id}`;
  if (active >= LIMITS.active) throw new UserError('limit', `Bir vaqtda ${LIMITS.active} tadan ortiq faol buyurtma bo‘lmaydi`);
  if (hour >= LIMITS.perHour) throw new UserError('limit', 'Juda ko‘p buyurtma. Birozdan keyin urinib ko‘ring');
  const q = await quote(user, body);
  // An offer below the floor is never silently accepted: the client must re-send with the counter price.
  if (q.bargain && q.bargain.status === 'counter') throw new UserError('counter', `Qassob ${fmt(q.bargain.counter)} so‘mni taklif qildi`);
  if (q.errors.length) throw new UserError(q.errors[0], q.messages[0]);
  const phone = cleanPhone(body.phone || user.phone);
  if (!phone) throw new UserError('phone', 'Telefon raqamingizni to‘g‘ri kiriting');

  let scheduled = null;
  const today = localNow().ymd;
  const maxDay = localNow(new Date(Date.now() + 30 * 86400000)).ymd;
  if (body.date && /^\d{4}-\d{2}-\d{2}$/.test(body.date) && body.date > today && body.date <= maxDay) scheduled = body.date;
  if (!scheduled && !q.open) scheduled = q.next ? q.next.ymd : null;

  const items = q.lines.map(({ out, ...l }) => l);
  // Bonus is taken first and only if it is still there: two orders sent at once cannot spend it twice.
  if (q.bonusUsed) {
    const ok = await sql`UPDATE qv_users SET bonus = bonus - ${q.bonusUsed} WHERE id = ${user.id} AND bonus >= ${q.bonusUsed} RETURNING id`;
    if (!ok.length) throw new UserError('bonus', 'Bonus balansi o‘zgardi. Qayta urinib ko‘ring');
  }
  const addr = body.mode === 'olib' ? null : {
    text: String((body.address && body.address.text) || '').slice(0, 200),
    note: String((body.address && body.address.note) || '').slice(0, 200),
    lat: q.delivery && body.address ? Number(body.address.lat) : null,
    lng: q.delivery && body.address ? Number(body.address.lng) : null,
    km: q.delivery ? q.delivery.km : null
  };
  let rows;
  try {
    rows = await sql`INSERT INTO qv_orders (user_id, items, mode, address, slot, scheduled, pay, raw, base, goods, extras, fee, bonus_used, bonus_bone, evening, offer, total,
      tolerance, comment, phone, name, times, group_code)
    VALUES (${user.id}, ${JSON.stringify(items)}::jsonb, ${body.mode === 'olib' ? 'olib' : 'yetkazish'}, ${addr ? JSON.stringify(addr) : null}::jsonb,
      ${String(body.slot || '').slice(0, 60)}, ${scheduled}, ${body.pay === 'karta' ? 'karta' : 'naqd'}, ${q.raw}, ${q.base}, ${q.goods}, ${q.extras}, ${q.fee},
      ${q.bonusUsed}, ${q.bonusBoneKg}, ${q.eveningPercent}, ${q.bargain && q.bargain.status === 'accepted' ? q.bargain.offer : null}, ${q.total},
      ${body.tolerance !== false}, ${String(body.comment || '').slice(0, 300)}, ${phone}, ${user.name || ''}, ${JSON.stringify({ '0': Date.now() })}::jsonb, ${body.groupCode || null})
    RETURNING *`;
  } catch (e) {
    if (q.bonusUsed) await sql`UPDATE qv_users SET bonus = bonus + ${q.bonusUsed} WHERE id = ${user.id}`;
    throw e;
  }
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
  const rows = await sql`UPDATE qv_orders SET stage = ${stage}, status = ${status}, times = ${JSON.stringify(times)}::jsonb
    WHERE id = ${o.id} AND status = 'active' AND stage < ${stage} AND NOT (${stage >= 3} AND (confirm_needed OR stage < 2)) RETURNING *`;
  if (!rows.length) return loadOrder(o.id); // someone else already moved it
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
  if (o.paid) throw new UserError('paid', 'Buyurtma to‘langan — qayta tortib bo‘lmaydi');
  const settings = await getSettings();
  const f = finalAfterWeighing(o, actualKgs);
  const confirm = needsConfirmation(o, f.deviationPercent, settings) && f.deviationPercent > 0.5;
  const times = await saveTimes(o, 2);
  if (!o.times || !o.times['1']) times['1'] = Date.now();
  const rows = await sql`UPDATE qv_orders SET items = ${JSON.stringify(f.lines)}::jsonb, final_goods = ${f.goods}, final_total = ${f.total}, deviation = ${f.deviationPercent},
      confirm_needed = ${confirm}, stage = 2, photo = COALESCE(${photo || null}, photo), times = ${JSON.stringify(times)}::jsonb
    WHERE id = ${o.id} AND status = 'active' AND stage <= 2 AND NOT paid RETURNING *`;
  if (!rows.length) throw new UserError('closed', 'Buyurtma holati o‘zgardi, qayta oching');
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
  if (!o.confirm_needed || o.status !== 'active') return o;
  if (!accept) return cancel(o.id, 'Mijoz yangi summaga rozi bo‘lmadi', appUrl, true, user.id);
  const rows = await sql`UPDATE qv_orders SET confirm_needed = false WHERE id = ${o.id} AND user_id = ${user.id} AND confirm_needed AND status = 'active' RETURNING *`;
  if (!rows.length) return loadOrder(o.id);
  const n = orderOut(rows[0]);
  await notifyAdminsText(`✅ #${n.id}: mijoz yangi summani tasdiqladi — ${fmt(n.final_total)} so‘m`);
  return n;
}

// One UPDATE decides who cancels: a double tap or two devices can never refund the bonus twice.
export async function cancel(id, reason, appUrl, byClient = false, clientId = null) {
  const o = await loadOrder(id);
  if (o.status !== 'active') return o;
  const why = String(reason || '').slice(0, 200);
  const rows = clientId != null
    ? await sql`UPDATE qv_orders SET status = 'cancelled', cancel_reason = ${why}
        WHERE id = ${o.id} AND user_id = ${clientId} AND status = 'active' AND (stage < 2 OR confirm_needed) AND NOT paid RETURNING *`
    : await sql`UPDATE qv_orders SET status = 'cancelled', cancel_reason = ${why} WHERE id = ${o.id} AND status = 'active' RETURNING *`;
  if (!rows.length) {
    const now = await loadOrder(o.id);
    if (now.status === 'cancelled') return now;
    throw new UserError('weighed', 'Go‘sht tortilgach bekor qilib bo‘lmaydi, qassobga yozing');
  }
  const n = orderOut(rows[0]);
  if (n.bonus_used) await sql`UPDATE qv_users SET bonus = bonus + ${n.bonus_used} WHERE id = ${n.user_id}`;
  if (n.paid) await notifyAdminsText(`💳 #${n.id} bekor qilindi, lekin <b>karta orqali to‘langan</b> (${fmt(n.paid_amount || n.final_total)} so‘m). Pulni Click/Payme kabineti orqali qaytaring.`);
  if (byClient) await notifyAdminsText(`❌ #${n.id} mijoz tomonidan bekor qilindi${why ? ': ' + esc(why) : ''}`);
  else await notifyClient(n, await getUser(n.user_id), appUrl);
  return n;
}

export async function clientCancel(user, id, appUrl) {
  const o = await loadOrder(id);
  if (o.user_id !== user.id) throw new UserError('forbidden', 'Bu sizning buyurtmangiz emas');
  if (o.paid) throw new UserError('paid', 'To‘langan buyurtmani bekor qilish uchun qassobga yozing');
  if (o.stage >= 2 && !o.confirm_needed) throw new UserError('weighed', 'Go‘sht tortilgach bekor qilib bo‘lmaydi, qassobga yozing');
  return cancel(o.id, '', appUrl, true, user.id);
}

// referral reward on the first finished order of an invited customer
async function onDone(o) {
  const settings = await getSettings();
  const ref = settings.referral || {};
  if (!ref.enabled || !(Number(ref.bonus) > 0)) return;
  // only a real purchase earns the reward: fake accounts buying 0.5 kg of bone get nothing
  if (Number(o.final_goods || o.goods) < Number(ref.minGoods || 0)) return;
  const paid = await sql`UPDATE qv_users SET ref_paid = true, bonus = bonus + ${Number(ref.bonus)}
    WHERE id = ${o.user_id} AND ref_by IS NOT NULL AND ref_by <> id AND NOT ref_paid RETURNING ref_by`;
  if (!paid.length) return;
  await sql`UPDATE qv_users SET bonus = bonus + ${Number(ref.bonus)} WHERE id = ${paid[0].ref_by} AND NOT blocked`;
}

export async function userOrders(userId) {
  await ensureDb();
  const rows = await sql`SELECT * FROM qv_orders WHERE user_id = ${userId} ORDER BY id DESC LIMIT 20`;
  return rows.map(orderOut);
}
