// Qoriev's — qassob paneli
const TG = window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initData ? window.Telegram.WebApp : null;
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmt = (n) => (n == null || isNaN(n) ? '—' : String(Math.round(Number(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ' '));
const kgT = (n) => String(Math.round(Number(n) * 1000) / 1000).replace('.', ',');
const CUTS = { kubik: 'Kubik', qiyma: 'Qiyma', steyk: 'Steyk', butun: 'Butun', arra: 'Arralangan' };
const DAYS = ['Ya', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh'];
const haptic = (t) => { try { TG && TG.HapticFeedback && (['success', 'error', 'warning'].includes(t) ? TG.HapticFeedback.notificationOccurred(t) : TG.HapticFeedback.impactOccurred('light')); } catch (e) {} };

const S = { tab: 'orders', data: null, settings: null, products: [], seen: new Set(JSON.parse(localStorage.getItem('qadm-seen') || '[]')), sheet: null, dirty: false, post: { text: '', photo: '', broadcast: false }, focus: Number((location.hash.match(/^#o(\d+)/) || [])[1]) || 0 };

async function api(action, data = {}) {
  const r = await fetch('/api/v1', { method: 'POST', headers: { 'content-type': 'application/json', 'x-init-data': TG ? TG.initData : '' }, body: JSON.stringify({ action, ...data }) });
  let j = {};
  try { j = await r.json(); } catch (e) {}
  if (!r.ok || !j.ok) { const e = new Error((j.error || 'Xatolik') + (j.detail ? ` [${j.detail}]` : '')); toast(e.message); haptic('error'); throw e; }
  return j.data;
}
let tt;
function toast(m) { clearTimeout(tt); $('#toast').innerHTML = `<div>${esc(m)}</div>`; tt = setTimeout(() => { $('#toast').innerHTML = ''; }, 2800); }
const ago = (d) => { const m = Math.round((Date.now() - new Date(d).getTime()) / 60000); return m < 1 ? 'hozir' : m < 60 ? m + ' daq oldin' : m < 1440 ? Math.round(m / 60) + ' soat oldin' : new Date(d).toLocaleDateString('uz-UZ'); };
const stageName = (o) => (o.status === 'cancelled' ? 'Bekor qilingan' : o.status === 'done' ? (o.mode === 'olib' ? 'Olib ketildi' : 'Yetkazildi') : ['Yangi', 'Qabul qilindi', o.confirm_needed ? 'Mijoz tasdig‘i kutilmoqda' : 'Tortildi', o.mode === 'olib' ? 'Tayyor, kutilmoqda' : 'Yo‘lda'][o.stage]);

function compress(file, max = 1280) {
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', 0.82)); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Rasm ochilmadi')); };
    img.src = url;
  });
}

// ---------------- rendering ----------------
function render() {
  const d = S.data;
  if (!d) return;
  const newCount = d.active.filter((o) => o.stage === 0).length;
  const tabs = [['orders', 'Buyurtmalar', newCount], ['products', 'Mahsulotlar'], ['settings', 'Sozlamalar'], ['post', 'Bugungi go‘sht'], ['stats', 'Hisobot'], ['complaints', 'Shikoyatlar', d.complaints.length]];
  $('#tabs').innerHTML = tabs.map(([id, l, c]) => `<button class="${S.tab === id ? 'on' : ''}" data-a="tab" data-v="${id}">${l}${c ? `<span class="cnt">${c}</span>` : ''}</button>`).join('');
  $('#sub').textContent = `${d.active.length} ta faol buyurtma · ${new Date().toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' })}`;
  const y = window.scrollY;
  $('#main').innerHTML = (VIEWS[S.tab] || VIEWS.orders)();
  linkLabels($('#main'));
  window.scrollTo(0, y);
  renderSheet();
}

// every field's caption is tied to its input, so screen readers announce what to type
let fid = 0;
function linkLabels(root) {
  root.querySelectorAll('.fld').forEach((f) => {
    const l = f.querySelector('label'), c = f.querySelector('input,select,textarea');
    if (!l || !c || l.htmlFor) return;
    if (!c.id) c.id = 'f' + (++fid);
    l.htmlFor = c.id;
  });
}

function orderCard(o) {
  const isNew = o.stage === 0 && o.status === 'active' && !S.seen.has(o.id);
  const items = o.items.map((i) => `• ${i.gift ? '🎁 ' : ''}${esc(i.name_uz)} — ${kgT(i.kg)} kg${i.actualKg != null ? ` → <b>${kgT(i.actualKg)} kg</b>` : ''}, ${CUTS[i.cut] || ''}${i.nofat ? ', yog‘siz' : ''}${i.saw && i.cut !== 'arra' ? ', arralab' : ''}`).join('\n');
  const a = o.address || {};
  const acts = [];
  if (o.status === 'active') {
    if (o.stage === 0) acts.push(`<button class="btn red sm" data-a="stage" data-id="${o.id}" data-v="1">Qabul qilish</button>`);
    if (o.stage <= 2 && !(o.stage === 2 && o.confirm_needed)) acts.push(`<button class="btn ${o.stage === 1 ? 'red' : 'ghost'} sm" data-a="weigh" data-id="${o.id}">${o.stage === 2 ? 'Qayta tortish' : '⚖️ Tortish'}</button>`);
    if (o.stage === 2 && !o.confirm_needed) acts.push(`<button class="btn red sm" data-a="stage" data-id="${o.id}" data-v="3">${o.mode === 'olib' ? 'Tayyor' : 'Yo‘lga chiqdi'}</button>`);
    if (o.stage === 3) acts.push(`<button class="btn red sm" data-a="stage" data-id="${o.id}" data-v="4">${o.mode === 'olib' ? 'Olib ketildi' : 'Yetkazildi'}</button>`);
    acts.push(`<button class="btn ghost sm" data-a="msg" data-id="${o.id}">Mijozga yozish</button>`);
    if (o.stage <= 1) acts.push(`<button class="btn ghost sm" style="color:#8C1F2E" data-a="cancel" data-id="${o.id}">Bekor qilish</button>`);
    if (o.mode === 'olib' && o.stage >= 1 && !o.paid) acts.push(`<button class="btn ghost sm" style="color:#8C1F2E" data-a="noShow" data-id="${o.id}">🚷 Kelmadi</button>`);
  }
  acts.push(`<button class="btn ghost sm" data-a="print" data-id="${o.id}">🖨 Chek</button>`);
  if (o.status !== 'active' && o.customer) acts.push(o.customer.blocked
    ? `<button class="btn ghost sm" data-a="block" data-u="${o.user_id}" data-v="0">Blokdan chiqarish</button>`
    : `<button class="btn ghost sm" style="color:#8C1F2E" data-a="block" data-u="${o.user_id}" data-v="1">🚫 Bloklash</button>`);
  const cu = o.customer || {};
  return `<div class="ord ${isNew ? 'new' : ''} ${S.focus === o.id ? 'focus' : ''}" id="o${o.id}">
    <div class="hd"><b>#${o.id}</b><span class="row" style="gap:6px;flex-wrap:wrap;justify-content:flex-end">${o.group_code ? `<span class="tag gold">👥 ${esc(o.group_code)}</span>` : ''}${o.scheduled ? `<span class="tag gold">📅 ${esc(o.scheduled)}</span>` : ''}${o.deposit ? `<span class="tag ${o.deposit_paid ? 'green' : 'red'}">💰 ${o.deposit_paid ? 'zaklad ✓' : 'zaklad kutilmoqda'}</span>` : ''}${cu.blocked ? '<span class="tag red">🚫 bloklangan</span>' : cu.noShows ? `<span class="tag red">⚠️ ${cu.noShows} marta kelmagan</span>` : ''}<span class="tag ${o.status === 'cancelled' ? 'red' : o.status === 'done' ? 'green' : o.stage === 0 ? 'red' : ''}">${esc(stageName(o))}</span></span></div>
    <div class="meta">${ago(o.created_at)} · ${o.mode === 'olib' ? 'O‘zi olib ketadi' : 'Yetkazish'} · ${o.pay === 'karta' ? 'Karta' + (o.paid ? ' ✅' : '') : 'Naqd'}</div>
    <div class="items">${items}</div>
    <div class="meta">Go‘sht: <b>${fmt(o.final_goods || o.goods)}</b>${o.offer ? ` (savdolashildi: ${fmt(o.base)} → ${fmt(o.goods)})` : ''}${o.evening ? ` · kechki −${o.evening}%` : ''}${o.extras ? ` · xizmat +${fmt(o.extras)}` : ''}${o.mode === 'yetkazish' ? ` · yetkazish ${o.fee ? fmt(o.fee) : 'bepul'}` : ''}${o.bonus_used ? ` · bonus −${fmt(o.bonus_used)}` : ''}${o.deposit_paid ? ` · zaklad −${fmt(o.deposit_paid)}` : ''}<br>
      <b style="color:#1C1214;font-size:16px">Jami: ${fmt(o.final_total || o.total)} so‘m</b>${o.final_total && o.final_total !== o.total ? ` <span>(buyurtmada ${fmt(o.total)}, farq ${o.deviation}%)</span>` : ''}
      ${o.bonus_bone ? `<br>🎁 Sovg‘a suyak: <b>${kgT(o.bonus_bone)} kg</b>` : ''}</div>
    <div class="meta">👤 ${esc(o.name || '')} · <a href="tel:${esc(String(o.phone || '').replace(/[^+\d]/g, ''))}">${esc(o.phone || '')}</a>
      ${o.mode === 'yetkazish' ? `<br>📍 ${esc(a.text || '')}${a.note ? ', ' + esc(a.note) : ''}${a.km ? ` · ~${a.km} km` : ''}${a.lat ? ` · <a href="https://maps.google.com/?q=${a.lat},${a.lng}" target="_blank" rel="noopener">xarita</a>` : ''}` : ''}
      ${o.slot ? `<br>🕑 ${esc(o.slot)}` : ''}${o.comment ? `<br>💬 ${esc(o.comment)}` : ''}${o.tolerance ? '' : '<br>⚠️ Vazn farqiga rozilik bermagan — har qanday farqni tasdiqlaydi'}
      ${o.rating ? `<br>${'★'.repeat(o.rating)}${'☆'.repeat(5 - o.rating)}${o.review ? ' — ' + esc(o.review) : ''}` : ''}${o.cancel_reason ? `<br>Sabab: ${esc(o.cancel_reason)}` : ''}</div>
    ${o.photo ? `<img src="/api/photo?id=${encodeURIComponent(o.photo)}" alt="Tarozi" style="width:100%;max-height:220px;object-fit:cover;border-radius:14px" loading="lazy">` : ''}
    ${acts.length ? `<div class="acts">${acts.join('')}</div>` : ''}
  </div>`;
}

const VIEWS = {
  orders() {
    const d = S.data;
    const groups = [['Yangi', d.active.filter((o) => o.stage === 0)], ['Tayyorlanmoqda', d.active.filter((o) => o.stage === 1 || o.stage === 2)], ['Yo‘lda / tayyor', d.active.filter((o) => o.stage === 3)]];
    const ck = d.checklist || [], miss = ck.filter((c) => !c.ok);
    let h = miss.length ? `<details class="box ready" ${miss.some((c) => !c.optional) ? 'open' : ''}><summary><b>Tayyorlik: ${ck.length - miss.length}/${ck.length}</b><span class="sub"> — mijozlarga chiqishdan oldin</span></summary>
      ${ck.map((c) => `<div class="sw-row"><span>${c.ok ? '✅' : c.optional ? '◻️' : '❗'} ${esc(c.t)}${c.ok ? '' : `<br><span class="sub">${esc(c.hint)}</span>`}</span></div>`).join('')}</details>` : '';
    h += groups.filter(([, l]) => l.length).map(([t, l]) => `<div class="sec-t">${t} · ${l.length}</div>${l.map(orderCard).join('')}`).join('');
    if (!d.active.length) h += `<div class="empty" style="min-height:260px"><img src="/logo.png" alt="" width="64" height="64" style="border-radius:50%"><div class="t">Faol buyurtma yo‘q</div><div class="s">Yangi buyurtma kelsa, bot sizga darhol xabar beradi.</div></div>`;
    h += `<div class="note">Tez tortish: botga tarozi rasmini yuborib, izohga <b>#raqam kg</b> yozing (masalan <b>#1001 2.15</b>). Buyurtma o‘zi yangilanadi va mijozga rasm boradi.</div>`;
    if (d.recent.length) h += `<div class="sec-t">Oxirgi yopilganlar</div>${d.recent.slice(0, 15).map(orderCard).join('')}`;
    return h;
  },
  products() {
    return S.products.map((p, i) => `<div class="prodc">
      <div class="top"><label class="ph" title="Rasm yuklash">${p.photo ? `<img src="/api/photo?id=${encodeURIComponent(p.photo)}" alt="">` : '<span style="font-size:24px">📷</span>'}<input type="file" accept="image/*" class="sr" data-change="pphoto" data-i="${i}"></label>
        <div style="flex:1;min-width:0"><b style="font-size:16px">${esc(p.name_uz || 'Yangi mahsulot')}</b><div class="sub">${esc(p.id)} · ${p.is_bone ? 'suyak' : 'go‘sht'}${p.active === false ? ' · yashirilgan' : ''}</div></div></div>
      <div class="stockday"><div class="fld"><label>Bugun rastada, kg${p.left != null ? ` · qoldi <b>${kgT(p.left)}</b>${p.sold ? `, buyurtma qilingan ${kgT(p.sold)}` : ''}` : ' · sanalmaydi'}</label>
          <input class="input num" inputmode="decimal" id="sk${i}" placeholder="masalan 40" value=""></div>
        <button class="btn bordo sm" data-a="stockSet" data-i="${i}">Saqlash</button>${p.left != null ? `<button class="btn ghost sm" data-a="stockOff" data-i="${i}" title="Sanashni to‘xtatish">✕</button>` : ''}</div>
      <div class="seg">${[['bor', 'Bor'], ['kam', 'Kam qoldi'], ['tugadi', 'Tugadi']].map(([v, l]) => `<button class="${p.stock === v ? 'on' : ''}" data-a="stock" data-i="${i}" data-v="${v}">${l}</button>`).join('')}</div>
      <div class="f2"><div class="fld"><label>Narx, so‘m/kg</label><input class="input num" inputmode="numeric" data-p="${i}.price" data-t="num" value="${p.price || ''}"></div>
        <div class="fld"><label>Tannarx, so‘m/kg (foyda uchun)</label><input class="input num" inputmode="numeric" data-p="${i}.cost_price" data-t="num" value="${p.cost_price || ''}"></div></div>
      <div class="f2"><div class="fld"><label>Ulgurji: necha kg dan</label><input class="input num" inputmode="decimal" data-p="${i}.wholesale_kg" data-t="num" value="${p.wholesale_kg || ''}"></div>
        <div class="fld"><label>Ulgurji narx</label><input class="input num" inputmode="numeric" data-p="${i}.wholesale_price" data-t="num" value="${p.wholesale_price || ''}"></div></div>
      <details><summary class="sub" style="font-weight:700;cursor:pointer;padding:6px 0">Nomi, tavsif, kesish turlari</summary><div class="col" style="margin-top:8px">
        ${p._new ? `<div class="fld"><label>Kod (lotin harflari, masalan "qovurg")</label><input class="input" data-p="${i}.id" value="${esc(p.id)}"></div>` : ''}
        <div class="f2"><div class="fld"><label>Nomi (uz)</label><input class="input" data-p="${i}.name_uz" value="${esc(p.name_uz)}"></div><div class="fld"><label>Nomi (ru)</label><input class="input" data-p="${i}.name_ru" value="${esc(p.name_ru)}"></div></div>
        <div class="f2"><div class="fld"><label>Tavsif (uz)</label><input class="input" data-p="${i}.desc_uz" value="${esc(p.desc_uz)}"></div><div class="fld"><label>Tavsif (ru)</label><input class="input" data-p="${i}.desc_ru" value="${esc(p.desc_ru)}"></div></div>
        <div class="days">${Object.keys(CUTS).map((c) => `<button style="width:auto;padding:0 10px" class="${(p.cuts || []).includes(c) ? 'on' : ''}" data-a="pcut" data-i="${i}" data-v="${c}">${CUTS[c]}</button>`).join('')}</div>
        <div class="fld"><label>Tartib</label><input class="input num" inputmode="numeric" data-p="${i}.sort" data-t="num" value="${p.sort || 0}"></div>
        <div class="sw-row"><span>Bu suyak (arralash xizmati bilan)</span><button class="toggle ${p.is_bone ? 'on' : ''}" data-a="pflag" data-i="${i}" data-v="is_bone" aria-label="Suyak"></button></div>
        <div class="sw-row"><span>Katalogda ko‘rsatish</span><button class="toggle ${p.active !== false ? 'on' : ''}" data-a="pflag" data-i="${i}" data-v="active" aria-label="Ko‘rsatish"></button></div>
      </div></details>
      <button class="btn bordo sm" data-a="psave" data-i="${i}">Saqlash</button>
    </div>`).join('') + `<button class="btn ghost w" data-a="padd">+ Yangi mahsulot</button>`;
  },
  settings() {
    const s = S.settings;
    const f = (path, label, type = 'text', extra = '') => `<div class="fld"><label>${label}</label><input class="input" ${type === 'num' ? 'inputmode="decimal"' : ''} ${type === 'time' ? 'type="time"' : ''} data-s="${path}" data-t="${type}" value="${esc(get(s, path) ?? '')}" ${extra}></div>`;
    const tg = (path, label) => `<div class="sw-row"><span>${label}</span><button class="toggle ${get(s, path) ? 'on' : ''}" data-a="sflag" data-v="${path}" aria-label="${esc(label)}"></button></div>`;
    const ta = (path, label) => `<div class="fld"><label>${label}</label><textarea class="input" data-s="${path}" style="height:110px">${esc(get(s, path) || '')}</textarea></div>`;
    return `
    <div class="box"><h3>Do‘kon</h3>${f('shop.name', 'Nomi')}<div class="f2">${f('shop.bazaar', 'Bozor')}${f('shop.stall', 'Rasta raqami')}</div><div class="f2">${f('shop.phone', 'Telefon')}${f('shop.username', 'Telegram username')}</div>
      <div class="f2">${f('shop.lat', 'Kenglik (lat)', 'num')}${f('shop.lng', 'Uzunlik (lng)', 'num')}</div><button class="btn ghost sm" data-a="here">📍 Rastadaman — joylashuvni olish</button><div class="hint">Yetkazish narxi shu nuqtadan masofaga qarab hisoblanadi.</div></div>
    <div class="box"><h3>Ish vaqti</h3><div class="f2">${f('hours.open', 'Ochiladi', 'time')}${f('hours.close', 'Yopiladi', 'time')}</div>
      <div class="days">${DAYS.map((dn, i) => `<button class="${(s.hours.days || []).includes(i) ? 'on' : ''}" data-a="day" data-v="${i}">${dn}</button>`).join('')}</div><div class="hint">Yopiq paytda kelgan buyurtma keyingi ish kuniga yoziladi.</div></div>
    <div class="box"><h3>Xizmatlar narxi</h3><div class="f2">${f('fees.nofat', 'Yog‘siz qilish (buyurtmaga)', 'num')}${f('fees.saw', 'Suyak arralash (buyurtmaga)', 'num')}</div></div>
    <div class="box"><h3>Yetkazish</h3>${tg('delivery.enabled', 'Yetkazib berish yoqilgan')}
      ${(s.delivery.tiers || []).map((t, i) => `<div class="rowedit"><div class="fld"><label>${i + 1}-zona: necha km gacha</label><input class="input" inputmode="decimal" data-s="delivery.tiers.${i}.upto" data-t="num" value="${t.upto}"></div><div class="fld"><label>Narxi</label><input class="input" inputmode="numeric" data-s="delivery.tiers.${i}.fee" data-t="num" value="${t.fee}"></div><button class="x" data-a="tierDel" data-v="${i}" aria-label="O‘chirish">✕</button></div>`).join('')}
      <button class="btn ghost sm" data-a="tierAdd">+ Zona qo‘shish</button>
      <div class="f3">${f('delivery.minOrder', 'Eng kam summa', 'num')}${f('delivery.freeFrom', 'Bepul (dan), 0=yo‘q', 'num')}${f('delivery.roadFactor', 'Yo‘l koeff.', 'num')}</div>
      <div class="hint">Masofa to‘g‘ri chiziq × yo‘l koeffitsiyenti (1,3 ≈ shahar ko‘chalari).</div></div>
    <div class="box"><h3>Savdolashish</h3>${tg('bargain.enabled', 'Savdolashish yoqilgan')}${f('bargain.floorPercent', 'Eng ko‘p chegirma, %', 'num')}<div class="hint">Mijoz shu foizdan pastroq narx so‘rasa, ilova eng past narxni taklif qiladi. Bu chegara mijozga ko‘rinmaydi.</div></div>
    <div class="box"><h3>Kechki bozor</h3>${tg('evening.enabled', 'Yoqilgan')}<div class="f3">${f('evening.from', 'Boshlanishi', 'time')}${f('evening.to', 'Tugashi', 'time')}${f('evening.percent', 'Chegirma %', 'num')}</div></div>
    <div class="box"><h3>Sovg‘a suyak</h3>${(s.bonus || []).map((b, i) => `<div class="rowedit"><div class="fld"><label>Go‘sht necha kg dan ko‘p</label><input class="input" inputmode="decimal" data-s="bonus.${i}.overKg" data-t="num" value="${b.overKg}"></div><div class="fld"><label>Suyak, kg</label><input class="input" inputmode="decimal" data-s="bonus.${i}.boneKg" data-t="num" value="${b.boneKg}"></div><button class="x" data-a="bonusDel" data-v="${i}" aria-label="O‘chirish">✕</button></div>`).join('')}<button class="btn ghost sm" data-a="bonusAdd">+ Qoida</button></div>
    <div class="box"><h3>Vazn farqi</h3>${f('tolerancePercent', 'Mijoz rozi bo‘lgan farq, %', 'num')}<div class="hint">Bundan katta farq bo‘lsa, mijoz yangi summani ilovada tasdiqlaydi.</div></div>
    <div class="box"><h3>Do‘st taklif qilish</h3>${tg('referral.enabled', 'Yoqilgan')}<div class="f2">${f('referral.bonus', 'Bonus, so‘m (ikkalasiga)', 'num')}${f('referral.maxUsePercent', 'Buyurtmaning necha %i', 'num')}</div></div>
    <div class="box"><h3>Sodiqlik sovg‘asi</h3>${tg('loyalty.enabled', 'Yoqilgan')}<div class="f3">${f('loyalty.everyKg', 'Har necha kg go‘shtga', 'num')}${f('loyalty.giftKg', 'Sovg‘a, kg', 'num')}<div class="fld"><label>Nima sovg‘a</label><select class="input" data-s="loyalty.giftPid">${S.products.map((p) => `<option value="${esc(p.id)}" ${p.id === s.loyalty.giftPid ? 'selected' : ''}>${esc(p.name_uz)}</option>`).join('')}</select></div></div><div class="hint">Yakunlangan buyurtmalardagi go‘sht kg yig‘iladi. Har ${esc(s.loyalty.everyKg)} kg uchun keyingi buyurtmaga sovg‘a avtomatik qo‘shiladi.</div></div>
    <div class="box"><h3>To‘y uchun zaklad</h3>${tg('deposit.enabled', 'Yoqilgan')}<div class="f3">${f('deposit.percent', 'Zaklad, %', 'num')}${f('deposit.minTotal', 'Buyurtma summasi (dan)', 'num')}${f('deposit.refundDays', 'Qaytarish: necha kun oldin', 'num')}</div><div class="hint">Faqat oldindan sanaga berilgan katta buyurtmalarga va karta to‘lovi ulanganda ishlaydi. 24 soatda to‘lanmasa, bron avtomatik bekor bo‘ladi.</div></div>
    <div class="box"><h3>Hayit: buqa hissasi</h3>${tg('share.enabled', 'Ilovada ko‘rsatish')}<div class="f2">${f('share.title_uz', 'Sarlavha (uz)')}${f('share.title_ru', 'Sarlavha (ru)')}</div>
      <div class="f3">${f('share.date', 'Sana (masalan 16-may)')}${f('share.shares', 'Nechta hissa', 'num')}${f('share.price', '1 hissa narxi', 'num')}</div>
      <div class="f2">${f('share.note_uz', 'Izoh (uz)')}${f('share.note_ru', 'Izoh (ru)')}</div>${f('share.id', 'Tadbir kodi (yangi hayitda o‘zgartiring)')}
      ${S.data.shares ? `<div class="sub" style="font-weight:700;margin-top:6px">Bronlar: ${S.data.shares.taken}/${S.data.shares.shares}</div>${S.data.shares.list.map((x) => `<div class="sw-row"><span>${esc(x.name)} · <a href="tel:${esc(String(x.phone || '').replace(/[^+\d]/g, ''))}">${esc(x.phone)}</a> · ${x.count} ta ${x.paid ? '✅' : ''}</span><button class="btn ghost sm" style="color:#8C1F2E" data-a="shareCancel" data-v="${x.id}">Bekor</button></div>`).join('') || '<div class="hint">Hali bron yo‘q</div>'}` : ''}</div>
    <div class="box"><h3>Tartib va himoya</h3><div class="f3">${f('staleHours', 'Qabul qilinmagan buyurtma necha soatda yopilsin', 'num')}${f('noShowBlock', 'Necha marta kelmasa bloklansin (0 = yo‘q)', 'num')}${f('bargainPerDay', 'Kuniga nechta savdolashish', 'num')}</div></div>
    <div class="box"><h3>Bloklanganlar</h3>${(S.data.blocked || []).map((u) => `<div class="sw-row"><span>${esc(u.name || '—')} · ${esc(u.phone || '')}${u.no_shows ? ` · ${u.no_shows} marta kelmagan` : ''}</span><button class="btn ghost sm" data-a="block" data-u="${u.id}" data-v="0">Qaytarish</button></div>`).join('') || '<div class="hint">Hech kim bloklanmagan</div>'}</div>
    <div class="box"><h3>Zaxira nusxa</h3><div class="hint">Har yakshanba barcha ma’lumotlar faylda Telegram’ingizga keladi. Hozir olish uchun bosing. Faylni hech kimga bermang — unda mijozlar telefoni bor.</div><button class="btn ghost sm" data-a="backup">🗄 Zaxirani hozir yuborish</button></div>
    <div class="box"><h3>To‘y kalkulyatori (kg / 1 kishi)</h3><div class="f3">${['osh', 'shorva', 'kabob', 'manti', 'qovurma'].map((k) => f('wedding.' + k, k, 'num')).join('')}</div></div>
    <div class="box"><h3>Oldindan bron (hayit, to‘y mavsumi)</h3>${tg('preorder.enabled', 'Bosh sahifada ko‘rsatish')}<div class="f2">${f('preorder.title_uz', 'Sarlavha (uz)')}${f('preorder.title_ru', 'Sarlavha (ru)')}</div><div class="f2">${f('preorder.text_uz', 'Matn (uz)')}${f('preorder.text_ru', 'Matn (ru)')}</div></div>
    <div class="box"><h3>Ishonch: halol va veterinariya</h3>${ta('trust.text_uz', 'Matn (uz)')}${ta('trust.text_ru', 'Matn (ru)')}<label class="btn ghost sm" style="cursor:pointer">📄 Ma’lumotnoma rasmini yuklash${s.trust.certPhoto ? ' (bor)' : ''}<input type="file" accept="image/*" class="sr" data-change="cert"></label></div>
    <div class="box"><h3>Tayyor to‘plamlar</h3>${(s.bundles || []).map((b, i) => `<div class="col" style="border-bottom:1px solid #F2EBE1;padding-bottom:10px"><div class="f2"><div class="fld"><label>Nomi (uz)</label><input class="input" data-s="bundles.${i}.name_uz" value="${esc(b.name_uz)}"></div><div class="fld"><label>Nomi (ru)</label><input class="input" data-s="bundles.${i}.name_ru" value="${esc(b.name_ru)}"></div></div>
        ${b.items.map((it, j) => `<div class="f3"><div class="fld"><label>Mahsulot</label><select class="input" data-s="bundles.${i}.items.${j}.pid">${S.products.map((p) => `<option value="${esc(p.id)}" ${p.id === it.pid ? 'selected' : ''}>${esc(p.name_uz)}</option>`).join('')}</select></div><div class="fld"><label>kg</label><input class="input" inputmode="decimal" data-s="bundles.${i}.items.${j}.kg" data-t="num" value="${it.kg}"></div><div class="fld"><label>Kesish</label><select class="input" data-s="bundles.${i}.items.${j}.cut">${Object.keys(CUTS).map((c) => `<option value="${c}" ${c === it.cut ? 'selected' : ''}>${CUTS[c]}</option>`).join('')}</select></div></div>`).join('')}
        <div class="row"><button class="btn ghost sm" data-a="bItemAdd" data-v="${i}">+ Mahsulot</button><button class="btn ghost sm" style="color:#8C1F2E" data-a="bDel" data-v="${i}">To‘plamni o‘chirish</button></div></div>`).join('')}
      <button class="btn ghost sm" data-a="bAdd">+ To‘plam</button></div>
    <div class="box"><h3>Oferta va maxfiylik</h3><div class="hint">Bo‘sh qoldirilsa, ilovadagi namuna matn ko‘rsatiladi. Yakuniy matnni yurist bilan tasdiqlang.</div>${ta('legal.offer_uz', 'Oferta (uz)')}${ta('legal.offer_ru', 'Oferta (ru)')}${ta('legal.privacy_uz', 'Maxfiylik (uz)')}${ta('legal.privacy_ru', 'Maxfiylik (ru)')}</div>
    <div class="savebar"><button class="btn red" data-a="ssave">${S.dirty ? 'Sozlamalarni saqlash' : 'Saqlangan ✓'}</button></div>`;
  },
  post() {
    const tp = S.settings.todayPost || {};
    return `<div class="box"><h3>Bugungi go‘sht</h3><div class="hint">Rasm va qisqa matn ilovaning bosh sahifasida bugun ko‘rinadi. Xohlasangiz, barcha mijozlarga ham yuboriladi.</div>
      ${S.post.photo ? `<img src="${S.post.photo}" alt="" style="width:100%;border-radius:14px;max-height:280px;object-fit:cover">` : tp.photo ? `<img src="/api/photo?id=${encodeURIComponent(tp.photo)}" alt="" style="width:100%;border-radius:14px;max-height:280px;object-fit:cover">` : ''}
      <label class="btn ghost sm" style="cursor:pointer">📷 Rasm tanlash<input type="file" accept="image/*" class="sr" data-change="postPhoto"></label>
      <div class="fld"><label>Matn</label><textarea class="input" data-post="text" placeholder="Masalan: Bugun yosh buqa so‘yildi, son juda yumshoq">${esc(S.post.text || tp.text || '')}</textarea></div>
      <div class="sw-row"><span>Hammaga Telegram orqali yuborish</span><button class="toggle ${S.post.broadcast ? 'on' : ''}" data-a="postBc" aria-label="Hammaga yuborish"></button></div>
      <button class="btn red w" data-a="postSave">${S.post.broadcast ? 'Joylash va yuborish' : 'Ilovaga joylash'}</button>
      <div class="hint">Tezroq usul: botga rasmni izohida <b>#bugun matn</b> deb yuboring.</div></div>`;
  },
  stats() {
    const st = S.data.stats;
    const today = st.days[0] || { orders: 0, revenue: 0, discount: 0 };
    const week = st.days.reduce((a, d) => ({ orders: a.orders + d.orders, revenue: a.revenue + d.revenue, discount: a.discount + d.discount, cancelled: a.cancelled + d.cancelled }), { orders: 0, revenue: 0, discount: 0, cancelled: 0 });
    return `<div class="kpis"><div class="kpi"><span>Bugun buyurtma</span><b>${today.orders}</b></div><div class="kpi"><span>Bugun tushum</span><b class="num">${fmt(today.revenue)}</b></div>
      <div class="kpi"><span>7 kunlik tushum</span><b class="num">${fmt(week.revenue)}</b></div><div class="kpi"><span>Savdolashuvda berilgan</span><b class="num">${fmt(week.discount)}</b></div>
      ${st.costSet ? `<div class="kpi"><span>Bugun foyda</span><b class="num">${fmt(today.profit)}</b></div><div class="kpi"><span>7 kunlik foyda</span><b class="num">${fmt(st.days.reduce((a, x) => a + (x.profit || 0), 0))}</b></div>` : ''}
      <div class="kpi"><span>Mijozlar</span><b>${st.users}</b></div><div class="kpi"><span>O‘rtacha baho</span><b>${st.rating ? st.rating + ' ★' : '—'}</b></div></div>
      <div class="box"><h3>Kunlar bo‘yicha</h3><table class="st"><thead><tr><th>Sana</th><th>Buyurtma</th><th>Bekor</th><th>Tushum</th>${st.costSet ? '<th>Foyda</th>' : '<th>Chegirma</th>'}</tr></thead><tbody>${st.days.map((d) => `<tr><td>${esc(d.d.slice(5))}</td><td>${d.orders}</td><td>${d.cancelled}</td><td class="num">${fmt(d.revenue)}</td><td class="num">${st.costSet ? fmt(d.profit) + (d.costFull ? '' : '*') : fmt(d.discount)}</td></tr>`).join('') || '<tr><td colspan="5">Hali ma’lumot yo‘q</td></tr>'}</tbody></table><div class="hint">Tushum — yakunlangan buyurtmalar bo‘yicha.${st.costSet ? ' Foyda = tushum − tannarx × sotilgan kg. * — ba’zi mahsulotda tannarx kiritilmagan.' : ' Mahsulotlarga tannarx kiritsangiz, foyda ham ko‘rinadi.'}</div></div>
      <div class="box"><h3>Eng ko‘p olingan (30 kun)</h3>${st.top.length ? st.top.map((x) => `<div class="sw-row"><span>${esc(x.name)}</span><b class="num">${kgT(Math.round(x.kg * 10) / 10)} kg</b></div>`).join('') : '<div class="hint">Hali ma’lumot yo‘q</div>'}</div>`;
  },
  complaints() {
    const list = S.data.complaints;
    if (!list.length) return `<div class="empty" style="min-height:260px"><div class="t">Shikoyat yo‘q</div><div class="s">Mijoz «Muammo bor» tugmasini bossa, shu yerda va botda ko‘rasiz.</div></div>`;
    return list.map((c) => `<div class="box cmp"><div class="between"><b>#${c.order_id}</b><span class="sub">${ago(c.created_at)}</span></div><div>${esc(c.text)}</div>${c.photo ? `<img src="/api/photo?id=${encodeURIComponent(c.photo)}" alt="" loading="lazy">` : ''}<div class="sub">👤 ${esc(c.name || '')} · <a href="tel:${esc(String(c.phone || '').replace(/[^+\d]/g, ''))}">${esc(c.phone || '')}</a></div>
      <div class="row"><button class="btn ghost sm" data-a="msg" data-id="${c.order_id}">Mijozga yozish</button><button class="btn bordo sm" data-a="cdone" data-v="${c.id}">Hal qilindi</button></div></div>`).join('');
  }
};

function get(o, path) { return path.split('.').reduce((a, k) => (a == null ? a : a[k]), o); }
function set(o, path, v) { const ks = path.split('.'); if (ks.some((k) => k === '__proto__' || k === 'constructor' || k === 'prototype')) return; let x = o; while (ks.length > 1) { const k = ks.shift(); if (x[k] == null) x[k] = {}; x = x[k]; } x[ks[0]] = v; }

// ---------------- sheets ----------------
function renderSheet() {
  const o = $('#overlay');
  if (!S.sheet) { o.innerHTML = ''; return; }
  const sh = S.sheet;
  let body = '';
  if (sh.type === 'weigh') {
    const ord = S.data.active.find((x) => x.id === sh.id);
    body = `<div class="shead"><h2>#${sh.id} — tortish</h2><button class="x" data-a="close" aria-label="Yopish">✕</button></div>
      ${ord.items.map((i, j) => `<div class="fld"><label>${esc(i.name_uz)} · buyurtma ${kgT(i.kg)} kg · ${CUTS[i.cut] || ''}</label><input class="input num" inputmode="decimal" data-w="${j}" value="${esc(sh.kgs[j])}" ${j === 0 ? 'autofocus' : ''}></div>`).join('')}
      <label class="btn ghost w" style="cursor:pointer">📷 ${sh.photo ? 'Tarozi rasmi tanlandi ✓' : 'Tarozi rasmini qo‘shish'}<input type="file" accept="image/*" capture="environment" class="sr" data-change="wphoto"></label>
      <div class="note">Mijoz ${ord.tolerance ? `±${S.settings.tolerancePercent}% gacha farqqa rozi` : 'har qanday farqni tasdiqlashi kerak'}. Yangi summa avtomatik hisoblanadi, kelishilgan chegirma saqlanadi.</div>
      <button class="btn red w" data-a="weighSave" ${sh.sending ? 'disabled' : ''}>${sh.sending ? 'Yuborilmoqda…' : 'Saqlash va mijozga yuborish'}</button>`;
  } else if (sh.type === 'msg') {
    body = `<div class="shead"><h2>#${sh.id} — mijozga xabar</h2><button class="x" data-a="close" aria-label="Yopish">✕</button></div>
      <div class="chips" style="margin:0">${['Go‘shtingiz tayyor', 'Kuryer 10 daqiqada yetadi', 'Son tugadi, bo‘yin bo‘ladimi?', 'Manzilni aniqlashtirib bering'].map((q) => `<button class="chip" data-a="quick" data-v="${esc(q)}">${esc(q)}</button>`).join('')}</div>
      <textarea class="input" data-m="text" autofocus>${esc(sh.text || '')}</textarea><button class="btn bordo w" data-a="msgSend">Yuborish</button>`;
  } else if (sh.type === 'cancel') {
    body = `<div class="shead"><h2>#${sh.id} ni bekor qilish</h2><button class="x" data-a="close" aria-label="Yopish">✕</button></div>
      <div class="chips" style="margin:0">${['Mahsulot tugadi', 'Mijoz javob bermadi', 'Manzil juda uzoq'].map((q) => `<button class="chip" data-a="quick" data-v="${esc(q)}">${esc(q)}</button>`).join('')}</div>
      <textarea class="input" data-m="text" placeholder="Sabab (mijozga boradi)">${esc(sh.text || '')}</textarea><button class="btn w" style="background:#8C1F2E;color:#fff" data-a="cancelDo">Bekor qilish</button>`;
  }
  const same = o.dataset.type === sh.type + sh.id;
  o.dataset.type = sh.type + sh.id;
  o.innerHTML = `<div class="scrim" data-a="close"></div><div class="sheet" role="dialog" aria-modal="true" style="${same ? 'animation:none' : ''}"><span class="grab"></span>${body}</div>`;
}

// ---------------- actions ----------------
const replaceOrder = (o) => {
  const d = S.data;
  d.active = d.active.filter((x) => x.id !== o.id);
  d.recent = d.recent.filter((x) => x.id !== o.id);
  if (o.status === 'active') d.active.push(o); else d.recent.unshift(o);
  d.active.sort((a, b) => a.id - b.id);
};
const A = {
  tab: (el) => { if (S.tab === 'settings' && S.dirty && !confirm('Sozlamalar saqlanmadi. Chiqib ketamizmi?')) return; S.tab = el.dataset.v; window.scrollTo(0, 0); render(); },
  close: () => { S.sheet = null; renderSheet(); },
  stage: async (el) => { try { replaceOrder(await api('admin.stage', { id: Number(el.dataset.id), stage: Number(el.dataset.v) })); markSeen(Number(el.dataset.id)); haptic('success'); render(); } catch (e) {} },
  weigh: (el) => { const o = S.data.active.find((x) => x.id === Number(el.dataset.id)); S.sheet = { type: 'weigh', id: o.id, kgs: o.items.map((i) => (i.actualKg != null ? i.actualKg : i.kg)), photo: '' }; markSeen(o.id); renderSheet(); },
  weighSave: async () => {
    const sh = S.sheet;
    const kgs = sh.kgs.map((v) => Number(String(v).replace(',', '.')));
    if (kgs.some((k) => !(k > 0))) return toast('Har bir mahsulotning vaznini kiriting');
    sh.sending = true; renderSheet();
    try { replaceOrder(await api('admin.weigh', { id: sh.id, kgs, photo: sh.photo || undefined })); S.sheet = null; haptic('success'); toast('Mijozga yuborildi'); render(); } catch (e) { sh.sending = false; renderSheet(); }
  },
  msg: (el) => { S.sheet = { type: 'msg', id: Number(el.dataset.id), text: '' }; renderSheet(); },
  quick: (el) => { S.sheet.text = el.dataset.v; renderSheet(); },
  msgSend: async () => { try { await api('admin.message', { id: S.sheet.id, text: S.sheet.text }); S.sheet = null; renderSheet(); toast('Yuborildi'); } catch (e) {} },
  cancel: (el) => { S.sheet = { type: 'cancel', id: Number(el.dataset.id), text: '' }; renderSheet(); },
  cancelDo: async () => { try { replaceOrder(await api('admin.cancel', { id: S.sheet.id, reason: S.sheet.text })); S.sheet = null; render(); toast('Bekor qilindi, mijozga xabar ketdi'); } catch (e) {} },
  stock: (el) => { const p = S.products[Number(el.dataset.i)]; p.stock = el.dataset.v; render(); A.psave(el); },
  pcut: (el) => { const p = S.products[Number(el.dataset.i)]; const c = el.dataset.v; p.cuts = (p.cuts || []).includes(c) ? p.cuts.filter((x) => x !== c) : [...(p.cuts || []), c]; render(); },
  pflag: (el) => { const p = S.products[Number(el.dataset.i)]; const k = el.dataset.v; p[k] = k === 'active' ? p.active === false : !p[k]; render(); },
  psave: async (el) => { const p = S.products[Number(el.dataset.i)]; try { S.products = await api('admin.product', { product: p }); haptic('success'); toast('Saqlandi'); render(); } catch (e) {} },
  padd: () => { S.products.push({ _new: true, id: '', name_uz: '', name_ru: '', desc_uz: '', desc_ru: '', price: 0, stock: 'bor', wholesale_kg: 0, wholesale_price: 0, is_bone: false, cuts: ['kubik', 'butun'], sort: S.products.length + 1, active: true }); render(); window.scrollTo(0, document.body.scrollHeight); },
  sflag: (el) => { const s = S.settings, k = el.dataset.v; set(s, k, !get(s, k)); S.dirty = true; render(); },
  day: (el) => { const d = Number(el.dataset.v), days = S.settings.hours.days || []; S.settings.hours.days = days.includes(d) ? days.filter((x) => x !== d) : [...days, d].sort(); S.dirty = true; render(); },
  tierAdd: () => { S.settings.delivery.tiers.push({ upto: 30, fee: 40000 }); S.dirty = true; render(); },
  tierDel: (el) => { S.settings.delivery.tiers.splice(Number(el.dataset.v), 1); S.dirty = true; render(); },
  bonusAdd: () => { S.settings.bonus.push({ overKg: 20, boneKg: 1.5 }); S.dirty = true; render(); },
  bonusDel: (el) => { S.settings.bonus.splice(Number(el.dataset.v), 1); S.dirty = true; render(); },
  bAdd: () => { S.settings.bundles.push({ id: 'b' + Date.now().toString(36), name_uz: 'Yangi to‘plam', name_ru: 'Новый набор', items: [{ pid: (S.products[0] || {}).id, kg: 1, cut: 'kubik' }] }); S.dirty = true; render(); },
  bDel: (el) => { S.settings.bundles.splice(Number(el.dataset.v), 1); S.dirty = true; render(); },
  bItemAdd: (el) => { S.settings.bundles[Number(el.dataset.v)].items.push({ pid: (S.products[0] || {}).id, kg: 1, cut: 'butun' }); S.dirty = true; render(); },
  here: () => {
    const ok = (lat, lng) => { S.settings.shop.lat = Math.round(lat * 1e6) / 1e6; S.settings.shop.lng = Math.round(lng * 1e6) / 1e6; S.dirty = true; render(); toast('Joylashuv olindi — saqlashni unutmang'); };
    if (navigator.geolocation) navigator.geolocation.getCurrentPosition((p) => ok(p.coords.latitude, p.coords.longitude), () => toast('Joylashuvni olib bo‘lmadi'), { enableHighAccuracy: true, timeout: 10000 });
  },
  ssave: async () => { try { S.settings = await api('admin.settings', { settings: S.settings }); S.dirty = false; haptic('success'); toast('Sozlamalar saqlandi'); render(); } catch (e) {} },
  postBc: () => { S.post.broadcast = !S.post.broadcast; render(); },
  postSave: async () => {
    if (S.post.broadcast && !confirm('Rasm barcha mijozlarga yuboriladi. Davom etamizmi?')) return;
    try { const r = await api('admin.post', { photo: S.post.photo || undefined, text: S.post.text || (S.settings.todayPost || {}).text || '', broadcast: S.post.broadcast }); S.settings = r.settings; S.post = { text: '', photo: '', broadcast: false }; haptic('success'); toast(r.sent ? `Joylandi va ${r.sent} kishiga yuborildi` : 'Joylandi'); render(); } catch (e) {}
  },
  noShow: async (el) => { if (!confirm('Mijoz kelmadimi? Buyurtma yopiladi va hisobga olinadi.')) return; try { replaceOrder(await api('admin.noShow', { id: Number(el.dataset.id) })); render(); toast('Belgilandi'); load(); } catch (e) {} },
  block: async (el) => { const on = el.dataset.v === '1'; if (on && !confirm('Bu mijoz endi buyurtma bera olmaydi. Bloklaymizmi?')) return; try { await api('admin.block', { userId: Number(el.dataset.u), blocked: on }); toast(on ? 'Bloklandi' : 'Blokdan chiqarildi'); load(); } catch (e) {} },
  stockSet: async (el) => { const i = Number(el.dataset.i), v = String(($('#sk' + i) || {}).value || '').replace(',', '.'); if (v === '' || isNaN(Number(v))) return toast('Necha kg borligini yozing'); try { S.products = await api('admin.stock', { id: S.products[i].id, kg: Number(v) }); haptic('success'); toast('Qoldiq saqlandi'); render(); } catch (e) {} },
  stockOff: async (el) => { try { S.products = await api('admin.stock', { id: S.products[Number(el.dataset.i)].id, kg: null }); toast('Sanash to‘xtatildi'); render(); } catch (e) {} },
  shareCancel: async (el) => { if (!confirm('Bronni bekor qilamizmi?')) return; try { S.data.shares = await api('admin.shareCancel', { id: Number(el.dataset.v) }); render(); } catch (e) {} },
  backup: async () => { try { const r = await api('admin.backup'); toast(`Yuborildi: ${r.orders} buyurtma, ${r.users} mijoz`); } catch (e) {} },
  print: (el) => printReceipt([...S.data.active, ...S.data.recent].find((x) => x.id === Number(el.dataset.id))),
  cdone: async (el) => { try { S.data.complaints = await api('admin.complaintDone', { id: Number(el.dataset.v) }); render(); } catch (e) {} }
};
function markSeen(id) { S.seen.add(id); localStorage.setItem('qadm-seen', JSON.stringify([...S.seen].slice(-300))); }

document.addEventListener('click', (e) => { const el = e.target.closest('[data-a]'); if (!el) return; const f = A[el.dataset.a]; if (f) { e.preventDefault(); f(el, e); } });
document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.dataset.p) { const [i, k] = el.dataset.p.split('.'); S.products[Number(i)][k] = el.dataset.t === 'num' ? Number(String(el.value).replace(',', '.')) || 0 : el.value; }
  if (el.dataset.s) { set(S.settings, el.dataset.s, el.dataset.t === 'num' ? Number(String(el.value).replace(',', '.')) || 0 : el.value); if (!S.dirty) { S.dirty = true; const b = $('.savebar .btn'); if (b) b.textContent = 'Sozlamalarni saqlash'; } }
  if (el.dataset.post) S.post[el.dataset.post] = el.value;
  if (el.dataset.w != null && S.sheet) S.sheet.kgs[Number(el.dataset.w)] = el.value;
  if (el.dataset.m && S.sheet) S.sheet[el.dataset.m] = el.value;
});
document.addEventListener('change', async (e) => {
  const el = e.target;
  if (el.tagName === 'SELECT' && el.dataset.s) { set(S.settings, el.dataset.s, el.value); S.dirty = true; return; }
  if (!el.dataset.change || !el.files || !el.files[0]) return;
  let data;
  try { data = await compress(el.files[0]); } catch (er) { return toast(er.message); }
  if (el.dataset.change === 'wphoto') { S.sheet.photo = data; renderSheet(); }
  if (el.dataset.change === 'postPhoto') { S.post.photo = data; render(); }
  if (el.dataset.change === 'pphoto') { const p = S.products[Number(el.dataset.i)]; if (p._new) return toast('Avval mahsulotni saqlang'); try { S.products = await api('admin.productPhoto', { id: p.id, photo: data }); toast('Rasm yuklandi'); render(); } catch (er) {} }
  if (el.dataset.change === 'cert') { try { const r = await api('admin.upload', { photo: data }); S.settings.trust.certPhoto = r.fileId; S.dirty = true; toast('Ma’lumotnoma yuklandi — saqlashni bosing'); render(); } catch (er) {} }
});
$('#refresh').addEventListener('click', () => load(true));

