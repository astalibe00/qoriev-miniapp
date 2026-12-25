import crypto from 'node:crypto';
import { sql, ensureDb, hasDb, getSettings, saveSettings, setSettingKey, getProducts, upsertUser, getUser, orderOut, userOut, publicUser, publicSettings, publicOrder, dbErrorText } from '../lib/db.js';
import { verifyInitData, isAdmin, appUrl, uploadPhoto, tg, tgSafe, getMe, PAY_TOKEN, BOT_TOKEN, ADMIN_IDS } from '../lib/tg.js';
import { quote, createOrder, setStage, weigh, cancel, clientCancel, confirmWeight, userOrders, cleanPhone, closeStale, noShow, setBlocked, UserError } from '../lib/orders.js';
import { invoiceLink } from '../lib/payments.js';
import { shareState, bookShare, cancelShare, adminShares } from '../lib/shares.js';
import { sendBackup } from '../lib/backup.js';
import { announceState, announceStep, announceSoon } from '../lib/announce.js';
import { jobsSoon } from '../lib/jobs.js';
import { adsState, sendAd } from '../lib/ads.js';
import { sendOwn, livePromos } from '../lib/adcraft.js';
import { listLinks, saveLink, deleteLink } from '../lib/links.js';
import { dressSoon } from '../lib/botmenu.js';
import { reviewSummary, productReviews, adminReviews, setReview, reviewKb } from '../lib/reviews.js';
import { listPromos, savePromo, cleanCode } from '../lib/promo.js';
import { moneyByDay, dayReport, reportText } from '../lib/report.js';
import { parseOrderText, mergeSettings, safeSettings, normItems, localNow, etaChoices } from '../lib/logic.js';
import { haggleTurn, cartKey, limitWords } from '../lib/haggle.js';
import { notifyAdminsText, fmt } from '../lib/notify.js';
import { esc, line } from '../lib/esc.js';
import { waitsOf, setWait, waitCounts, waitsSoon } from '../lib/waits.js';
import { allow, must, over, burst, visitor, note, intruder, securityState, forgetUser, SlowDown } from '../lib/guard.js';

export const config = { maxDuration: 60 };

const str = (v, n = 200) => String(v == null ? '' : v).slice(0, n);
// what an unregistered customer may do; everything else waits for a name and a phone number (ADR-008)
const OPEN = new Set(['boot', 'register', 'profile', 'forget']);
const oid = (v) => (Number.isInteger(Number(v)) && Number(v) > 0 && Number(v) < 2147483648 ? Number(v) : 0); // an id, or one that is nobody's

function sanitizeAddresses(list) {
  return (Array.isArray(list) ? list : []).slice(0, 5).map((a) => ({
    text: line(a && a.text), note: line(a && a.note),
    lat: Number.isFinite(Number(a && a.lat)) ? Number(a.lat) : null, lng: Number.isFinite(Number(a && a.lng)) ? Number(a.lng) : null
  })).filter((a) => a.text || a.lat != null);
}

function mergeLines(items) {
  const m = new Map();
  for (const it of items) {
    const k = [it.pid, it.cut, !!it.nofat, !!it.saw].join('|');
    const prev = m.get(k);
    if (prev) prev.kg = Math.round((prev.kg + Number(it.kg)) * 2) / 2; else m.set(k, { pid: it.pid, kg: Number(it.kg), cut: it.cut, nofat: !!it.nofat, saw: !!it.saw });
  }
  return [...m.values()];
}

async function groupView(code, user) {
  if (await over(`group:${user.id}`, 10)) throw new SlowDown(); // too many wrong codes: no answer about any
  const rows = await sql`SELECT * FROM qv_groups WHERE code = ${code}`;
  const g = rows[0];
  if (!g) { await must(`group:${user.id}`, 10, 600); throw new UserError('not_found', 'Guruh topilmadi'); } // codes cannot be tried one by one
  const all = mergeLines(g.members.flatMap((m) => m.items || []));
  const q = all.length ? await quote(user, { items: all, mode: 'olib' }) : null;
  if (q) delete q.floor;
  const members = g.members.map((m) => ({ name: m.name, items: m.items, me: Number(m.uid) === user.id, owner: Number(m.uid) === Number(g.owner) }));
  return { code: g.code, isOwner: Number(g.owner) === user.id, status: g.status, orderId: g.order_id, members, merged: all, quote: q };
}

