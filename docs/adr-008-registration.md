# ADR-008: Do‘kon faqat ro‘yxatdan o‘tganlar uchun

**Holat:** Qabul qilingan. ADR-005 ning 3-bandi (raqam buyurtma paytida so‘raladi) o‘rniga keldi
**Sana:** 2026-12-22
**Qaror qildi:** Alisher (egasi)

## Qaror

1. Mijoz ism va telefonini yozmaguncha ilovada faqat kirish sahifasi, ro‘yxat shakli, uning xaritasi, oferta va maxfiylik ochiladi (`FREE`, `public/nav.js`). Manzil ixtiyoriy.
2. Server ham tekshiradi: ro‘yxatdan o‘tmagan odamga faqat `OPEN` dagi amallar ishlaydi (`api/v1.js`), qolganiga `register` xatosi qaytadi.
3. Havola yo‘qolmaydi: promokod, savat, guruh yoki buyurtma havolasi ro‘yxatdan o‘tgach ochiladi (`openShop`, `public/app.js`).
4. Avval buyurtma bergan mijozdan qayta so‘ralmaydi. Qassob (ADMIN_IDS) ham ro‘yxatsiz kiradi.
5. Brauzerda ochgan odam faqat botga havolani ko‘radi: u kimligini bilib bo‘lmaydi.
6. Telefon Telegram’dan bir bosishda olinadi, qo‘lda yozish ham mumkin. Qo‘lda yozilgan raqam SMS bilan tasdiqlanmaydi.

## Oqibatlar

- Reklamadan kelgan odam narxni ko‘rishdan oldin ro‘yxatdan o‘tadi, bir qismi shu yerda ketib qolishi mumkin. Panel → Mijozlar → «ro‘yxatdan o‘tmagan» filtri buni ko‘rsatadi.
- Botdagi «Narxlar» sahifasi hammaga ochiq.
- Yangi server amali qo‘shilsa, u o‘zi yopiq bo‘ladi; ochiq kerak bo‘lsa, `OPEN` ga yoziladi.
