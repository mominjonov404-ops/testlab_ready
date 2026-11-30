# TestLab — O‘zbekiston uchun onlayn test platformasi

TestLab o‘qituvchilarga test tuzish va havola ulashish, o‘quvchilarga ism-familiya bilan test topshirish, javoblarni serverda baholash va natijalarni o‘qituvchi panelida ko‘rish imkonini beruvchi mobilga mos veb-ilovadir.

## Hozirgi arxitektura

- `index.html`, `styles.css`, `app.js` — statik, build talab qilmaydigan interfeys.
- `config.js` — Supabase loyiha URL’i va ommaviy publishable/anon kalit.
- `supabase/functions/testlab-public-test/` — token orqali test va savollarni beradi; javob kalitlarini qaytarmaydi.
- `supabase/functions/testlab-submit-attempt/` — javoblarni server RPC’ga yuboradi.
- `supabase/migrations/` — mavjud TestLab sxemasiga qo‘shiladigan, ma’lumot o‘chirmaydigan migrationlar.

TestLab jadvallari `tl_` prefiksida: `tl_profiles`, `tl_plans`, `tl_subscriptions`, `tl_tests`, `tl_questions`, `tl_answer_keys`, `tl_attempts`, `tl_attempt_answers`, `tl_payment_methods`, `tl_payment_submissions`, `tl_admin_audit_logs`. Baza boshqa ilovalarning jadvallarini ham o‘z ichiga oladi; TestLab migrationlari ularga tegmaydi.

> **Muhim:** repodagi SQL mavjud TestLab sxemasini yangilovchi migrationlardir. Ular bo‘sh Supabase loyihasini noldan yaratish uchun to‘liq boshlang‘ich schema dump’i emas. Yuklangan `TestLab_README_Package/migration.sql` boshqa ustun va obyekt nomlarini ishlatadi, shuning uchun uni jonli sxemaga qayta qo‘llamang.

## Supabase sozlash

1. Supabase loyihangizda `Settings → API` bo‘limidan Project URL va publishable (yoki legacy anon/public) kalitini oling.
2. `config.js` faylidagi `SUPABASE_URL` va `SUPABASE_PUBLISHABLE_KEY` qiymatlarini o‘z loyihangizniki bilan almashtiring. Bu kalitlar brauzerda ko‘rinishi uchun mo‘ljallangan; ularni hech qachon `service_role`/secret kaliti bilan almashtirmang.
3. `supabase/migrations/` ichidagi SQL migrationlarni tartib bilan qo‘llang. Ular private `receipts` Storage bucket’ini (5 MiB; JPEG/PNG/PDF), egasining papkasiga cheklangan policy’larni, `tl_tests.max_attempts` maydonini, serverda urinish sanog‘ini, ommaviy javobdan ballni yashirishni va to‘lov summasini baza tomonida tekshirishni qo‘shadi.
4. Auth’da email tasdiqlashni yoqing va haqiqiy saytingiz URL’ini tekshiring. TestLab GitHub Pages callback manzili Redirect URLs ro‘yxatiga qo‘shilgan. `Site URL` va email tasdiqlash loyiha miqyosidagi sozlamalar: ushbu Supabase loyihasidan boshqa ilovalar ham foydalansa, ularni o‘zgartirishdan oldin ta’sirini aniqlang. Hozirgi `Site URL` o‘zgartirilmagan.
5. Edge Function’lar `SUPABASE_URL` va `SUPABASE_SERVICE_ROLE_KEY`’ni server muhitidan oladi. `service_role` kalitni frontend, GitHub, `.env.example` yoki log’larga hech qachon qo‘ymang. Server secret’larni faqat Supabase secret sozlamalarida saqlang.

`.env.example` faqat hujjat uchun namuna; `config.js` uni avtomatik o‘qimaydi. Statik frontend’ga server secret uzatilmaydi.

## GitHub Pages’ga deployga tayyorlash

Repo GitHub Pages uchun qo‘lda ishga tushiriladigan workflow bilan tayyorlangan. GitHub repo sozlamasida Pages manbasi **GitHub Actions** qilib qo‘yilgan. Workflow `main` branch’dan faqat `index.html`, `app.js`, `styles.css` va `config.js` fayllarini deploy artifact’iga joylaydi. U faqat `workflow_dispatch` bilan ishga tushadi; repo’ga commit/push qilish saytni publish qilmaydi. Saytni chiqarish uchun **Actions → Deploy to GitHub Pages → Run workflow** orqali workflow’ni ataylab ishga tushirib, `confirm_publish` qiymatini `yes` qilib yuboring. Odatiy `no` qiymatida deploy job’i bajarilmaydi.

GitHub Pages project-site manzili: `https://mominjonov404-ops.github.io/testlab_ready/`. Ushbu manzil Supabase Auth Redirect URLs ro‘yxatiga qo‘shilgan; `Site URL` esa mavjud ilovalarga ta’sir qilmasligi uchun hozircha o‘z holida qoldirilgan. Email tasdiqlash ham o‘chiq qolmoqda va loyiha bo‘yicha umumiy ta’siri aniqlanmaguncha yoqilmaydi. Ilova ro‘yxatdan o‘tish va parol tiklashdan keyin project-path’ga qaytadi. Pages manbasi tayyor, ammo workflow ishga tushirilmagan va sayt publish qilinmagan.