// ---------------- customer actions ----------------
const actions = {
  async boot(ctx, b) {
    const [settings, products] = await Promise.all([getSettings(), getProducts()]);
    const out = { settings: publicSettings(settings), products, payments: !!PAY_TOKEN, now: localNow().ymd, reviews: await reviewSummary() };
    try { out.bot = (await getMe()).username; } catch (e) { out.bot = ''; }
    if (!ctx.user) return out;
    // whoever ordered before registration became a must is already known
    if (!ctx.user.registered && ctx.user.phone && ctx.user.name && !ctx.user.forgotten) {
      const r = await sql`UPDATE qv_users SET registered = true, reg_step = NULL WHERE id = ${ctx.user.id} AND EXISTS (SELECT 1 FROM qv_orders WHERE user_id = ${ctx.user.id}) RETURNING id`;
      if (r[0]) ctx.user.registered = true;
    }
    const subs = await sql`SELECT * FROM qv_subscriptions WHERE user_id = ${ctx.user.id} AND active ORDER BY id`;
    const [{ done }] = await sql`SELECT count(*)::int AS done FROM qv_orders WHERE user_id = ${ctx.user.id} AND status = 'done'`;
    const share = settings.share.enabled ? await shareState(ctx.user.id) : { enabled: false };
    return { ...out, user: publicUser(ctx.user), isAdmin: isAdmin(ctx.user.id), orders: (await userOrders(ctx.user.id)).map(publicOrder), subs, waits: await waitsOf(ctx.user.id), doneCount: done, startParam: ctx.startParam, share };
  },
  // Prices and haggling. `hg` is one turn of the conversation with the butcher (lib/haggle.js):
  // 'offer' (customer's price), 'soft' ("arzonroq bo'lmaydimi?"), 'accept' (his last price), 'reset'.
  // The agreed price is kept on the server; the order uses only that, never a number sent by the app.
  async quote(ctx, b) {
    const user = ctx.user;
    const settings = await getSettings();
    const today = localNow().ymd, key = cartKey(b.items);
    let st = null, limited = false;
    if (user) {
      const [u] = await sql`SELECT haggle FROM qv_users WHERE id = ${user.id}`;
      const h = u && u.haggle;
      st = h && h.day === today && h.key === key ? h.s : null;
      if (['offer', 'soft', 'accept', 'reset'].includes(b.hg) && settings.bargain.enabled) {
        const lim = Number(settings.bargainPerDay) || 0;
        const [r] = await sql`UPDATE qv_users SET bargain_n = CASE WHEN bargain_day = ${today}::date THEN bargain_n + 1 ELSE 1 END, bargain_day = ${today}::date
          WHERE id = ${user.id} RETURNING bargain_n`;
        if (b.hg === 'reset') st = null;
        else if (lim && r && Number(r.bargain_n) > lim && !(b.hg === 'accept' && st)) limited = true;
        else {
          const q0 = await quote(user, { ...b, offer: null });
          if (q0.base > 0 && !q0.errors.includes('empty')) {
            const counted = q0.lines.filter((l) => l.left != null && !l.gift);
            const [{ done }] = await sql`SELECT count(*)::int AS done FROM qv_orders WHERE user_id = ${user.id} AND status = 'done'`;
            const [hh, mm] = String(settings.hours.close || '19:00').split(':').map(Number);
            const c = {
              meatKg: q0.meatKg, doneOrders: done, minutesToClose: (hh || 0) * 60 + (mm || 0) - localNow().minutes,
              plenty: counted.length > 0 && counted.every((l) => l.left >= l.kg * 3), scarce: counted.some((l) => l.left < l.kg * 2),
              name: String(user.name || '').split(' ')[0].slice(0, 20)
            };
            const turn = haggleTurn({ base: q0.base, floorPercent: Number(settings.bargain.floorPercent) || 0, offer: b.offer, kind: b.hg, state: st, c, seed: `${user.id}|${today}|${key}` });
            st = turn.state;
          }
        }
        await sql`UPDATE qv_users SET haggle = ${st ? JSON.stringify({ day: today, key, s: st }) : null}::jsonb WHERE id = ${user.id}`;
      }
    }
    const probe = await quote(user, { ...b, offer: null });
    if (st && st.base !== probe.base) st = null; // the price changed (e.g. evening discount began): start over
    const { floor, ...q } = st && st.agreed ? await quote(user, { ...b, offer: st.agreed }) : probe;
    const last = st ? [...st.log].reverse().find((x) => x.who === 'him') : null;
    let bargain = st ? { status: last ? last.status : 'counter', ask: st.ask, agreed: st.agreed, final: st.final, log: st.log } : null;
    if (limited) bargain = { ...(bargain || { log: [] }), status: 'limit', say: limitWords() };
    return { ...q, bargain };
  },
  async parse(ctx, b) { return parseOrderText(str(b.text, 500), await getProducts()); },
  async order(ctx, b) { const { groupCode, ...rest } = b; await must(`order:${ctx.user.id}`, 20, 3600); return publicOrder(await createOrder(ctx.user, { ...rest, appUrl: ctx.appUrl })); },
  async orders(ctx) { return (await userOrders(ctx.user.id)).map(publicOrder); },
  async cancel(ctx, b) { return publicOrder(await clientCancel(ctx.user, b.id, ctx.appUrl)); },
  async confirm(ctx, b) { return publicOrder(await confirmWeight(ctx.user, b.id, !!b.accept, ctx.appUrl)); },
  async coming(ctx, b) {
    const now = Date.now();
    // once per 10 minutes per order, and only while it is open: no spamming the butcher
    const rows = await sql`UPDATE qv_orders SET times = COALESCE(times, '{}'::jsonb) || jsonb_build_object('c', ${now}::bigint)
      WHERE id = ${oid(b.id)} AND user_id = ${ctx.user.id} AND status = 'active'
        AND COALESCE((times->>'c')::bigint, 0) < ${now - 600000}::bigint RETURNING *`;
    if (!rows[0]) return { ok: true, skipped: true };
    await notifyAdminsText(`🚶 #${rows[0].id}: mijoz rastaga yo‘lga chiqdi${b.minutes ? ` (~${Number(b.minutes)} daqiqa)` : ''}. ${esc(rows[0].name || '')}`);
    return { ok: true };
  },
  async rate(ctx, b) {
    const r = Math.max(1, Math.min(5, Number(b.rating) || 5));
    const rows = await sql`UPDATE qv_orders SET rating = ${r}, review = ${line(b.review, 500)}
      WHERE id = ${oid(b.id)} AND user_id = ${ctx.user.id} AND status = 'done' AND rating IS NULL RETURNING *`;
    if (!rows[0]) throw new UserError('not_found', 'Faqat yakunlangan buyurtmani bir marta baholash mumkin');
    if (r <= 3 || b.review) await notifyAdminsText(`⭐ #${rows[0].id}: ${'★'.repeat(r)}${'☆'.repeat(5 - r)}${b.review ? '\n' + esc(rows[0].review) : ''}`, b.review ? { reply_markup: reviewKb(rows[0].id) } : {});
    return publicOrder(orderOut(rows[0]));
  },
  async reviews(ctx, b) { return productReviews(str(b.pid, 40), b.before); },
  // What is in the cart now, so a forgotten one can be remembered once (lib/jobs.js). The same cart is not "new" again.
  async cartSave(ctx, b) {
    const items = mergeLines(normItems((Array.isArray(b.items) ? b.items : []).slice(0, 20), await getProducts()));
    if (!items.length) await sql`UPDATE qv_users SET cart = NULL WHERE id = ${ctx.user.id}`;
    else await sql`UPDATE qv_users SET cart = ${JSON.stringify(items)}::jsonb, cart_at = now() WHERE id = ${ctx.user.id} AND cart IS DISTINCT FROM ${JSON.stringify(items)}::jsonb`;
    return { ok: true };
  },
  async favSave(ctx, b) {
    const favs = normItems((Array.isArray(b.favs) ? b.favs : []).slice(0, 12), await getProducts());
    await sql`UPDATE qv_users SET favs = ${JSON.stringify(favs)}::jsonb WHERE id = ${ctx.user.id}`;
    return favs;
  },
  async wait(ctx, b) { await must(`wait:${ctx.user.id}`, 60, 3600); return setWait(ctx.user.id, str(b.pid, 40), !!b.on); },
  async complaint(ctx, b) {
    const rows = await sql`SELECT * FROM qv_orders WHERE id = ${oid(b.id)} AND user_id = ${ctx.user.id}`;
    if (!rows[0]) throw new UserError('not_found', 'Buyurtma topilmadi');
    const text = line(b.text, 1000);
    if (text.length < 3 && !b.photo) throw new UserError('empty', 'Muammoni yozing yoki rasm qo‘shing');
    const [{ perOrder, perDay }] = await sql`SELECT count(*) FILTER (WHERE order_id = ${rows[0].id})::int AS "perOrder",
        count(*) FILTER (WHERE created_at > now() - interval '1 day')::int AS "perDay" FROM qv_complaints WHERE user_id = ${ctx.user.id}`;
    if (perOrder >= 3 || perDay >= 5) throw new UserError('limit', 'Shikoyatingiz qabul qilingan. Qassob siz bilan bog‘lanadi');
    const caption = `⚠️ Shikoyat #${rows[0].id} — ${ctx.user.name || ''} ${rows[0].phone || ''}\n${text}`;
    let photo = '';
    if (b.photo) photo = (await uploadPhoto(b.photo, caption)).fileId;
    await sql`INSERT INTO qv_complaints (order_id, user_id, text, photo) VALUES (${rows[0].id}, ${ctx.user.id}, ${text}, ${photo})`;
    if (!b.photo) await notifyAdminsText(esc(caption)); else if (ADMIN_IDS.length > 1) await notifyAdminsText(esc(caption) + '\n(rasm birinchi admin chatida)');
    return { ok: true };
  },
  async payLink(ctx, b) {
    await must(`pay:${ctx.user.id}`, 20, 600);
    const kind = b.kind === 'dep' || b.kind === 'share' ? b.kind : 'order';
    return invoiceLink(kind, b.id, ctx.user.id);
  },
  async shareGet(ctx) { return shareState(ctx.user.id); },
  async shareBook(ctx, b) { return bookShare(ctx.user, b); },
  async shareCancel(ctx, b) { return cancelShare(b.id, ctx.user.id); },
  async profile(ctx, b) {
    await must(`profile:${ctx.user.id}`, 60, 600);
    const lang = b.lang === 'ru' ? 'ru' : 'uz';
    const notif = { status: b.notif ? b.notif.status !== false : true, fresh: !!(b.notif && b.notif.fresh), friday: !!(b.notif && b.notif.friday), evening: !!(b.notif && b.notif.evening), ads: b.notif ? b.notif.ads !== false : true, cart: b.notif ? b.notif.cart !== false : true };
    const rows = await sql`UPDATE qv_users SET lang = ${lang}, notif = ${JSON.stringify(notif)}::jsonb, phone = COALESCE(NULLIF(${cleanPhone(b.phone)}, ''), phone),
      addresses = ${JSON.stringify(sanitizeAddresses(b.addresses))}::jsonb WHERE id = ${ctx.user.id} RETURNING *`;
    return publicUser(userOut(rows[0]));
  },
  // The customer's own data, erased at his word (lib/guard.js). Not while the butcher still has to bring him something.
  async forget(ctx) {
    const [{ o }] = await sql`SELECT count(*)::int AS o FROM qv_orders WHERE user_id = ${ctx.user.id} AND status = 'active'`;
    const [{ h }] = await sql`SELECT count(*)::int AS h FROM qv_shares WHERE user_id = ${ctx.user.id} AND status = 'active'`;
    if (o || h) throw new UserError('active', ctx.user.lang === 'ru' ? 'У вас есть открытый заказ. Удалить можно после его завершения' : 'Ochiq buyurtmangiz bor. U yakunlangach o‘chirish mumkin');
    await must(`forget:${ctx.user.id}`, 3, 86400);
    await forgetUser(ctx.user.id); await note(ctx.user.id, 'forget');
    return { ok: true };
  },
  // Name, phone and address in one step, right in the app: the same data the bot asks for (lib/register.js).
  // Also used later to change them. A half-finished registration in the chat is closed, with its keyboard.
  async register(ctx, b) {
    await must(`register:${ctx.user.id}`, 20, 3600);
    const name = line(b.name, 40), phone = cleanPhone(b.phone);
    if (name.length < 2 || !/\p{L}/u.test(name)) throw new UserError('name', 'Ismingizni harflar bilan yozing');
    if (!phone) throw new UserError('phone', 'Telefon raqamingizni to‘g‘ri kiriting');
    const [addr] = b.address ? sanitizeAddresses([b.address]) : [];
    const list = addr ? sanitizeAddresses([addr, ...(ctx.user.addresses || []).filter((a) => a.text !== addr.text)]) : ctx.user.addresses || [];
    const rows = await sql`UPDATE qv_users SET name = ${name}, phone = ${phone}, addresses = ${JSON.stringify(list)}::jsonb, registered = true, forgotten = false, reg_step = NULL WHERE id = ${ctx.user.id} RETURNING *`;
    if (ctx.user.reg_step) await tgSafe('sendMessage', { chat_id: ctx.user.id, text: ctx.user.lang === 'ru' ? '✅ Готово, вы зарегистрированы.' : '✅ Tayyor, ro‘yxatdan o‘tdingiz.', reply_markup: { remove_keyboard: true } });
    return publicUser(userOut(rows[0]));
  },
  async subSave(ctx, b) {
    const items = mergeLines(normItems((Array.isArray(b.items) ? b.items : []).slice(0, 10), await getProducts()));
    if (!items.length) throw new UserError('empty', 'Mahsulot tanlang');
    const wd = Math.max(0, Math.min(6, Number(b.weekday) || 0));
    const [{ c }] = await sql`SELECT count(*)::int AS c FROM qv_subscriptions WHERE user_id = ${ctx.user.id} AND active`;
    if (c >= 3) throw new UserError('limit', 'Ko‘pi bilan 3 ta doimiy buyurtma');
    await sql`INSERT INTO qv_subscriptions (user_id, items, weekday) VALUES (${ctx.user.id}, ${JSON.stringify(items)}::jsonb, ${wd})`;
    return sql`SELECT * FROM qv_subscriptions WHERE user_id = ${ctx.user.id} AND active ORDER BY id`;
  },
  async subDelete(ctx, b) {
    await sql`UPDATE qv_subscriptions SET active = false WHERE id = ${oid(b.id)} AND user_id = ${ctx.user.id}`;
    return sql`SELECT * FROM qv_subscriptions WHERE user_id = ${ctx.user.id} AND active ORDER BY id`;
  },
  async groupCreate(ctx, b) {
    const [{ c }] = await sql`SELECT count(*)::int AS c FROM qv_groups WHERE owner = ${ctx.user.id} AND created_at > now() - interval '1 day'`;
    if (c >= 5) throw new UserError('limit', 'Bugun yetarlicha guruh ochdingiz');
    const items = mergeLines(normItems((Array.isArray(b.items) ? b.items : []).slice(0, 10), await getProducts()));
    if (!items.length) throw new UserError('empty', 'Avval savatga mahsulot qo‘shing');
    const code = crypto.randomBytes(5).toString('hex').toUpperCase();
    await sql`INSERT INTO qv_groups (code, owner, members) VALUES (${code}, ${ctx.user.id}, ${JSON.stringify([{ uid: ctx.user.id, name: ctx.user.name || 'Men', items }])}::jsonb)`;
    return groupView(code, ctx.user);
  },
  async groupGet(ctx, b) { return groupView(str(b.code, 12).toUpperCase(), ctx.user); },
  async groupJoin(ctx, b) {
    if (await over(`group:${ctx.user.id}`, 10)) throw new SlowDown();
    const code = str(b.code, 12).toUpperCase();
    const rows = await sql`SELECT * FROM qv_groups WHERE code = ${code}`;
    const g = rows[0];
    if (!g) await must(`group:${ctx.user.id}`, 10, 600);
    if (!g || g.status !== 'open') throw new UserError('closed', 'Guruh yopilgan');
    const items = mergeLines(normItems((Array.isArray(b.items) ? b.items : []).slice(0, 10), await getProducts()));
    if (g.members.filter((m) => Number(m.uid) !== ctx.user.id).length >= 15) throw new UserError('full', 'Guruhda joy qolmadi');
    const mine = items.length ? [{ uid: ctx.user.id, name: ctx.user.name || 'Qo‘shni', items }] : [];
    // replace only this member's share inside the database, so two neighbours joining at once both stay in
    const upd = await sql`UPDATE qv_groups SET members = COALESCE((SELECT jsonb_agg(m) FROM jsonb_array_elements(members) m WHERE (m->>'uid')::bigint <> ${ctx.user.id}), '[]'::jsonb) || ${JSON.stringify(mine)}::jsonb
      WHERE code = ${code} AND status = 'open' RETURNING code`;
    if (!upd.length) throw new UserError('closed', 'Guruh yopilgan');
    if (items.length && Number(g.owner) !== ctx.user.id && !g.members.some((m) => Number(m.uid) === ctx.user.id) && await allow(`joined:${code}:${ctx.user.id}`, 1, 86400)) await tgSafe('sendMessage', { chat_id: Number(g.owner), text: `👥 ${ctx.user.name || 'Qo‘shni'} guruh buyurtmangizga qo‘shildi (${code}).` });
    return groupView(code, ctx.user);
  },
  async groupSubmit(ctx, b) {
    const code = str(b.code, 12).toUpperCase();
    // claim the group first: a double tap cannot create two orders
    const rows = await sql`UPDATE qv_groups SET status = 'ordering' WHERE code = ${code} AND owner = ${ctx.user.id} AND status = 'open' RETURNING *`;
    const g = rows[0];
    if (!g) {
      const ex = (await sql`SELECT owner FROM qv_groups WHERE code = ${code}`)[0];
      if (!ex || Number(ex.owner) !== ctx.user.id) throw new UserError('forbidden', 'Faqat guruh egasi buyurtma bera oladi');
      throw new UserError('closed', 'Guruh buyurtmasi allaqachon berilgan');
    }
    const items = mergeLines(g.members.flatMap((m) => m.items || []));
    const names = g.members.map((m) => `${m.name}: ${(m.items || []).map((i) => i.pid + ' ' + i.kg + 'kg').join(', ')}`).join('; ');
    let order;
    try {
      const { groupCode, ...rest } = b;
      order = await createOrder(ctx.user, { ...rest, items, groupCode: code, comment: [str(b.comment, 150), names].filter(Boolean).join(' | ').slice(0, 300), appUrl: ctx.appUrl });
    } catch (e) {
      await sql`UPDATE qv_groups SET status = 'open' WHERE code = ${code} AND status = 'ordering'`;
      throw e;
    }
    await sql`UPDATE qv_groups SET status = 'ordered', order_id = ${order.id} WHERE code = ${code}`;
    for (const m of g.members) if (Number(m.uid) !== ctx.user.id) await tgSafe('sendMessage', { chat_id: Number(m.uid), text: `👥 Guruh buyurtmasi #${order.id} berildi. Ulushingizni ${ctx.user.name || 'guruh egasi'} bilan kelishing.` });
    return publicOrder(order);
  }
};

