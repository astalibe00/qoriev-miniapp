# Qoriev's — bozordan mol go‘shti (Telegram Mini App + bot)

Mijoz Telegram ichida go‘sht tanlaydi, bozordagidek savdolashadi, kesish va yog‘sizni belgilaydi, manzilini xaritada ko‘rsatadi va buyurtmani surib yuboradi. Qassob buyurtmani botda va qassob panelida ko‘radi, tortib, rasmini yuboradi — mijoz har bosqichni ilovada kuzatadi.

## Ichida nima bor

**Mijoz ilovasi** (`public/index.html`):
- **Asosiy sahifalar.** Bosh (reklamalar, keyin narxlar), Savat, Buyurtma va Profil. Bo‘limlar orasida svayp bilan o‘tiladi. Telefonning "orqaga" harakati oldingi ekranga qaytaradi, ilova faqat bosh sahifadan yopiladi.
- **Ro‘yxatdan o‘tish shart (ADR-008).** Do‘kon ism va telefon yozilgach ochiladi. Server ham ro‘yxatsiz so‘rovlarni rad etadi. Manzil ixtiyoriy.
- **Savat.** Bir nechta mahsulot qo‘shish mumkin. 5 kg dan ulgurji narx o‘zi qo‘yiladi. Yetkazish narxi savatning o‘zida ko‘rinadi.
- **Savdolashish.** Qassobning eng past narxi faqat serverda turadi, mijoz uni ko‘rmaydi.
- **Xizmatlar va sovg‘a.** Yog‘siz qilish 10 000 so‘m, suyakni arralash 5 000 so‘m (arralash faqat suyak sotib olinsa). 8 kg dan ko‘p go‘sht olinsa, sovg‘a suyak beriladi.
- **Kechki bozor.** Belgilangan soatlarda chegirma beriladi va vaqt hisoblagichi ko‘rinadi.
- **Yozma buyurtma.** Botga "2 kilo son, yog‘siz" deb yozish kifoya. Ovozli buyurtma hozircha yashirilgan: `public/core.js` dagi `VOICE` ni `true` qilinsa, mikrofonlar qaytadi.
- **Manzil va yetkazish.** Manzil xaritada belgilanadi, yetkazish narxi masofaga qarab hisoblanadi. Eng kam summa va bepul yetkazish chegarasini ham qo‘yish mumkin.
- **Vaqt.** Yetkazish vaqtini yoki boshqa kunni (oldindan bron) tanlash mumkin. Rasta yopiq bo‘lsa, buyurtma keyingi ish kuniga yoziladi. Kun tugma yoki taqvimdan tanlanadi (30 kungacha, faqat ish kunlari).
- **Vazn farqi.** Mijoz "±10% farqqa roziman" belgisini qo‘yadi. Farq bundan katta chiqsa, yangi summani ilovada tasdiqlaydi.
- **Buyurtmani kuzatish.** Bosqichlar, vaqtlari, tarozi rasmi, bekor qilish (go‘sht tortilguncha), "Kelyapman", baho va "Muammo bor" (rasm bilan shikoyat).
- **To‘lov.** Naqd yoki karta orqali (Click/Payme, Telegram Payments). Karta to‘lovi go‘sht tortilgach, aniq summa bilan ochiladi.
- **Sevimlilar.** Mahsulotdagi yurakcha bosilsa, o‘sha go‘sht o‘sha kesimda bosh sahifaning eng tepasida turadi.
- **Retseptlar.** Taom va odam soni tanlanadi, kerakli go‘sht savatga tushadi.
- **Mijozlar fikri.** Baholar mahsulot sahifasida. Matn qassob ruxsatidan keyin chiqadi.
- **Promokod.** Savatda yoki havola orqali (`t.me/BOT?start=p_KOD`).
- **Aniq vaqt.** Qassob buyurtmani necha daqiqada yetkazishini tanlab qabul qiladi, mijoz «15:40 gacha» degan vaqtni ko‘radi.
- **«Kelganda xabar bering».** Tugagan go‘sht qaytganda bot so‘raganlarga bir marta yozadi.
- **Savat eslatmasi.** Savatda go‘sht qolsa, bot bir marta yozadi.
- **Bugungi video va telefon ekranidagi belgi.**
- **Qo‘shimcha imkoniyatlar:**
  - To‘y va osh kalkulyatori;
  - qo‘shnilar bilan birgalikda ulgurji olish;
  - doimiy haftalik buyurtma (bot eslatadi);
  - do‘stni taklif qilish bonusi;
  - sodiqlik hisoblagichi;
  - bugungi go‘sht rasmi;
  - halol va veterinariya ma’lumoti;
  - o‘zbek va rus tili;
  - oferta va maxfiylik sahifalari.

