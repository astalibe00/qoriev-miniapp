// Qoriev's — qassob paneli
const TG = window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initData ? window.Telegram.WebApp : null;
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmt = (n) => (n == null || isNaN(n) ? '—' : String(Math.round(Number(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ' '));
const kgT = (n) => String(Math.round(Number(n) * 1000) / 1000).replace('.', ',');
const CUTS = { kubik: 'Kubik', qiyma: 'Qiyma', steyk: 'Steyk', butun: 'Butun', arra: 'Arralangan' };
const DAYS = ['Ya', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh'];
const WEEK = ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'];
const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
const tz = (d) => new Date(new Date(d).getTime() + 5 * 3600e3); // Tashkent time, read with getUTC*
const dateUz = (d) => { const x = tz(d); return `${x.getUTCDate()}-${MONTHS[x.getUTCMonth()]}${x.getUTCFullYear() !== tz(Date.now()).getUTCFullYear() ? ' ' + x.getUTCFullYear() : ''}`; };
const timeUz = (d) => { const x = tz(d); return `${String(x.getUTCHours()).padStart(2, '0')}:${String(x.getUTCMinutes()).padStart(2, '0')}`; };
const haptic = (t) => { try { TG && TG.HapticFeedback && (['success', 'error', 'warning'].includes(t) ? TG.HapticFeedback.notificationOccurred(t) : TG.HapticFeedback.impactOccurred('light')); } catch (e) {} };

const S = { tab: 'home', page: '', ofilter: 'new', oq: '', cfilter: 'all', cq: '', cust: null, ann: null, data: null, settings: null, products: [], seen: new Set(JSON.parse(localStorage.getItem('qadm-seen') || '[]')), sheet: null, dirty: false, own: { text: '', photo: '', promo: '' }, links: null, link: null, post: { text: '', photo: '', broadcast: false }, focus: Number((location.hash.match(/^#o(\d+)/) || [])[1]) || 0 };

async function api(action, data = {}) {
  const r = await fetch('/api/v1', { method: 'POST', headers: { 'content-type': 'application/json', 'x-init-data': TG ? TG.initData : '' }, body: JSON.stringify({ action, ...data }) });
  let j = {};
  try { j = await r.json(); } catch (e) {}
  if (!r.ok || !j.ok) { const e = new Error((j.error || 'Xatolik') + (j.detail ? ` [${j.detail}]` : '')); toast(e.message); haptic('error'); throw e; }
  return j.data;
}
let tt;
function toast(m) { clearTimeout(tt); $('#toast').innerHTML = `<div>${esc(m)}</div>`; tt = setTimeout(() => { $('#toast').innerHTML = ''; }, 2800); }
const ago = (d) => { const m = Math.round((Date.now() - new Date(d).getTime()) / 60000); return m < 1 ? 'hozir' : m < 60 ? m + ' daq oldin' : m < 1440 ? Math.round(m / 60) + ' soat oldin' : dateUz(d); };
const stageName = (o) => (o.status === 'cancelled' ? 'Bekor qilingan' : o.status === 'done' ? (o.mode === 'olib' ? 'Olib ketildi' : 'Yetkazildi') : ['Yangi', 'Qabul qilindi', o.confirm_needed ? 'Mijoz tasdig‘i kutilmoqda' : 'Tortildi', o.mode === 'olib' ? 'Tayyor, kutilmoqda' : 'Yo‘lda'][o.stage]);

function compress(file, max = 1280) {
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', 0.82)); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Rasm ochilmadi')); };
    img.src = url;
  });
}


// one-colour line icons (no emoji in the interface)
const AI = {
  chart: 'M4 20V11M10 20V5M16 20v-6M21 20H3', chat: 'M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z',
  cam: 'M4 8h3l2-3h6l2 3h3v11H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', mega: 'M3 10v4h4l6 4V6L7 10zM17 9a4 4 0 0 1 0 6M20 6a8 8 0 0 1 0 12',
  tag: 'M3 12V4h8l10 10-8 8zM7.5 7.5h.01', gift: 'M4 11h16v10H4zM2 7h20v4H2zM12 7v14M12 7S10 3 7.5 3 5 6 7.5 7M12 7s2-4 4.5-4S19 6 16.5 7',
  pie: 'M12 3v9h9A9 9 0 1 1 12 3zM15 3.5A9 9 0 0 1 20.5 9H15z', cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  store: 'M3 9l2-5h14l2 5M4 9v11h16V9M3 9h18M9 20v-6h6v6', truck: 'M2 6h11v10H2zM13 10h5l3 3v3h-8M6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  basket: 'M3 10h18l-2 10H5zM8 10l4-6 4 6', doc: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5', shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  archive: 'M3 4h18v5H3zM5 9v11h14V9M10 13h4', scale: 'M12 4v15M8 19h8M5 7h14M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z',
  users: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M16 3.1a4 4 0 0 1 0 7.8M22 21a7 7 0 0 0-4-6.3',
  pin: 'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z', clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  star: 'M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z', coin: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v10M15 9.5c-.5-1-1.600-1.500-3-1.500-1.800 0-3 .8-3 2s1 1.700 3 2 3 .9 3 2-1.200 2-3 2c-1.400 0-2.500-.5-3-1.500', ticket: 'M3 7h18v3.500a1.800 1.800 0 0 0 0 3.500V17.500H3V14a1.800 1.800 0 0 0 0-3.500zM14 7v10.500', bell: 'M6 16v-5a6 6 0 0 1 12 0v5l1.500 2h-15zM10 21h4',
  link: 'M10 14a4 4 0 0 0 6 .5l3-3a4 4 0 0 0-5.700-5.700l-1.500 1.500M14 10a4 4 0 0 0-6-.5l-3 3a4 4 0 0 0 5.700 5.700l1.500-1.500',
  check: 'M5 12l5 5 9-10', print: 'M7 8V3h10v5M6 18H4v-8h16v8h-2M7 14h10v7H7z'
};
const aic = (n, size = 18) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;vertical-align:-3px"><path d="${AI[n]}"/></svg>`;

// ---------------- layout: bottom menu, sections and pages ----------------
const NAV = [
  ['home', 'Bosh', 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z'],
  ['orders', 'Buyurtmalar', 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6'],
  ['customers', 'Mijozlar', 'M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM21 19v-1a4 4 0 0 0-3-3.9M15.5 3.2a3.5 3.5 0 0 1 0 6.6'],
  ['products', 'Mahsulot', 'M21 8l-9-5-9 5 9 5zM3 8v8l9 5 9-5V8M12 13v8'],
  ['more', 'Boshqa', 'M4 6h16M4 12h16M4 18h16']
];
// "Boshqa": every setting has one obvious place
const PAGES = {
  stats: { g: 'Savdo', icon: 'chart', t: 'Hisobot', view: () => VIEW_STATS() },
  costs: { g: 'Savdo', icon: 'coin', t: 'Kelish narxi va kunlik foyda', view: () => VIEW_COSTS() },
  reviews: { g: 'Savdo', icon: 'star', t: 'Mijozlar fikri', view: () => VIEW_REVIEWS(), badge: () => S.data.reviewsNew },
  complaints: { g: 'Savdo', icon: 'chat', t: 'Shikoyatlar', view: () => VIEW_COMPLAINTS(), badge: () => S.data.complaints.length },
  post: { g: 'Marketing', icon: 'cam', t: 'Bugungi go‘sht: rasm va video', view: () => VIEW_POST() },
  ads: { g: 'Marketing', icon: 'mega', t: 'Botda reklama', view: () => VIEW_ADS() },
  codes: { g: 'Marketing', icon: 'ticket', t: 'Promokodlar', view: () => VIEW_CODES() },
  links: { g: 'Marketing', icon: 'link', t: 'Reklama havolalari', view: () => VIEW_LINKS() },
  nudge: { g: 'Marketing', icon: 'bell', t: 'Savatni eslatish', boxes: ['nudge'] },
  announce: { g: 'Marketing', icon: 'mega', t: 'Yangilanish xabarlari', view: () => VIEW_ANNOUNCE() },
  promo: { g: 'Marketing', icon: 'tag', t: 'Chegirma va savdolashish', boxes: ['evening', 'bargain'] },
  rewards: { g: 'Marketing', icon: 'gift', t: 'Bonus va sodiqlik', boxes: ['loyalty', 'bonusBone', 'referral'] },
  share: { g: 'Marketing', icon: 'pie', t: 'Hayit hissasi', boxes: ['share'] },
  wedding: { g: 'Marketing', icon: 'cal', t: 'To‘y: zaklad va bron', boxes: ['deposit', 'preorder', 'wedding'] },
  shop: { g: 'Do‘kon', icon: 'store', t: 'Do‘kon va ish vaqti', boxes: ['shop', 'hours'] },
  delivery: { g: 'Do‘kon', icon: 'truck', t: 'Yetkazish va xizmatlar', boxes: ['delivery', 'fees', 'tolerance'] },
  bundles: { g: 'Do‘kon', icon: 'basket', t: 'Tayyor to‘plamlar', boxes: ['bundles'] },
  texts: { g: 'Do‘kon', icon: 'doc', t: 'Ishonch va oferta matnlari', boxes: ['trust', 'legal'] },
  rules: { g: 'Do‘kon', icon: 'shield', t: 'Qoidalar va bloklanganlar', boxes: ['rules', 'blocked'] },
  security: { g: 'Do‘kon', icon: 'shield', t: 'Xavfsizlik', view: () => VIEW_SECURITY() },
  backup: { g: 'Do‘kon', icon: 'archive', t: 'Zaxira nusxa', boxes: ['backup'] }
};
// what the butcher opens every day stands first; settings are behind one button
const MAIN_PAGES = ['post', 'ads', 'links', 'complaints', 'reviews', 'stats', 'promo'];
const today = () => new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10);
const isFuture = (o) => o.scheduled && o.scheduled > today();
const firstName = (n) => String(n || '').split(' ')[0];
const phoneLink = (p) => p ? `<a href="tel:${esc(String(p).replace(/[^+\d]/g, ''))}">${esc(p)}</a>` : '<span class="sub">raqam yo‘q</span>';

function render() {
  const d = S.data;
  if (!d) return;
  document.body.classList.add('ready');
  const newCount = d.active.filter((o) => o.stage === 0 && !isFuture(o)).length;
  $('#anav').innerHTML = NAV.map(([id, label, path]) => `<button data-a="tab" data-v="${id}" class="${S.tab === id ? 'on' : ''}" ${S.tab === id ? 'aria-current="page"' : ''}>
    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg><span>${label}</span>
    ${id === 'orders' && newCount ? `<i class="cnt">${newCount}</i>` : ''}${id === 'more' && d.complaints.length ? '<i class="cnt dot"></i>' : ''}</button>`).join('');
  const page = S.tab === 'more' && S.page ? PAGES[S.page] : null;
  $('#title').textContent = page ? page.t : ({ home: 'Qassob paneli', orders: 'Buyurtmalar', customers: 'Mijozlar', products: 'Mahsulotlar', more: 'Boshqa' })[S.tab];
  $('#sub').textContent = `${d.active.length} ta faol buyurtma · ${timeUz(Date.now())}`;
  $('#backb').hidden = !page;
  const y = window.scrollY;
  $('#main').innerHTML = page ? (page.view ? page.view() : settingsPage(page)) : VIEWS[S.tab]();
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

// taking an order: with the minutes the customer will see, or without any promise
const take = (o) => [...(o.etas || []).map((m) => `<button class="btn red sm" data-a="stage" data-id="${o.id}" data-v="1" data-eta="${m}">${m} daqiqada</button>`),
  `<button class="btn ${(o.etas || []).length ? 'ghost' : 'red'} sm" data-a="stage" data-id="${o.id}" data-v="1">${(o.etas || []).length ? 'Vaqtsiz qabul' : 'Qabul qilish'}</button>`];
const etaAt = (o) => { const at = o.status === 'active' && o.times && Number(o.times.eta); return at ? new Date(at + 5 * 3600e3).toISOString().slice(11, 16) : ''; };

function orderCard(o) {
  const isNew = o.stage === 0 && o.status === 'active' && !S.seen.has(o.id);
  const items = o.items.map((i) => `• ${i.gift ? '(sovg‘a) ' : ''}${esc(i.name_uz)} — ${kgT(i.kg)} kg${i.actualKg != null ? ` → <b>${kgT(i.actualKg)} kg</b>` : ''}, ${CUTS[i.cut] || ''}${i.nofat ? ', yog‘siz' : ''}${i.saw && i.cut !== 'arra' ? ', arralab' : ''}`).join('\n');
  const a = o.address || {};
  const acts = [];
  if (o.status === 'active') {
    if (o.stage === 0) acts.push(...take(o));
    if (o.stage <= 2 && !(o.stage === 2 && o.confirm_needed)) acts.push(`<button class="btn ${o.stage === 1 ? 'red' : 'ghost'} sm" data-a="weigh" data-id="${o.id}">${o.stage === 2 ? 'Qayta tortish' : 'Tortish'}</button>`);
    if (o.stage === 2 && !o.confirm_needed) acts.push(`<button class="btn red sm" data-a="stage" data-id="${o.id}" data-v="3">${o.mode === 'olib' ? 'Tayyor' : 'Yo‘lga chiqdi'}</button>`);
    if (o.stage === 3) acts.push(`<button class="btn red sm" data-a="stage" data-id="${o.id}" data-v="4">${o.mode === 'olib' ? 'Olib ketildi' : 'Yetkazildi'}</button>`);
    acts.push(`<button class="btn ghost sm" data-a="msg" data-id="${o.id}">Mijozga yozish</button>`);
    if (o.stage <= 1) acts.push(`<button class="btn ghost sm" style="color:var(--alert)" data-a="cancel" data-id="${o.id}">Bekor qilish</button>`);
    if (o.mode === 'olib' && o.stage >= 1 && !o.paid) acts.push(`<button class="btn ghost sm" style="color:var(--alert)" data-a="noShow" data-id="${o.id}">Kelmadi</button>`);
  }
  acts.push(`<button class="btn ghost sm" data-a="print" data-id="${o.id}">${aic('print', 16)} Chek</button>`);
  if (o.status !== 'active' && o.customer) acts.push(o.customer.blocked
    ? `<button class="btn ghost sm" data-a="block" data-u="${o.user_id}" data-v="0">Blokdan chiqarish</button>`
    : `<button class="btn ghost sm" style="color:var(--alert)" data-a="block" data-u="${o.user_id}" data-v="1">Bloklash</button>`);
  const cu = o.customer || {};
  return `<div class="ord ${isNew ? 'new' : ''} ${S.focus === o.id ? 'focus' : ''}" id="o${o.id}">
    <div class="hd"><b>#${o.id}</b><span class="row" style="gap:6px;flex-wrap:wrap;justify-content:flex-end">${o.group_code ? `<span class="tag gold">Guruh ${esc(o.group_code)}</span>` : ''}${o.scheduled ? `<span class="tag gold">${esc(o.scheduled)}</span>` : ''}${o.deposit ? `<span class="tag ${o.deposit_paid ? 'green' : 'red'}">${o.deposit_paid ? 'zaklad to‘langan' : 'zaklad kutilmoqda'}</span>` : ''}${cu.blocked ? '<span class="tag red">bloklangan</span>' : cu.noShows ? `<span class="tag red">${cu.noShows} marta kelmagan</span>` : ''}<span class="tag ${o.status === 'cancelled' ? 'red' : o.status === 'done' ? 'green' : o.stage === 0 ? 'red' : ''}">${esc(stageName(o))}</span></span></div>
    <div class="meta">${ago(o.created_at)} · ${o.mode === 'olib' ? 'O‘zi olib ketadi' : 'Yetkazish'} · ${o.pay === 'karta' ? 'Karta' + (o.paid ? ', to‘langan' : '') : 'Naqd'}</div>
    <div class="items">${items}</div>
    <div class="meta">Go‘sht: <b>${fmt(o.final_goods || o.goods)}</b>${o.offer ? ` (savdolashildi: ${fmt(o.base)} → ${fmt(o.goods)})` : ''}${o.evening ? ` · kechki −${o.evening}%` : ''}${o.extras ? ` · xizmat +${fmt(o.extras)}` : ''}${o.mode === 'yetkazish' ? ` · yetkazish ${o.fee ? fmt(o.fee) : 'bepul'}` : ''}${o.bonus_used ? ` · bonus −${fmt(o.bonus_used)}` : ''}${o.deposit_paid ? ` · zaklad −${fmt(o.deposit_paid)}` : ''}<br>
      <b style="color:#1C1214;font-size:16px">Jami: ${fmt(o.final_total || o.total)} so‘m</b>${o.final_total && o.final_total !== o.total ? ` <span>(buyurtmada ${fmt(o.total)}, farq ${o.deviation}%)</span>` : ''}
      ${o.bonus_bone ? `<br>Sovg‘a suyak: <b>${kgT(o.bonus_bone)} kg</b>` : ''}</div>
    <div class="meta">${esc(o.name || '')} · <a href="tel:${esc(String(o.phone || '').replace(/[^+\d]/g, ''))}">${esc(o.phone || '')}</a>
      ${o.mode === 'yetkazish' ? `<br>${aic('pin', 15)} ${esc(a.text || '')}${a.note ? ', ' + esc(a.note) : ''}${a.km ? ` · ~${a.km} km` : ''}${a.lat ? ` · <a href="https://maps.google.com/?q=${a.lat},${a.lng}" target="_blank" rel="noopener">xarita</a>` : ''}` : ''}
      ${o.slot ? `<br>${aic('clock', 15)} ${esc(o.slot)}` : ''}${etaAt(o) ? `<br>${aic('clock', 15)} <b>${etaAt(o)} gacha</b> deb va’da qilingan` : ''}${o.comment ? `<br>Izoh: ${esc(o.comment)}` : ''}${o.tolerance ? '' : '<br><b>Diqqat:</b> vazn farqiga rozilik bermagan — har qanday farqni tasdiqlaydi'}
      ${o.rating ? `<br>${'★'.repeat(o.rating)}${'☆'.repeat(5 - o.rating)}${o.review ? ' — ' + esc(o.review) : ''}` : ''}${o.cancel_reason ? `<br>Sabab: ${esc(o.cancel_reason)}` : ''}</div>
    ${o.photo ? `<img src="/api/photo?id=${encodeURIComponent(o.photo)}" alt="Tarozi" style="width:100%;max-height:220px;object-fit:cover;border-radius:14px" loading="lazy">` : ''}
    ${acts.length ? `<div class="acts">${acts.join('')}</div>` : ''}
  </div>`;
}


// compact row for lists: who, what, how much, and the one next step
function orderRow(o) {
  const isNew = o.stage === 0 && o.status === 'active' && !S.seen.has(o.id);
  let next = '';
  if (o.status === 'active') {
    if (o.stage === 0) next = take(o).join('');
    else if (o.stage === 1) next = `<button class="btn red sm" data-a="weigh" data-id="${o.id}">Tortish</button>`;
    else if (o.stage === 2 && !o.confirm_needed) next = `<button class="btn red sm" data-a="stage" data-id="${o.id}" data-v="3">${o.mode === 'olib' ? 'Tayyor' : 'Yo‘lga chiqdi'}</button>`;
    else if (o.stage === 3) next = `<button class="btn red sm" data-a="stage" data-id="${o.id}" data-v="4">${o.mode === 'olib' ? 'Olib ketildi' : 'Yetkazildi'}</button>`;
  }
  const cu = o.customer || {};
  return `<div class="orow ${isNew ? 'new' : ''}" id="o${o.id}">
    <button class="main" data-a="openOrder" data-id="${o.id}">
      <span class="l1"><b>#${o.id}</b> ${esc(firstName(o.name) || 'Mijoz')}${cu.noShows ? ' <span class="tag red sm">kelmagan: ' + cu.noShows + '</span>' : ''}<span class="sp"></span><b class="num">${fmt(o.final_total || o.total)}</b></span>
      <span class="l2">${esc(o.items.map((i) => `${i.gift ? '(sovg‘a) ' : ''}${i.name_uz} ${kgT(i.actualKg != null ? i.actualKg : i.kg)} kg`).join(' · '))}</span>
      <span class="l3"><span class="tag ${o.status === 'cancelled' ? 'red' : o.status === 'done' ? 'green' : o.stage === 0 ? 'red' : ''}">${esc(stageName(o))}</span><span class="sub">${o.mode === 'olib' ? 'rastadan' : 'yetkazish'} · ${o.pay === 'karta' ? 'karta' + (o.paid ? ' ✓' : '') : 'naqd'}${o.scheduled ? ` · ${esc(o.scheduled.slice(5))}` : ''}${etaAt(o) ? ` · ${etaAt(o)} gacha` : ''}${o.deposit && !o.deposit_paid ? ' · zaklad' : ''}</span><span class="sp"></span><span class="sub">${ago(o.created_at)}</span></span>
    </button>${next ? `<div class="nx">${next}</div>` : ''}</div>`;
}

const VIEWS = {
  home() {
    const d = S.data, st = d.stats, t0 = st.days.find((x) => x.d === today()) || { orders: 0, revenue: 0, profit: null };
    const a = d.active;
    const low = S.products.filter((p) => p.left != null && p.left < 3);
    const todo = [
      [a.filter((o) => o.stage === 0).length, 'Yangi buyurtma — qabul qiling', 'orders', 'new', 'red'],
      [a.filter((o) => o.stage === 1).length, 'Tortish kerak', 'orders', 'work', ''],
      [a.filter((o) => o.confirm_needed).length, 'Mijoz yangi summani tasdiqlashi kutilmoqda', 'orders', 'work', ''],
      [a.filter((o) => o.stage === 3).length, o3label(), 'orders', 'ready', ''],
      [a.filter((o) => o.deposit && !o.deposit_paid).length, 'Zaklad to‘lanishi kutilmoqda', 'orders', 'future', ''],
      [d.complaints.length, 'Hal qilinmagan shikoyat', 'more:complaints', '', 'red'],
      [low.length, 'Mahsulot tugayapti: ' + low.map((p) => `${p.name_uz} ${kgT(p.left)} kg`).join(', '), 'products', '', '']
    ].filter((x) => x[0] > 0);
    const ck = d.checklist || [], miss = ck.filter((c) => !c.ok);
    const days = st.days.slice(0, 7).reverse(), mx = Math.max(1, ...days.map((x) => x.revenue));
    return `<div class="hello"><b>${WEEK[tz(Date.now()).getUTCDay()]}, ${dateUz(Date.now())}</b></div>
      <div class="kpis">
        <button class="kpi" data-a="tab" data-v="orders"><span>Faol buyurtma</span><b>${a.length}</b></button>
        <div class="kpi"><span>Bugun buyurtma</span><b>${t0.orders}</b></div>
        <div class="kpi"><span>Bugun tushum</span><b class="num">${fmt(t0.revenue)}</b></div>
        <div class="kpi"><span>${st.costSet ? 'Bugun foyda' : 'O‘rtacha baho'}</span><b class="num">${st.costSet ? fmt(t0.profit || 0) : st.rating ? st.rating + ' ★' : '—'}</b></div>
      </div>
      <div class="box"><h2 class="bh">Diqqat talab</h2>${todo.length ? todo.map(([n, l, to, f, c]) => `<button class="todo" data-a="goto" data-v="${to}" data-f="${f}"><i class="${c}">${n}</i><span>${esc(l)}</span>${CHEV}</button>`).join('') : `<div class="okline">${aic('check', 18)} Hammasi joyida — kutilayotgan ish yo‘q</div>`}</div>
      ${miss.length ? `<details class="box ready" ${miss.some((c) => !c.optional) ? 'open' : ''}><summary><b>Tayyorlik: ${ck.length - miss.length}/${ck.length}</b><span class="sub"> — mijozlarga chiqishdan oldin</span></summary>
        ${ck.map((c) => `<div class="sw-row"><span class="ckrow"><i class="ck ${c.ok ? 'ok' : c.optional ? 'maybe' : 'no'}">${c.ok ? aic('check', 14) : c.optional ? '' : '!'}</i><span>${esc(c.t)}${c.ok ? '' : `<br><span class="sub">${esc(c.hint)}</span>`}</span></span></div>`).join('')}</details>` : ''}
      <div class="box"><h2 class="bh">Tez amallar</h2><div class="quick">
        <button data-a="tab" data-v="products">${aic('scale', 22)}<span>Bugungi qoldiq</span></button>
        <button data-a="goto" data-v="more:post">${aic('cam', 22)}<span>Bugungi go‘sht</span></button>
        <button data-a="tab" data-v="products">${aic('tag', 22)}<span>Narx va chegirma</span></button>
        <button data-a="goto" data-v="more:stats">${aic('chart', 22)}<span>Hisobot</span></button></div></div>
      <div class="box"><h2 class="bh">7 kunlik tushum</h2><div class="bars7">${days.map((x) => `<div><i style="height:${Math.round((x.revenue / mx) * 100)}%" title="${fmt(x.revenue)}"></i><span>${esc(x.d.slice(8))}</span></div>`).join('') || '<div class="hint">Hali ma’lumot yo‘q</div>'}</div></div>`;
  },
  orders() {
    const d = S.data, q = S.oq.trim().toLowerCase();
    const sets = {
      new: ['Yangi', d.active.filter((o) => o.stage === 0 && !isFuture(o))],
      work: ['Jarayonda', d.active.filter((o) => (o.stage === 1 || o.stage === 2))],
      ready: [o3label(), d.active.filter((o) => o.stage === 3)],
      future: ['Oldindan', d.active.filter((o) => isFuture(o) && o.stage === 0)],
      closed: ['Yopilgan', d.recent]
    };
    let list = (sets[S.ofilter] || sets.new)[1];
    if (q) {
      const all = [...d.active, ...d.recent];
      list = all.filter((o) => `#${o.id} ${o.name || ''} ${o.phone || ''} ${String(o.phone || '').replace(/\D/g, '')}`.toLowerCase().includes(q.replace(/^\+/, '')));
    }
    return `<div class="search"><input class="input" type="search" placeholder="Qidirish: #raqam, ism yoki telefon" data-q="oq" value="${esc(S.oq)}" aria-label="Buyurtma qidirish"></div>
      ${q ? '' : `<div class="fchips">${Object.entries(sets).map(([k, [l, arr]]) => `<button class="${S.ofilter === k ? 'on' : ''}" data-a="ofilter" data-v="${k}">${l}${arr.length && k !== 'closed' ? ` <i>${arr.length}</i>` : ''}</button>`).join('')}</div>`}
      ${list.length ? `<div class="col">${list.map(orderRow).join('')}</div>` : `<div class="empty" style="min-height:200px"><div class="t">${q ? 'Hech narsa topilmadi' : 'Bu yerda buyurtma yo‘q'}</div>${!q && S.ofilter === 'new' ? '<div class="s">Yangi buyurtma kelsa, bot sizga darhol xabar beradi.</div>' : ''}</div>`}
      <div class="note">Tez tortish: botga tarozi rasmini yuborib, izohga <b>#raqam kg</b> yozing (masalan <b>#1001 2.15</b>). Bir nechta mahsulot bo‘lsa, har birini alohida: <b>#1001 1.8 1.4</b>.</div>`;
  },
  customers() {
    const c = S.cust;
    const filters = [['all', 'Hammasi'], ['new', 'Yangi (7 kun)'], ['noshow', 'Kelmaganlar'], ['blocked', 'Bloklangan'], ['unreg', 'Ro‘yxatdan o‘tmagan']];
    return `<div class="search"><input class="input" type="search" placeholder="Qidirish: ism yoki telefon" data-q="cq" value="${esc(S.cq)}" aria-label="Mijoz qidirish"></div>
      <div class="fchips">${filters.map(([k, l]) => `<button class="${S.cfilter === k ? 'on' : ''}" data-a="cfilter" data-v="${k}">${l}</button>`).join('')}</div>
      ${c ? `<div class="cstats"><span><b>${c.total}</b> mijoz</span><span><b>${c.registered}</b> ro‘yxatdan o‘tgan</span><span><b>${c.blocked}</b> bloklangan</span></div>
        ${c.list.length ? `<div class="col">${c.list.map((u) => `<button class="crow" data-a="openCust" data-v="${u.id}"><span class="av">${esc((u.name || '?').slice(0, 1).toUpperCase())}</span>
          <span class="cm"><b>${esc(u.name || 'Ismsiz')}${u.registered ? '' : ' <span class="tag sm">ro‘yxatsiz</span>'}${u.blocked ? ' <span class="tag red sm">🚫</span>' : u.no_shows ? ` <span class="tag red sm">⚠️ ${u.no_shows}</span>` : ''}</b>
          <span>${esc(u.phone || 'raqam yo‘q')}</span><span>${u.done} ta bajarilgan${u.active ? ` · ${u.active} faol` : ''} · ${fmt(u.spent)} so‘m${u.last_at ? ' · ' + ago(u.last_at) : ''}</span></span>${CHEV}</button>`).join('')}</div>` : '<div class="empty" style="min-height:200px"><div class="t">Mijoz topilmadi</div></div>'}` : '<div class="empty"><div class="spinner" style="color:var(--bordo)"></div></div>'}`;
  },
  products() {
    const counted = S.products.filter((p) => p.active !== false);
    return `<div class="box"><h2 class="bh">Narx va chegirma</h2><div class="hint">Mahsulotni bosing: narxini o‘zgartirasiz yoki chegirma qo‘yasiz. Ilova va botda darhol yangilanadi.</div>
      ${counted.map((p) => { const s = saleOn(p); return `<button class="prow" data-a="priceOpen" data-v="${esc(p.id)}"><span class="pn"><b>${esc(p.name_uz)}</b><span class="sub">${s ? `Chegirma −${Math.round((1 - p.sale_price / p.price) * 100)}%${p.sale_until ? `, ${esc(dayUz(p.sale_until))} gacha` : ''}` : p.sale_price ? 'Chegirma muddati tugagan' : p.wholesale_kg > 0 && p.wholesale_price > 0 ? `${kgT(p.wholesale_kg)} kg dan ${fmt(p.wholesale_price)}` : 'Chegirmasiz'}</span></span><span class="pv">${s ? `<s>${fmt(p.price)}</s><b class="num sale">${fmt(p.sale_price)}</b>` : `<b class="num">${fmt(p.price)}</b>`}</span>${CHEV}</button>`; }).join('')}
      ${counted.some(saleOn) ? `<button class="btn ghost w" data-a="goto" data-v="more:ads">Chegirmani mijozlarga aytish</button>` : ''}</div>
    <div class="box"><h2 class="bh">Bugungi qoldiq</h2><div class="hint">Ertalab rastada necha kg borligini yozing. Buyurtmalar kg’ni band qiladi, tugasa ilovada «Tugadi» chiqadi. Bo‘sh qoldirsangiz, sanalmaydi.</div>
      ${counted.map((p) => { const i = S.products.indexOf(p); return `<div class="stockrow"><span><b>${esc(p.name_uz)}</b><span class="sub">${p.left != null ? `qoldi ${kgT(p.left)} kg${p.sold ? ` · band ${kgT(p.sold)} kg` : ''}` : 'sanalmaydi'}${(S.data.waits || {})[p.id] ? ` · <b>${S.data.waits[p.id]} kishi kutyapti</b>` : ''}</span></span>
        <input class="input num" inputmode="decimal" id="sk${i}" placeholder="kg" aria-label="${esc(p.name_uz)} — bugun necha kg">${p.left != null ? `<button class="x" data-a="stockOff" data-i="${i}" aria-label="Sanashni to‘xtatish">✕</button>` : ''}</div>`; }).join('')}
      <button class="btn bordo w" data-a="stockAll">Qoldiqni saqlash</button></div>
      <div class="sec-t">Mahsulot kartochkalari: rasm, nom, kesish turlari</div>
      ${PRODUCTS_LIST()}`;
  },
  more() {
    const item = ([id, p]) => { const b = p.badge ? p.badge() : 0; return `<button data-a="page" data-v="${id}"><span class="ic">${aic(p.icon, 20)}</span><span class="tl">${esc(p.t)}</span>${b ? `<i class="cnt">${b}</i>` : ''}${CHEV}</button>`; };
    const all = Object.entries(PAGES), rest = all.filter(([id]) => !MAIN_PAGES.includes(id)), groups = {};
    for (const [id, p] of rest) (groups[p.g] = groups[p.g] || []).push([id, p]);
    return `<div class="mlist">${MAIN_PAGES.map((id) => item([id, PAGES[id]])).join('')}</div>
      <button class="btn ghost" data-a="moreAll" aria-expanded="${!!S.moreAll}">${S.moreAll ? 'Yig‘ish' : `Yana ${rest.length} ta bo‘lim`}</button>
      ${S.moreAll ? Object.entries(groups).map(([g, list]) => `<div class="sec-t">${g}</div><div class="mlist">${list.map(item).join('')}</div>`).join('') : ''}
      <div class="hint" style="text-align:center">Qoriev’s · v${esc((S.ann && S.ann.latest.version) || '')}</div>`;
  }
};
const CHEV = '<svg aria-hidden="true" class="chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>';
function o3label() { return 'Tayyor / yo‘lda'; }

function settingsPage(page) {
  return page.boxes.map((k) => BOX[k]()).join('') + `<div class="savebar"><button class="btn red" data-a="ssave">${S.dirty ? 'Saqlash' : 'Saqlangan ✓'}</button></div>`;
}
const f = (path, label, type = 'text', extra = '') => `<div class="fld"><label>${label}</label><input class="input" ${type === 'num' ? 'inputmode="decimal"' : ''} ${type === 'time' ? 'type="time"' : ''} data-s="${path}" data-t="${type}" value="${esc(get(S.settings, path) ?? '')}" ${extra}></div>`;
const tg = (path, label) => `<div class="sw-row"><span>${label}</span><button class="toggle ${get(S.settings, path) ? 'on' : ''}" data-a="sflag" data-v="${path}" aria-label="${esc(label)}"></button></div>`;
const ta = (path, label) => `<div class="fld"><label>${label}</label><textarea class="input" data-s="${path}" style="height:110px">${esc(get(S.settings, path) || '')}</textarea></div>`;
const BOX = {
  nudge: () => `<div class="box"><h2 class="bh">Savatda qolgan go‘shtni eslatish</h2>${tg('cartNudge.enabled', 'Yoqilgan')}${f('cartNudge.hours', 'Necha soatdan keyin', 'num')}<div class="hint">Mijoz savatga go‘sht solib, buyurtma bermay chiqib ketsa, bot unga bir marta yozadi. Faqat 9:00 dan 21:00 gacha, kuniga ko‘pi bilan bitta. Mijoz «Eslatmang» tugmasi bilan o‘chirib qo‘yishi mumkin.</div></div>`,
  shop: () => { const s = S.settings; return `<div class="box"><h2 class="bh">Do‘kon</h2>${f('shop.name', 'Nomi')}<div class="f2">${f('shop.bazaar', 'Bozor')}${f('shop.stall', 'Rasta raqami')}</div><div class="f2">${f('shop.phone', 'Telefon')}${f('shop.username', 'Telegram username')}</div>
      <div class="f2">${f('shop.lat', 'Kenglik (lat)', 'num')}${f('shop.lng', 'Uzunlik (lng)', 'num')}</div><button class="btn ghost sm" data-a="here">${aic('pin')} Rastadaman — joylashuvni olish</button><div class="hint">Yetkazish narxi shu nuqtadan masofaga qarab hisoblanadi.</div></div>`; },
  hours: () => { const s = S.settings; return `<div class="box"><h2 class="bh">Ish vaqti</h2><div class="f2">${f('hours.open', 'Ochiladi', 'time')}${f('hours.close', 'Yopiladi', 'time')}</div>
      <div class="days">${DAYS.map((dn, i) => `<button class="${(s.hours.days || []).includes(i) ? 'on' : ''}" data-a="day" data-v="${i}">${dn}</button>`).join('')}</div><div class="hint">Yopiq paytda kelgan buyurtma keyingi ish kuniga yoziladi.</div></div>`; },
  fees: () => { const s = S.settings; return `<div class="box"><h2 class="bh">Xizmatlar narxi</h2><div class="f2">${f('fees.nofat', 'Yog‘siz qilish (buyurtmaga)', 'num')}${f('fees.saw', 'Suyak arralash (buyurtmaga)', 'num')}</div></div>`; },
  delivery: () => { const s = S.settings; return `<div class="box"><h2 class="bh">Yetkazish</h2>${tg('delivery.enabled', 'Yetkazib berish yoqilgan')}
      ${(s.delivery.tiers || []).map((t, i) => `<div class="rowedit"><div class="fld"><label>${i + 1}-zona: necha km gacha</label><input class="input" inputmode="decimal" data-s="delivery.tiers.${i}.upto" data-t="num" value="${t.upto}"></div><div class="fld"><label>Narxi</label><input class="input" inputmode="numeric" data-s="delivery.tiers.${i}.fee" data-t="num" value="${t.fee}"></div><button class="x" data-a="tierDel" data-v="${i}" aria-label="O‘chirish">✕</button></div>`).join('')}
      <button class="btn ghost sm" data-a="tierAdd">+ Zona qo‘shish</button>
      <div class="f3">${f('delivery.minOrder', 'Eng kam summa', 'num')}${f('delivery.freeFrom', 'Bepul (dan), 0=yo‘q', 'num')}${f('delivery.roadFactor', 'Yo‘l koeff.', 'num')}</div>
      <div class="hint">Masofa to‘g‘ri chiziq × yo‘l koeffitsiyenti (1,3 ≈ shahar ko‘chalari).</div></div>`; },
  bargain: () => { const s = S.settings; return `<div class="box"><h2 class="bh">Savdolashish</h2>${tg('bargain.enabled', 'Savdolashish yoqilgan')}${f('bargain.floorPercent', 'Eng ko‘p chegirma, %', 'num')}<div class="hint">Mijoz shu foizdan pastroq narx so‘rasa, ilova eng past narxni taklif qiladi. Bu chegara mijozga ko‘rinmaydi.</div></div>`; },
  evening: () => { const s = S.settings; return `<div class="box"><h2 class="bh">Kechki bozor</h2>${tg('evening.enabled', 'Yoqilgan')}<div class="f3">${f('evening.from', 'Boshlanishi', 'time')}${f('evening.to', 'Tugashi', 'time')}${f('evening.percent', 'Chegirma %', 'num')}</div></div>`; },
  bonusBone: () => { const s = S.settings; return `<div class="box"><h2 class="bh">Sovg‘a suyak</h2>${(s.bonus || []).map((b, i) => `<div class="rowedit"><div class="fld"><label>Go‘sht necha kg dan ko‘p</label><input class="input" inputmode="decimal" data-s="bonus.${i}.overKg" data-t="num" value="${b.overKg}"></div><div class="fld"><label>Suyak, kg</label><input class="input" inputmode="decimal" data-s="bonus.${i}.boneKg" data-t="num" value="${b.boneKg}"></div><button class="x" data-a="bonusDel" data-v="${i}" aria-label="O‘chirish">✕</button></div>`).join('')}<button class="btn ghost sm" data-a="bonusAdd">+ Qoida</button></div>`; },
  tolerance: () => { const s = S.settings; return `<div class="box"><h2 class="bh">Vazn farqi</h2>${f('tolerancePercent', 'Mijoz rozi bo‘lgan farq, %', 'num')}<div class="hint">Bundan katta farq bo‘lsa, mijoz yangi summani ilovada tasdiqlaydi.</div></div>`; },
  referral: () => { const s = S.settings; return `<div class="box"><h2 class="bh">Do‘st taklif qilish</h2>${tg('referral.enabled', 'Yoqilgan')}<div class="f2">${f('referral.bonus', 'Bonus, so‘m (ikkalasiga)', 'num')}${f('referral.maxUsePercent', 'Buyurtmaning necha %i', 'num')}</div></div>`; },
  loyalty: () => { const s = S.settings; return `<div class="box"><h2 class="bh">Sodiqlik sovg‘asi</h2>${tg('loyalty.enabled', 'Yoqilgan')}<div class="f3">${f('loyalty.everyKg', 'Har necha kg go‘shtga', 'num')}${f('loyalty.giftKg', 'Sovg‘a, kg', 'num')}<div class="fld"><label>Nima sovg‘a</label><select class="input" data-s="loyalty.giftPid">${S.products.map((p) => `<option value="${esc(p.id)}" ${p.id === s.loyalty.giftPid ? 'selected' : ''}>${esc(p.name_uz)}</option>`).join('')}</select></div></div><div class="hint">Yakunlangan buyurtmalardagi go‘sht kg yig‘iladi. Har ${esc(s.loyalty.everyKg)} kg uchun keyingi buyurtmaga sovg‘a avtomatik qo‘shiladi.</div></div>`; },
  deposit: () => { const s = S.settings; return `<div class="box"><h2 class="bh">To‘y uchun zaklad</h2>${tg('deposit.enabled', 'Yoqilgan')}<div class="f3">${f('deposit.percent', 'Zaklad, %', 'num')}${f('deposit.minTotal', 'Buyurtma summasi (dan)', 'num')}${f('deposit.refundDays', 'Qaytarish: necha kun oldin', 'num')}</div><div class="hint">Faqat oldindan sanaga berilgan katta buyurtmalarga va karta to‘lovi ulanganda ishlaydi. 24 soatda to‘lanmasa, bron avtomatik bekor bo‘ladi.</div></div>`; },
  share: () => { const s = S.settings; return `<div class="box"><h2 class="bh">Hayit: buqa hissasi</h2>${tg('share.enabled', 'Ilovada ko‘rsatish')}<div class="f2">${f('share.title_uz', 'Sarlavha (uz)')}${f('share.title_ru', 'Sarlavha (ru)')}</div>
      <div class="f3">${f('share.date', 'Sana (masalan 16-may)')}${f('share.shares', 'Nechta hissa', 'num')}${f('share.price', '1 hissa narxi', 'num')}</div>
      <div class="f2">${f('share.note_uz', 'Izoh (uz)')}${f('share.note_ru', 'Izoh (ru)')}</div>${f('share.id', 'Tadbir kodi (yangi hayitda o‘zgartiring)')}
      ${S.data.shares ? `<div class="sub" style="font-weight:700;margin-top:6px">Bronlar: ${S.data.shares.taken}/${S.data.shares.shares}</div>${S.data.shares.list.map((x) => `<div class="sw-row"><span>${esc(x.name)} · <a href="tel:${esc(String(x.phone || '').replace(/[^+\d]/g, ''))}">${esc(x.phone)}</a> · ${x.count} ta ${x.paid ? '✅' : ''}</span><button class="btn ghost sm" style="color:var(--alert)" data-a="shareCancel" data-v="${x.id}">Bekor</button></div>`).join('') || '<div class="hint">Hali bron yo‘q</div>'}` : ''}</div>`; },
  rules: () => { const s = S.settings; return `<div class="box"><h2 class="bh">Tartib va himoya</h2><div class="f3">${f('staleHours', 'Qabul qilinmagan buyurtma necha soatda yopilsin', 'num')}${f('noShowBlock', 'Necha marta kelmasa bloklansin (0 = yo‘q)', 'num')}${f('bargainPerDay', 'Kuniga nechta savdolashish', 'num')}</div></div>`; },
  blocked: () => { const s = S.settings; return `<div class="box"><h2 class="bh">Bloklanganlar</h2>${(S.data.blocked || []).map((u) => `<div class="sw-row"><span>${esc(u.name || '—')} · ${esc(u.phone || '')}${u.no_shows ? ` · ${u.no_shows} marta kelmagan` : ''}</span><button class="btn ghost sm" data-a="block" data-u="${u.id}" data-v="0">Qaytarish</button></div>`).join('') || '<div class="hint">Hech kim bloklanmagan</div>'}</div>`; },
  backup: () => { const s = S.settings; return `<div class="box"><h2 class="bh">Zaxira nusxa</h2><div class="hint">Har yakshanba barcha ma’lumotlar faylda Telegram’ingizga keladi. Hozir olish uchun bosing. Faylni hech kimga bermang — unda mijozlar telefoni bor.</div><button class="btn ghost sm" data-a="backup">🗄 Zaxirani hozir yuborish</button></div>`; },
  wedding: () => { const s = S.settings; return `<div class="box"><h2 class="bh">To‘y kalkulyatori (kg / 1 kishi)</h2><div class="f3">${['osh', 'shorva', 'kabob', 'manti', 'qovurma'].map((k) => f('wedding.' + k, k, 'num')).join('')}</div></div>`; },
  preorder: () => { const s = S.settings; return `<div class="box"><h2 class="bh">Oldindan bron (hayit, to‘y mavsumi)</h2>${tg('preorder.enabled', 'Bosh sahifada ko‘rsatish')}<div class="f2">${f('preorder.title_uz', 'Sarlavha (uz)')}${f('preorder.title_ru', 'Sarlavha (ru)')}</div><div class="f2">${f('preorder.text_uz', 'Matn (uz)')}${f('preorder.text_ru', 'Matn (ru)')}</div></div>`; },
  trust: () => { const s = S.settings; return `<div class="box"><h2 class="bh">Ishonch: halol va veterinariya</h2>${ta('trust.text_uz', 'Matn (uz)')}${ta('trust.text_ru', 'Matn (ru)')}<label class="btn ghost sm" style="cursor:pointer">📄 Ma’lumotnoma rasmini yuklash${s.trust.certPhoto ? ' (bor)' : ''}<input type="file" accept="image/*" class="sr" data-change="cert"></label></div>`; },
  bundles: () => { const s = S.settings; return `<div class="box"><h2 class="bh">Tayyor to‘plamlar</h2>${(s.bundles || []).map((b, i) => `<div class="col" style="border-bottom:1px solid #F2EBE1;padding-bottom:10px"><div class="f2"><div class="fld"><label>Nomi (uz)</label><input class="input" data-s="bundles.${i}.name_uz" value="${esc(b.name_uz)}"></div><div class="fld"><label>Nomi (ru)</label><input class="input" data-s="bundles.${i}.name_ru" value="${esc(b.name_ru)}"></div></div>
        ${b.items.map((it, j) => `<div class="f3"><div class="fld"><label>Mahsulot</label><select class="input" data-s="bundles.${i}.items.${j}.pid">${S.products.map((p) => `<option value="${esc(p.id)}" ${p.id === it.pid ? 'selected' : ''}>${esc(p.name_uz)}</option>`).join('')}</select></div><div class="fld"><label>kg</label><input class="input" inputmode="decimal" data-s="bundles.${i}.items.${j}.kg" data-t="num" value="${it.kg}"></div><div class="fld"><label>Kesish</label><select class="input" data-s="bundles.${i}.items.${j}.cut">${Object.keys(CUTS).map((c) => `<option value="${c}" ${c === it.cut ? 'selected' : ''}>${CUTS[c]}</option>`).join('')}</select></div></div>`).join('')}
        <div class="row"><button class="btn ghost sm" data-a="bItemAdd" data-v="${i}">+ Mahsulot</button><button class="btn ghost sm" style="color:var(--alert)" data-a="bDel" data-v="${i}">To‘plamni o‘chirish</button></div></div>`).join('')}
      <button class="btn ghost sm" data-a="bAdd">+ To‘plam</button></div>`; },
  legal: () => { const s = S.settings; return `<div class="box"><h2 class="bh">Oferta va maxfiylik</h2><div class="hint">Bo‘sh qoldirilsa, ilovadagi namuna matn ko‘rsatiladi. Yakuniy matnni yurist bilan tasdiqlang.</div>${ta('legal.offer_uz', 'Oferta (uz)')}${ta('legal.offer_ru', 'Oferta (ru)')}${ta('legal.privacy_uz', 'Maxfiylik (uz)')}${ta('legal.privacy_ru', 'Maxfiylik (ru)')}</div>`; }
};

// ---------------- price and discount ----------------
const saleOn = (p) => p.sale_price > 0 && p.sale_price < p.price && (!p.sale_until || p.sale_until >= today());
const dayUz = (ymd) => dateUz(ymd + 'T07:00:00Z');
const plusDay = (n) => new Date(Date.now() + 5 * 3600e3 + n * 86400e3).toISOString().slice(0, 10);
const onlyNum = (v) => Number(String(v || '').replace(/\D/g, '')) || 0;
const nice = (n) => Math.round(n / 500) * 500;
// what the chosen numbers mean, said before they are saved
function priceSay(sh) {
  const p = S.products.find((x) => x.id === sh.id), price = onlyNum(sh.price), sale = onlyNum(sh.sale), now = sale || price, s = S.settings, out = [];
  if (!price) return '<b class="bad">Narxni yozing</b>';
  if (sale && sale >= price) return '<b class="bad">Chegirmadagi narx oddiy narxdan past bo‘lsin</b>';
  out.push(sale ? `Mijoz ko‘radi: <s>${fmt(price)}</s> <b class="sale">${fmt(sale)} so‘m/kg</b> (−${Math.round((1 - sale / price) * 100)}%)` : `Mijoz ko‘radi: <b>${fmt(price)} so‘m/kg</b>`);
  const ev = s.evening.enabled ? Number(s.evening.percent) || 0 : 0, bg = s.bargain.enabled ? Number(s.bargain.floorPercent) || 0 : 0, low = Math.round(now * (1 - ev / 100) * (1 - bg / 100) / 100) * 100;
  if (sale && low < now) out.push(`Ustiga ${[ev ? `kechki bozor −${ev}%` : '', bg ? `savdolashish −${bg}%` : ''].filter(Boolean).join(' va ')} qo‘shilsa, eng pasti <b>${fmt(low)}</b>`);
  if (p && p.cost_price > 0 && low < p.cost_price) out.push(`<b class="bad">Diqqat: tannarx ${fmt(p.cost_price)}, zarar bo‘lishi mumkin</b>`);
  return out.join('<br>');
}
function PRODUCTS_LIST() {
  return S.products.map((p, i) => `<details class="prodc" ${p._new ? 'open' : ''}><summary><span class="ph">${p.photo ? `<img src="/api/photo?id=${encodeURIComponent(p.photo)}" alt="">` : aic('cam', 22)}</span>
      <span class="pm"><b>${esc(p.name_uz || 'Yangi mahsulot')}</b><span class="sub">${fmt(p.price)} so‘m/kg · ${p.stock === 'tugadi' ? 'tugadi' : p.stock === 'kam' ? 'kam qoldi' : 'bor'}${p.active === false ? ' · yashirilgan' : ''}</span></span>${CHEV}</summary>
    <div class="col" style="margin-top:12px">
      <label class="btn ghost sm" style="cursor:pointer">${aic('cam')} Rasm ${p.photo ? 'almashtirish' : 'yuklash'}<input type="file" accept="image/*" class="sr" data-change="pphoto" data-i="${i}"></label>
      <div class="seg">${[['bor', 'Bor'], ['kam', 'Kam qoldi'], ['tugadi', 'Tugadi']].map(([v, l]) => `<button class="${p.stock === v ? 'on' : ''}" data-a="stock" data-i="${i}" data-v="${v}">${l}</button>`).join('')}</div>
      <div class="f2"><div class="fld"><label>Narx, so‘m/kg</label><input class="input num" inputmode="numeric" data-p="${i}.price" data-t="num" value="${p.price || ''}"></div>
        <div class="fld"><label>Tannarx, so‘m/kg (foyda uchun)</label><input class="input num" inputmode="numeric" data-p="${i}.cost_price" data-t="num" value="${p.cost_price || ''}"></div></div>
      <div class="f2"><div class="fld"><label>Ulgurji: necha kg dan</label><input class="input num" inputmode="decimal" data-p="${i}.wholesale_kg" data-t="num" value="${p.wholesale_kg || ''}"></div>
        <div class="fld"><label>Ulgurji narx</label><input class="input num" inputmode="numeric" data-p="${i}.wholesale_price" data-t="num" value="${p.wholesale_price || ''}"></div></div>
      ${p._new ? `<div class="fld"><label>Kod (lotin harflari, masalan "qovurg")</label><input class="input" data-p="${i}.id" value="${esc(p.id)}"></div>` : ''}
      <div class="f2"><div class="fld"><label>Nomi (uz)</label><input class="input" data-p="${i}.name_uz" value="${esc(p.name_uz)}"></div><div class="fld"><label>Nomi (ru)</label><input class="input" data-p="${i}.name_ru" value="${esc(p.name_ru)}"></div></div>
      <div class="f2"><div class="fld"><label>Tavsif (uz)</label><input class="input" data-p="${i}.desc_uz" value="${esc(p.desc_uz)}"></div><div class="fld"><label>Tavsif (ru)</label><input class="input" data-p="${i}.desc_ru" value="${esc(p.desc_ru)}"></div></div>
      <div class="days">${Object.keys(CUTS).map((c) => `<button style="width:auto;padding:0 10px" class="${(p.cuts || []).includes(c) ? 'on' : ''}" data-a="pcut" data-i="${i}" data-v="${c}">${CUTS[c]}</button>`).join('')}</div>
      <div class="fld"><label>Tartib</label><input class="input num" inputmode="numeric" data-p="${i}.sort" data-t="num" value="${p.sort || 0}"></div>
      <div class="sw-row"><span>Bu suyak (arralash xizmati bilan)</span><button class="toggle ${p.is_bone ? 'on' : ''}" data-a="pflag" data-i="${i}" data-v="is_bone" aria-label="Suyak"></button></div>
      <div class="sw-row"><span>Katalogda ko‘rsatish</span><button class="toggle ${p.active !== false ? 'on' : ''}" data-a="pflag" data-i="${i}" data-v="active" aria-label="Ko‘rsatish"></button></div>
      <button class="btn bordo" data-a="psave" data-i="${i}">Saqlash</button></div></details>`).join('') + `<button class="btn ghost w" data-a="padd">+ Yangi mahsulot</button>`;
}

function VIEW_STATS() {
    const st = S.data.stats;
    const zero = { orders: 0, revenue: 0, discount: 0, profit: 0 }, today = st.days.find((x) => x.d === new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10)) || zero;
    const week = st.days.reduce((a, d) => ({ orders: a.orders + d.orders, revenue: a.revenue + d.revenue, discount: a.discount + d.discount, cancelled: a.cancelled + d.cancelled }), { orders: 0, revenue: 0, discount: 0, cancelled: 0 });
    return `<div class="kpis"><div class="kpi"><span>Bugun buyurtma</span><b>${today.orders}</b></div><div class="kpi"><span>Bugun tushum</span><b class="num">${fmt(today.revenue)}</b></div>
      <div class="kpi"><span>7 kunlik tushum</span><b class="num">${fmt(week.revenue)}</b></div><div class="kpi"><span>Savdolashuvda berilgan</span><b class="num">${fmt(week.discount)}</b></div>
      ${st.costSet ? `<div class="kpi"><span>Bugun foyda</span><b class="num">${fmt(today.profit)}</b></div><div class="kpi"><span>7 kunlik foyda</span><b class="num">${fmt(st.days.reduce((a, x) => a + (x.profit || 0), 0))}</b></div>` : ''}
      <div class="kpi"><span>Mijozlar</span><b>${st.users}</b></div><div class="kpi"><span>O‘rtacha baho</span><b>${st.rating ? st.rating + ' ★' : '—'}</b></div></div>
      <div class="box"><h2 class="bh">Kunlar bo‘yicha</h2><table class="st"><thead><tr><th>Sana</th><th>Buyurtma</th><th>Bekor</th><th>Tushum</th>${st.costSet ? '<th>Foyda</th>' : '<th>Chegirma</th>'}</tr></thead><tbody>${st.days.map((d) => `<tr><td>${esc(d.d.slice(5))}</td><td>${d.orders}</td><td>${d.cancelled}</td><td class="num">${fmt(d.revenue)}</td><td class="num">${st.costSet ? fmt(d.profit) + (d.costFull ? '' : '*') : fmt(d.discount)}</td></tr>`).join('') || '<tr><td colspan="5">Hali ma’lumot yo‘q</td></tr>'}</tbody></table><div class="hint">Tushum buyurtma yakunlangan kunga yoziladi.${st.costSet ? ' Foyda = tushum − tannarx × sotilgan kg. * — ba’zi mahsulotda tannarx kiritilmagan.' : ' Mahsulotlarga tannarx kiritsangiz, foyda ham ko‘rinadi.'}</div></div>
      <div class="box"><h2 class="bh">Eng ko‘p olingan (30 kun)</h2>${st.top.length ? st.top.map((x) => `<div class="sw-row"><span>${esc(x.name)}</span><b class="num">${kgT(Math.round(x.kg * 10) / 10)} kg</b></div>`).join('') : '<div class="hint">Hali ma’lumot yo‘q</div>'}</div>`;
  }
const loading = '<div class="empty"><div class="spinner" style="color:var(--bordo)"></div></div>';
const DID = { answer: 'Mijoz savoliga javob berildi', linkSave: 'Reklama havolasi saqlandi', linkDelete: 'Reklama havolasi o‘chirildi', price: 'Narx o‘zgardi', adSend: 'Reklama yuborildi', adOwn: 'Reklama yuborildi', settings: 'Sozlamalar saqlandi', costs: 'Kelish narxi o‘zgardi', product: 'Mahsulot o‘zgardi', promoSave: 'Promokod saqlandi', promoDelete: 'Promokod o‘chirildi', block: 'Mijoz', noShow: 'Kelmadi deb belgilandi', cancel: 'Buyurtma bekor qilindi', stage: 'Bosqich', weigh: 'Tortildi', shareCancel: 'Hissa bekor qilindi', backup: 'Zaxira yuklab olindi', announce: 'Yangilanish xabari', post: 'Bugungi go‘sht', messageUser: 'Mijozga xabar', stock: 'Qoldiq', reviewSet: 'Fikr', denied: 'Begona rad etildi', forget: 'Mijoz ma’lumotini o‘chirdi' };
function VIEW_SECURITY() {
  if (!S.sec) { S.sec = { wait: true }; api('admin.security').then((x) => { S.sec = x; render(); }).catch(() => { S.sec = null; }); }
  if (S.sec.wait) return loading;
  const when = (d) => new Date(new Date(d).getTime() + 5 * 3600e3).toISOString().slice(5, 16).replace('-', '.').replace('T', ' ');
  return `<div class="box"><h2 class="bh">Himoya holati</h2>${S.sec.checks.map((c) => `<div class="sw-row"><span>${esc(c.t)}${c.ok ? '' : `<br><small class="sub">${esc(c.hint)}</small>`}</span><span class="tag sm ${c.ok ? 'green' : 'red'}">${c.ok ? 'joyida' : 'kerak'}</span></div>`).join('')}</div>
    <div class="box"><h2 class="bh">Kim nima qildi</h2><div class="hint">Oxirgi 60 ta amal. O‘zingiz qilmagan ish ko‘rinsa, Vercel’dagi ADMIN_IDS ro‘yxatini tekshiring va Telegram → Sozlamalar → Qurilmalar bo‘limida begona seanslarni yoping.</div>
      ${S.sec.log.map((x) => `<div class="sw-row"><span>${esc(DID[x.action] || x.action)}${x.detail ? ` <b>${esc(x.detail)}</b>` : ''}<br><small class="sub">${esc(x.name || 'Nomsiz')} · ${x.user_id}</small></span><small class="sub">${when(x.at)}</small></div>`).join('') || '<div class="hint">Hali yozuv yo‘q.</div>'}</div>`;
}
function VIEW_REVIEWS() {
  if (!S.revs) { S.revs = []; S.revs.wait = true; api('admin.reviews').then((x) => { S.revs = x; render(); }).catch(() => { S.revs = null; }); }
  if (S.revs.wait) return loading;
  const note = '<div class="hint" style="padding:0 4px">Yulduzli o‘rtacha baho hamma baholardan chiqadi. Matn esa faqat siz ruxsat bersangiz ko‘rinadi, mijozning ismi bilan.</div>';
  if (!S.revs.length) return `<div class="empty" style="min-height:260px"><div class="t">Hali fikr yo‘q</div><div class="s">Mijoz buyurtmani baholab, matn yozsa, shu yerda va botda ko‘rasiz.</div></div>`;
  return note + S.revs.map((x) => `<div class="box"><div class="between"><b>${'★'.repeat(x.rating)}${'☆'.repeat(5 - x.rating)}</b><span class="tag sm ${x.ok ? 'green' : x.ok === false ? '' : 'gold'}">${x.ok ? 'ilovada' : x.ok === false ? 'yashirin' : 'yangi'}</span></div><div>${esc(x.text)}</div><div class="sub">${esc(x.name || '')} · #${x.id} · ${esc(x.items)} · ${dateUz(x.date)}</div>
    <div class="row">${x.ok ? '' : `<button class="btn bordo sm" data-a="rev" data-id="${x.id}" data-v="1">Ilovada ko‘rsatish</button>`}${x.ok === false ? '' : `<button class="btn ghost sm" data-a="rev" data-id="${x.id}" data-v="0">${x.ok ? 'Yashirish' : 'Ko‘rsatmaslik'}</button>`}</div></div>`).join('');
}
function VIEW_COSTS() {
  const list = S.products.filter((p) => !p._new && p.active !== false), st = S.data.stats, t = st.days.find((x) => x.d === today()) || { revenue: 0, profit: 0 };
  return `${st.costSet ? `<div class="kpis"><div class="kpi"><span>Bugun tushum</span><b class="num">${fmt(t.revenue)}</b></div><div class="kpi"><span>Bugun foyda</span><b class="num">${fmt(t.profit)}</b></div></div>` : ''}
    <div class="box"><h2 class="bh">Go‘shtning kelish narxi, so‘m/kg</h2><div class="hint">Buni faqat siz ko‘rasiz. Narx o‘zgarsa, shu yerda yangilang: eski kunlarning foydasi o‘zgarmaydi.</div>
      ${list.map((p) => `<div class="sw-row"><span>${esc(p.name_uz)}<br><small class="sub">sotuv ${fmt(p.price)}${p.cost_price > 0 ? ` · 1 kg dan ${fmt(p.price - p.cost_price)}` : ''}</small></span><input class="input num" style="width:130px" inputmode="numeric" id="cs-${esc(p.id)}" value="${p.cost_price || ''}" placeholder="so‘m" aria-label="${esc(p.name_uz)}: kelish narxi"></div>`).join('')}
      <button class="btn bordo w" data-a="costsSave">Kelish narxini saqlash</button></div>
    <div class="box"><h2 class="bh">Kechki hisobot</h2>${tg('report.enabled', 'Har kuni botga yuborilsin')}${f('report.time', 'Soat nechada', 'time')}<div class="hint">Tushum, go‘sht kelishi va foyda. Xabar yozilgan vaqtdan keyin bir soat ichida keladi, buyurtma bo‘lmagan kuni kelmaydi. Istalgan payt botga <b>/hisobot</b> deb yozsangiz ham bo‘ladi.</div>
      <button class="btn ghost w" data-a="repNow">Hozir botga yuborish</button></div>
    ${S.dirty ? '<div class="savebar"><button class="btn red" data-a="ssave">Saqlash</button></div>' : ''}`;
}
const promoLink = (c) => `https://t.me/${S.data.bot}?start=p_${c}`;
const promoRule = (p) => [p.kind === 'sum' ? `−${fmt(p.value)} so‘m` : `−${p.value}%`, p.min_goods > 0 ? `${fmt(p.min_goods)} dan` : '', p.max_discount > 0 && p.kind !== 'sum' ? `ko‘pi ${fmt(p.max_discount)}` : '', p.first_only ? 'birinchi buyurtmaga' : '', p.per_user > 0 ? `bir kishiga ${p.per_user} marta` : 'cheksiz', p.total_limit > 0 ? `jami ${p.total_limit} ta` : '', p.until ? `${p.until} gacha` : '', p.stack ? 'savdolashish bilan birga' : ''].filter(Boolean).join(' · ');
function VIEW_CODES() {
  if (!S.codes) { S.codes = []; S.codes.wait = true; api('admin.promos').then((x) => { S.codes = x; render(); }).catch(() => { S.codes = null; }); }
  if (S.codes.wait) return loading;
  const e = S.promo, inp = (k, l, x = '') => `<div class="fld"><label>${l}</label><input class="input" data-pr="${k}" value="${esc(e[k] || '')}" ${x}></div>`, sw = (k, l) => `<div class="sw-row"><span>${l}</span><button class="toggle ${e[k] ? 'on' : ''}" data-a="prFlag" data-v="${k}" aria-label="${esc(l)}"></button></div>`;
  if (e) return `<div class="box"><h2 class="bh">${e._old ? esc(e.code) : 'Yangi promokod'}</h2>${e._old ? '' : inp('code', 'Kod (lotin harf va raqam)', 'maxlength="20" placeholder="QORIEV10" autocapitalize="characters"')}
      <div class="seg">${[['percent', 'Foiz, %'], ['sum', 'So‘m']].map(([v, l]) => `<button class="${e.kind === v ? 'on' : ''}" data-a="prKind" data-v="${v}">${l}</button>`).join('')}</div>
      <div class="f2">${inp('value', e.kind === 'sum' ? 'Chegirma, so‘m' : 'Chegirma, % (50 gacha)', 'inputmode="numeric"')}${inp('min_goods', 'Go‘sht summasi (dan)', 'inputmode="numeric" placeholder="0"')}</div>
      <div class="f2">${e.kind === 'sum' ? '' : inp('max_discount', 'Eng ko‘p chegirma, so‘m', 'inputmode="numeric" placeholder="cheksiz"')}${inp('until', 'Qaysi kungacha', 'type="date"')}</div>
      <div class="f2">${inp('per_user', 'Bir kishiga necha marta (0 = cheksiz)', 'inputmode="numeric"')}${inp('total_limit', 'Jami nechta (0 = cheksiz)', 'inputmode="numeric"')}</div>
      ${inp('note', 'Izoh, faqat sizga', 'maxlength="80" placeholder="Masalan: Instagram, dekabr"')}
      ${sw('first_only', 'Faqat birinchi buyurtmaga')}${sw('stack', 'Savdolashgan narxdan ham chegirilsin')}${sw('active', 'Ishlab turibdi')}
      <div class="hint">«Savdolashgan narxdan ham» o‘chiq bo‘lsa, mijozga savdolashuv yoki promokoddan qaysi biri foydali bo‘lsa, o‘shasi beriladi.</div>
      <div class="row"><button class="btn red" style="flex:1" data-a="prSave">Saqlash</button><button class="btn ghost" data-a="prClose">Yopish</button></div>${e._old ? '<button class="btn ghost w" style="color:var(--alert)" data-a="prDel">O‘chirish</button>' : ''}</div>`;
  return `<button class="btn red w" data-a="prNew">+ Yangi promokod</button>${S.codes.map((p) => `<div class="box"><div class="between"><b style="font-size:18px">${esc(p.code)}</b><span class="tag sm ${p.active ? 'green' : ''}">${p.active ? 'ishlayapti' : 'o‘chiq'}</span></div><div class="sub">${esc(promoRule(p))}${p.note ? `<br>${esc(p.note)}` : ''}</div>
      <div class="kpis k3"><div class="kpi"><span>Buyurtma</span><b>${p.orders}</b></div><div class="kpi"><span>Tushum</span><b class="num">${fmt(p.revenue)}</b></div><div class="kpi"><span>Chegirma</span><b class="num">${fmt(p.given)}</b></div></div>
      <div class="row"><button class="btn bordo sm" data-a="prCopy" data-v="${esc(p.code)}">Havolani nusxalash</button><button class="btn ghost sm" data-a="prEdit" data-v="${esc(p.code)}">O‘zgartirish</button></div></div>`).join('') || '<div class="empty" style="min-height:220px"><div class="t">Hali promokod yo‘q</div><div class="s">Instagram, varaqa yoki do‘stlar uchun alohida kod oching. Qaysi biri buyurtma keltirayotgani shu yerda ko‘rinadi.</div></div>'}
    <div class="hint" style="padding:0 4px">Havolani bosgan mijozda kod o‘zi yozilgan holda ochiladi. Tushum yakunlangan buyurtmalardan hisoblanadi.</div>`;
}
// advertising links (lib/links.js): one for every place the shop is advertised in
const adUrl = (c) => `https://t.me/${S.data.bot}?start=r_${c}`;
function VIEW_LINKS() {
  if (!S.links) { S.links = { wait: true }; api('admin.links').then((x) => { S.links = x; render(); }).catch(() => { S.links = null; }); }
  if (S.links.wait) return loading;
  const e = S.link, off = (p) => (p.kind === 'sum' ? `−${fmt(p.value)} so‘m` : `−${p.value}%`);
  if (e) return `<div class="box"><h2 class="bh">${e.code ? esc(e.name) : 'Yangi havola'}</h2>
      <div class="fld"><label>Nomi (faqat siz ko‘rasiz)</label><input class="input" data-lk="name" maxlength="40" value="${esc(e.name)}" placeholder="Masalan: Instagram stories"></div>
      <div class="fld"><label>Promokod (ixtiyoriy)</label><select class="input" data-lk="promo"><option value="">Promokodsiz</option>${S.links.promos.map((p) => `<option value="${esc(p.code)}" ${p.code === e.promo ? 'selected' : ''}>${esc(p.code)} (${off(p)})</option>`).join('')}${e.promo && !S.links.promos.some((p) => p.code === e.promo) ? `<option value="${esc(e.promo)}" selected>${esc(e.promo)} (ishlamayapti)</option>` : ''}</select></div>
      <div class="fld"><label>Reklamaga sarflangan pul, so‘m (ixtiyoriy)</label><input class="input" data-lk="cost" inputmode="numeric" value="${esc(e.cost)}" placeholder="0"></div>
      <div class="hint">Pulni yozsangiz, bitta mijoz sizga qanchaga tushgani hisoblanadi.</div>
      <div class="row"><button class="btn red" style="flex:1" data-a="lkSave">Saqlash</button><button class="btn ghost" data-a="lkClose">Yopish</button></div>${e.code ? '<button class="btn ghost w" style="color:var(--alert)" data-a="lkDel">O‘chirish</button>' : ''}</div>`;
  const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : '–'), row = (l, v) => `<div class="sw-row"><span>${l}</span><b class="num">${v}</b></div>`;
  const kpi = (l, v) => `<div class="kpi"><span>${l}</span><b class="num" style="font-size:18px;white-space:nowrap">${v}</b></div>`;
  return `<button class="btn red w" data-a="lkNew">+ Yangi havola</button>${S.links.list.map((x) => `<div class="box"><div class="between"><b style="font-size:18px">${esc(x.name)}</b>${x.promo ? `<span class="tag sm green">${esc(x.promo)}</span>` : ''}</div>
      <div class="sub" style="word-break:break-all">${esc(adUrl(x.code))}</div>
      <div class="kpis k3">${kpi('Kirgan', x.people)}${kpi('Yangi', x.fresh)}${kpi('Ro‘yxatda', x.registered)}</div>
      <div class="kpis k3">${kpi('Xaridor', x.buyers)}${kpi('Buyurtma', x.orders)}${kpi('Tushum', fmt(x.revenue))}</div>
      <div>${row('Bugun kirgan', x.today)}${row('Havola bosilgan', `${x.clicks} marta`)}${row('Yangilardan ro‘yxatdan o‘tgan', pct(x.registered, x.fresh))}${row('Kirganlardan xarid qilgan', pct(x.buyers, x.people))}${row('Botni bloklagan', x.blocked)}${x.cost ? row('Sarflangan', `${fmt(x.cost)} so‘m`) + row('1 ta ro‘yxatdan o‘tgan narxi', x.registered ? `${fmt(x.cost / x.registered)} so‘m` : '–') + row('1 ta xaridor narxi', x.buyers ? `${fmt(x.cost / x.buyers)} so‘m` : '–') : ''}</div>
      ${x.days.length ? `<div class="sub">Oxirgi 7 kunda kirganlar: ${x.days.map((d) => `${d.d.slice(8, 10)}.${d.d.slice(5, 7)} – <b>${d.n}</b>`).join(', ')}</div>` : ''}
      <div class="row"><button class="btn bordo sm" data-a="lkCopy" data-v="${esc(x.code)}">Havolani nusxalash</button><button class="btn ghost sm" data-a="lkEdit" data-v="${esc(x.code)}">O‘zgartirish</button></div></div>`).join('') || '<div class="empty" style="min-height:220px"><div class="t">Hali havola yo‘q</div><div class="s">Instagram, target, varaqa yoki kanal uchun alohida havola oching. Qaysi biri mijoz keltirayotgani shu yerda ko‘rinadi.</div></div>'}
    <div class="hint" style="padding:0 4px">Kishi botda «Start»ni bosganda sanaladi. O‘zingizning bosishlaringiz sanalmaydi. «Yangi» – botga birinchi marta kirgan. Tushum yakunlangan buyurtmalardan.</div>`;
}
function VIEW_COMPLAINTS() {
    const list = S.data.complaints;
    if (!list.length) return `<div class="empty" style="min-height:260px"><div class="t">Shikoyat yo‘q</div><div class="s">Mijoz «Muammo bor» tugmasini bossa, shu yerda va botda ko‘rasiz.</div></div>`;
    return list.map((c) => `<div class="box cmp"><div class="between"><b>#${c.order_id}</b><span class="sub">${ago(c.created_at)}</span></div><div>${esc(c.text)}</div>${c.photo ? `<img src="/api/photo?id=${encodeURIComponent(c.photo)}" alt="" loading="lazy">` : ''}<div class="sub">👤 ${esc(c.name || '')} · <a href="tel:${esc(String(c.phone || '').replace(/[^+\d]/g, ''))}">${esc(c.phone || '')}</a></div>
      <div class="row"><button class="btn ghost sm" data-a="msg" data-id="${c.order_id}">Mijozga yozish</button><button class="btn bordo sm" data-a="cdone" data-v="${c.id}">Hal qilindi</button></div></div>`).join('');
  }
function VIEW_POST() {
    const tp = S.settings.todayPost || {};
    return `<div class="box"><h2 class="bh">Bugungi go‘sht</h2><div class="hint">Rasm va qisqa matn ilovaning bosh sahifasida bugun ko‘rinadi. Xohlasangiz, barcha mijozlarga ham yuboriladi.</div>
      ${S.post.photo ? `<img src="${S.post.photo}" alt="" style="width:100%;border-radius:14px;max-height:280px;object-fit:cover">` : tp.photo ? `<img src="/api/photo?id=${encodeURIComponent(tp.photo)}" alt="" style="width:100%;border-radius:14px;max-height:280px;object-fit:cover">` : ''}
      <label class="btn ghost sm" style="cursor:pointer">${aic('cam')} Rasm tanlash<input type="file" accept="image/*" class="sr" data-change="postPhoto"></label>
      <div class="fld"><label>Matn</label><textarea class="input" data-post="text" placeholder="Masalan: Bugun yosh buqa so‘yildi, son juda yumshoq">${esc(S.post.text || tp.text || '')}</textarea></div>
      <div class="sw-row"><span>Hammaga Telegram orqali yuborish</span><button class="toggle ${S.post.broadcast ? 'on' : ''}" data-a="postBc" aria-label="Hammaga yuborish"></button></div>
      <button class="btn red w" data-a="postSave">${S.post.broadcast ? 'Joylash va yuborish' : 'Ilovaga joylash'}</button>
      <div class="hint">Tezroq usul: botga rasmni izohida <b>#bugun matn</b> deb yuboring.</div></div>
    <div class="box"><h2 class="bh">Bugungi video</h2>${tp.video && tp.date === today() ? `<video src="/api/video?id=${encodeURIComponent(tp.video)}" ${tp.poster ? `poster="/api/photo?id=${encodeURIComponent(tp.poster)}"` : ''} controls playsinline muted preload="metadata" style="width:100%;max-height:340px;border-radius:14px;background:#000"></video><button class="btn ghost w" data-a="vidOff">Videoni olib tashlash</button>` : '<div class="hint">Hozir video yo‘q.</div>'}
      <div class="hint">Ertalab go‘shtni 10 soniya suratga olib, videoni <b>botga yuboring</b>. Boshqa hech narsa kerak emas: u darrov ilovaning bosh sahifasida chiqadi va shu kun oxirigacha turadi. Video ostiga matn yozsangiz, u ham ko‘rinadi.</div>
      ${S.data.bot ? `<a class="btn bordo w" href="https://t.me/${esc(S.data.bot)}" data-a="toBot">Botni ochish</a>` : ''}</div>`;
  }
// banners of the bot (lib/ads.js): the words are made from the settings, the butcher only chooses and sends
function VIEW_ADS() {
  const a = S.ads;
  if (!a) { loadAds(); return '<div class="empty"><div class="spinner" style="color:var(--bordo)"></div></div>'; }
  const name = (id) => (id === 'maxsus' ? 'o‘z reklamangiz' : (a.list.find((x) => x.id === id) || { name: id }).name);
  return `<div class="box"><h2 class="bh">Mijozlarga reklama yuborish</h2><div class="sub">${a.audience} ta mijoz oladi${a.last ? ` · oxirgisi: ${esc(name(a.last.id))}, ${esc(a.last.day)}, ${Number(a.last.sent) || 0} ta` : ''}</div>
      <div class="fld"><label>Qo‘shimcha so‘z (ixtiyoriy)</label><input class="input" data-ad="extra" maxlength="200" value="${esc(S.adExtra || '')}" placeholder="Masalan: faqat bugun"></div>
      <div class="hint">${a.today ? '<b>Bugun reklama yuborilgan.</b> Keyingisini ertaga yuborasiz. ' : ''}Narx va foizlar sozlamalardan o‘zi olinadi. Kuniga bitta reklama ketadi, mijoz xohlasa uni o‘chirib qo‘yadi.</div></div>
    ${VIEW_OWN_AD(a)}
    <div class="hint" style="padding:0 4px">Tayyor bannerlar:</div>
    ${a.list.map((x) => `<div class="box"><h2 class="bh">${esc(x.name)}</h2><img src="${esc(x.photo)}" alt="" loading="lazy" style="width:100%;border-radius:14px;display:block">
      <div class="tgprev">${x.text.replace(/\n/g, '<br>')}</div>
      <div class="acts"><button class="btn ghost sm" data-a="adMe" data-v="${x.id}" ${S.adBusy ? 'disabled' : ''}>O‘zimga yuborish</button><button class="btn red sm" data-a="adAll" data-v="${x.id}" ${S.adBusy || a.today || !a.audience ? 'disabled' : ''}>${S.adBusy === x.id ? 'Yuborilmoqda…' : 'Hammaga yuborish'}</button></div></div>`).join('')}`;
}
// the butcher's own advertisement (lib/adcraft.js): the preview shows what a newcomer gets
function VIEW_OWN_AD(a) {
  const o = S.own, promos = a.promos || [];
  if (o.promo && !promos.some((p) => p.code === o.promo)) o.promo = '';
  return `<div class="box"><h2 class="bh">O‘z reklamangiz</h2>
      ${o.photo ? `<img src="${o.photo}" alt="" style="width:100%;border-radius:14px;max-height:360px;object-fit:contain"><button class="btn ghost sm" data-a="ownNoPhoto">Rasmni olib tashlash</button>` : ''}
      <label class="btn ghost sm" style="cursor:pointer">${aic('cam')} ${o.photo ? 'Rasmni almashtirish' : 'Rasm tanlash'}<input type="file" accept="image/*" class="sr" data-change="ownPhoto"></label>
      <div class="fld"><label>Matn</label><textarea class="input" data-own="text" rows="4" style="min-height:110px;padding-top:12px" maxlength="1000" placeholder="Masalan: YANGI5 promokodi bilan 5% chegirma">${esc(o.text)}</textarea></div>
      <div class="fld"><label>Promokod</label><select class="input" data-own="promo"><option value="">Promokodsiz</option>${promos.map((p) => `<option value="${esc(p.code)}" ${p.code === o.promo ? 'selected' : ''}>${esc(p.code)} (−${p.kind === 'sum' ? fmt(p.value) + ' so‘m' : p.value + '%'})</option>`).join('')}</select></div>
      <div class="hint">Yangi mijozda reklama tagida <b>«📝 Ro‘yxatdan o‘tish»</b>, ro‘yxatdan o‘tganda <b>buyurtma</b> tugmasi chiqadi. Video bilan reklama uchun botga <b>/reklama</b> deb yozing.</div>
      <div class="acts"><button class="btn ghost sm" data-a="ownMe" ${S.adBusy ? 'disabled' : ''}>O‘zimga yuborish</button><button class="btn red sm" data-a="ownAll" ${S.adBusy || a.today || !a.audience ? 'disabled' : ''}>${S.adBusy === 'own' ? 'Yuborilmoqda…' : 'Hammaga yuborish'}</button></div></div>`;
}
async function sendOwnAd(me) {
  const o = S.own;
  if (!o.text.trim() && !o.photo) return toast('Rasm tanlang yoki matn yozing');
  if (!me && !confirm(`Reklama ${S.ads.audience} ta mijozga yuboriladi. Qaytarib bo‘lmaydi. Davom etamizmi?`)) return;
  S.adBusy = me ? 'me' : 'own'; render();
  try {
    const r = await api('admin.adOwn', { text: o.text, photo: o.photo || undefined, promo: o.promo, me });
    S.ads = r.state; haptic('success'); toast(me ? 'Botga yuborildi, ko‘ring' : `Yuborildi: ${r.sent} ta mijozga`);
    if (!me) S.own = { text: '', photo: '', promo: '' };
  } catch (e) {}
  S.adBusy = ''; render();
}
async function loadAds() { try { S.ads = await api('admin.ads'); render(); } catch (e) {} }
async function sendAd(id, me) {
  S.adBusy = me ? 'me' : id; render();
  try { const r = await api('admin.adSend', { id, me, extra: S.adExtra || '' }); S.ads = r.state; haptic('success'); toast(me ? 'Botga yuborildi, ko‘ring' : `Yuborildi: ${r.sent} ta mijozga`); } catch (e) {}
  S.adBusy = ''; if (!me) S.adExtra = ''; render();
}
function VIEW_ANNOUNCE() {
  const a = S.ann;
  if (!a) { loadAnn(); return '<div class="empty"><div class="spinner" style="color:var(--bordo)"></div></div>'; }
  return `<div class="box"><h2 class="bh">v${esc(a.latest.version)} · ${esc(a.latest.date)}</h2>
      <div class="sub">${a.done ? `${a.sent} ta mijozga yuborilgan` : a.sent ? `Yuborilmoqda: ${a.sent} / ${a.audience}` : `Hali yuborilmagan · ${a.pending} ta mijoz oladi`}</div>
      <div class="tgprev">${a.preview.replace(/\n/g, '<br>')}<div class="tgbtn">🥩 Ochish</div></div>
      ${tg('announce.enabled', 'Yangi versiya chiqqanda avtomatik yuborish')}
      ${!a.done ? `<button class="btn red w" data-a="annSend">Hozir yuborish</button>` : ''}
      <div class="hint">Xabar faqat yangilanish chiqqan paytda bor bo‘lgan mijozlarga, har biriga bir marta boradi. Keyin qo‘shilgan yangi mijozlarga eski yangilanish xabari yuborilmaydi — ular faqat ro‘yxatdan o‘tish xabarini oladi. Botni to‘xtatganlarga ham yuborilmaydi.</div></div>
    ${S.dirty ? `<div class="savebar"><button class="btn red" data-a="ssave">Saqlash</button></div>` : ''}`;
}
async function loadAnn() { try { S.ann = await api('admin.announce'); render(); } catch (e) {} }

function get(o, path) { return path.split('.').reduce((a, k) => (a == null ? a : a[k]), o); }
function set(o, path, v) { const ks = path.split('.'); if (ks.some((k) => k === '__proto__' || k === 'constructor' || k === 'prototype')) return; let x = o; while (ks.length > 1) { const k = ks.shift(); if (x[k] == null) x[k] = {}; x = x[k]; } x[ks[0]] = v; }


// ---------------- sheets ----------------
const findOrder = (id) => [...S.data.active, ...S.data.recent, ...((S.sheetCust && S.sheetCust.orders) || [])].find((x) => x.id === id);
function renderSheet() {
  const o = $('#overlay');
  if (!S.sheet) { o.innerHTML = ''; o.dataset.type = ''; return; }
  const sh = S.sheet;
  let body = '';
  const head = (t) => `<div class="shead"><h2>${t}</h2><button class="x" data-a="close" aria-label="Yopish">✕</button></div>`;
  if (sh.type === 'order') {
    const ord = findOrder(sh.id);
    body = ord ? `${head('Buyurtma #' + ord.id)}${orderCard(ord)}` : head('Topilmadi');
  } else if (sh.type === 'cust') {
    const c = S.sheetCust;
    if (!c) body = `${head('Mijoz')}<div class="empty"><div class="spinner" style="color:var(--bordo)"></div></div>`;
    else {
      const u = c.user, done = c.orders.filter((x) => x.status === 'done');
      body = `${head(esc(u.name || 'Mijoz'))}
        <div class="cinfo">${phoneLink(u.phone)}${u.username ? ` · <a href="https://t.me/${esc(u.username)}" target="_blank" rel="noopener">@${esc(u.username)}</a>` : ''}<br>
          ${u.registered ? 'Ro‘yxatdan o‘tgan' : 'Ro‘yxatdan o‘tmagan'} · ${dateUz(u.created_at)} dan beri${u.blocked ? '<br><b style="color:var(--alert)">🚫 Bloklangan</b>' : ''}</div>
        ${(u.addresses || []).map((a) => `<div class="sub">${aic('pin', 15)} ${esc(a.text || '')}${a.note ? ', ' + esc(a.note) : ''}${a.lat ? ` · <a href="https://maps.google.com/?q=${a.lat},${a.lng}" target="_blank" rel="noopener">xarita</a>` : ''}</div>`).join('')}
        <div class="kpis k3"><div class="kpi"><span>Bajarilgan</span><b>${done.length}</b></div><div class="kpi"><span>Sarflagan</span><b class="num">${fmt(done.reduce((s2, x) => s2 + (x.final_total || x.total), 0))}</b></div><div class="kpi"><span>Bonus</span><b class="num">${fmt(u.bonus)}</b></div>
          <div class="kpi"><span>Sodiqlik</span><b>${kgT(Math.round((u.loyal_kg || 0) * 10) / 10)} kg</b></div><div class="kpi"><span>Sovg‘a</span><b>${u.gifts || 0}</b></div><div class="kpi"><span>Kelmagan</span><b>${u.no_shows || 0}</b></div></div>
        <div class="fld"><label>Mijozga xabar</label><textarea class="input" data-m="text" placeholder="Masalan: Bugun yangi go‘sht keldi">${esc(sh.text || '')}</textarea></div>
        <div class="row"><button class="btn bordo" style="flex:1" data-a="custMsg">Yuborish</button>${u.blocked ? `<button class="btn ghost" data-a="block" data-u="${u.id}" data-v="0">Blokdan chiqarish</button>` : `<button class="btn ghost" style="color:var(--alert)" data-a="block" data-u="${u.id}" data-v="1">Bloklash</button>`}</div>
        <div class="sec-t">Buyurtmalar tarixi</div>${c.orders.length ? c.orders.map(orderRow).join('') : '<div class="hint">Hali buyurtma yo‘q</div>'}`;
    }
  } else if (sh.type === 'weigh') {
    const ord = findOrder(sh.id);
    body = `${head('#' + sh.id + ' — tortish')}
      ${ord.items.map((i, j) => `<div class="fld"><label>${esc(i.name_uz)} · buyurtma ${kgT(i.kg)} kg · ${CUTS[i.cut] || ''}</label><input class="input num" inputmode="decimal" data-w="${j}" value="${esc(sh.kgs[j])}" ${j === 0 ? 'autofocus' : ''}></div>`).join('')}
      <label class="btn ghost w" style="cursor:pointer">${aic('cam')} ${sh.photo ? 'Tarozi rasmi tanlandi ✓' : 'Tarozi rasmini qo‘shish'}<input type="file" accept="image/*" capture="environment" class="sr" data-change="wphoto"></label>
      <div class="note">Mijoz ${ord.tolerance ? `±${S.settings.tolerancePercent}% gacha farqqa rozi` : 'har qanday farqni tasdiqlashi kerak'}. Yangi summa avtomatik hisoblanadi, kelishilgan chegirma saqlanadi.</div>
      <button class="btn red w" data-a="weighSave" ${sh.sending ? 'disabled' : ''}>${sh.sending ? 'Yuborilmoqda…' : 'Saqlash va mijozga yuborish'}</button>`;
  } else if (sh.type === 'msg') {
    body = `${head('#' + sh.id + ' — mijozga xabar')}
      <div class="chips" style="margin:0">${['Go‘shtingiz tayyor', 'Kuryer 10 daqiqada yetadi', 'Son tugadi, bo‘yin bo‘ladimi?', 'Manzilni aniqlashtirib bering'].map((q) => `<button class="chip" data-a="quick" data-v="${esc(q)}">${esc(q)}</button>`).join('')}</div>
      <textarea class="input" data-m="text" autofocus>${esc(sh.text || '')}</textarea><button class="btn bordo w" data-a="msgSend">Yuborish</button>`;
  } else if (sh.type === 'price') {
    const p = S.products.find((x) => x.id === sh.id), pct = onlyNum(sh.price) && onlyNum(sh.sale) ? onlyNum(sh.sale) : 0;
    body = !p ? head('Topilmadi') : `${head(esc(p.name_uz))}
      <div class="fld"><label>Narxi, so‘m/kg</label><input class="input num" inputmode="numeric" data-m="price" value="${esc(sh.price)}"></div>
      ${p.wholesale_kg > 0 ? `<div class="fld"><label>${kgT(p.wholesale_kg)} kg dan ulgurji narxi (0 = yo‘q)</label><input class="input num" inputmode="numeric" data-m="wh" value="${esc(sh.wh)}"></div>` : ''}
      <div class="sec-t" style="margin:4px 0 0">Chegirma</div>
      <div class="chips wrap" style="margin:0"><button class="chip ${pct ? '' : 'on'}" data-a="pOff" data-v="0">Yo‘q</button>${[5, 10, 15, 20].map((x) => `<button class="chip ${pct && pct === nice(onlyNum(sh.price) * (1 - x / 100)) ? 'on' : ''}" data-a="pOff" data-v="${x}">−${x}%</button>`).join('')}</div>
      <div class="fld"><label>Yoki chegirmadagi narxni o‘zingiz yozing</label><input class="input num" inputmode="numeric" data-m="sale" placeholder="Masalan ${nice((onlyNum(sh.price) || 100000) * 0.93)}" value="${esc(sh.sale)}"></div>
      <div class="fld"><label>Qachongacha</label><div class="chips wrap" style="margin:0">${[[today(), 'Bugun'], [plusDay(2), '3 kun'], [plusDay(6), '1 hafta'], ['', 'O‘zim olguncha']].concat(sh.until && ![today(), plusDay(2), plusDay(6)].includes(sh.until) ? [[sh.until, dayUz(sh.until) + ' gacha']] : []).map(([v, l]) => `<button class="chip ${sh.until === v ? 'on' : ''}" data-a="pUntil" data-v="${v}">${l}</button>`).join('')}</div></div>
      <div class="note" id="psay">${priceSay(sh)}</div>
      <button class="btn red w" data-a="priceSave" ${sh.sending ? 'disabled' : ''}>${sh.sending ? 'Saqlanmoqda…' : 'Saqlash'}</button>`;
  } else if (sh.type === 'cancel') {
    body = `${head('#' + sh.id + ' ni bekor qilish')}
      <div class="chips" style="margin:0">${['Mahsulot tugadi', 'Mijoz javob bermadi', 'Manzil juda uzoq'].map((q) => `<button class="chip" data-a="quick" data-v="${esc(q)}">${esc(q)}</button>`).join('')}</div>
      <textarea class="input" data-m="text" placeholder="Sabab (mijozga boradi)">${esc(sh.text || '')}</textarea><button class="btn w" style="background:#8C1F2E;color:#fff" data-a="cancelDo">Bekor qilish</button>`;
  }
  const key = sh.type + sh.id;
  const same = o.dataset.type === key;
  const prevScroll = same && o.querySelector('.sheet') ? o.querySelector('.sheet').scrollTop : 0;
  o.dataset.type = key;
  o.innerHTML = `<div class="scrim" data-a="close"></div><div class="sheet" role="dialog" aria-modal="true" style="${same ? 'animation:none' : ''}"><span class="grab"></span>${body}</div>`;
  linkLabels(o);
  if (prevScroll) o.querySelector('.sheet').scrollTop = prevScroll;
}

// ---------------- actions ----------------
const replaceOrder = (o) => {
  const d = S.data;
  d.active = d.active.filter((x) => x.id !== o.id);
  d.recent = d.recent.filter((x) => x.id !== o.id);
  const prev = findOrder(o.id);
  if (prev && prev.customer && !o.customer) o.customer = prev.customer;
  if (o.status === 'active') d.active.push(o); else d.recent.unshift(o);
  d.active.sort((a, b) => a.id - b.id);
  if (S.sheetCust) S.sheetCust.orders = S.sheetCust.orders.map((x) => (x.id === o.id ? o : x));
};
let cTimer;
async function loadCustomers() {
  try { S.cust = await api('admin.customers', { q: S.cq, filter: S.cfilter }); if (S.tab === 'customers') render(); } catch (e) {}
}
const A = {
  tab: (el) => { if (S.dirty && !confirm('O‘zgarishlar saqlanmadi. Chiqib ketamizmi?')) return; S.dirty = false; if (!S.data.settings || true) S.settings = JSON.parse(JSON.stringify(S.data.settings)); S.tab = el.dataset.v; S.page = ''; window.scrollTo(0, 0); if (S.tab === 'customers' && !S.cust) loadCustomers(); render(); },
  page: (el) => { S.page = el.dataset.v; S.promo = S.codes = S.revs = S.sec = S.links = S.link = null; window.scrollTo(0, 0); render(); },
  back: () => { if (S.dirty && !confirm('O‘zgarishlar saqlanmadi. Chiqib ketamizmi?')) return; if (S.dirty) { S.dirty = false; S.settings = JSON.parse(JSON.stringify(S.data.settings)); } S.page = ''; window.scrollTo(0, 0); render(); },
  goto: (el) => { const [tab, page] = el.dataset.v.split(':'); S.tab = tab; S.page = page || ''; if (el.dataset.f) S.ofilter = el.dataset.f; window.scrollTo(0, 0); render(); },
  moreAll: () => { S.moreAll = !S.moreAll; render(); },
  ofilter: (el) => { S.ofilter = el.dataset.v; render(); },
  cfilter: (el) => { S.cfilter = el.dataset.v; S.cust = null; render(); loadCustomers(); },
  openOrder: (el) => { const id = Number(el.dataset.id); markSeen(id); S.sheet = { type: 'order', id }; renderSheet(); },
  openCust: async (el) => { S.sheetCust = null; S.sheet = { type: 'cust', id: Number(el.dataset.v), text: '' }; renderSheet(); try { S.sheetCust = await api('admin.customer', { id: Number(el.dataset.v) }); renderSheet(); } catch (e) {} },
  custMsg: async () => { try { await api('admin.messageUser', { userId: S.sheet.id, text: S.sheet.text }); S.sheet.text = ''; toast('Yuborildi'); renderSheet(); } catch (e) {} },
  close: () => { S.sheet = null; S.sheetCust = null; renderSheet(); },
  stage: async (el) => { try { replaceOrder(await api('admin.stage', { id: Number(el.dataset.id), stage: Number(el.dataset.v), eta: Number(el.dataset.eta) || undefined })); markSeen(Number(el.dataset.id)); haptic('success'); render(); } catch (e) {} },
  weigh: (el) => { const o = findOrder(Number(el.dataset.id)); S.sheet = { type: 'weigh', id: o.id, kgs: o.items.map((i) => (i.actualKg != null ? i.actualKg : i.kg)), photo: '' }; markSeen(o.id); renderSheet(); },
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
  stock: (el) => { const p = S.products[Number(el.dataset.i)]; p.stock = el.dataset.v; A.psave(el); },
  pcut: (el) => { const p = S.products[Number(el.dataset.i)]; const c = el.dataset.v; p.cuts = (p.cuts || []).includes(c) ? p.cuts.filter((x) => x !== c) : [...(p.cuts || []), c]; render(); },
  pflag: (el) => { const p = S.products[Number(el.dataset.i)]; const k = el.dataset.v; p[k] = k === 'active' ? p.active === false : !p[k]; render(); },
  priceOpen: (el) => { const p = S.products.find((x) => x.id === el.dataset.v); if (!p) return; const on = saleOn(p); S.sheet = { type: 'price', id: p.id, price: String(p.price || ''), wh: String(p.wholesale_price || ''), sale: on ? String(p.sale_price) : '', until: on ? p.sale_until : today() }; renderSheet(); },
  pOff: (el) => { const x = Number(el.dataset.v), sh = S.sheet; if (x && !onlyNum(sh.price)) return toast('Avval narxni yozing'); sh.sale = x ? String(nice(onlyNum(sh.price) * (1 - x / 100))) : ''; haptic('light'); renderSheet(); },
  pUntil: (el) => { S.sheet.until = el.dataset.v; haptic('light'); renderSheet(); },
  priceSave: async () => {
    const sh = S.sheet, p = S.products.find((x) => x.id === sh.id), old = p.price, next = onlyNum(sh.price);
    if (old > 0 && (next < old * 0.6 || next > old * 1.6) && !confirm(`Narx ${fmt(old)} dan ${fmt(next)} ga o‘zgaradi. To‘g‘rimi?`)) return;
    sh.sending = true; renderSheet();
    try { S.products = await api('admin.price', { id: sh.id, price: next, wholesale_price: p.wholesale_kg > 0 ? onlyNum(sh.wh) : undefined, sale_price: onlyNum(sh.sale), sale_until: onlyNum(sh.sale) ? sh.until : '' }); S.sheet = null; S.ads = null; haptic('success'); toast(onlyNum(sh.sale) ? 'Chegirma qo‘yildi' : 'Narx saqlandi'); render(); }
    catch (e) { sh.sending = false; renderSheet(); }
  },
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
  ssave: async () => { try { S.settings = await api('admin.settings', { settings: S.settings }); S.data.settings = JSON.parse(JSON.stringify(S.settings)); S.dirty = false; haptic('success'); toast('Saqlandi'); if (S.page === 'announce') S.ann = null; render(); } catch (e) {} },
  postBc: () => { S.post.broadcast = !S.post.broadcast; render(); },
  postSave: async () => {
    if (S.post.broadcast && !confirm('Rasm barcha mijozlarga yuboriladi. Davom etamizmi?')) return;
    try { const r = await api('admin.post', { photo: S.post.photo || undefined, text: S.post.text || (S.settings.todayPost || {}).text || '', broadcast: S.post.broadcast }); S.settings = r.settings; S.data.settings = JSON.parse(JSON.stringify(r.settings)); S.post = { text: '', photo: '', broadcast: false }; haptic('success'); toast(r.sent ? `Joylandi va ${r.sent} kishiga yuborildi` : 'Joylandi'); render(); } catch (e) {}
  },
  rev: async (el) => { try { S.revs = await api('admin.reviewSet', { id: Number(el.dataset.id), ok: el.dataset.v === '1' }); S.data.reviewsNew = S.revs.filter((x) => x.ok == null).length; haptic('success'); render(); } catch (e) {} },
  costsSave: async () => {
    const costs = {};
    for (const p of S.products) { const el = document.getElementById('cs-' + p.id); if (!el) continue; const v = Number(String(el.value).replace(/\s/g, '').replace(',', '.') || 0); if (isNaN(v) || v < 0) return toast('Narxni raqam bilan yozing'); costs[p.id] = v; }
    try { const x = await api('admin.costs', { costs }); S.products = x.products; S.data.stats = x.stats; haptic('success'); toast('Saqlandi'); render(); } catch (e) {}
  },
  repNow: async () => { try { await api('admin.report'); toast('Botga yuborildi'); } catch (e) {} },
  vidOff: async () => { try { const x = await api('admin.videoOff'); S.data.settings = x; S.settings = JSON.parse(JSON.stringify(x)); toast('Olib tashlandi'); render(); } catch (e) {} },
  toBot: (el) => { try { TG.openTelegramLink(el.href); } catch (e) { window.open(el.href, '_blank', 'noopener'); } },
  prNew: () => { S.promo = { code: '', kind: 'percent', value: 10, min_goods: '', max_discount: '', per_user: 1, total_limit: '', until: '', note: '', first_only: false, stack: false, active: true }; window.scrollTo(0, 0); render(); },
  prEdit: (el) => { S.promo = { ...S.codes.find((p) => p.code === el.dataset.v), _old: true }; window.scrollTo(0, 0); render(); },
  prClose: () => { S.promo = null; render(); },
  prKind: (el) => { S.promo.kind = el.dataset.v; render(); },
  prFlag: (el) => { S.promo[el.dataset.v] = !S.promo[el.dataset.v]; render(); },
  prSave: async () => {
    const p = { ...S.promo }; for (const k of ['value', 'min_goods', 'max_discount', 'per_user', 'total_limit']) p[k] = Number(String(p[k] || 0).replace(/\s/g, '')) || 0;
    if (!p._old && S.codes.some((x) => x.code === String(p.code).toUpperCase().replace(/[^A-Z0-9]/g, ''))) return toast('Bunday kod bor');
    try { S.codes = await api('admin.promoSave', { promo: p }); S.promo = null; S.ads = null; haptic('success'); toast('Saqlandi'); render(); } catch (e) {}
  },
  prDel: async () => { if (!confirm('Promokodni o‘chiramizmi? Ishlatilgan kodning hisobi saqlanib qoladi.')) return; try { S.codes = await api('admin.promoDelete', { code: S.promo.code }); S.promo = null; S.ads = null; render(); } catch (e) {} },
  prCopy: async (el) => { const x = promoLink(el.dataset.v); try { await navigator.clipboard.writeText(x); toast('Havola nusxalandi'); } catch (e) { prompt('Havola', x); } },
  lkNew: () => { S.link = { code: '', name: '', promo: '', cost: '' }; window.scrollTo(0, 0); render(); },
  lkEdit: (el) => { const x = S.links.list.find((l) => l.code === el.dataset.v); S.link = { code: x.code, name: x.name, promo: x.promo, cost: x.cost || '' }; window.scrollTo(0, 0); render(); },
  lkClose: () => { S.link = null; render(); },
  lkSave: async () => { try { const fresh = !S.link.code; S.links = await api('admin.linkSave', { link: { ...S.link, cost: Number(String(S.link.cost || 0).replace(/\s/g, '')) || 0 } }); S.link = null; haptic('success'); toast(fresh ? 'Havola tayyor. Uni nusxalab, reklamaga qo‘ying' : 'Saqlandi'); render(); } catch (e) {} },
  lkDel: async () => { if (!confirm('Havola va uning statistikasi butunlay o‘chadi. Davom etamizmi?')) return; try { S.links = await api('admin.linkDelete', { code: S.link.code }); S.link = null; render(); } catch (e) {} },
  lkCopy: async (el) => { const x = adUrl(el.dataset.v); try { await navigator.clipboard.writeText(x); toast('Havola nusxalandi'); } catch (e) { prompt('Havola', x); } },
  adMe: (el) => sendAd(el.dataset.v, true),
  ownMe: () => sendOwnAd(true),
  ownAll: () => sendOwnAd(false),
  ownNoPhoto: () => { S.own.photo = ''; render(); },
  adAll: (el) => { if (confirm(`Reklama ${S.ads.audience} ta mijozga yuboriladi. Davom etamizmi?`)) sendAd(el.dataset.v, false); },
  annSend: async () => { if (!confirm('Yangilanish xabari barcha mijozlarga yuboriladi. Davom etamizmi?')) return; try { S.ann = await api('admin.announce', { send: true }); toast(`Yuborildi: ${S.ann.sent}`); render(); } catch (e) {} },
  noShow: async (el) => { if (!confirm('Mijoz kelmadimi? Buyurtma yopiladi va hisobga olinadi.')) return; try { replaceOrder(await api('admin.noShow', { id: Number(el.dataset.id) })); S.sheet = null; render(); toast('Belgilandi'); load(); } catch (e) {} },
  block: async (el) => {
    const on = el.dataset.v === '1';
    if (on && !confirm('Bu mijoz endi buyurtma bera olmaydi. Bloklaymizmi?')) return;
    try { await api('admin.block', { userId: Number(el.dataset.u), blocked: on }); toast(on ? 'Bloklandi' : 'Blokdan chiqarildi'); if (S.sheetCust) S.sheetCust.user.blocked = on; S.cust = null; load(); if (S.tab === 'customers') loadCustomers(); } catch (e) {}
  },
  stockAll: async () => {
    const jobs = S.products.map((p, i) => [p, String(($('#sk' + i) || {}).value || '').replace(',', '.')]).filter(([, v]) => v !== '');
    if (!jobs.length) return toast('Kamida bitta mahsulotga kg yozing');
    if (jobs.some(([, v]) => isNaN(Number(v)) || Number(v) < 0)) return toast('Kg ni raqam bilan yozing');
    try { for (const [p, v] of jobs) S.products = await api('admin.stock', { id: p.id, kg: Number(v) }); haptic('success'); toast('Qoldiq saqlandi'); render(); } catch (e) {}
  },
  stockOff: async (el) => { try { S.products = await api('admin.stock', { id: S.products[Number(el.dataset.i)].id, kg: null }); toast('Sanash to‘xtatildi'); render(); } catch (e) {} },
  shareCancel: async (el) => { if (!confirm('Bronni bekor qilamizmi?')) return; try { S.data.shares = await api('admin.shareCancel', { id: Number(el.dataset.v) }); render(); } catch (e) {} },
  backup: async () => { try { const r = await api('admin.backup'); toast(`Yuborildi: ${r.orders} buyurtma, ${r.users} mijoz`); } catch (e) {} },
  print: (el) => printReceipt(findOrder(Number(el.dataset.id))),
  cdone: async (el) => { try { S.data.complaints = await api('admin.complaintDone', { id: Number(el.dataset.v) }); render(); } catch (e) {} }
};
function markSeen(id) { S.seen.add(id); localStorage.setItem('qadm-seen', JSON.stringify([...S.seen].slice(-300))); }

document.addEventListener('click', (e) => { const el = e.target.closest('[data-a]'); if (!el) return; const fn = A[el.dataset.a]; if (fn) { e.preventDefault(); fn(el, e); } });
document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.dataset.q) {
    S[el.dataset.q] = el.value;
    if (el.dataset.q === 'cq') { clearTimeout(cTimer); cTimer = setTimeout(loadCustomers, 300); }
    else { const pos = el.selectionStart; render(); const n = $('[data-q="oq"]'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (er) {} } }
    return;
  }
  if (el.dataset.p) { const [i, k] = el.dataset.p.split('.'); S.products[Number(i)][k] = el.dataset.t === 'num' ? Number(String(el.value).replace(',', '.')) || 0 : el.value; }
  if (el.dataset.s) { set(S.settings, el.dataset.s, el.dataset.t === 'num' ? Number(String(el.value).replace(',', '.')) || 0 : el.value); if (!S.dirty) { S.dirty = true; const b = $('.savebar .btn'); if (b) b.textContent = 'Saqlash'; } }
  if (el.dataset.pr && S.promo) S.promo[el.dataset.pr] = el.value;
  if (el.dataset.post) S.post[el.dataset.post] = el.value;
  if (el.dataset.ad) S.adExtra = el.value;
  if (el.dataset.own) S.own[el.dataset.own] = el.value;
  if (el.dataset.lk && S.link) S.link[el.dataset.lk] = el.value;
  if (el.dataset.w != null && S.sheet) S.sheet.kgs[Number(el.dataset.w)] = el.value;
  if (el.dataset.m && S.sheet) { S.sheet[el.dataset.m] = el.value; const say = $('#psay'); if (say && S.sheet.type === 'price') { say.innerHTML = priceSay(S.sheet); document.querySelectorAll('[data-a="pOff"]').forEach((b) => b.classList.remove('on')); } }
});
document.addEventListener('change', async (e) => {
  const el = e.target;
  if (el.tagName === 'SELECT' && el.dataset.s) { set(S.settings, el.dataset.s, el.value); S.dirty = true; return; }
  if (!el.dataset.change || !el.files || !el.files[0]) return;
  let data;
  try { data = await compress(el.files[0]); } catch (er) { return toast(er.message); }
  if (el.dataset.change === 'wphoto') { S.sheet.photo = data; renderSheet(); }
  if (el.dataset.change === 'postPhoto') { S.post.photo = data; render(); }
  if (el.dataset.change === 'ownPhoto') { S.own.photo = data; render(); }
  if (el.dataset.change === 'pphoto') { const p = S.products[Number(el.dataset.i)]; if (p._new) return toast('Avval mahsulotni saqlang'); try { S.products = await api('admin.productPhoto', { id: p.id, photo: data }); toast('Rasm yuklandi'); render(); } catch (er) {} }
  if (el.dataset.change === 'cert') { try { const r = await api('admin.upload', { photo: data }); S.settings.trust.certPhoto = r.fileId; S.dirty = true; toast('Ma’lumotnoma yuklandi — saqlashni bosing'); render(); } catch (er) {} }
});
$('#refresh').addEventListener('click', () => { S.links = null; load(true); });
$('#backb').addEventListener('click', () => A.back());