async function load(manual) {
  try {
    const d = await api('admin.boot');
    const prevNew = S.data ? new Set(S.data.active.filter((o) => o.stage === 0).map((o) => o.id)) : null;
    S.data = d;
    if (!S.dirty) S.settings = d.settings;
    if (!S.products.some((p) => p._new)) S.products = d.products;
    if (prevNew && d.active.some((o) => o.stage === 0 && !prevNew.has(o.id))) { haptic('warning'); toast('Yangi buyurtma!'); }
    if (S.sheet && S.tab === 'orders') { renderSheet(); } else render();
    if (manual) toast('Yangilandi');
    if (S.focus) { const el = document.getElementById('o' + S.focus); if (el) el.scrollIntoView({ block: 'center' }); S.focus = 0; }
  } catch (e) {
    if (!S.data) $('#main').innerHTML = `<div class="empty"><div class="t">Kirish yo‘q</div><div class="s">${esc(e.message)}.<br>Panelni bot ichidan /admin buyrug‘i bilan oching. Telegram ID’ingiz Vercel’dagi ADMIN_IDS ro‘yxatida bo‘lishi kerak (botga /id yozib bilib olasiz).</div></div>`;
  }
}
if (TG) { try { TG.ready(); TG.expand(); TG.setHeaderColor && TG.setHeaderColor('#63121E'); TG.setBackgroundColor && TG.setBackgroundColor('#FDF9F2'); } catch (e) {} }
load();
setInterval(() => { if (!document.hidden && !S.sheet && S.tab !== 'settings' && S.tab !== 'products') load(); }, 15000);

