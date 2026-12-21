# ADR-004: Promokod, fikrlar, sevimlilar, retsept, savat eslatmasi, kunlik hisobot, video

Sana: 2026-12-21. Holat: qabul qilingan.

1. **Promokod** (`lib/promo.js`). Kod va qoidalari faqat serverda tekshiriladi. Chegirma go‘sht summasidan olinadi va tarozidagi
   vaznga qarab qayta hisoblanadi (`promoSum`). Savdolashgan narx bilan qo‘shilmaydi: mijozga foydalirog‘i beriladi (kodda `stack` yoqilmasa).
   Foydalanish buyurtmadan oldin band qilinadi, buyurtma bekor bo‘lsa qaytadi. Havola: `t.me/BOT?start=p_KOD` yoki `/?p=KOD`.
2. **Fikrlar** (`lib/reviews.js`). O‘rtacha bahoga hamma baho kiradi, uni qassob o‘zgartira olmaydi. Matn faqat qassob ruxsati bilan va
   faqat ism bilan chiqadi. Shu versiyadan oldin yozilgan matnlar yashirin turadi: ular ommaga deb yozilmagan.
3. **Fon ishlari** (`lib/jobs.js`). Vercel Hobby’da bitta cron kuniga bir marta ishlaydi, shuning uchun `vercel.json` da har soatga alohida
   yozuv bor (`job=tick&h=…`). Shu ish trafik bilan ham chaqiriladi. Har bir xabar avval bazada band qilinadi, ikki marta ketmaydi.
4. **Savat eslatmasi.** Bitta savatga bitta xabar, kuniga ko‘pi bilan bitta, 9:00–21:00. Mijoz «Eslatmang» yoki ilovada o‘chiradi.
5. **Foyda.** Buyurtma yakunlanganda go‘shtning o‘sha kungi kelish narxi `qv_orders.cost` ga yoziladi. Keyin narx o‘zgarsa, eski foyda o‘zgarmaydi.
   Tushum yakunlangan kunga yoziladi.
6. **Video.** Qassob videoni botga yuboradi, fayl Telegram’da qoladi. `/api/video` uni 3 MB bo‘laklarda beradi (iPhone `Range` so‘raydi,
   Vercel javobi cheklangan). Faqat bugungi video ochiladi, chegara 20 MB.
7. **Retseptlar** `public/recipes.js` da: bir kishiga hisoblangan miqdor. Do‘konda u go‘sht bo‘lmasa, borining eng yaqini olinadi.
8. **Ekrandagi belgi.** Telegram 8.0+ (`addToHomeScreen`). Telefon qo‘llamasa, tugma umuman ko‘rinmaydi.
