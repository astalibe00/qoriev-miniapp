# Xavfsizlik

Bu fayl ilovada qanday himoya borligini va 2026-yil dekabridagi tekshiruvda nimalar tuzatilganini yozib qo'yadi.

## Asosiy qoidalar

- **Narxni faqat server hisoblaydi.** Ilova yuborgan narx, chegirma yoki bonus summasiga ishonilmaydi: har bir buyurtma bazadagi narxlar bo'yicha qaytadan hisoblanadi.
- **Har bir so'rov Telegram imzosi bilan tekshiriladi** (initData HMAC). Imzo 24 soatdan eski bo'lsa, ilovani qayta ochish so'raladi.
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

## Ikkinchi tekshiruv, 2026-12-22

Har bir band avval eski kodda hujum qilib sinaldi (`test/e2e/e2e.mjs`, "attacks" bo'limi), keyin yopildi.

| # | Teshik | Darajasi | Tuzatish |
|---|---|---|---|
| 17 | Supabase jadvallarida qator himoyasi (RLS) yo'q edi: loyihaning ochiq "anon" kaliti bilan hamma buyurtma va telefonni o'qish, o'zgartirish mumkin edi | Yuqori | RLS yoqildi, `anon` va `authenticated` huquqlari olindi (`lockDb`). Yangi jadvalga ham o'zi qo'llanadi, har kuni qayta tekshiriladi |
| 18 | Savdolashishdagi eng past narx (`floorPercent`) hammaga, shaxsiy chegara (`haggle.my`) mijozning o'ziga yuborilardi | Yuqori | Ilovaga faqat ro'yxatdagi maydonlar chiqadi: `publicUser`, `publicSettings`, `publicOrder` |
| 19 | Haftalik buyurtma tugmasi 3 marta bosilsa, 3 ta buyurtma ochilardi | O'rta | Bitta eslatma — bitta buyurtma |
| 20 | So'rovlar soni cheklanmagan: promokod va guruh kodini terib topish, serverni band qilish | O'rta | Xotirada va bazada cheklov (`lib/guard.js`), guruh kodi 6 dan 10 belgiga uzaydi |
| 21 | Izohdagi yangi qator bilan qassob xabarida soxta "to'landi" qatorini chizish | O'rta | Mijoz matni bitta qatorga keltiriladi, ko'rinmas belgilar olinadi (`line`) |
| 22 | Mijoz kirish imzosi 7 kun yashardi, kelajakdagi sana ham o'tardi | O'rta | 24 soat, kelajak sanasi rad etiladi |
| 23 | `constructor`, `toString` kabi nomlar amal sifatida ishlardi | O'rta | Faqat o'zimiz yozgan amallar (`Object.hasOwn`) |
| 24 | `CRON_SECRET` yo'q paytda begona kunlik xabarlarni kechasi ishga tushira olardi | O'rta | Faqat jadvaldagi soatlarda |
| 25 | Setup sahifasi baza turi, adminlar soni va kamchiliklarni hammaga aytardi | Past | Faqat "tayyor / tayyor emas" |
| 26 | Bekor qilingan buyurtmaga tushgan to'lov haqida ogohlantirish yo'q edi | Past | Qassobga "qaytaring" xabari |
| 27 | GitHub Actions uchinchi tomon kodini teg bo'yicha olardi | Past | Aniq commit, faqat o'qish huquqi, `--ignore-scripts`, har dushanba `npm audit` |
| 28 | Bir mijoz bir soniyada 15-20 ta buyurtma berib, "5 ta faol" chegarasidan o'ta olardi | O'rta | Bitta mijozning buyurtmalari navbat bilan yoziladi |
| 29 | Begona odam bitta soxta buyurtma bilan kunlik go'shtni band qilib qo'ya olardi | Past | Yangi mijozning 30 kg dan ortig'i band qilinmaydi, qassobga "avval qo'ng'iroq qiling" xabari boradi |
| 30 | Yangi versiyadan keyin bir necha server jadvallarni birga yangilab, xato berishi mumkin edi | Past | Qayta urinish, 8 ta server bilan sinaldi |

28-30 ni mustaqil tekshiruvchi topdi, u tuzatishlarni ham buzishga urinib ko'rdi.

**Yangi himoya vositalari**

- **Jurnal.** Panel → Boshqa → Xavfsizlik: kim, qachon, nima qildi. Bir yil saqlanadi.
- **Ogohlantirish.** Begona odam panelga kirmoqchi bo'lsa, bot xabar beradi (bir odam uchun kuniga bir marta).
- **Ma'lumotni o'chirish.** Mijoz Profil → Maxfiylik orqali o'z ma'lumotini o'zi o'chiradi.
- **Ortiqcha ma'lumot.** 30 kundan eski savat va guruhlardagi ismlar o'zi o'chadi.

## Qolgan xavflar

- **Telegram akkaunt.** Qassobning Telegrami yoki BotFather egasi o'g'irlansa, panel ham o'g'irlanadi. Yagona himoya: ikki bosqichli parol.
- **Zaxira fayllari** Telegram chatida shifrlanmagan turadi va unda mijozlar telefoni bor. Eskilarini o'chirib turing.
- **Baza sertifikati.** Ulanish shifrlangan, lekin serverning kimligi tekshirilmaydi. To'liq tekshirish uchun Supabase → Database Settings → SSL sertifikatini `DATABASE_CA` o'zgaruvchisiga qo'ying.
- **Kutubxonalar.** 3 ta asosiy kutubxona bor, `npm audit` bo'yicha ma'lum teshik yo'q. `postgres` ni bitta odam chiqaradi, shuning uchun versiya `package-lock.json` da qotirilgan.
- **Sinalmagan:** haqiqiy telefon, haqiqiy karta to'lovi, katta hajmli DDoS (u Vercel zimmasida).

## Hodisa bo'lsa

1. **Token oshkor bo'ldi:** BotFather → `/revoke` → yangi token Vercel'ga → Redeploy → setup sahifasida "Botni ulash".
2. **Baza paroli oshkor bo'ldi:** Supabase → Database → parolni almashtirish → Vercel'da yangilash → Redeploy.
3. **Panelda begona amal ko'rindi:** `ADMIN_IDS` dan o'sha odamni olib tashlash → Redeploy → Telegram → Qurilmalar → begona seanslarni yopish.
4. Jurnalni skrinshot qilib qo'ying, qaysi mijozlarga tegishli ekanini aniqlang va ularga ayting.

## Qassob nima qilishi kerak

1. Vercel'da `CRON_SECRET` ni qo'shing (kamida 32 ta tasodifiy belgi) va Redeploy qiling.
2. Bot egasining Telegram akkauntida **ikki bosqichli parolni** yoqing: botni boshqaruvchi akkaunt o'g'irlansa, hamma narsa o'g'irlanadi.
3. `BOT_TOKEN`, `PAYMENT_PROVIDER_TOKEN` va baza parolini hech kimga bermang, chatga yozmang. Token oshkor bo'lsa: BotFather → `/revoke`, yangi tokenni Vercel'ga yozing va setup sahifasida "Botni ulash" ni bosing.
4. Karta orqali to'langan buyurtma bekor qilinsa, bot ogohlantiradi. Pulni Click yoki Payme kabineti orqali qaytaring.
