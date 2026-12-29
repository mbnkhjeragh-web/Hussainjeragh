# فاكتف: نسخة العوام

صفحة مستقلة: الاسم ورقم الواتساب، ثم الفيديو، ثم النتيجة، ثم «العدّ صحيح؟»، ثم موافقة اختيارية على حفظ الفيديو.
التحليل يصير على هاتف الشخص. كل ملفات أداة التتبّع موجودة في `public/mp`، فما تعتمد على موقع خارجي (الخط فقط من Google Fonts).

## Deploy (Samer)

It is a separate Cloudflare Worker, `factive-try`; it does not touch the existing `form-check` one. Needs Node 22+.

```sh
cd try
npx wrangler login
npx wrangler d1 create factive-try                 # copy the database_id it prints into wrangler.toml
npx wrangler d1 execute factive-try --remote --file schema.sql
npx wrangler r2 bucket create factive-try-videos   # R2 must be enabled on the account first
npx wrangler deploy
```

Webinar link: add `?from=webinar`; it is saved with each sign-up in `people.source`.

## Where the data is

- **D1 `factive-try`**: `people` (name, phone, source) and `sets` (exercise, our count, the person's count, seconds per rep).
- **R2 `factive-try-videos`**: only the videos people agreed to give, named `person/set`.

There is no public way to read any of it; use the Cloudflare dashboard and keep access to the few who need it.
"Delete my data" on the exercise page removes the person's rows and videos.

Sets we counted wrong and have a video for, which is what improves the counting:

```sql
SELECT exercise, counted, actual, video FROM sets WHERE video IS NOT NULL AND actual <> counted;
```

The analysis does not learn by itself: these clips are used to adjust `public/analysis.js` and re-test it.

## Local run

```sh
npx wrangler d1 execute factive-try --local --file schema.sql
npx wrangler dev
```
