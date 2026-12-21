# ADR-002: Ilova ko‘rinishi — qora sarlavha, oq varaq, raqam klaviaturasi

**Holat:** Bekor qilingan, o‘rniga ADR-003
**Sana:** 2026-12-19
**Qaror qildi:** Alisher (egasi), Claude

## Kontekst

"Rasta" dizayni (bir xil oq kartalar, bitta bordo rang) toza, lekin bir xil — "monoton" bo‘lib qoldi. Egasi namuna sifatida
moliyaviy ilova videosini berdi: tepada qora qism va katta raqam, ustiga chiqib turgan oq varaq, yorqin rangli kartalar,
summani katta klaviaturada terish, "o‘ngga suring" bilan tasdiqlash va to‘liq yashil "tayyor" ekrani.

Cheklovlar: vanilla JS/CSS, build yo‘q; `app.css` ni qassob paneli ham ishlatadi; test va e2e o‘zgarmasligi kerak;
server kilogrammni 0,5 kg qadamga yaxlitlaydi (0,5–200).

## Qaror (2-tahrir: namunaga to‘liq moslash)

Birinchi urinish faqat ranglarni oldi, egasi "umuman o‘xshamagan" dedi. Endi namunaning har bir ekrani Qoriev's'da o‘z ishini bajaradi:

| Namunada | Qoriev's'da |
|---|---|
| Total balance + Send / Request | Savat summasi (savat bo‘sh bo‘lsa — bugungi narx) + "Buyurtma" / "Ovoz bilan" |
| O‘ngdan chiqib turgan kartalar | Savatga o‘tish |
| Spending kartasi | Bu oydagi xaridlar yoki faol buyurtma |
| Transactions varag‘i | Bugungi narxlar; chapdagi tugma bilan buyurtmalar ro‘yxatiga almashadi |
| Recipients | "Mahsulotlar": dumaloq mahsulotlar, pastida "Hammasi / To‘plamlar" |
| Cards | "Savat": har bir mahsulot — rangli karta; tugmalar −/+/o‘chirish, tumbler — yog‘siz (suyakda — arra) |
| Send varag‘i (kalkulyator) | Kilo yoki summa terish, + − × ÷, natija tarozining 0,5 kg qadamiga yaxlitlanadi |
| Swipe right to confirm | Savatga qo‘shish, narx taklif qilish, buyurtma berish |
| Yashil ekran | Har tasdiqdan keyin; istalgan joyga bosib yopiladi |

Pastki menyu namunadagidek 3 ta tugma: Mahsulotlar · Bosh · Savat. Profil — chap yuqoridagi avatar, buyurtmalar — qo‘ng‘iroqcha.
Ranglar kadrlardan o‘lchangan: fon `#1B1C1F`, kartalar `#FFE53B`, `#21EFC5`, `#19A0F3` (+ `#FF8A3D`), yashil `#18D522`.
Shrift — Onest (namunadagi SF Pro'ga yaqin, kirill harflari ham bor).
Namunadagi juda och kulranglar o‘qilishi uchun biroz to‘qlashtirildi (WCAG AA).

## Ko‘rib chiqilgan variantlar

### A: Faqat CSS (qora sarlavha `::after` bilan) + bir nechta ekranga `.top` — tanlandi
| O‘lchov | Baho |
|---|---|
| Murakkablik | Past |
| Xavf | Past — eski HTML ishlayveradi, testlar tegilmaydi |
| Qassob paneli | Ta’sir kam (tokenlar orqali) |

### B: Har ekranni `page(top, body)` funksiyasiga qayta yozish
Tozaroq tuzilma, lekin 15 ta ekran va varaqni qayta yozish kerak; xato ehtimoli katta, foyda kam.

### C: Kalkulyator (vergul va + − × ÷ bilan) — tanlandi
Namunadagidek. 1,3 kg kabi qiymat terilsa, ostida "tarozida 1,5 kg" deb yoziladi va savatga shu tushadi — mijoz nima olishini aniq ko‘radi.

## Oqibatlar

- Osonlashadi: yangi ekran qo‘shish — `topbar()` dan boshlasangiz, o‘zi qora sarlavha oladi.
- Qiyinlashadi: `.scr > .topbar:first-child` qoidasi tartibga bog‘liq — sarlavhadan oldin element qo‘ymang.
- Kuzatish kerak: Telegram qorong‘i rejimida tepasi qora, varaq oq — sarlavha rangi `#111111`.
