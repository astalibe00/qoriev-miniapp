# ADR-002: Ilova ko‘rinishi — qora sarlavha, oq varaq, raqam klaviaturasi

**Holat:** Qabul qilingan
**Sana:** 2026-12-19
**Qaror qildi:** Alisher (egasi), Claude

## Kontekst

"Rasta" dizayni (bir xil oq kartalar, bitta bordo rang) toza, lekin bir xil — "monoton" bo‘lib qoldi. Egasi namuna sifatida
moliyaviy ilova videosini berdi: tepada qora qism va katta raqam, ustiga chiqib turgan oq varaq, yorqin rangli kartalar,
summani katta klaviaturada terish, "o‘ngga suring" bilan tasdiqlash va to‘liq yashil "tayyor" ekrani.

Cheklovlar: vanilla JS/CSS, build yo‘q; `app.css` ni qassob paneli ham ishlatadi; test va e2e o‘zgarmasligi kerak;
server kilogrammni 0,5 kg qadamga yaxlitlaydi (0,5–200).

## Qaror

1. **Har ekran = qora sarlavha + oq varaq.** `.scr` ichidagi birinchi `.topbar` yoki `.top` qora fonga o‘tadi va pastida
   oq "varaq qirrasi" chiziladi (CSS `::after`). Oddiy ekranlarda HTML o‘zgarmaydi; katta raqamli ekranlar
   (Bosh, Katalog, Mahsulot, Savat, Tasdiqlash, Buyurtma, Profil) `.top` ichiga qo‘shimcha mazmun oladi.
2. **Har bo‘lakning o‘z rangi** (son — marjon, bo‘yin — sariq, qovurg‘a — pushti, suyak — yalpiz, to‘plam — havorang).
   Rang `cutsOf()` dan olinadi, ya’ni mahsulot nomidan; qassob yangi mahsulot qo‘shsa ham ishlaydi.
3. **Kilogramm raqam klaviaturasida teriladi.** Tugmalar: 0–9, "½" (yarim kilo), o‘chirish; ustida "−0,5 / +0,5 / ×2".
   Shu sababli kiritilgan qiymat doim server qoidasiga mos (0,5 qadam, 0,5–100).
4. **O‘z narxini taklif qilish** ham alohida varaqdagi klaviaturada (pastki oyna).
5. **Buyurtmadan keyin to‘liq yashil ekran** (ostida buyurtma sahifasi ochiq turadi).
6. Asosiy tugma qora; bordo faqat logotipda.

## Ko‘rib chiqilgan variantlar

### A: Faqat CSS (qora sarlavha `::after` bilan) + bir nechta ekranga `.top` — tanlandi
| O‘lchov | Baho |
|---|---|
| Murakkablik | Past |
| Xavf | Past — eski HTML ishlayveradi, testlar tegilmaydi |
| Qassob paneli | Ta’sir kam (tokenlar orqali) |

### B: Har ekranni `page(top, body)` funksiyasiga qayta yozish
Tozaroq tuzilma, lekin 15 ta ekran va varaqni qayta yozish kerak; xato ehtimoli katta, foyda kam.

### C: Kilogramm uchun erkin klaviatura (vergul bilan)
Haqiqiy kalkulyatorga o‘xshaydi, lekin 1,3 kg kabi qiymatlar serverda 1,5 ga yaxlitlanib, mijozni chalg‘itadi. "½" tugmasi bunga yo‘l qo‘ymaydi.

## Oqibatlar

- Osonlashadi: yangi ekran qo‘shish — `topbar()` dan boshlasangiz, o‘zi qora sarlavha oladi.
- Qiyinlashadi: `.scr > .topbar:first-child` qoidasi tartibga bog‘liq — sarlavhadan oldin element qo‘ymang.
- Kuzatish kerak: Telegram qorong‘i rejimida tepasi qora, varaq oq — sarlavha rangi `#111111`.
