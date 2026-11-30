# TestLab — qabul sinovlari

**Sana:** 2026-11-30

Quyidagi 13 ta uchdan-uchgacha (end-to-end) tekshiruv demo hisoblar va ishga tushirilgan saytda bajarilmadi. Deploy so‘ralmagani uchun staging frontend URL yo‘q; mavjud loyihada ham sinovchi Auth akkauntlari va test yozuvlari yo‘q. Shuning uchun “NOT TESTED” deb belgilandi. Kodning mavjudligi funksiya amalda ishlaganini isbotlamaydi.

| № | Sinov | Holat | Izoh |
|---:|---|---|---|
| 1 | O‘qituvchi ro‘yxatdan o‘tishi | NOT TESTED | Test email/ro‘yxatdan o‘tish bajarilmadi. |
| 2 | Email tasdiqlash | NOT TESTED | Auth email va Redirect URL sozlamalari dashboard’da tasdiqlanmadi. |
| 3 | Login va logout | NOT TESTED | Sinov akkaunti yo‘q. |
| 4 | O‘qituvchi test yaratib, savollarni saqlashi | NOT TESTED | Auth bilan integratsion sinov qilinmadi. |
| 5 | Maxsus test havolasi yaratilishi | NOT TESTED | Test ma’lumoti yo‘q. |
| 6 | O‘quvchi ism-familiya kiritib, test topshirishi | NOT TESTED | Ommaviy UI oqimi to‘liq bajarilmadi. |
| 7 | Natijaning serverda to‘g‘ri hisoblanishi | NOT TESTED | SQL/RPC qo‘llangan va balni public JSON’dan olib tashlaydi; lekin test ma’lumoti bilan E2E baholash sinovi qilinmadi. |
| 8 | Test urinish limiti | NOT TESTED | Server funksiyasi normalizatsiya qilingan ism bo‘yicha sanaydi; e2e takror urinish yuborilmadi. Ismni almashtirish orqali chetlab o‘tish mumkin. |
| 9 | To‘lov so‘rovi va chek yuklash | NOT TESTED | Auth sinovchisi/fayl yo‘q. Private bucket va policy’lar SQL orqali yaratilib katalogdan tekshirildi. |
| 10 | Admin chekni ko‘rib, tasdiqlashi/rad etishi | NOT TESTED | To‘lov va admin sinov akkaunti yo‘q. Admin RPC va RLS borligi ko‘rib chiqildi. |
| 11 | To‘lovdan so‘ng Pro obuna faollashishi | NOT TESTED | Transactional RPC mavjud; sinov to‘lovi bajarilmadi. |
| 12 | Admin bo‘lmagan foydalanuvchi admin amalini bajara olmasligi | NOT TESTED | Admin tekshiruvi tasdiqlangan allowlist email’iga DB’da bog‘langan; admin bo‘lmagan Auth JWT bilan RPC manfiy sinovi hali qilinmadi. |
| 13 | O‘qituvchilar bir-birining ma’lumotlariga kira olmasligi | NOT TESTED | RLS qoidalari mavjud; ikki akkaunt bilan IDOR testi bajarilmadi. |

## Haqiqatan bajarilgan texnik tekshiruvlar

- `node --check app.js` — **PASS**: JavaScript sintaksisi tekshiruvdan o‘tdi.
- `testlab-public-test` ga noto‘g‘ri UUID yuborildi — **PASS**: endpoint maxfiy ma’lumot chiqarmasdan HTTP 400 va “Test havolasi noto‘g‘ri” javobini berdi.
- Supabase migration apply natijalari — **PASS**: `receipts` private bucket va uch policy, `tl_tests.max_attempts`, urinish RPC’si va to‘lov triggeri qo‘llandi.
- DB catalog read-only verification — **PASS**: bucket private, 5 MiB, MIME allowlist; owner upload/select va admin select policy’lari mavjud; `tl_submit_attempt` `SECURITY INVOKER`, `search_path` bo‘sh; admin allowlist funksiyasini `authenticated` bajarishi mumkin.
- Public score response kodi — **PASS**: migration funksiyaning JSON natijasidan score/percentage’ni olib tashlaydi.
- To‘liq login, upload, payment review, Pro faollashtirish va RLS ko‘p foydalanuvchili sinovlari — hali bajarilmagan.
