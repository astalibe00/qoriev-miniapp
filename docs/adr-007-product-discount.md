# ADR-007: Mahsulotga chegirma

**Holat:** Qabul qilingan
**Sana:** 2026-12-22
**Qaror qildi:** Alisher (egasi), Claude

## Qaror

1. **Saqlash.** `qv_products.sale_price` va `sale_until` (oxirgi kuni ham kiradi, bo‘sh bo‘lsa muddatsiz).
2. **Bitta joyda hisob.** `getProducts()` mijoz uchun `retail()` dan o‘tadi: `price` to‘lanadigan narx, `old` chizilgan narx.
   Savat, savdolashish, to‘plam, bot va eslatmalar shu `price` bilan ishlaydi, chegirma haqida bilishi shart emas.
   Panel `getProducts(true)` bilan ikkala narxni ko‘radi.
3. **Ulgurji narx** chegirmadagi narxdan qimmat bo‘lsa, ko‘rsatilmaydi va hech qachon ko‘proq to‘latmaydi.
4. **Kechki bozor va savdolashish chegirma ustiga qo‘shiladi.** Panel saqlashdan oldin eng past narxni va u tannarxdan tushsa, ogohlantirishni ko‘rsatadi.
5. **Xatodan himoya.** Narx 1 000 so‘mdan past bo‘lmaydi, chegirma 70% dan oshmaydi, narx birdan 40% dan ko‘p kamaysa yoki 60% dan ko‘p oshsa, qayta so‘raladi.
6. **Berilgan buyurtma narxi o‘zgarmaydi:** narx buyurtma qatorida saqlanadi.
7. **Rang.** Chegirmadagi narx va foiz belgisi qizil (`--sale`). Oq-qora ko‘rinishda bu yagona istisno, shuning uchun darhol ko‘zga tashlanadi.
