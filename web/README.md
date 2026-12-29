# فاكتف — نسخة العوام (Netlify)

موقع ثابت + دالة واحدة تحفظ النتائج والفيديوهات على Netlify Blobs.

- `public/` — الصفحة والتحليل (يشتغل على جهاز الشخص). `admin.html` صفحة محمية لعرض/تنزيل الفيديوهات.
- `netlify/functions/api.mjs` — المسارات: `/api/start`, `/api/set`, `/api/chunk` (رفع الفيديو مقطّع), `/api/delete`, و`/api/admin*` (محمي برمز).
- التخزين: Netlify Blobs — `ft_people`, `ft_sets`, `ft_videos` (الفيديو مخزّن مقاطع عشان يتجاوز حد حجم الطلب في Netlify).

## النشر
رمز الإدارة في `api.mjs` (ثابت `ADMIN`) لازم يتغيّر لرمز سري قبل النشر.
النشر الحالي تم عبر أداة Netlify المربوطة. للنشر اليدوي: `netlify deploy --prod` بعد `netlify link`.
