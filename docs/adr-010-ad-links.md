# ADR-010: Reklama havolalari va ularning statistikasi

**Holat:** Qabul qilingan
**Sana:** 2026-12-23
**Qaror qildi:** Alisher (egasi), Claude

## Qaror

1. Havola `t.me/BOT?start=r_KOD`, qassob panelida yaratiladi (`lib/links.js`). Promokod biriktirilsa, mijozga u o‘zi qo‘yiladi.
2. Har bir havola va kishi bitta qator (`qv_link_hits`): birinchi va oxirgi marta, necha marta, yangimi.
3. Buyurtma mijoz undan oldin kirgan eng yangi havolaga yoziladi, ikki marta sanalmaydi.
4. Qassobning o‘z bosishlari sanalmaydi.

## Oqibatlar

- Faqat shu havolalar orqali kirganlar sanaladi: oddiy `t.me/BOT` yoki `?start=p_KOD` havolasi statistikaga tushmaydi.
