import { sql, ensureDb, getSettings, getProducts, getUser, orderOut } from './db.js';
import { price, finalAfterWeighing, needsConfirmation, isOpen, nextOpening, localNow, slotPassed } from './logic.js';
import { notifyAdmins, notifyClient, notifyAdminsText, fmt } from './notify.js';
import { tgSafe, webAppButton } from './tg.js';
import { cartKey } from './haggle.js';
import { esc, line } from './esc.js';
import { findPromo, claimPromo, tiePromo, dropClaim, releasePromo } from './promo.js';
import { keepCost } from './report.js';
import { allow, forgetLimit } from './guard.js';


export class UserError extends Error {
  constructor(code, message) { super(message || code); this.code = code; }
}

const ERR = {
  empty: 'Savat bo‘sh',
  out_of_stock: 'Savatdagi mahsulotdan yetarli qolmadi',
  no_location: 'Yetkazish uchun manzilni xaritada belgilang',
  too_far: 'Bu manzilga yetkazib bera olmaymiz, olib ketishni tanlang',
  delivery_off: 'Hozir yetkazib berish o‘chirilgan',
  min_order: 'Yetkazish uchun eng kam summa yetmayapti'
};

const PAY_TOKEN = () => process.env.PAYMENT_PROVIDER_TOKEN || '';
const r1000 = (n) => Math.round(n / 1000) * 1000;

export function giftFor(user, settings) {
  const l = settings.loyalty || {};
  return user && l.enabled && Number(user.gifts) > 0 && Number(l.giftKg) > 0 ? { pid: l.giftPid, kg: Number(l.giftKg) } : null;
}

// What the customer still has to pay: the deposit already paid is taken off
export const dueOf = (o) => Math.max(0, Number(o.final_total || o.total) - Number(o.deposit_paid || 0));

export async function quote(user, body) {
  const [settings, products] = await Promise.all([getSettings(), getProducts()]);
  const coords = body.address && body.address.lat != null ? { lat: Number(body.address.lat), lng: Number(body.address.lng) } : null;
  const code = body.promo ? await findPromo(body.promo, user && user.id) : null;
  const open = isOpen(settings);
  const future = !!(realDay(body.date) && body.date > localNow().ymd);
  const q = price({ items: body.items, products, settings, mode: body.mode === 'olib' ? 'olib' : 'yetkazish', coords, offer: body.offer,
    bonusBalance: user ? user.bonus : 0, useBonus: !!body.useBonus, gift: giftFor(user, settings), checkStock: open && !future, promo: code && code.ok ? code.promo : null });
  let promo = null;
  if (code) promo = !code.ok ? code : q.base < code.promo.min ? { code: code.code, ok: false, why: 'min', uz: `Promokod ${fmt(code.promo.min)} so‘mdan boshlab ishlaydi`, ru: `Промокод действует от ${fmt(code.promo.min)} сум` } : { ...code, sum: q.promoSum };
  const dep = settings.deposit || {};
  const deposit = future && dep.enabled && PAY_TOKEN() && q.total >= Number(dep.minTotal) ? r1000((q.total * Number(dep.percent)) / 100) : 0;
  return { ...q, promo, open, next: nextOpening(settings), deposit, depositRule: deposit ? { refundDays: Number(dep.refundDays) } : null, messages: q.errors.map((e) => ERR[e] || e) };
}

