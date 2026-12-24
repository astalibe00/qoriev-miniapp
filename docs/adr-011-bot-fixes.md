# ADR-011: Botdagi xatolar, savol-javob va eslatma

**Holat:** Qabul qilingan
**Sana:** 2026-12-24

## Tuzatilgan xatolar

| Nima bo‘lardi | Endi |
|---|---|
| «1,5 kilo bo‘yin» 5 kg, «2 kilo son, yog‘siz» yog‘li bo‘lib tushunilardi | Raqam ichidagi vergul ajratmaydi, vergul yoki «va» dan keyingi so‘z o‘ziga mos mahsulotga qo‘shiladi, birligi (kg, kilo) bor son ustun |
| Aralash buyurtmaning umumiy vazni mahsulotlarga nisbat bilan bo‘linardi, summa noto‘g‘ri chiqardi | Har bir mahsulot alohida: `#1001 1.8 1.4`. Rasmsiz ham yozsa bo‘ladi |
| Kilogramm o‘rniga gramm yozilsa, millionlik hisob ketardi | Buyurtmaning 3 baravaridan og‘ir vazn qabul qilinmaydi (`checkKgs`), panelda ham |
| Baza uzilgan paytdagi to‘lov xabari yo‘qolardi | Webhook 500 qaytaradi, Telegram xabarni qayta yuboradi. Takrori ikkinchi marta yozilmaydi |
| Holat xabarini o‘chirgan mijoz yangi summa va bekor qilishni bilmasdi | Bu ikki xabar har doim boradi |
| Oldindan bron tortilgach ertasiga o‘zi yopilardi | Muddat tortilgan paytdan sanaladi |
| O‘zi yopilgan buyurtmalarni qassob bilmasdi | Bitta xabarda ro‘yxati keladi |
| Telegram «juda ko‘p so‘rov» desa, xabar yo‘qolardi | U aytgan vaqtcha (10 soniyagacha) kutib, bir marta qayta yuboriladi |
| `/royxat` dan chiqib bo‘lmasdi, buyurtma matni ism bo‘lib yozilardi | Ro‘yxatdan o‘tgan mijozda «Bekor qilish» tugmasi bor, ismda raqam bo‘lmaydi |
| «Bekor» tugmasi darrov bekor qilardi | Avval so‘raydi |

## Yangi imkoniyatlar

1. **Savol-javob** (`lib/ask.js`). Bot tushunmagan xabar, rasm yoki ovoz ostida «Qassobga yuborish» tugmasi chiqadi. Qassob Reply qiladi, javob mijozga boradi. Tugmasiz hech narsa yuborilmaydi: aks holda qassob chati har bir «salom» bilan to‘lardi. Soatiga 10 ta savol. Xabar doim tugmani bosgan odamning o‘z chatidan olinadi.
2. **Qabul qilinmagan buyurtma** (`lateOrders`, `lib/jobs.js`). 15 daqiqadan keyin va yana 45 daqiqadan keyin eslatma, faqat rasta ochiq paytda.
3. **Do‘st bonusi**. Bonus tushganda taklif qilganga ham, kelganga ham xabar boradi. Ismlar yozilmaydi.

## Oqibatlar

- Eslatma bot yoki ilovaga so‘rov kelganda, shuningdek har soatda tekshiriladi. Hech kim kirmasa, u bir soatgacha kechikishi mumkin.
- `qv_msgs` jadvali qassob chatidagi xabar qaysi mijozniki ekanini 30 kun saqlaydi. Undan eski savolga Reply mijozga bormaydi.
- Jadvallar tayyorligining belgisi endi `qv_msgs.at`. Yangi jadval yoki ustun qo‘shilsa, belgini ham o‘shanga ko‘chiring (`migrate`, `lib/db.js`).
