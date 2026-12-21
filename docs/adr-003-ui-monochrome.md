# ADR-003: Oq-qora ko‘rinish, harakatli sahifa va "orqaga" qoidasi

**Holat:** Qabul qilingan. ADR-002 (sariq-yashil kartalar, 3 tugmali menyu) o‘rniga keldi
**Sana:** 2026-12-21
**Qaror qildi:** Alisher (egasi), Claude

## Kontekst

Egasi yangi namuna berdi (oq-qora internet-do‘kon to‘plami), prototipini ko‘rib tasdiqladi va uni to‘liq ko‘chirishni so‘radi.
Bundan tashqari uchta kamchilik aytildi: tanishtiruv ro‘yxatdan o‘tganlarga ham chiqadi; telefonning "orqaga" harakati
ilovani yopib qo‘yadi; bo‘limlar orasida svayp yo‘q.

## Qaror

1. **Ko‘rinish.** Oq, qora va kulrang. Rangni faqat go‘sht rasmi beradi. Qassob rasm yuklagan bo‘lsa, o‘sha rasm; bo‘lmasa
   `public/img/` dagi rasmlar; ular ham bo‘lmasa, mol sxemasi. Matnlar `t(uz, ru)` orqali ikki tilda.
2. **Fayllar.** Build yo‘q, 5 ta modul:
   - `core.js` — holat, so‘zlar, hisob;
   - `nav.js` — "orqaga" va svayp qoidalari (DOM’siz, `test/nav.test.js`);
   - `screens.js` — ekranlar: holatdan HTML’ga;
   - `fx.js` — faqat o‘zgargan joyni yangilaydigan chizish, ekran almashishi, svayp, animatsiyalar;
   - `app.js` — server, bosishlar, xarita, ovoz.
   Qassob paneli o‘zgarmadi, u hali ham `app.css` dan foydalanadi; mijoz ilovasi — `shop.css`.
3. **Orqaga.** Android "orqaga" harakatini Telegram faqat `BackButton` ko‘rinib turganda ilovaga beradi, aks holda ilovani yopadi.
   Oldin pastki bo‘limlarda tugma yashirin edi. Endi u orqasida biror narsa bor har bir ekranda yoqiladi. Tartib:
   xabar → varaq → oldingi ekran → bosh sahifa → chiqish. Bir bo‘limga qaytilsa, tarix o‘sha joyida kesiladi, aylanib qolmaydi.
   Brauzer uchun xuddi shu narsa `history` orqali.
4. **Svayp.** Ekran barmoq ortidan yuradi: bo‘limlar orasida ikki tomonga, ichki ekranlarda o‘ngga surish — orqaga.
   O‘zi suriladigan qatorlar (takliflar, tugmalar qatori) va xarita svaypni o‘zida qoldiradi.
5. **Tanishtiruv.** Faqat server tanimaydigan mijozga: ro‘yxatdan o‘tmagan, raqami va buyurtmasi yo‘q. Qolganlar yuklanish
   chog‘ida bosh sahifaning kulrang shaklini, keyin menyuni ko‘radi. Botdan havola bilan kirganlar ham to‘g‘ri kerakli joyga tushadi.
6. **Ro‘yxatdan o‘tish ilovada ham bor:** `register` amali (ism, raqam, manzil). Botdagi 3 qadam ham ishlayveradi.

## Oqibatlar

- Yangi ekran: `SCREENS` ga funksiya, `A` ga amal. Orqaga va svayp o‘zi ishlaydi.
- Ro‘yxat elementlariga `data-key` qo‘ying, aks holda qo‘shni element bilan adashib, noto‘g‘ri animatsiya chiqadi.
- Fayl o‘zgarsa, `?v=` ni hamma joyda birga oshiring (index.html, app.js, core.js, screens.js): modul ikki nusxada yuklanmasin.