**Qassob paneli** (`/admin.html`, botda `/admin`):
- **Botda reklama.** Tayyor bannerni tanlab, avval o‘ziga, keyin hammaga yuborish. Kuniga bittadan, rad etganlarga bormaydi.
- **O‘z reklamangiz (botda).** `/reklama` → rasm, video yoki matn yuboring → ko‘rib chiqing, promokod tanlang → hammaga yuboring. Yangi mijozda tugma «Ro‘yxatdan o‘tish» bo‘ladi. Xuddi shuni qassob panelida ham qilsa bo‘ladi (Botda reklama → O‘z reklamangiz: rasm va matn; video faqat botda).
- **Reklama havolalari.** Har bir reklama joyiga alohida havola (`t.me/BOT?start=r_KOD`, promokod bilan ham bo‘ladi): nechta odam kirgani, yangilari, ro‘yxatdan o‘tgani, xaridorlar, buyurtma, tushum va 1 mijoz narxi.
- **Buyurtmalar.** Qabul qilish, tortish (aniq kg va tarozi rasmi), yo‘lga chiqarish, yetkazildi deb belgilash, bekor qilish, mijozga yozish.
- **Mahsulotlar.** Eng tepada «Narx va chegirma»: narx, ulgurji narx, chegirma (foiz yoki aniq narx) va muddati. Pastda qoldiq (bor / kam / tugadi), rasm, kesish turlari.
- **Sozlamalar.** Hammasi shu yerdan o‘zgaradi, kod yozish shart emas:
  - bozor nomi, rasta, telefon, ish vaqti, rastaning joylashuvi;
  - xizmat narxlari, yetkazish zonalari;
  - savdolashish chegarasi, kechki bozor;
  - sovg‘a suyak qoidalari, vazn farqi;
  - bonus, to‘plamlar, oferta matni.
- **Bugungi go‘sht.** Rasm joylanadi, xohlasangiz hammaga yuboriladi.
- **Bugungi video.** Videoni botga yuborish kifoya, o‘zi bosh sahifaga chiqadi (20 MB gacha).
- **Promokodlar.** Kod ochish, muddat va cheklov; har bir kod nechta buyurtma va qancha tushum keltirgani.
- **Mijozlar fikri.** Botdagi tugma yoki paneldan ruxsat berish, yashirish.
- **Kelish narxi va kunlik foyda.** Har kuni 20:00 da botga hisobot. Istalgan payt `/hisobot`.
- **Hisobot va shikoyatlar.**

**Bot** (`/api/bot`):
- **Mijoz uchun:**
  - `/start` tugmasi do‘konni ochadi;
  - yozib yuborilgan buyurtmani tushunib, tayyor savat havolasini qaytaradi;
  - telefon raqamini saqlaydi;
  - savol yoki rasmni «Qassobga yuborish» tugmasi bilan qassobga yetkazadi.
- **Qassob uchun:**
  - yangi buyurtma darhol xabar bo‘lib keladi, tugmalari bilan;
  - tarozi rasmini izohida `#1001 2.15` deb yuborsa, buyurtma tortilgan bo‘ladi va mijozga rasm boradi. Bir nechta mahsulot bo‘lsa, har biri alohida: `#1001 1.8 1.4`. Rasmsiz yozsa ham bo‘ladi;
  - 15 daqiqada qabul qilinmagan buyurtmani eslatadi (rasta ochiq paytda, 2 martagacha);
  - mijoz savoliga Reply qilsa, javobi mijozga boradi;
  - rasmni izohida `#bugun matn` deb yuborsa, bugungi go‘sht rasmi bo‘lib joylanadi.
- **To‘lov.** Karta to‘lovi tekshiriladi va qabul qilinadi.

## Ishga tushirish (bir marta, ~10 daqiqa)

