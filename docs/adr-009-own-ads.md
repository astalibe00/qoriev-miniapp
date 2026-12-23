# ADR-009: Qassob o‘z reklamasini botda yaratadi

**Holat:** Qabul qilingan
**Sana:** 2026-12-23
**Qaror qildi:** Alisher (egasi), Claude

## Qaror

1. `/reklama` (faqat qassob): rasm, video yoki matn yuboriladi, bot o‘zini mijoz ko‘radigandek ko‘rsatadi (`lib/adcraft.js`).
2. Tugma: yangi mijozda «Ro‘yxatdan o‘tish», qolganlarda buyurtma. Promokod tanlansa, havola `/?p=KOD` bo‘ladi.
3. Hammaga yuborish ikki bosishda tasdiqlanadi. Bannerlar bilan bitta qoida: kuniga bitta, rad etganlarga bormaydi (`broadcast` in `lib/ads.js`).
4. Qoralama `qv_settings` dagi `ad_draft_<ID>` qatorida: kontent 30 daqiqa kutiladi, tayyor qoralama 48 soat yaroqli.

5. Qassob panelida ham bor (`admin.adOwn`): rasm, matn, promokod. Video faqat botda, chunki serverga 5 MB dan katta so‘rov kirmaydi.

## Oqibatlar

- Bitta xabarda bitta rasm yoki video (albomdan birinchisi olinadi).
- Matn barcha mijozlarga bir tilda boradi.