// the panel's advertising page: the ready banners and what his own advertisement can use
const adPage = async (url) => ({ ...(await adsState(url)), promos: (await livePromos()).map((p) => ({ code: p.code, kind: p.kind, value: Number(p.value) })) });

// ---------------- butcher (admin) actions ----------------
const admin = {
  async boot(ctx) {
    // tidy up forgotten orders at most once an hour, whenever the butcher opens the panel
    const st0 = await getSettings();
    if (!st0.lastStale || Date.now() - Number(st0.lastStale) > 3600e3) {
      await setSettingKey('lastStale', Date.now());
      await closeStale(ctx.appUrl, 20);
    }
    const [settings, products] = await Promise.all([getSettings(), getProducts(true)]);
    const active = await sql`SELECT * FROM qv_orders WHERE status = 'active' ORDER BY COALESCE(scheduled, created_at::date), id`;
    const recent = await sql`SELECT * FROM qv_orders WHERE status <> 'active' ORDER BY id DESC LIMIT 40`;
    const complaints = await sql`SELECT c.*, o.name, o.phone FROM qv_complaints c LEFT JOIN qv_orders o ON o.id = c.order_id WHERE c.status = 'open' ORDER BY c.id DESC LIMIT 30`;
    const people = await sql`SELECT id, no_shows, blocked FROM qv_users WHERE id IN (SELECT user_id FROM qv_orders WHERE status = 'active'
      UNION SELECT user_id FROM (SELECT user_id FROM qv_orders WHERE status <> 'active' ORDER BY id DESC LIMIT 40) r)`;
    const who = Object.fromEntries(people.map((u) => [Number(u.id), { noShows: Number(u.no_shows) || 0, blocked: !!u.blocked }]));
    const add = (row) => { const o = orderOut(row); return { ...o, etas: etaChoices(o), customer: who[Number(o.user_id)] || { noShows: 0, blocked: false } }; };
    const blocked = await sql`SELECT id, name, phone, no_shows FROM qv_users WHERE blocked ORDER BY name LIMIT 100`;
    return { settings, products, waits: await waitCounts(), active: active.map(add), recent: recent.map(add), complaints, stats: await stats(), admins: ADMIN_IDS,
      blocked: blocked.map((u) => ({ ...u, id: Number(u.id) })), checklist: checklist(settings, products), shares: settings.share.enabled ? await adminShares() : null,
      bot: await getMe().then((m) => m.username, () => ''), reviewsNew: (await sql`SELECT count(*)::int AS c FROM qv_orders WHERE rating IS NOT NULL AND COALESCE(review, '') <> '' AND review_ok IS NULL`)[0].c };
  },
  async security() { return securityState(); },
  async reviews() { return adminReviews(); },
  async reviewSet(ctx, b) { if (!(await setReview(b.id, b.ok))) throw new UserError('not_found', 'Fikr topilmadi'); return adminReviews(); },
  async promos() { return listPromos(); },
  async promoSave(ctx, b) { const r = await savePromo(b.promo || {}); if (r.error) throw new UserError('promo', r.error); return listPromos(); },
  async promoDelete(ctx, b) {
    const code = cleanCode(b.code);
    const [{ c }] = await sql`SELECT count(*)::int AS c FROM qv_orders WHERE promo->>'code' = ${code}`;
    if (c) await sql`UPDATE qv_promos SET active = false WHERE code = ${code}`; else await sql`DELETE FROM qv_promos WHERE code = ${code}`; // a used code keeps its numbers
    return listPromos();
  },
  async costs(ctx, b) {
    for (const [id, v] of Object.entries(b.costs && typeof b.costs === 'object' ? b.costs : {}).slice(0, 100)) await sql`UPDATE qv_products SET cost_price = ${Math.max(0, Math.min(10000000, Math.round(Number(v) || 0)))} WHERE id = ${str(id, 40)}`;
    return { products: await getProducts(true), stats: await stats() };
  },
  async report(ctx) { const d = await dayReport(), text = reportText(d); await tg('sendMessage', { chat_id: ctx.user.id, text, parse_mode: 'HTML' }); return d; },
  async videoOff() { const s = await getSettings(); s.todayPost = { ...s.todayPost, video: '', poster: '' }; await saveSettings(s); return s; },
  async noShow(ctx, b) { return noShow(b.id, ctx.appUrl); },
  async block(ctx, b) { await setBlocked(b.userId, !!b.blocked); return { ok: true }; },
  async stock(ctx, b) {
    const id = str(b.id, 40);
    const today = localNow().ymd;
    if (b.kg === null || b.kg === '' || b.kg === undefined) {
      await sql`UPDATE qv_products SET day_kg = NULL WHERE id = ${id}`;
    } else {
      const kg = Math.max(0, Math.min(5000, Number(b.kg) || 0));
      // "how much is on the counter now": what is already reserved today stays reserved
      await sql`UPDATE qv_products SET day_kg = CASE WHEN day_date = ${today}::date THEN COALESCE(sold_kg, 0) + ${kg} ELSE ${kg} END,
          sold_kg = CASE WHEN day_date = ${today}::date THEN COALESCE(sold_kg, 0) ELSE 0 END, day_date = ${today}::date WHERE id = ${id}`;
    }
    waitsSoon(ctx.appUrl);
    return getProducts(true);
  },
  async shares() { return adminShares(); },
  async shareCancel(ctx, b) { return cancelShare(b.id); },
  async backup(ctx) {
    const r = await sendBackup(ctx.user.id);
    // the file holds every customer's phone: the other butchers hear that it was taken
    if (ADMIN_IDS.length > 1) await notifyAdminsText(`🛡 Zaxira nusxa yuklab olindi: ${esc(ctx.user.name || '')} (<code>${ctx.user.id}</code>)`);
    return r;
  },
  async announce(ctx, b) {
    if (b.send) await announceStep(ctx.appUrl, 200);
    return announceState();
  },
  // CRM: customers with their totals, newest activity first
  async customers(ctx, b) {
    const q = str(b.q, 60).trim();
    const like = '%' + q.replace(/[%_\\]/g, '') + '%';
    const digits = q.replace(/\D/g, '');
    const f = ['blocked', 'noshow', 'new', 'unreg'].includes(b.filter) ? b.filter : 'all';
    const off = Math.max(0, Math.min(5000, Number(b.offset) || 0));
    const rows = await sql`SELECT u.id, u.name, u.username, u.phone, u.registered, u.blocked, u.no_shows, u.bonus, u.gifts, u.loyal_kg, u.created_at, u.last_seen, u.bot_blocked,
        COALESCE(o.done, 0)::int AS done, COALESCE(o.spent, 0)::bigint AS spent, o.last_at, COALESCE(o.active, 0)::int AS active
      FROM qv_users u LEFT JOIN (SELECT user_id, count(*) FILTER (WHERE status = 'done') AS done, sum(COALESCE(final_total, total)) FILTER (WHERE status = 'done') AS spent,
          max(created_at) AS last_at, count(*) FILTER (WHERE status = 'active') AS active FROM qv_orders GROUP BY user_id) o ON o.user_id = u.id
      WHERE (${q} = '' OR u.name ILIKE ${like} OR (${digits} <> '' AND (regexp_replace(COALESCE(u.phone, ''), '[^0-9]', '', 'g') LIKE ${'%' + digits + '%'} OR u.id::text = ${digits})))
        AND (${f} = 'all' OR (${f} = 'blocked' AND u.blocked) OR (${f} = 'noshow' AND u.no_shows > 0) OR (${f} = 'new' AND u.created_at > now() - interval '7 days') OR (${f} = 'unreg' AND NOT u.registered))
      ORDER BY COALESCE(o.last_at, u.last_seen) DESC NULLS LAST LIMIT 50 OFFSET ${off}`;
    const [{ total, regd, blk }] = await sql`SELECT count(*)::int AS total, count(*) FILTER (WHERE registered)::int AS regd, count(*) FILTER (WHERE blocked)::int AS blk FROM qv_users`;
    return { list: rows.map((u) => ({ ...u, id: Number(u.id), spent: Number(u.spent), loyal_kg: Number(u.loyal_kg) || 0 })), total, registered: regd, blocked: blk };
  },
  async customer(ctx, b) {
    const u = await getUser(Number(b.id));
    if (!u) throw new UserError('not_found', 'Mijoz topilmadi');
    const orders = await sql`SELECT * FROM qv_orders WHERE user_id = ${u.id} ORDER BY id DESC LIMIT 30`;
    const shares = await sql`SELECT id, count, amount, paid, status, event FROM qv_shares WHERE user_id = ${u.id} ORDER BY id DESC LIMIT 10`;
    return { user: u, orders: orders.map(orderOut), shares };
  },
  async messageUser(ctx, b) {
    const text = str(b.text, 1000).trim();
    if (!text) throw new UserError('empty', 'Xabar matnini yozing');
    const s = await getSettings();
    const ok = await tgSafe('sendMessage', { chat_id: Number(b.userId), text: `💬 ${s.shop.name}: ${text}` });
    if (!ok) throw new UserError('send', 'Yuborilmadi: mijoz botni to‘xtatgan bo‘lishi mumkin');
    return { ok: true };
  },
  async stage(ctx, b) { return setStage(b.id, Number(b.stage), ctx.appUrl, b.eta); },
  async weigh(ctx, b) {
    let photo = null;
    if (b.photo) photo = (await uploadPhoto(b.photo, `⚖️ #${Number(b.id)} tarozi`)).fileId;
    return weigh(b.id, (b.kgs || []).map(Number), photo, ctx.appUrl);
  },
  async cancel(ctx, b) { return cancel(b.id, str(b.reason, 200), ctx.appUrl); },
  async message(ctx, b) {
    const rows = await sql`SELECT * FROM qv_orders WHERE id = ${Number(b.id)}`;
    if (!rows[0]) throw new UserError('not_found', 'Buyurtma topilmadi');
    const text = str(b.text, 1000).trim();
    if (!text) throw new UserError('empty', 'Xabar bo‘sh');
    await tg('sendMessage', { chat_id: Number(rows[0].user_id), text: `🥩 Qassobdan (#${rows[0].id}):\n${text}` });
    return { ok: true };
  },
  async product(ctx, b) {
    const p = b.product || {};
    const id = str(p.id, 40).toLowerCase().replace(/[^a-z0-9_-]/g, '');
    if (!id) throw new UserError('id', 'Mahsulot kodi kerak (lotin harflarida)');
    const cuts = (Array.isArray(p.cuts) ? p.cuts : ['butun']).filter((c) => ['kubik', 'qiyma', 'steyk', 'butun', 'arra'].includes(c));
    await sql`INSERT INTO qv_products (id, group_id, name_uz, name_ru, desc_uz, desc_ru, price, stock, wholesale_kg, wholesale_price, is_bone, cuts, sort, active)
      VALUES (${id}, ${p.is_bone ? 'suyak' : 'gosht'}, ${str(p.name_uz, 60)}, ${str(p.name_ru, 60)}, ${str(p.desc_uz, 160)}, ${str(p.desc_ru, 160)}, ${Math.max(0, Math.round(Number(p.price) || 0))},
        ${['bor', 'kam', 'tugadi'].includes(p.stock) ? p.stock : 'bor'}, ${Math.max(0, Number(p.wholesale_kg) || 0)}, ${Math.max(0, Number(p.wholesale_price) || 0)}, ${!!p.is_bone},
        ${JSON.stringify(cuts.length ? cuts : ['butun'])}::jsonb, ${Number(p.sort) || 0}, ${p.active !== false})
      ON CONFLICT (id) DO UPDATE SET group_id = EXCLUDED.group_id, name_uz = EXCLUDED.name_uz, name_ru = EXCLUDED.name_ru, desc_uz = EXCLUDED.desc_uz, desc_ru = EXCLUDED.desc_ru,
        price = EXCLUDED.price, stock = EXCLUDED.stock, wholesale_kg = EXCLUDED.wholesale_kg, wholesale_price = EXCLUDED.wholesale_price, is_bone = EXCLUDED.is_bone,
        cuts = EXCLUDED.cuts, sort = EXCLUDED.sort, active = EXCLUDED.active`;
    await sql`UPDATE qv_products SET cost_price = ${Math.max(0, Math.round(Number(p.cost_price) || 0))} WHERE id = ${id}`;
    waitsSoon(ctx.appUrl);
    return getProducts(true);
  },
  // the price of one product and its discount, apart from the long product form
  async price(ctx, b) {
    const id = str(b.id, 40), int = (v) => Math.max(0, Math.round(Number(v) || 0)), p = (await getProducts(true)).find((x) => x.id === id);
    if (!p) throw new UserError('id', 'Mahsulot topilmadi');
    const price = int(b.price), sale = int(b.sale_price), w = b.wholesale_price == null ? p.wholesale_price : int(b.wholesale_price), until = String(b.sale_until || '');
    if (price < 1000 || price > 5000000) throw new UserError('price', 'Narxni to‘liq yozing, masalan 108000');
    if (sale && sale >= price) throw new UserError('sale', 'Chegirmadagi narx oddiy narxdan past bo‘lsin');
    if (sale && sale < price * 0.3) throw new UserError('sale', 'Chegirma 70% dan oshmasin. Narxni tekshiring');
    if (w && w >= price) throw new UserError('wholesale', 'Ulgurji narx oddiy narxdan past bo‘lsin');
    if (sale && until && (!/^\d{4}-\d{2}-\d{2}$/.test(until) || isNaN(Date.parse(until)) || until < localNow().ymd)) throw new UserError('until', 'Chegirma kunini tekshiring');
    await sql`UPDATE qv_products SET price = ${price}, wholesale_price = ${w}, sale_price = ${sale}, sale_until = ${sale && until ? until : null}::date WHERE id = ${id}`;
    return getProducts(true);
  },
  async productPhoto(ctx, b) {
    const { fileId } = await uploadPhoto(b.photo, `🖼 ${str(b.id, 40)}`);
    await sql`UPDATE qv_products SET photo = ${fileId} WHERE id = ${str(b.id, 40)}`;
    return getProducts(true);
  },
  async settings(ctx, b) {
    const incoming = b.settings && typeof b.settings === 'object' && !Array.isArray(b.settings) ? b.settings : {};
    const cur = await getSettings();
    const s = safeSettings(mergeSettings({ ...cur, ...incoming }));
    // progress kept by the server (announcements, daily jobs) is never replaced by the panel's older copy
    for (const k of ['lastStale', 'lastEvening', 'lastBackup', 'lastFriday']) s[k] = cur[k];
    s.todayPost = cur.todayPost;
    s.announce = { ...(cur.announce || {}), enabled: incoming.announce ? incoming.announce.enabled !== false : (cur.announce || {}).enabled !== false };
    await saveSettings(s);
    return s;
  },
  async post(ctx, b) {
    const s = await getSettings();
    let photo = s.todayPost && s.todayPost.photo;
    if (b.photo) photo = (await uploadPhoto(b.photo, '📸 Bugungi go‘sht')).fileId;
    const day = localNow().ymd, clip = s.todayPost && s.todayPost.date === day ? { video: s.todayPost.video || '', poster: s.todayPost.poster || '' } : { video: '', poster: '' };
    s.todayPost = { ...clip, photo: photo || '', text: str(b.text, 300), date: day };
    await saveSettings(s);
    let sent = 0;
    if (b.broadcast) {
      const users = await sql`SELECT id FROM qv_users WHERE NOT bot_blocked AND COALESCE((notif->>'fresh')::boolean, true) ORDER BY last_seen DESC LIMIT 900`;
      const kb = { inline_keyboard: [[{ text: '🥩 Buyurtma berish', web_app: { url: ctx.appUrl } }]] };
      for (let i = 0; i < users.length; i += 25) {
        const chunk = users.slice(i, i + 25);
        const res = await Promise.all(chunk.map((u) => (clip.video
          ? tgSafe('sendVideo', { chat_id: Number(u.id), video: clip.video, caption: s.todayPost.text || 'Bugungi yangi go‘sht', reply_markup: kb })
          : photo
          ? tgSafe('sendPhoto', { chat_id: Number(u.id), photo, caption: s.todayPost.text || 'Bugungi yangi go‘sht', reply_markup: kb })
          : tgSafe('sendMessage', { chat_id: Number(u.id), text: s.todayPost.text || 'Bugungi yangi go‘sht', reply_markup: kb }))));
        sent += res.filter(Boolean).length;
        if (i + 25 < users.length) await new Promise((r) => setTimeout(r, 1100));
      }
    }
    return { settings: s, sent };
  },
  // banners of the bot: look at one, or send it to everybody (once a day)
  async ads(ctx) { return adPage(ctx.appUrl); },
  async adSend(ctx, b) {
    const r = await sendAd(str(b.id, 20), ctx.appUrl, { me: b.me ? ctx.user.id : 0, extra: str(b.extra, 200) });
    if (r.error) throw new UserError('ad', r.error);
    return { ...r, state: await adPage(ctx.appUrl) };
  },
  async adOwn(ctx, b) {
    const r = await sendOwn({ text: b.text, photo: b.photo, promo: str(b.promo, 20) }, ctx.appUrl, { me: b.me ? ctx.user.id : 0 });
    if (r.error) throw new UserError('ad', r.error);
    return { ...r, state: await adPage(ctx.appUrl) };
  },
  // advertising links and their numbers
  async links() { return listLinks(); },
  async linkSave(ctx, b) { const r = await saveLink(b.link || {}); if (r.error) throw new UserError('link', r.error); return { ...(await listLinks()), code: r.code }; },
  async linkDelete(ctx, b) { await deleteLink(str(b.code, 20)); return listLinks(); },
  async upload(ctx, b) { return { fileId: (await uploadPhoto(b.photo, '📄 Fayl')).fileId }; },
  async complaintDone(ctx, b) {
    await sql`UPDATE qv_complaints SET status = 'closed' WHERE id = ${Number(b.id)}`;
    return sql`SELECT c.*, o.name, o.phone FROM qv_complaints c LEFT JOIN qv_orders o ON o.id = c.order_id WHERE c.status = 'open' ORDER BY c.id DESC LIMIT 30`;
  },
  async stats() { return stats(); }
};