## Admin va rollar

Admin huquqi frontend forma yoki user metadata’dan berilmaydi. `testlab_private.is_admin()` DB funksiyasi tasdiqlangan email’ni server tomonida tekshiradi; `public.tl_is_admin()` RLS qoidalarida shu funksiyani chaqiradi. Belgilangan administrator email’i: `mominjonov404@gmail.com`. SQL funksiya `SECURITY DEFINER` bo‘lib, `search_path` bo‘sh qilib belgilangan.

`tl_profiles` jadvalida frontend o‘zgartira oladigan `role` ustuni yo‘q. Yangi foydalanuvchi Auth orqali ro‘yxatdan o‘tib, email’ini tasdiqlaydi.

## Test yaratish va topshirish

- O‘qituvchi ro‘yxatdan o‘tadi, test va variantli savollar yaratadi, to‘g‘ri javobni belgilaydi, testni faollashtiradi va ommaviy havolani nusxalaydi.
- O‘quvchi ism va familiyani alohida kiritadi. Savollar va variantlar public Edge Function orqali keladi.
- Javob kalitlari public endpoint orqali berilmaydi. Baholash `tl_submit_attempt` PostgreSQL funksiyasida bajariladi; natija `tl_attempts` va `tl_attempt_answers` ga saqlanadi. Public javobda ball va foiz qaytarilmaydi; natijalarni o‘qituvchi ko‘radi.
- Har testda har bir ism uchun urinish soni 1–20 oralig‘ida belgilanadi va DB’da tekshiriladi. Bu kuchli shaxs tasdig‘i emas: o‘quvchi boshqa ism yozishi mumkin. Qat’iy limit uchun o‘quvchi akkaunti yoki o‘qituvchi bergan kod kerak.
- Taymer hozir brauzerda ishlaydi; test boshlangan vaqt serverda qayd etilmaydi. Shu sababli taymerni chetlab o‘tish mumkin. Ishga tushirishdan oldin server-side start-session mexanizmini qo‘shing.

## To‘lovlar va chek

To‘lovlar qo‘lda bank o‘tkazmasi va admin tekshiruvi bilan amalga oshadi; bu avtomatik karta protsessori emas. Cheklar private `receipts` bucket’da foydalanuvchi UUID papkasida saqlanadi. Yuklashda fayl turi va 5 MiB hajm limiti tekshiriladi. Storage policy egani o‘z papkasiga cheklaydi; admin signed URL bilan chekni vaqtincha ochadi. DB trigger tarifning amaldagi narxini va chek yo‘lini qayta tekshiradi. Admin tasdig‘i obunani yangilab, audit log yozadi.

## Admin panelda hozir mavjud imkoniyatlar

- Foydalanuvchi, test, kutilayotgan to‘lov va tariflar sonini ko‘rsatuvchi dashboard.
- To‘lovni tasdiqlash/rad etish, sabab kiritish va chekni vaqtinchalik signed URL bilan ko‘rish.
- To‘lov kartalarini boshqarish.
- Tarif narxi va amal qilish muddatini o‘zgartirish.
- Ro‘yxatdan o‘tgan o‘qituvchilar ro‘yxati.

Dastlabki talablar to‘liq bajarilmagan: foydalanuvchini bloklash, test moderatsiyasi, tarif limitlarini to‘liq boshqarish va kengaytirilgan tahlil UI’da mavjud emas. Shu sababli admin panelni to‘liq tayyor deb hisoblamang.

## Xavfsizlik eslatmalari

- `service_role` faqat server tomonda saqlanadi. Repository’dagi publishable/anon kalit maxfiy kalit emas.
- TestLab jadvallarida RLS yoqilgan; o‘qituvchi o‘z testlari va urinishlarini ko‘radi. Javob kalitlari public endpoint orqali chiqmaydi.
- To‘lovni tasdiqlash `tl_admin_review_payment` RPC’da admin vakolatini tekshiradi. Storage policy’lar fayl egaligi va admin kirishini ajratadi.
- Urinish soni ismga bog‘langan, shuning uchun to‘liq anti-cheat emas. Server-side timer, bot himoyasi va API rate limiting hali qo‘shilmagan.
- Supabase Security Advisor’da boshqa ilovalarga oid ogohlantirishlar bor; ushbu TestLab o‘zgarishlari ularni tuzatmaydi.

## Hujjatlar

- Uchta qo‘shimcha SQL migration: `supabase/migrations/`.
- 13 ta qabul sinovi holati: [`TEST_REPORT.md`](TEST_REPORT.md).
- Xavfsizlik topilmalari va qolgan ishlar: [`SECURITY.md`](SECURITY.md).

Payme/Click, Telegram xabarnomalari va PDF sertifikatlar kelajak uchun kengaytirish g‘oyalari, hozirgi funksiyalar emas.