// Reserve today's kg in one conditional UPDATE per product; undone if anything later fails.
async function reserveStock(lines, today) {
  const need = {};
  for (const l of lines) need[l.pid] = (need[l.pid] || 0) + Number(l.kg);
  const done = {};
  for (const [pid, kg] of Object.entries(need)) {
    const r = await sql`UPDATE qv_products SET sold_kg = CASE WHEN day_kg IS NOT NULL AND day_date = ${today}::date THEN COALESCE(sold_kg, 0) + ${kg} ELSE sold_kg END
      WHERE id = ${pid} AND (day_kg IS NULL OR day_date IS DISTINCT FROM ${today}::date OR day_kg - COALESCE(sold_kg, 0) >= ${kg})
      RETURNING (day_kg IS NOT NULL AND day_date = ${today}::date) AS counted, GREATEST(0, COALESCE(day_kg, 0) - COALESCE(sold_kg, 0)) AS left_kg, name_uz`;
    if (!r.length) {
      await releaseStock({ day: today, items: done });
      const left = (await sql`SELECT GREATEST(0, day_kg - COALESCE(sold_kg, 0)) AS l, name_uz FROM qv_products WHERE id = ${pid}`)[0] || {};
      throw new UserError('out_of_stock', `${left.name_uz || pid}: bugun faqat ${String(Math.round(Number(left.l || 0) * 10) / 10).replace('.', ',')} kg qoldi`);
    }
    if (r[0].counted) {
      done[pid] = kg;
      if (Number(r[0].left_kg) < 1) await notifyAdminsText(`📉 ${esc(r[0].name_uz)} deyarli tugadi: ${String(Math.round(Number(r[0].left_kg) * 10) / 10).replace('.', ',')} kg qoldi`);
    }
  }
  return Object.keys(done).length ? { day: today, items: done } : null;
}

async function releaseStock(res) {
  if (!res || !res.items) return;
  for (const [pid, kg] of Object.entries(res.items)) {
    await sql`UPDATE qv_products SET sold_kg = GREATEST(0, COALESCE(sold_kg, 0) - ${Number(kg)}) WHERE id = ${pid} AND day_date = ${res.day}::date`;
  }
}

// Limits that stop one account from flooding the butcher's chat or hoarding stock.
const LIMITS = { active: 5, perHour: 8 };

export function cleanPhone(v) {
  const s = String(v || '').replace(/[^\d+]/g, '').replace(/(?!^)\+/g, '');
  const digits = s.replace(/\D/g, '');
  return digits.length >= 9 && digits.length <= 15 && !/^(\d)\1+$/.test(digits) ? s : '';
}

// a day that exists: "2026-12-99" has the right shape but no place in a calendar
const realDay = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d;

// One order of one customer at a time: the limits, the first-order code and the bonus are counted, then used.
export async function createOrder(user, body) {
  await ensureDb();
  const key = `ordering:${user.id}`;
  if (!(await allow(key, 1, 20))) throw new UserError('busy', user.lang === 'ru' ? 'Предыдущий заказ ещё оформляется' : 'Oldingi buyurtma hali rasmiylashtirilmoqda');
  try { return await placeOrder(user, body); } finally { await forgetLimit(key); }
}

// kilos a customer without a single finished order may hold from today's counter
const NEW_HOLD_KG = 30;

