const $ = (s) => document.querySelector(s);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const row = (ok, text, opt) => `<div class="st"><i class="${ok ? 'ok' : opt ? 'opt' : 'no'}">${ok ? '✓' : opt ? '–' : '!'}</i>${text}</div>`;
fetch('/api/setup').then((r) => r.json()).then((s) => {
  $('#status').innerHTML = row(s.botToken, 'BOT_TOKEN qo‘shilgan') + (s.database ? row(s.dbOk, s.dbOk ? `Ma’lumotlar bazasi ishlayapti (${esc(s.dbKind)})` : `Baza ulanmadi: ${esc(s.dbError || '')}`) : row(false, 'Ma’lumotlar bazasi ulanmagan (Vercel → Storage → Supabase yoki Neon)')) + row(s.admins > 0, s.admins ? `Qassob ID’lari: ${s.admins} ta` : 'ADMIN_IDS hali yo‘q (bot ulangandan keyin /id bilan bilib olasiz)', true) + row(s.payments, s.payments ? 'Karta to‘lovi ulangan' : 'Karta to‘lovi ulanmagan (ixtiyoriy)', true) + row(s.cronSecret, s.cronSecret ? 'CRON_SECRET qo‘shilgan' : 'CRON_SECRET yo‘q — Vercel’ga istalgan uzun tasodifiy matn bilan qo‘shing (tavsiya)', true);
}).catch(() => { $('#status').textContent = 'Server javob bermadi'; });
$('#go').onclick = async () => {
  const b = $('#go'); b.disabled = true; b.textContent = 'Ulanmoqda…';
  try {
    const r = await fetch('/api/setup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: $('#tk').value.trim() }) });
    const j = await r.json();
    $('#out').innerHTML = j.ok ? `<div class="ok-note">✅ Tayyor! @${esc(j.bot)} ulandi.<br>${j.steps.map(esc).join('<br>')}</div><a class="btn bordo w" style="margin-top:10px" href="https://t.me/${j.bot}">Botni ochish</a>` : `<div class="err">${esc(j.error || 'Xatolik')}${j.steps && j.steps.length ? '<br>' + j.steps.map(esc).join('<br>') : ''}</div>`;
    $('#tk').value = '';
  } catch (e) { $('#out').innerHTML = '<div class="err">Server bilan aloqa yo‘q</div>'; }
  b.disabled = false; b.textContent = 'Botni ulash';
};
