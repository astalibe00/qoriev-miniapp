# ADR-006: Bot bannerlari, reklama tepada, ovoz yashirildi

**Holat:** Qabul qilingan
**Sana:** 2026-12-22
**Qaror qildi:** Alisher (egasi), Claude

## Qaror

1. **Bosh sahifa.** Egasi reklamani birinchi o‘ringa qo‘ydi: qidiruv, suriladigan takliflar, sevimlilar, faol buyurtma, narxlar.
   Kichik telefonda birinchi ekranda go‘sht ko‘rinadi, narxi esa bir oz surilgach.
2. **Ovozli buyurtma** `VOICE` bayrog‘i bilan yashirildi, kodi o‘chirilmadi.
3. **Bot menyusi bitta xabar** (`lib/botmenu.js`): tugma bosilsa, o‘sha xabarning rasmi va matni almashadi, chat to‘lib ketmaydi.
4. **Bannerlarda raqam yo‘q** (`public/img/bot`, 8 mavzu, 2 til). Narx va foiz matnga sozlamalardan tushadi, shuning uchun banner eskirmaydi.
   Rasm yuborilmasa, matn baribir boradi. Rasm almashsa, `lib/ads.js` dagi `V` oshiriladi.
5. **Reklama yuborish** (`sendAd`): kuniga bitta, avval qassobning o‘ziga ko‘rsatiladi, mijoz bir bosishda rad etadi (`notif.ads`).
6. **Buyruqlar va bot tavsifi** deploydan keyin o‘zi yangilanadi (`dressSoon`, `LOOK` raqami oshirilsa).

## Oqibatlar

- Yangi taklif: `adsNow` ga yozuv va ikki tilda rasm.
- "Bu bot nima qila oladi" rasmi faqat BotFather orqali qo‘yiladi.
- 900 tadan ko‘p mijoz bo‘lsa, yuborishni bo‘laklarga bo‘lish kerak (`lib/announce.js` dagidek).