async function placeOrder(user, body) {
  const [{ active, hour }] = await sql`SELECT count(*) FILTER (WHERE status = 'active')::int AS active,
      count(*) FILTER (WHERE created_at > now() - interval '1 hour')::int AS hour FROM qv_orders WHERE user_id = ${user.id}`;
  if (active >= LIMITS.active) throw new UserError('limit', `Bir vaqtda ${LIMITS.active} tadan ortiq faol buyurtma bo‘lmaydi`);
  if (hour >= LIMITS.perHour) throw new UserError('limit', 'Juda ko‘p buyurtma. Birozdan keyin urinib ko‘ring');
  // only a price agreed with the butcher today for exactly this cart counts (see lib/haggle.js)
  body = { ...body, offer: await agreedPrice(user.id, body.items, body.offer) };
  const q = await quote(user, body);
  // An offer below the floor is never silently accepted: the client must re-send with the counter price.
  if (q.bargain && q.bargain.status === 'counter') throw new UserError('counter', `Qassob ${fmt(q.bargain.counter)} so‘mni taklif qildi`);
  if (q.errors.length) throw new UserError(q.errors[0], q.messages[0]);
  if (q.promo && !q.promo.ok) throw new UserError('promo', user.lang === 'ru' ? q.promo.ru : q.promo.uz);
  const phone = cleanPhone(body.phone || user.phone);
  if (!phone) throw new UserError('phone', 'Telefon raqamingizni to‘g‘ri kiriting');

  let scheduled = null;
  const today = localNow().ymd;
  const maxDay = localNow(new Date(Date.now() + 30 * 86400000)).ymd;
  if (realDay(body.date) && body.date > today && body.date <= maxDay) scheduled = body.date;
  if (!scheduled && !q.open) scheduled = q.next ? q.next.ymd : null;
  if ((!scheduled || scheduled === today) && slotPassed(body.slot, localNow().minutes)) throw new UserError('slot', user.lang === 'ru' ? 'Это время уже прошло, выберите другое' : 'Bu vaqt o‘tib ketdi, boshqasini tanlang');

  let items = q.lines.map(({ out, left, ...l }) => l);
  // the free loyalty bone is claimed in the database first; if it was already used, the order goes on without it
  let giftKg = 0;
  if (items.some((l) => l.gift)) {
    const ok = await sql`UPDATE qv_users SET gifts = gifts - 1 WHERE id = ${user.id} AND gifts > 0 RETURNING id`;
    if (ok.length) giftKg = items.filter((l) => l.gift).reduce((a, l) => a + Number(l.kg), 0);
    else items = items.filter((l) => !l.gift);
  }
  // A stranger must not empty the counter with one tap: his big order is taken, but the meat waits for a phone call.
  const [known] = await sql`SELECT count(*) FILTER (WHERE status = 'done')::int AS done, COALESCE(sum(CASE WHEN status = 'active' AND reserved IS NOT NULL THEN (SELECT sum((i->>'kg')::numeric) FROM jsonb_array_elements(items) i) END), 0)::float AS held FROM qv_orders WHERE user_id = ${user.id}`;
  const kgs = items.reduce((a, l) => a + Number(l.kg), 0), unknown = !scheduled && !known.done && Number(known.held) + kgs > NEW_HOLD_KG;
  let reserved = null;
  try { reserved = scheduled || unknown ? null : await reserveStock(items, today); }
  catch (e) { if (giftKg) await sql`UPDATE qv_users SET gifts = gifts + 1 WHERE id = ${user.id}`; throw e; }
  // a promo that gives nothing next to the haggled price is not spent
  let claim = null;
  const promo = q.promo && q.promo.sum > 0 ? { ...q.promo.promo, sum: q.promo.sum } : null;
  const undo = async () => {
    if (claim) await dropClaim(claim);
    await releaseStock(reserved);
    if (giftKg) await sql`UPDATE qv_users SET gifts = gifts + 1 WHERE id = ${user.id}`;
  };
  if (promo) { claim = await claimPromo(promo.code, user.id); if (!claim) { await undo(); throw new UserError('promo', user.lang === 'ru' ? 'Промокод уже использован' : 'Promokod ishlatib bo‘lingan'); } }
  // Bonus is taken first and only if it is still there: two orders sent at once cannot spend it twice.
  if (q.bonusUsed) {
    const ok = await sql`UPDATE qv_users SET bonus = bonus - ${q.bonusUsed} WHERE id = ${user.id} AND bonus >= ${q.bonusUsed} RETURNING id`;
    if (!ok.length) { await undo(); throw new UserError('bonus', 'Bonus balansi o‘zgardi. Qayta urinib ko‘ring'); }
  }
  const deposit = scheduled && body.date === scheduled ? q.deposit : 0;
  const addr = body.mode === 'olib' ? null : {
    text: line(body.address && body.address.text),
    note: line(body.address && body.address.note),
    lat: q.delivery && body.address ? Number(body.address.lat) : null,
    lng: q.delivery && body.address ? Number(body.address.lng) : null,
    km: q.delivery ? q.delivery.km : null
  };
  let rows;
  try {
    rows = await sql`INSERT INTO qv_orders (user_id, items, mode, address, slot, scheduled, pay, raw, base, goods, extras, fee, bonus_used, bonus_bone, evening, offer, total,
      tolerance, comment, phone, name, times, group_code, reserved, deposit, gift_kg, promo)
    VALUES (${user.id}, ${JSON.stringify(items)}::jsonb, ${body.mode === 'olib' ? 'olib' : 'yetkazish'}, ${addr ? JSON.stringify(addr) : null}::jsonb,
      ${line(body.slot, 60)}, ${scheduled}, ${body.pay === 'karta' ? 'karta' : 'naqd'}, ${q.raw}, ${q.base}, ${q.goods}, ${q.extras}, ${q.fee},
      ${q.bonusUsed}, ${q.bonusBoneKg}, ${q.eveningPercent}, ${q.bargain && q.bargain.status === 'accepted' ? q.bargain.offer : null}, ${q.total},
      ${body.tolerance !== false}, ${line(body.comment, 300)}, ${phone}, ${user.name || ''}, ${JSON.stringify({ '0': Date.now() })}::jsonb, ${body.groupCode || null},
      ${reserved ? JSON.stringify(reserved) : null}::jsonb, ${deposit}, ${giftKg}, ${promo ? JSON.stringify(promo) : null}::jsonb)
    RETURNING *`;
  } catch (e) {
    if (q.bonusUsed) await sql`UPDATE qv_users SET bonus = bonus + ${q.bonusUsed} WHERE id = ${user.id}`;
    await undo();
    throw e;
  }
  // whoever ordered once is known: neither the bot nor the app asks to register again
  if (phone !== user.phone || !user.registered) await sql`UPDATE qv_users SET phone = ${phone}, registered = registered OR COALESCE(name, '') <> '', reg_step = NULL WHERE id = ${user.id}`;
  if (claim) await tiePromo(claim, rows[0].id);
  await sql`UPDATE qv_users SET cart = NULL WHERE id = ${user.id}`; // nothing left to remind about
  const order = orderOut(rows[0]);
  await notifyAdmins(order, body.appUrl);
  if (unknown) await notifyAdminsText(`⚠️ #${order.id}: yangi mijoz, ${String(kgs).replace('.', ',')} kg. Bugungi qoldiqdan <b>band qilinmadi</b>. Avval qo‘ng‘iroq qilib aniqlang.`);
  return order;
}

