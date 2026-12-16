# Xavfsizlik

Bu fayl ilovada qanday himoya borligini va 2026-yil dekabridagi tekshiruvda nimalar tuzatilganini yozib qo'yadi.

## Asosiy qoidalar

- **Narxni faqat server hisoblaydi.** Ilova yuborgan narx, chegirma yoki bonus summasiga ishonilmaydi: har bir buyurtma bazadagi narxlar bo'yicha qaytadan hisoblanadi.
- **Har bir so'rov Telegram imzosi bilan tekshiriladi** (initData HMAC). Qassob paneli uchun imzo 24 soatdan eski bo'lmasligi kerak.
- **Karta ma'lumotlari bizga umuman kelmaydi.** To'lov Telegram Payments orqali Click yoki Payme'da o'tadi. Server faqat "to'landi" degan xabar va to'lov raqamlarini (qaytarish uchun) saqlaydi.
- **Holatni o'zgartiradigan har bir amal bitta shartli `UPDATE` bilan bajariladi**, shuning uchun bir vaqtda ikki marta bosish natijani ikki marta bermaydi.

## Tuzatilgan teshiklar

| # | Teshik | Nima bo'lishi mumkin edi | Tuzatish |
|---|---|---|---|
| 1 | Bonusni parallel sarflash | Bir vaqtda 4 ta buyurtma → 10 000 bonus 40 000 bo'lib ishlatilardi | Bonus buyurtmadan oldin, `bonus >= summa` sharti bilan yechiladi |
| 2 | Ikki marta bekor qilish | Bonus har safar qaytarilardi: testda 10 000 → 80 000 | Bekor qilish faqat `status = 'active'` bo'lsa ishlaydi, bonus bir marta qaytadi |
| 3 | To'langan buyurtmani qayta tortish | Pul olingach summa o'zgarardi | To'langan buyurtmani tortib bo'lmaydi |
| 4 | To'lov xabarini qayta yuborish | Qayta ishlov, noto'g'ri xabarlar | `NOT paid` sharti, summa/valyuta tekshiruvi, charge id saqlanadi |
| 5 | Referal suiiste'moli | Soxta akkauntlar 0,5 kg suyak olib bonus yig'ardi | Bonus faqat `referral.minGoods` (100 000 so'm) dan katta buyurtmaga |
| 6 | Referal bonusini ikki marta berish | Ikki "Yakunlandi" bosilsa | Shartli `UPDATE ... AND NOT ref_paid` |
| 7 | Buyurtma, shikoyat, "kelyapman", baho spami | Qassob chatini to'ldirish | Cheklovlar: 5 faol / soatiga 8 buyurtma, 3 shikoyat, 10 daqiqada 1 "kelyapman", bitta baho |
| 8 | Guruhda boshqalarning Telegram ID'si ko'rinardi | Shaxsiy ma'lumot | ID'lar o'rniga faqat "men" va "egasi" belgisi |
| 9 | Guruh buyurtmasini ikki marta berish | Ikki bir xil buyurtma | Guruh avval "band qilinadi" |
| 10 | Cron ochiq edi | Juma kuni har chaqiruvda 900 kishiga xabar | Begonalar rad etiladi, juma xabari kuniga bir marta |
| 11 | Sozlamalarda xato (masalan 90% savdolashish) | Go'sht tekinga ketardi | Chegaralar: savdolashish ≤ 20%, kechki chegirma ≤ 50% va h.k. |
| 12 | Qarshi taklif eng past narxni ochib berardi | Har kim darhol eng katta chegirmani olardi | Qarshi taklif endi narx va eng past narx o'rtasida |
| 13 | Rasm proksi har qanday faylni berardi | Domenimizdan begona fayl | Faqat `photos/*.jpg|png|webp`, `nosniff`, `sandbox` |
| 14 | Leaflet CDN'dan yuklanardi | CDN buzilsa, kod almashtirilishi mumkin | Leaflet o'zimizda: `public/vendor/leaflet` |
| 15 | Xavfsizlik sarlavhalari yo'q edi | XSS, clickjacking | CSP, nosniff, HSTS, Referrer/Permissions-Policy (`vercel.json`) |
| 16 | Server xato tafsilotlari mijozga ko'rinardi | Ichki ma'lumot sizishi | Tafsilot faqat qassobga |

Har bir teshik hujum testi bilan tekshirildi: eski kodda hujum ishlagan, yangisida to'xtaydi. Tekshiruvlar Neon va Postgres drayverlarida o'tkazildi.

## Qassob nima qilishi kerak

1. Vercel'da `CRON_SECRET` ni qo'shing (istalgan uzun tasodifiy matn) va Redeploy qiling.
2. Bot egasining Telegram akkauntida **ikki bosqichli parolni** yoqing: botni boshqaruvchi akkaunt o'g'irlansa, hamma narsa o'g'irlanadi.
3. `BOT_TOKEN`, `PAYMENT_PROVIDER_TOKEN` va baza parolini hech kimga bermang, chatga yozmang. Token oshkor bo'lsa: BotFather → `/revoke`, yangi tokenni Vercel'ga yozing va setup sahifasida "Botni ulash" ni bosing.
4. Karta orqali to'langan buyurtma bekor qilinsa, bot ogohlantiradi. Pulni Click yoki Payme kabineti orqali qaytaring.