async function stats() {
  // orders are counted on the day they were made, money on the day it was earned (lib/report.js)
  const days = await sql`SELECT (created_at AT TIME ZONE 'Asia/Tashkent')::date AS d, count(*)::int AS orders,
      COALESCE(sum(CASE WHEN status <> 'cancelled' AND offer IS NOT NULL THEN base - goods END), 0)::bigint AS discount,
      count(*) FILTER (WHERE status = 'cancelled')::int AS cancelled
    FROM qv_orders WHERE created_at > now() - interval '7 days' GROUP BY 1`;
  const top = await sql`SELECT it->>'name_uz' AS name, sum((it->>'kg')::numeric)::float AS kg FROM qv_orders, jsonb_array_elements(items) it
    WHERE status <> 'cancelled' AND created_at > now() - interval '30 days' GROUP BY 1 ORDER BY 2 DESC LIMIT 5`;
  const [{ users }] = await sql`SELECT count(*)::int AS users FROM qv_users`;
  const [{ rating }] = await sql`SELECT round(avg(rating)::numeric, 1)::float AS rating FROM qv_orders WHERE rating IS NOT NULL`;
  const money = await moneyByDay(7);
  const costSet = (await sql`SELECT count(*)::int AS n FROM qv_products WHERE cost_price > 0`)[0].n > 0;
  const made = Object.fromEntries(days.map((d) => [new Date(d.d).toISOString().slice(0, 10), d]));
  return { days: [...new Set([...Object.keys(made), ...Object.keys(money)])].sort().reverse().slice(0, 7).map((d) => {
    const x = made[d] || { orders: 0, discount: 0, cancelled: 0 }, m = money[d] || { revenue: 0, cost: 0, full: true };
    return { d, orders: x.orders, cancelled: x.cancelled, discount: Number(x.discount), revenue: m.revenue, cost: m.cost, profit: costSet ? m.revenue - m.cost : null, costFull: m.full };
  }), top, users, rating, costSet };
}

