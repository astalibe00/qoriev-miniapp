// Card payments through Telegram Payments (Click / Payme). Card data never reaches this server:
// we only create invoices, approve the pre-checkout and record what was charged.
import { sql } from './db.js';
import { tg, PAY_TOKEN } from './tg.js';
import { notifyAdminsText, fmt } from './notify.js';
import { UserError, dueOf } from './orders.js';
import { esc } from './esc.js';

const KINDS = ['order', 'dep', 'share'];

async function load(kind, id) {
  if (kind === 'share') return (await sql`SELECT * FROM qv_shares WHERE id = ${Number(id)}`)[0];
  return (await sql`SELECT * FROM qv_orders WHERE id = ${Number(id)}`)[0];
}

// The amount that may be paid right now, or a reason why not
function payable(kind, x, userId) {
  if (!x || Number(x.user_id) !== Number(userId)) return { error: 'Topilmadi' };
  if (kind === 'share') {
    if (x.status !== 'active') return { error: 'Bron bekor qilingan' };
    if (x.paid) return { error: 'Allaqachon to‘langan' };
    return Number(x.amount) > 0 ? { amount: Number(x.amount) } : { error: 'Narx hali belgilanmagan' };
  }
  if (x.status !== 'active') return { error: 'Buyurtma yopilgan' };
  if (kind === 'dep') {
    if (!(Number(x.deposit) > 0)) return { error: 'Bu buyurtmaga zaklad kerak emas' };
    if (Number(x.deposit_paid) > 0) return { error: 'Zaklad allaqachon to‘langan' };
    return { amount: Number(x.deposit) };
  }
  if (x.paid) return { error: 'Buyurtma allaqachon to‘langan' };
  if (Number(x.stage) < 2) return { error: 'To‘lov go‘sht tortilgandan keyin ochiladi' };
  if (x.confirm_needed) return { error: 'Avval yangi summani tasdiqlang' };
  const amount = dueOf(x);
  return amount > 0 ? { amount } : { error: 'To‘lov summasi noto‘g‘ri' };
}

export async function invoiceLink(kind, id, userId) {
  if (!PAY_TOKEN) throw new UserError('no_pay', 'Karta orqali to‘lov hali ulanmagan');
  if (!KINDS.includes(kind)) throw new UserError('kind', 'Noma’lum to‘lov');
  const x = await load(kind, id);
  const p = payable(kind, x, userId);
  if (p.error) throw new UserError('wait', p.error);
  const title = kind === 'share' ? `Qoriev's: hissa #${x.id}` : kind === 'dep' ? `Qoriev's #${x.id}: zaklad` : `Qoriev's #${x.id}`;
  const description = kind === 'share' ? `${x.count} ta hissa` : (x.items || []).map((l) => `${l.name_uz} ${l.actualKg || l.kg} kg`).join(', ').slice(0, 250) || title;
  const link = await tg('createInvoiceLink', {
    title, description, payload: `${kind}:${x.id}:${p.amount}`, provider_token: PAY_TOKEN, currency: 'UZS',
    prices: [{ label: kind === 'dep' ? 'Zaklad' : kind === 'share' ? 'Hissa' : 'Buyurtma', amount: p.amount * 100 }]
  });
  return { link, amount: p.amount };
}

const parse = (payload) => {
  const m = /^(order|dep|share):(\d+):(\d+)$/.exec(String(payload || ''));
  return m ? { kind: m[1], id: Number(m[2]), amount: Number(m[3]) } : null;
};

export async function preCheckout(q) {
  const k = parse(q.invoice_payload);
  let error = 'Buyurtma topilmadi';
  if (k) {
    const p = payable(k.kind, await load(k.kind, k.id), q.from.id);
    if (!p.error && p.amount === k.amount && q.currency === 'UZS' && q.total_amount === k.amount * 100) {
      return tg('answerPreCheckoutQuery', { pre_checkout_query_id: q.id, ok: true });
    }
    error = p.error || 'Summa o‘zgargan, ilovadan qayta to‘lang';
  }
  return tg('answerPreCheckoutQuery', { pre_checkout_query_id: q.id, ok: false, error_message: error });
}

async function recorded(k, ch) {
  const r = k.kind === 'share' ? await sql`SELECT 1 FROM qv_shares WHERE id = ${k.id} AND pay_charge_id = ${ch}`
    : k.kind === 'dep' ? await sql`SELECT 1 FROM qv_orders WHERE id = ${k.id} AND deposit_charge_id = ${ch}`
    : await sql`SELECT 1 FROM qv_orders WHERE id = ${k.id} AND pay_charge_id = ${ch}`;
  return r.length > 0;
}

// Records the charge once. Returns the text for the customer, or null if nothing was recorded.
export async function paid(m) {
  const p = m.successful_payment;
  const k = parse(p.invoice_payload);
  const amount = Math.round(Number(p.total_amount) / 100);
  const ch = String(p.telegram_payment_charge_id || '').slice(0, 200), pch = String(p.provider_payment_charge_id || '').slice(0, 200);
  let row = null;
  if (k && k.kind === 'order') {
    row = (await sql`UPDATE qv_orders SET paid = true, paid_amount = ${amount}, paid_at = now(), pay_charge_id = ${ch}, provider_charge_id = ${pch}
      WHERE id = ${k.id} AND user_id = ${m.from.id} AND NOT paid RETURNING *`)[0];
  } else if (k && k.kind === 'dep') {
    row = (await sql`UPDATE qv_orders SET deposit_paid = ${amount}, deposit_charge_id = ${ch || pch}
      WHERE id = ${k.id} AND user_id = ${m.from.id} AND deposit > 0 AND deposit_paid = 0 RETURNING *`)[0];
  } else if (k && k.kind === 'share') {
    row = (await sql`UPDATE qv_shares SET paid = true, pay_charge_id = ${ch || pch} WHERE id = ${k.id} AND user_id = ${m.from.id} AND NOT paid RETURNING *`)[0];
  }
  if (!row) {
    if (k && ch && (await recorded(k, ch))) return null; // Telegram repeats what was answered late: already written down
    await notifyAdminsText(`⚠️ Kutilmagan to‘lov: ${esc(p.invoice_payload)}, ${fmt(amount)} so‘m, mijoz ${m.from.id}. Click/Payme kabinetida tekshiring.`);
    return null;
  }
  const expected = k.kind === 'share' ? Number(row.amount) : k.kind === 'dep' ? Number(row.deposit) : dueOf(row);
  const off = p.currency !== 'UZS' || amount !== expected;
  // paid in the second between the check and a cancellation: the money must go back
  if (row.status === 'cancelled') await notifyAdminsText(`⚠️ <b>Bekor qilingan</b> ${k.kind === 'share' ? 'hissa' : 'buyurtma'} #${row.id} uchun ${fmt(amount)} so‘m to‘landi. Click/Payme kabineti orqali qaytaring.`);
  const what = k.kind === 'share' ? `Hissa #${row.id} (${row.count} ta)` : k.kind === 'dep' ? `#${row.id} zaklad` : `#${row.id}`;
  await notifyAdminsText(`💳 ${what} karta orqali to‘landi: ${fmt(amount)} so‘m${off ? `\n⚠️ Summa kutilganidan farq qiladi (${fmt(expected)} so‘m) — tekshiring.` : ''}`);
  return k.kind === 'dep' ? '✅ Zaklad qabul qilindi. Buyurtmangiz band qilindi!' : k.kind === 'share' ? '✅ Hissangiz to‘landi. Rahmat!' : '✅ To‘lov qabul qilindi. Rahmat!';
}
