# فاكتف — نسخة العوام (Netlify)

موقع ثابت + دالة واحدة تحفظ النتائج والفيديوهات على Netlify Blobs.

- `public/` — الصفحة والتحليل (يشتغل على جهاز الشخص). `admin.html` صفحة محمية لعرض/تنزيل الفيديوهات.
- `netlify/functions/api.mjs` — المسارات: `/api/start`, `/api/set`, `/api/chunk` (رفع الفيديو مقطّع), `/api/delete`, و`/api/admin*` (محمي برمز).
- التخزين: Netlify Blobs — `ft_people`, `ft_sets`, `ft_videos` (الفيديو مخزّن مقاطع عشان يتجاوز حد حجم الطلب في Netlify).

## النشر
الموقع: https://factive-form-check.netlify.app

- رمز صفحة الإدارة محفوظ في Netlify فقط: Project configuration ← Environment variables ← `ADMIN_TOKEN`. لا يُكتب في الكود أبدًا، لأن هذا المستودع عام.
- بعد ربط المستودع في Netlify (Base directory: `web`)، كل تعديل يُرفع على فرع الإنتاج يُنشر وحده.
- النصوص في `public/try.js` و`public/advice.js` و`public/hud.js`، والألوان والشكل في `public/try.css` و`public/base.css`، والتمارين في `public/library.js`.
- العدّ في `public/count.js`: لا يُعدَّل قبل اختباره على فيديوهات معدودة.