// the only requests that may be large
const PHOTO = new Set(['complaint', 'admin.weigh', 'admin.productPhoto', 'admin.post', 'admin.upload', 'admin.adOwn']);
// written to the journal: what changes money, data or access
const JOURNAL = { settings: () => '', costs: () => '', product: (b) => b.product && b.product.id, price: (b) => `${str(b.id, 40)}: ${Number(b.price) || 0}${Number(b.sale_price) ? `, chegirmada ${Number(b.sale_price)}${b.sale_until ? ` (${str(b.sale_until, 10)} gacha)` : ''}` : ''}`, promoSave: (b) => b.promo && b.promo.code, promoDelete: (b) => b.code, block: (b) => `${b.userId} ${b.blocked ? 'bloklandi' : 'ochildi'}`, noShow: (b) => '#' + b.id,
  stock: (b) => `${b.id}: ${b.kg == null || b.kg === '' ? 'hisobsiz' : b.kg + ' kg'}`, reviewSet: (b) => `#${b.id} ${b.ok ? 'ko‘rsatildi' : 'yashirildi'}`, cancel: (b) => '#' + b.id, stage: (b) => `#${b.id} → ${b.stage}`, weigh: (b) => `#${b.id}: ${(Array.isArray(b.kgs) ? b.kgs : []).join(', ')} kg`, shareCancel: (b) => '#' + b.id, backup: () => 'barcha ma’lumotlar', announce: (b) => (b.send ? 'yuborildi' : null),
  linkSave: (b) => str(b.link && b.link.name, 40), linkDelete: (b) => str(b.code, 20), adSend: (b) => (b.me ? null : `${b.id} hammaga`), adOwn: (b) => (b.me ? null : `o‘z reklamasi hammaga${b.promo ? ', ' + str(b.promo, 20) : ''}`), post: (b) => (b.broadcast ? 'hammaga yuborildi' : 'ilovaga'), messageUser: (b) => String(b.userId) };