### 1. Vercel’ga ulash
1. [vercel.com/new](https://vercel.com/new) → **Import Git Repository** → `qoriev-miniapp` ni tanlang → **Deploy**.
2. **Storage** → **Create Database** → **Supabase** yoki **Neon** (ikkalasi ham bepul) → loyihaga ulang. Ulanish manzili (`POSTGRES_URL` yoki `DATABASE_URL`) o‘zi qo‘shiladi.

### 2. O‘zgaruvchilar (Settings → Environment Variables)
| Nomi | Majburiy | Qiymati |
|---|---|---|
| `BOT_TOKEN` | ha | BotFather bergan token |
| `ADMIN_IDS` | ha | qassob(lar)ning Telegram ID’si, vergul bilan. ID’ni bilish: botga `/id` yozing |
| `POSTGRES_URL` / `DATABASE_URL` | ha | Supabase yoki Neon ulanganda o‘zi qo‘shiladi. Supabase’ni qo‘lda ulasangiz: Supabase → Connect → **Transaction pooler** manzilini `DATABASE_URL` ga qo‘ying |
| `PAYMENT_PROVIDER_TOKEN` | yo‘q | BotFather → Payments → Click yoki Payme tokeni (karta to‘lovi uchun) |
| `CRON_SECRET` | tavsiya | istalgan uzun tasodifiy matn (har kungi eslatmalarni begonalardan himoyalaydi) |

O‘zgaruvchilarni qo‘shgach: **Deployments → ⋯ → Redeploy**.

### 3. Botni ulash
1. `https://SIZNING-LOYIHA.vercel.app/setup.html` sahifasini oching.
2. Bot tokenini kiriting → **Botni ulash**. Webhook, «Buyurtma» menyu tugmasi va buyruqlar o‘zi qo‘yiladi.
3. Botga `/id` yozing → raqamni `ADMIN_IDS` ga qo‘ying → Redeploy.
4. Botga `/admin` yozing → **Sozlamalar**: bozor nomi, rasta, telefon, ish vaqti, rastadan turib «joylashuvni olish», yetkazish narxlari. **Mahsulotlar**: bugungi narxlar va rasmlar.

Tayyor. Mijozlar botni ochib, «Buyurtma» tugmasini bosadi.

> BotFather’da Mini App’ni `/newapp` orqali ham qo‘shsangiz (URL — Vercel manzili), `t.me/BOT/app` havolasi ishlaydi. Bu ixtiyoriy.

## Texnik
- Frontend: oddiy HTML/CSS/JS (build yo‘q), `public/`: `app.js` (amallar), `screens.js` (ekranlar), `fx.js` (chizish va animatsiya), `nav.js` (orqaga va svayp), `core.js` (holat va hisob), `shop.css`. Qassob paneli alohida: `admin.*`, `app.css`.
- Backend: Vercel Serverless Functions (Node 20+), `api/`. Mantiq: `lib/logic.js` (narx, savdolashish, yetkazish, bonus, vazn farqi, matnni tushunish).
- Ma’lumotlar bazasi: istalgan Postgres — Supabase, Neon yoki boshqa. Jadvallar birinchi so‘rovda o‘zi yaratiladi. `/setup.html` baza ulanganini yoki xatoni ko‘rsatadi.
- Rasmlar Telegram’ning o‘zida saqlanadi (birinchi admin chatiga jim yuboriladi), `/api/photo` orqali token ko‘rsatilmasdan ko‘rsatiladi.
- Xavfsizlik:
  - har bir so‘rovda Telegram `initData` imzosi tekshiriladi;
  - narx, chegirma va yetkazish narxi faqat serverda hisoblanadi;
  - savdolashuvning eng past narxi mijozga yuborilmaydi;
  - webhook maxfiy kalit bilan himoyalangan;
  - qassob amallari faqat `ADMIN_IDS` uchun ochiq.
- Har kuni 08:00 (Toshkent) cron: haftalik buyurtma eslatmalari, juma kuni osh eslatmasi (faqat yoqqanlarga).
- Har soatda (09:00–21:00) `/api/cron?job=tick`: savat eslatmasi va kechki hisobot (`lib/jobs.js`).
- Testlar: `npm test`.

## Hali sizdan kerak
- Bozor nomi, rasta raqami, telefon, Telegram username, ish vaqti — qassob paneli → Sozlamalar.
- Suyak va kunlik narxlar — qassob paneli → Mahsulotlar (hozir namuna narxlar turibdi).
- Yetkazish zonalari va narxlari — hozirgilari namuna (3 km gacha 10 000, 10 km gacha 20 000, 25 km gacha 35 000).
- Oferta va maxfiylik matnini yurist bilan tasdiqlash.
- Karta to‘lovi uchun Click yoki Payme bilan shartnoma va BotFather’dagi provider token.
- Ovozni matnga aylantirish telefon brauzerining o‘zida ishlaydi. Telegram’ning Android ilovasida bu imkoniyat yo‘q, u yerda mijoz buyurtmani yozib yuboradi (bot ham yozma buyurtmani tushunadi).

## Xavfsizlik

Himoya qoidalari va tuzatilgan teshiklar: [SECURITY.md](SECURITY.md).

## Qassob uchun imkoniyatlar (qisqacha)

- **Kunlik qoldiq:** Mahsulotlar → «Bugun rastada, kg». Buyurtmalar kg’ni band qiladi, tugasa ilovada «Tugadi» chiqadi.
- **Kelmadi / bloklash:** buyurtma kartasida «🚷 Kelmadi». Sozlamalardagi sondan ko‘p kelmagan mijoz avtomatik bloklanadi; «Bloklanganlar» ro‘yxatidan qaytariladi.
- **Unutilgan buyurtmalar** (qabul qilinmagan, zaklad to‘lanmagan) belgilangan soatdan keyin o‘zi yopiladi.
- **To‘y zakladi:** oldindan sanaga berilgan katta buyurtmaga foizli oldindan to‘lov (karta to‘lovi ulangan bo‘lsa).
- **Hayit hissasi:** buqani bir necha kishi bo‘lishib band qiladi va to‘laydi.
- **Sodiqlik:** har N kg go‘shtga keyingi buyurtmaga sovg‘a suyak.
- **Chek:** «🖨 Chek» — 58 mm termoprinter yoki oddiy printer.
- **Foyda:** mahsulotga tannarx kiritsangiz, Hisobotda foyda ko‘rinadi.
- **Zaxira:** har yakshanba barcha ma’lumotlar Telegram’ingizga fayl bo‘lib keladi.

## Testlar

```
npm test          # narx, ovoz va qoidalar
npm run test:e2e  # butun ilova: xotiradagi baza va soxta Telegram bilan
```

GitHub’da har push’da ikkalasi avtomatik ishlaydi (`.github/workflows/test.yml`).

## Ro‘yxatdan o‘tish (bot)

Ro‘yxatdan ilovaning o‘zida ham, botda ham o‘tsa bo‘ladi. Yangi mijoz /start bosganda bot 3 qadam so‘raydi: telefon (tugma bilan), ism va manzil (joylashuv yoki matn). Ma’lumotlar buyurtmaga o‘zi tushadi. Qayta o‘zgartirish: /royxat.

## Yangilanish xabari (har bir versiyada)

Mijozlar sezadigan yangilik chiqarganda `lib/changelog.js` faylining boshiga yangi versiya yozuvini qo‘shing (raqam, sana, uz/ru ro‘yxat) va deploy qiling. Shundan keyin tizim har bir mijozga bitta chiroyli xabar yuboradi — partiyalab, takrorlamasdan, botni to‘xtatganlarsiz. Holati va qo‘lda yuborish: Qassob paneli → Boshqa → «Yangilanish xabarlari».

## Savdolashish qanday ishlaydi

Qassob har bir mijoz va savat uchun o‘zining eng past narxini belgilaydi (do‘kon chegarasi ichida): katta buyurtma, doimiy mijoz, yopilishga oz qolgan vaqt va rastada go‘sht ko‘pligi chegirmani oshiradi; go‘sht kam qolganda kamaytiradi. U birdan tushmaydi: avval farqning yarmicha, keyin uchdan biricha yon beradi, so‘ng «oxirgi narx» deydi. Narxlar yaxlit (213 000, 1 050 000), javoblar har xil va bir suhbatda takrorlanmaydi, ozgina farqqa «mayli» deydi. Natijalar mijoz, kun va savatga bog‘langan — ilovani qayta ochib, yaxshiroq narx «ovlab» bo‘lmaydi. Buyurtmada faqat serverda kelishilgan narx ishlatiladi (`lib/haggle.js`).

## Dizayn: oq-qora do‘kon

Batafsil: `docs/adr-003-ui-monochrome.md`.

- **Uslub:** oq-qora, rangni faqat go‘sht rasmi beradi. Mahsulotga o‘z rasmingizni yuklasangiz, ilovada o‘sha chiqadi.
- **Bosh:** qidiruv, faol buyurtma, takliflar, 8 ta tezkor tugma, bugungi narxlar.
- **Mahsulot:** kesish turi (rasm ham o‘zgaradi), yog‘siz, miqdor. Kilo ustiga bosilsa, kilo yoki summani raqamda yozish mumkin.
- **Savat:** qatorga bossangiz, tahrirlash ochiladi. "Qassob bilan savdolashing" — suhbat va "O‘z narxim".
- **Kuzatish va chek:** bosqichlar, tarozi rasmi, to‘lov, baho; chekni ulashish mumkin.
- **Menyu:** Bosh · Katalog · Savat · Buyurtma · Profil.
- **Shriftlar:** Onest (Share Tech Mono faqat panelda), ikkalasi `public/fonts/` ichida (SIL OFL).