async function loadOrder(id) {
  await ensureDb();
  if (!(Number.isInteger(Number(id)) && Number(id) > 0 && Number(id) < 2147483648)) throw new UserError('not_found', 'Buyurtma topilmadi');
  const rows = await sql`SELECT * FROM qv_orders WHERE id = ${Number(id)}`;
  if (!rows[0]) throw new UserError('not_found', 'Buyurtma topilmadi');
  return orderOut(rows[0]);
}

async function saveTimes(o, stage) {
  const times = Object.assign({}, o.times || {}, { [stage]: Date.now() });
  return times;
}

// `eta`: minutes the butcher promises when he takes the order; kept as the moment itself, rounded up to five minutes
export async function setStage(id, stage, appUrl, eta) {
  if (!Number.isInteger(stage) || stage < 1 || stage > 4) throw new UserError('stage', 'Noto‘g‘ri bosqich');
  const o = await loadOrder(id);
  if (o.status !== 'active') throw new UserError('closed', 'Buyurtma yopilgan');
  if (stage <= o.stage) return o;
  if (stage >= 3 && o.stage < 2) throw new UserError('weigh_first', 'Avval go‘shtni torting');
  if (stage >= 3 && o.confirm_needed) throw new UserError('wait_confirm', 'Mijoz yangi summani hali tasdiqlamadi');
  const times = await saveTimes(o, stage), min = Number(eta), five = 300000;
  if (stage === 1 && Number.isInteger(min) && min >= 5 && min <= 240) times.eta = Math.ceil((Date.now() + min * 60000) / five) * five;
  const status = stage >= 4 ? 'done' : 'active';
  const rows = await sql`UPDATE qv_orders SET stage = ${stage}, status = ${status}, times = ${JSON.stringify(times)}::jsonb
    WHERE id = ${o.id} AND status = 'active' AND stage < ${stage} AND NOT (${stage >= 3} AND (confirm_needed OR stage < 2)) RETURNING *`;
  if (!rows.length) return loadOrder(o.id); // someone else already moved it
  const n = orderOut(rows[0]);
  if (status === 'done') await onDone(n, appUrl);
  const user = await getUser(n.user_id);
  await notifyClient(n, user, appUrl);
  return n;
}