const own = (o, k) => (Object.hasOwn(o, k) && typeof o[k] === 'function' ? o[k] : null);

export default async function handler(req, res) {
  res.setHeader('cache-control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST kerak' });
  const photo = PHOTO.has(String((req.body && req.body.action) || ''));
  if (Number(req.headers['content-length'] || 0) > (photo ? 5 * 1024 * 1024 : 100 * 1024)) return res.status(413).json({ error: 'So‘rov juda katta', code: 'big' });
  const body = (req.body && typeof req.body === 'object') ? req.body : (() => { try { return JSON.parse(req.body || '{}'); } catch (e) { return {}; } })();
  const action = String(body.action || '');
  let showDetail = false;
  try {
    if (!BOT_TOKEN) throw new UserError('setup', 'Server sozlanmagan: Vercel’da BOT_TOKEN yo‘q');
    if (!hasDb) throw new UserError('setup', 'Server sozlanmagan: ma’lumotlar bazasi (Supabase yoki Neon) ulanmagan');
    await ensureDb();
    const auth = verifyInitData(req.headers['x-init-data'], 24 * 3600);
    if (!auth && verifyInitData(req.headers['x-init-data'], 1e9)) return res.status(401).json({ error: 'Ilova uzoq vaqt ochiq turdi. Uni yopib, qayta oching.\nОткройте приложение заново.', code: 'expired' });
    if (!burst(auth ? 'u:' + auth.user.id : 'ip:' + visitor(req), auth && isAdmin(auth.user.id) ? 600 : 120, 60)) throw new SlowDown();
    const ctx = { appUrl: appUrl(req), startParam: auth ? auth.startParam : '' };
    if (auth) {
      ctx.user = await upsertUser(auth.user, auth.startParam);
      if (ctx.user.blocked && !isAdmin(ctx.user.id)) throw new UserError('blocked', 'Akkauntingiz cheklangan. Qassob bilan bog‘laning.');
    }
    let fn;
    if (action.startsWith('admin.')) {
      if (!ctx.user || !isAdmin(ctx.user.id)) { if (ctx.user) await intruder(ctx.user, action); return res.status(403).json({ error: 'Bu bo‘lim faqat qassob uchun' }); }
      showDetail = true;
      fn = own(admin, action.slice(6));
    } else {
      fn = own(actions, action);
      if (fn && action !== 'boot' && !ctx.user) return res.status(401).json({ error: 'Ilovani Telegram orqali oching' });
      if (fn && ctx.user && !ctx.user.registered && !OPEN.has(action) && !isAdmin(ctx.user.id)) throw new UserError('register', ctx.user.lang === 'ru' ? 'Сначала зарегистрируйтесь' : 'Avval ro‘yxatdan o‘ting');
    }
    if (!fn) return res.status(404).json({ error: 'Noma’lum amal' });
    const data = await fn(ctx, body);
    if (showDetail) { const f = own(JOURNAL, action.slice(6)), d = f ? f(body) : null; if (f && d !== null) await note(ctx.user.id, action.slice(6), d); }
    dressSoon(ctx.appUrl);
    jobsSoon(ctx.appUrl);
    return res.status(200).json({ ok: true, data });
  } catch (e) {
    if (e instanceof SlowDown) return res.status(429).json({ error: e.message, code: e.code });
    if (e instanceof UserError) return res.status(400).json({ error: e.message, code: e.code });
    console.error(action, e);
    const why = dbErrorText(e);
    if (why) return res.status(503).json({ error: why, code: 'db' });
    const detail = ((e && e.code ? e.code + ': ' : '') + String((e && e.message) || e)).replace(/postgres(ql)?:\/\/\S+/g, '[url]').slice(0, 160);
    return res.status(500).json({ error: 'Serverda xatolik. Birozdan keyin qayta urinib ko‘ring.', ...(showDetail ? { detail } : {}) });
  }
}

