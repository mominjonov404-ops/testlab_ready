# Xavfsizlik auditi — TestLab

## Bajarilgan ishlar

- Ommaviy repository uchun `.gitignore` va faqat namunaviy qiymatli `.env.example` qo‘shildi. Tekshirilgan manba va Git tarixida `service_role`, Supabase secret kalit yoki parol topilmadi. Brauzerdagi publishable/anon kalit ommaviy hisoblanadi; u RLS o‘rnini bosmaydi.
- Admin huquqi frontend’dan tayinlanmaydi. `testlab_private.is_admin()` tasdiqlangan admin email’ni `auth.users` ichida server tomonda tekshiradi. Funksiya `SECURITY DEFINER` va bo‘sh `search_path` bilan sozlangan.
- TestLab jadvallarida RLS yoqilgan. O‘qituvchi faqat o‘z testlariga tegishli ma’lumotlarni ko‘rishi/yangilashi uchun policy’lar mavjud. `tl_answer_keys` public endpoint orqali o‘qilmaydi.
- `get_public_test` oqimi Edge Function’da test va savol variantlarini beradi, answer-key’larni emas. Baholash `tl_submit_attempt` ichida serverda amalga oshadi. Yangi migration ommaviy RPC natijasidan score/percentage’ni olib tashladi.
- Uruinish limiti `tl_tests.max_attempts` bilan saqlanadi va DB funksiyasida, test qatorini lock qilib, ism-familiya bo‘yicha tekshiriladi. Parallel takror yuborishlarning race condition’i shu qator lock’i bilan kamaytiriladi.
- Private `receipts` bucket 5 MiB limit va JPEG/PNG/PDF MIME ruxsati bilan yaratildi. Yuklash foydalanuvchining UUID papkasiga cheklangan; admin faqat imzolangan, muddatli URL orqali ko‘rishi mumkin.
- To‘lov yuborishda DB trigger foydalanuvchi identifikatori, `pending` holati, amaldagi tarif narxi va chek fayli papkasini tekshiradi. Admin tasdiqlashi obunani yangilaydi va audit yozuvini yaratadi.
- Chiqishdagi HTML matnlarining katta qismi `escapeHtml` bilan qochiriladi; Supabase JS client parametrlangan so‘rov/API ishlatadi.

## Qolayotgan cheklov va xatarlar

1. **Urinish limiti kuchli identifikatsiya emas.** Server ism-familiyaning normallashtirilgan matnini taqqoslaydi; o‘quvchi boshqa ism kiritib limitni chetlab o‘tishi mumkin. Kuchliroq cheklov uchun o‘quvchi akkaunti, ro‘yxat, o‘qituvchi bergan bir martalik kod yoki boshqa ishonchli shaxs identifikatori kerak.
2. **Test taymeri mijoz tomonda.** `started_at` public test boshlanishida serverda yaratilmaydi; foydalanuvchi brauzer taymerini to‘xtatishi mumkin. Production’da server-side start-session va submit-time tekshiruvi qo‘shilsin.
3. **Admin vositalari to‘liq emas.** Foydalanuvchini bloklash, test moderatsiyasi va to‘liq analitika boshqaruvi UI’da yo‘q.
4. **Supabase Security Advisor natijalari loyiha miqyosida.** Boshqa ilovalar va sxemalarda ko‘plab `SECURITY DEFINER` hamda anonymous-access ogohlantirishlari bor. Ularning barchasi TestLab’ga taalluqli emas va ushbu ishda o‘zgartirilmadi. Advisor’dagi 34 anonymous va 56 authenticated function ogohlantirishlarini sxema yoki loyiha egasi alohida tekshirishi lozim.
5. **Auth va public ishga tushirish sozlamalari.** Dashboard’da email confirmation o‘chiq, `Site URL` `https://selloplace.onrender.com` bo‘lib qolgan, CAPTCHA va leaked-password protection o‘chiq ekani ko‘rildi. TestLab GitHub Pages URL’i (`https://mominjonov404-ops.github.io/testlab_ready/`) Auth Redirect URLs ro‘yxatiga qo‘shildi. Bu sozlamalarning ayrimlari butun Supabase loyihasiga ta’sir qilishi mumkin; boshqa ilovalar bilan ta’siri aniqlanmaguncha `Site URL`, email confirmation, CAPTCHA, leaked-password protection va SMTP o‘zgartirilmadi. GitHub Pages manbasi Actions qilib sozlangan, lekin deploy workflow ishga tushirilmagan va sayt publish qilinmagan.
6. **13 ta oqimning integratsion xavfsizlik testi yo‘q.** Xususan, ikki o‘qituvchi bilan IDOR/RLS sinovi, admin bo‘lmagan JWT bilan RPC manfiy testi, chekni begona akkauntdan o‘qish testi va to‘lovdan keyingi obuna tekshiruvi bajarilmagan. Bular `TEST_REPORT.md` da NOT TESTED sifatida ko‘rsatilgan.

## To‘lov xavfsizligi

Qo‘lda bank o‘tkazmasida chek tasdiqlanishidan oldin bank hisobi bilan solishtirish shart. Yuklangan rasm/PDF to‘langan mablag‘ni isbotlamaydi. Ilova Payme/Click yoki kartadan avtomatik pul olmaydi.

## Hodisa yuz bersa

Agar maxfiy kalit public joyga chiqib qolsa, avval Supabase Dashboard’da uni almashtiring/revoke qiling, so‘ng repository va Git tarixini tozalang. `service_role` kalitni browser bundle yoki statik hostning ommaviy environment qiymatiga hech qachon qo‘ymang.