export async function weigh(id, actualKgs, photo, appUrl) {
  const o = await loadOrder(id);
  if (o.status !== 'active') throw new UserError('closed', 'Buyurtma yopilgan');
  if (o.stage > 2) throw new UserError('late', 'Buyurtma allaqachon yo‘lda');
  if (o.paid) throw new UserError('paid', 'Buyurtma to‘langan — qayta tortib bo‘lmaydi');
  checkKgs(o, actualKgs);
  const settings = await getSettings();
  const f = finalAfterWeighing(o, actualKgs);
  const confirm = needsConfirmation(o, f.deviationPercent, settings) && f.deviationPercent > 0.5;
  const times = await saveTimes(o, 2);
  if (!o.times || !o.times['1']) times['1'] = Date.now();
  const rows = await sql`UPDATE qv_orders SET items = ${JSON.stringify(f.lines)}::jsonb, final_goods = ${f.goods}, final_total = ${f.total}, promo = COALESCE(${f.promo ? JSON.stringify(f.promo) : null}::jsonb, promo), deviation = ${f.deviationPercent},
      confirm_needed = ${confirm}, stage = 2, photo = COALESCE(${photo || null}, photo), times = ${JSON.stringify(times)}::jsonb
    WHERE id = ${o.id} AND status = 'active' AND stage <= 2 AND NOT paid RETURNING *`;
  if (!rows.length) throw new UserError('closed', 'Buyurtma holati o‘zgardi, qayta oching');
  const n = orderOut(rows[0]);
  const user = await getUser(n.user_id);
  await notifyClient(n, user, appUrl);
  return n;
}