// What is still missing before real customers see the app
function checklist(s, products) {
  const real = (v) => v && !/^\s*\[.*\]\s*$/.test(String(v));
  const active = products.filter((p) => p.active !== false);
  return [
    { ok: real(s.shop.bazaar) && real(s.shop.stall), t: 'Bozor nomi va rasta raqami', hint: 'Sozlamalar → Do‘kon' },
    { ok: real(s.shop.phone), t: 'Do‘kon telefoni', hint: 'Sozlamalar → Do‘kon' },
    { ok: s.shop.lat != null && s.shop.lng != null && Number(s.shop.lat) !== 0, t: 'Rasta joylashuvi (yetkazish narxi uchun)', hint: 'Sozlamalar → «Rastadaman»' },
    { ok: active.length > 0 && active.every((p) => p.photo), t: 'Har bir mahsulot rasmi', hint: 'Mahsulotlar → Rasm yuklash. Rasm bo‘lmasa, ilovada mol sxemasi ko‘rinadi', optional: true },
    { ok: active.length > 0 && active.every((p) => Number(p.price) > 0), t: 'Haqiqiy narxlar', hint: 'Mahsulotlar → Narx' },
    { ok: !!PAY_TOKEN, t: 'Karta to‘lovi (Click yoki Payme)', hint: 'BotFather → Payments, tokenni Vercel’ga PAYMENT_PROVIDER_TOKEN', optional: true },
    { ok: !!process.env.CRON_SECRET, t: 'CRON_SECRET', hint: 'Vercel → Environment Variables', optional: true },
    { ok: !!(s.legal && (s.legal.offer_uz || '').trim()), t: 'Oferta matni', hint: 'Sozlamalar → Oferta', optional: true }
  ];
}
