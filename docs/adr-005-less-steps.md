# ADR-005: Go‘shtgacha kamroq qadam

**Holat:** Qabul qilingan, 1-band ADR-006, 3-band ADR-008 bilan o‘zgargan. ADR-003 dagi tanishtiruv va 5 bo‘limli menyu o‘rniga keldi
**Sana:** 2026-12-22
**Qaror qildi:** Alisher (egasi), Claude

## Kontekst

Ekranlar o‘lchab chiqildi: narxlar birinchi ekranda ko‘rinmasdi, yangi mijoz do‘kongacha 7 ta ekrandan o‘tardi, yetkazish narxi
faqat rasmiylashtirishda chiqardi, yangi buyurtmaga "qassob ko‘rdi" deb yozilardi.

## Qaror

1. **Bosh sahifa.** Tartib: sevimlilar, qidiruv, bitta kartochka (faol buyurtma yoki "Yana shuni"), narxlar, 4 ta tugma, bugungi go‘sht, bitta taklif.
   Kechki bozor ishlab turganda uning kartochkasi narxlardan tepaga chiqadi, chunki narxni o‘zgartiradi.
2. **Katalog bo‘limi yo‘q:** u bosh sahifadagi ro‘yxatni takrorlardi. Bo‘limlar 4 ta.
3. **Tanishtiruv bitta sahifa** (`tanish`). Raqam buyurtma paytida so‘raladi; birinchi buyurtma `registered` ni yoqadi (`lib/orders.js`).
4. **Holat bir marta va to‘g‘ri aytiladi.** 0-bosqich "Yuborildi", qassob qabul qilgach "Qassob tasdiqladi". "Kelyapman" faqat shundan keyin.
5. **Yetkazish narxi savatda** va savatdagi jami rasmiylashtirishdagi bilan bir xil.
6. **Sana** brauzer maydoni emas, tugmalar va o‘z taqvimimiz: brauzerniki inglizcha chiqardi. Chegara serverdagidek 30 kun, yopiq kunlar tanlanmaydi.
7. **Kesish turi eslab qolinadi:** telefonda, bo‘lmasa oxirgi buyurtmadan. Tez "+" tugmasi pulli arralashni o‘zi tanlamaydi.
8. **Panel, "Boshqa":** 5 ta kundalik bo‘lim tepada (`MAIN_PAGES`), qolgani bitta tugma ichida.

## Oqibatlar

- `SCREENS`, `SHEETS`, `WINS`, `A`, `PAGES` ichida bir nom ikki marta yozilsa, `test/screens.test.js` xato beradi.
  Shunday takror tufayli savatdagi "olib tashlash" profilni o‘chirish oynasini ochgan edi.
- Bu qarorlar mutaxassis bahosi va o‘lchovga tayanadi. Haqiqiy mijozlarda buyurtma soni o‘zgarishini hisobotdan kuzating.