// Grams typed as kilos ("2150") or a lost comma ("215") would send the customer a bill of millions.
// undefined = not weighed (a gift): the ordered weight stays.
function checkKgs(o, kgs) {
  o.items.forEach((l, i) => {
    const kg = kgs && kgs[i];
    if (kg === undefined) return;
    if (!(Number.isFinite(kg) && kg > 0)) throw new UserError('kg', `${l.name_uz}: vaznni kg da yozing, masalan 2.15`);
    if (kg > Number(l.kg) * 3) throw new UserError('kg', `${l.name_uz}: ${String(kg).replace('.', ',')} kg juda ko‘p, buyurtma ${String(Number(l.kg)).replace('.', ',')} kg edi. Vaznni kg da yozing, masalan 2.15`);
  });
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
  await releaseStock(n.reserved);
  if (n.promo) await releasePromo(n.id);
  if (n.gift_kg > 0) await sql`UPDATE qv_users SET gifts = gifts + 1 WHERE id = ${n.user_id}`;
  if (n.deposit_paid > 0) {
    const s = await getSettings();
    const daysLeft = n.scheduled ? Math.round((Date.parse(n.scheduled) - Date.parse(localNow().ymd)) / 86400000) : 0;
    const back = byClient ? daysLeft >= Number(s.deposit.refundDays) : true;
    await notifyAdminsText(`💰 #${n.id} bekor qilindi. Zaklad ${fmt(n.deposit_paid)} so‘m to‘langan edi: ${back ? '<b>qaytaring</b> (Click/Payme kabineti orqali)' : `qoidaga ko‘ra qaytarilmaydi (to‘ydan ${s.deposit.refundDays} kun qolganda bekor qilindi)`}.`);
  }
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
async function onDone(o, appUrl) {
  try { await keepCost(o); } catch (e) { console.error('cost', e.message); }
  await loyaltyOnDone(o);
  const settings = await getSettings();
  const ref = settings.referral || {};
  if (!ref.enabled || !(Number(ref.bonus) > 0)) return;
  // only a real purchase earns the reward: fake accounts buying 0.5 kg of bone get nothing
  if (Number(o.final_goods || o.goods) < Number(ref.minGoods || 0)) return;
  const paid = await sql`UPDATE qv_users SET ref_paid = true, bonus = bonus + ${Number(ref.bonus)}
    WHERE id = ${o.user_id} AND ref_by IS NOT NULL AND ref_by <> id AND NOT ref_paid RETURNING id, lang, ref_by`;
  if (!paid.length) return;
  const friend = await sql`UPDATE qv_users SET bonus = bonus + ${Number(ref.bonus)} WHERE id = ${paid[0].ref_by} AND NOT blocked RETURNING id, lang`;
  // both hear about it, or nobody would know the invitation worked. No names: who bought what is his own business.
  const sum = fmt(ref.bonus);
  const tell = (u, uz, rus) => tgSafe('sendMessage', { chat_id: Number(u.id), text: u.lang === 'ru' ? rus : uz, parse_mode: 'HTML',
    ...(appUrl ? { reply_markup: { inline_keyboard: [[webAppButton(u.lang === 'ru' ? '🥩 Открыть магазин' : '🥩 Do‘konni ochish', appUrl)]] } } : {}) });
  await tell(paid[0], `🎁 Do‘stingiz taklifi bilan kelganingiz uchun <b>${sum} so‘m bonus</b> tushdi. Keyingi buyurtmada ishlatasiz.`, `🎁 Вы пришли по приглашению друга: вам начислено <b>${sum} сум бонусов</b>. Используйте их в следующем заказе.`);
  if (friend[0]) await tell(friend[0], `🤝 Siz taklif qilgan do‘stingiz xarid qildi. Sizga <b>${sum} so‘m bonus</b> tushdi!`, `🤝 Друг, которого вы пригласили, сделал покупку. Вам начислено <b>${sum} сум бонусов</b>!`);
}

export async function userOrders(userId) {
  await ensureDb();
  const rows = await sql`SELECT * FROM qv_orders WHERE user_id = ${userId} ORDER BY id DESC LIMIT 20`;
  return rows.map(orderOut);
}

// Loyalty: count real meat kg of finished orders; every `everyKg` adds one gift for the next order.
async function loyaltyOnDone(o) {
  const s = await getSettings();
  const l = s.loyalty || {};
  if (!l.enabled) return;
  const kg = (o.items || []).filter((i) => !i.is_bone && !i.gift).reduce((a, i) => a + Number(i.actualKg != null ? i.actualKg : i.kg), 0);
  if (!(kg > 0)) return;
  const every = Number(l.everyKg) || 20;
  const r = await sql`UPDATE qv_users SET loyal_kg = loyal_kg + ${kg},
      gifts = gifts + (floor((loyal_kg + ${kg}) / ${every}) - floor(loyal_kg / ${every}))::int
    WHERE id = ${o.user_id} RETURNING (floor(loyal_kg / ${every}) - floor((loyal_kg - ${kg}) / ${every}))::int AS earned, lang`;
  if (r[0] && Number(r[0].earned) > 0) {
    const ru = r[0].lang === 'ru';
    const g = String(l.giftKg).replace('.', ',');
    await tgSafe('sendMessage', { chat_id: o.user_id, text: ru ? `🎁 Вы купили ещё ${every} кг! Следующий заказ — с подарком: ${g} кг костей.` : `🎁 Yana ${every} kg xarid qildingiz! Keyingi buyurtmangizga ${g} kg suyak sovg‘a.` });
  }
}

// Orders nobody worked on are closed so stock, bonus and the customer's order limit are freed.
export async function closeStale(appUrl, limit = 30) {
  const s = await getSettings();
  const hours = Number(s.staleHours) || 24;
  const today = localNow().ymd;
  const rows = await sql`SELECT id, deposit, deposit_paid, confirm_needed FROM qv_orders WHERE status = 'active' AND (
      (stage = 0 AND scheduled IS NULL AND created_at < now() - make_interval(hours => ${hours}::int))
      OR (stage = 0 AND scheduled IS NOT NULL AND scheduled < ${today}::date - 1)
      OR (deposit > 0 AND deposit_paid = 0 AND created_at < now() - make_interval(hours => ${hours}::int))
      OR (stage = 2 AND confirm_needed AND COALESCE(to_timestamp((times->>'2')::bigint / 1000.0), created_at) < now() - make_interval(hours => ${hours * 2}::int))
    ) ORDER BY id LIMIT ${limit}`;
  const closed = [];
  for (const o of rows) {
    const why = Number(o.deposit) > 0 && !Number(o.deposit_paid) ? 'Zaklad vaqtida to‘lanmadi' : o.confirm_needed ? 'Yangi summa tasdiqlanmadi' : 'Qassob vaqtida qabul qilmadi';
    try { await cancel(o.id, why + ' — avtomatik bekor qilindi', appUrl); closed.push(`#${o.id}: ${why.toLowerCase()}`); } catch (e) { /* changed meanwhile */ }
  }
  // the customer is told by cancel(); the butcher must know as well that these are not waiting for him any more
  if (closed.length) await notifyAdminsText(`🕓 <b>O‘zi yopilgan buyurtmalar</b>\n${closed.join('\n')}`);
  return closed.length;
}

// "Kelmadi": closes the order and counts it; after `noShowBlock` such orders the customer is blocked.
export async function noShow(id, appUrl) {
  const o = await loadOrder(id);
  if (o.status !== 'active') throw new UserError('closed', 'Buyurtma yopilgan');
  const n = await cancel(o.id, 'Mijoz kelmadi', appUrl);
  const s = await getSettings();
  const lim = Number(s.noShowBlock) || 0;
  const r = await sql`UPDATE qv_users SET no_shows = no_shows + 1, blocked = blocked OR (${lim}::int > 0 AND no_shows + 1 >= ${lim}::int)
    WHERE id = ${o.user_id} RETURNING no_shows, blocked`;
  if (r[0] && r[0].blocked) await notifyAdminsText(`🚫 ${esc(o.name || '')} (${esc(o.phone || '')}) ${r[0].no_shows} marta kelmadi va bloklandi. Sozlamalar → Bloklanganlar orqali qaytarish mumkin.`);
  return n;
}

export async function setBlocked(userId, blocked) {
  const b = !!blocked;
  const r = await sql`UPDATE qv_users SET blocked = ${b}, no_shows = CASE WHEN ${b} THEN no_shows ELSE 0 END WHERE id = ${Number(userId)} RETURNING id`;
  if (!r.length) throw new UserError('not_found', 'Mijoz topilmadi');
  return { ok: true };
}

export async function agreedPrice(userId, items, offer) {
  if (offer == null || !(Number(offer) > 0)) return null;
  const [u] = await sql`SELECT haggle FROM qv_users WHERE id = ${userId}`;
  const h = u && u.haggle;
  const ok = h && h.day === localNow().ymd && h.key === cartKey(items) && h.s && Number(h.s.agreed) === Math.round(Number(offer));
  return ok ? Number(h.s.agreed) : null;
}