// Receipt / sticker for a 58 mm thermal printer (or any printer): only #print is shown on paper.
function printReceipt(o) {
  if (!o) return;
  const sh = S.settings.shop || {};
  const real = (v) => v && !/^\s*\[.*\]\s*$/.test(String(v));
  const d = new Date(o.created_at);
  const box = $('#print') || Object.assign(document.createElement('div'), { id: 'print' });
  if (!box.parentNode) document.body.appendChild(box);
  const total = o.final_total || o.total, due = Math.max(0, total - (o.deposit_paid || 0));
  box.innerHTML = `<div class="rc"><div class="c"><b style="font-size:18px">${esc(sh.name || '')}</b><br>${[real(sh.bazaar) ? esc(sh.bazaar) : '', real(sh.stall) ? esc(sh.stall) : '', real(sh.phone) ? esc(sh.phone) : ''].filter(Boolean).join(' · ')}</div>
    <div class="big">#${o.id}</div><div class="c">${d.toLocaleDateString('uz-UZ')} ${d.toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' })}${o.scheduled ? ` · 📅 ${esc(o.scheduled)}` : ''}</div><hr>
    <div><b>${esc(o.name || '')}</b> ${esc(o.phone || '')}</div>${o.mode === 'yetkazish' && o.address ? `<div>${esc(o.address.text || '')}${o.address.note ? ', ' + esc(o.address.note) : ''}</div>` : '<div>Rastadan olib ketadi</div>'}<hr>
    ${o.items.map((i) => `<div class="ln"><span>${i.gift ? '🎁 ' : ''}${esc(i.name_uz)}, ${esc((CUTS[i.cut] || '').toLowerCase())}${i.nofat ? ', yog‘siz' : ''}<br>${kgT(i.actualKg != null ? i.actualKg : i.kg)} kg${i.actualKg != null ? '' : ' (buyurtma)'}</span><span>${fmt(i.actualSum != null ? i.actualSum : i.sum)}</span></div>`).join('')}<hr>
    ${o.extras ? `<div class="ln"><span>Xizmat</span><span>${fmt(o.extras)}</span></div>` : ''}${o.fee ? `<div class="ln"><span>Yetkazish</span><span>${fmt(o.fee)}</span></div>` : ''}${o.bonus_used ? `<div class="ln"><span>Bonus</span><span>−${fmt(o.bonus_used)}</span></div>` : ''}${o.deposit_paid ? `<div class="ln"><span>Zaklad</span><span>−${fmt(o.deposit_paid)}</span></div>` : ''}
    <div class="ln tot"><span>${o.paid ? 'TO‘LANGAN' : 'TO‘LASH'}</span><span>${fmt(o.paid ? total : due)} so‘m</span></div>${o.comment ? `<hr><div>💬 ${esc(o.comment)}</div>` : ''}<hr><div class="c">Rahmat! Yoqimli ishtaha.</div></div>`;
  window.print();
}
