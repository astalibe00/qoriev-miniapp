# ADR-012: Ilova qulayligi, aniq vaqt va «Kelganda xabar bering»

**Holat:** Qabul qilingan
**Sana:** 2026-12-25
**Qaror qildi:** egasi, Claude

## Tuzatilgan kamchiliklar

| Nima bo‘lardi | Endi |
|---|---|
| 15:30 da «Tushlikka 12:00–14:00» tanlansa bo‘lardi | O‘tgan vaqt chiqmaydi, server ham qabul qilmaydi (`slotPassed`) |
| Oldindan bronda faqat kun bor edi | Kundan keyin vaqti ham tanlanadi: ertalab, tushlik, kechki ovqat |
| Savat jamisidagi yog‘siz va arralash haqi ko‘rinmasdi | Alohida qatorda |
| «Buyurtma berish» yonida summa yo‘q edi | Bor |
| Tasdiq kutayotgan buyurtma yangirog‘i ortida qolardi | Doim birinchi, belgisi qora |
| Narx kichik telefonda birinchi ekranga sig‘masdi | Sig‘adi. Reklama tepada qoladi (ADR-006), faol buyurtma bor paytda u ingichka chiziq bo‘ladi |
| Eng kam summaga yetmagan savat boshi berk ko‘chaga olib borardi | Qancha yetmasligi yoziladi va «O‘zim olib ketaman» tugmasi chiqadi |
| Telefon raqami kesilardi | Sig‘adi |
| Bosh sahifadagi qo‘ng‘iroqcha sozlamalarni ochardi | Olib tashlandi, sozlama Profilda |
| Panelda qidiruv maydoni ko‘rinmasdi | Hoshiyasi bor |
| Tortish yo‘riqnomasi eski edi | Bir nechta mahsulot uchun namuna qo‘shildi: `#1001 1.8 1.4` |

## Yangi imkoniyatlar

1. **Aniq vaqt.** Qassob buyurtmani botda ham, panelda ham «30 / 45 / 60 daqiqada» (olib ketishda 15 / 30 / 45) deb qabul qiladi. Mijozga soat boradi: «15:40 gacha». Vaqt `times.eta` da turadi, 5 daqiqaga yaxlitlanadi. «Vaqtsiz qabul» ham qoldi. Mijoz o‘zi soat yoki boshqa kun tanlagan bo‘lsa, daqiqalar so‘ralmaydi.
2. **«Kelganda xabar bering»** (`lib/waits.js`). Tugagan mahsulotda tugma bor. Mahsulot qaytganda bot bir marta yozadi va yozuv o‘chadi. Rasta yopiq paytda yozmaydi, ochilishini kutadi. Panelda qoldiq yonida nechta odam kutayotgani ko‘rinadi.

## Oqibatlar

- Va’da qilingan vaqt o‘tib ketsa, ilova «Biroz kechikyapti» deydi. Qassobga alohida eslatma yo‘q.
- Xabar qoldiq yozilishi bilan, bo‘lmasa bot yoki ilovaga keyingi so‘rovda (soatlik cron ham) ketadi. Kutish 60 kun saqlanadi.
- Jadvallar tayyorligining belgisi endi `qv_waits.at` (`migrate`, `lib/db.js`).
- Kun qismlari `core.js` da (`HOURS`), server esa vaqtni matndagi `12:00–14:00` dan o‘qiydi: yozuv shakli o‘zgarsa, `slotPassed` ham o‘zgaradi.