async function load(manual) {
  try {
    const d = await api('admin.boot');
    const prevNew = S.data ? new Set(S.data.active.filter((o) => o.stage === 0).map((o) => o.id)) : null;
    S.data = d;
    if (!S.dirty) S.settings = JSON.parse(JSON.stringify(d.settings));
    if (!S.products.some((p) => p._new)) S.products = d.products;
    if (prevNew && d.active.some((o) => o.stage === 0 && !prevNew.has(o.id))) { haptic('warning'); toast('Yangi buyurtma!'); }
    if (S.sheet) { renderSheet(); if (!document.activeElement || !document.activeElement.matches('input,textarea')) render(); } else render();
    if (manual) toast('Yangilandi');
    if (S.focus) { S.tab = 'orders'; render(); S.sheet = { type: 'order', id: S.focus }; renderSheet(); S.focus = 0; }
    if (!S.ann) api('admin.announce').then((a) => { S.ann = a; if (S.tab === 'more') render(); }).catch(() => {});
  } catch (e) {
    if (!S.data) {
      document.body.classList.add('locked');
      $('#main').innerHTML = `<div class="empty lock"><img src="/logo.png" alt="" width="72" height="72" style="border-radius:50%"><div class="t">Bu bo‘lim faqat qassob uchun</div><div class="s">${esc(e.message)}.<br>Qassob bo‘lsangiz, panelni botdagi «Qassob paneli» tugmasi yoki /admin buyrug‘i bilan oching. Telegram ID’ingiz Vercel’dagi ADMIN_IDS ro‘yxatida bo‘lishi kerak (botga /id yozib bilib olasiz).</div></div>`;
    }
  }
}
if (TG) { try { TG.ready(); TG.expand(); TG.setHeaderColor && TG.setHeaderColor('#63121E'); TG.setBackgroundColor && TG.setBackgroundColor('#FDF9F2'); } catch (e) {} }
load();
setInterval(() => { if (!document.hidden && !S.sheet && !S.dirty && (S.tab === 'home' || S.tab === 'orders')) load(); }, 15000);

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
    <div class="big">#${o.id}</div><div class="c">${dateUz(d)} ${timeUz(d)}${o.scheduled ? ` · ${esc(o.scheduled)}` : ''}</div><hr>
    <div><b>${esc(o.name || '')}</b> ${esc(o.phone || '')}</div>${o.mode === 'yetkazish' && o.address ? `<div>${esc(o.address.text || '')}${o.address.note ? ', ' + esc(o.address.note) : ''}</div>` : '<div>Rastadan olib ketadi</div>'}<hr>
    ${o.items.map((i) => `<div class="ln"><span>${i.gift ? '(sovg‘a) ' : ''}${esc(i.name_uz)}, ${esc((CUTS[i.cut] || '').toLowerCase())}${i.nofat ? ', yog‘siz' : ''}<br>${kgT(i.actualKg != null ? i.actualKg : i.kg)} kg${i.actualKg != null ? '' : ' (buyurtma)'}</span><span>${fmt(i.actualSum != null ? i.actualSum : i.sum)}</span></div>`).join('')}<hr>
    ${o.extras ? `<div class="ln"><span>Xizmat</span><span>${fmt(o.extras)}</span></div>` : ''}${o.fee ? `<div class="ln"><span>Yetkazish</span><span>${fmt(o.fee)}</span></div>` : ''}${o.bonus_used ? `<div class="ln"><span>Bonus</span><span>−${fmt(o.bonus_used)}</span></div>` : ''}${o.deposit_paid ? `<div class="ln"><span>Zaklad</span><span>−${fmt(o.deposit_paid)}</span></div>` : ''}
    <div class="ln tot"><span>${o.paid ? 'TO‘LANGAN' : 'TO‘LASH'}</span><span>${fmt(o.paid ? total : due)} so‘m</span></div>${o.comment ? `<hr><div>Izoh: ${esc(o.comment)}</div>` : ''}<hr><div class="c">Rahmat! Yoqimli ishtaha.</div></div>`;
  window.print();
}
