# فاكتف: نسخة العوام

صفحة مستقلة: الاسم ورقم الواتساب، ثم الفيديو، ثم التمرين (234 تمرين من قاعدة بيانات فاكتف)، ثم النتيجة، ثم «العدّ صحيح؟»، ثم موافقة اختيارية على حفظ الفيديو.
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

## Put it inside men.factive.app/factive-waitlist

That page is a React app. After deploying, add this component and place `<TrainingCheck />` between the
ذكر / أنثى choice and the footer. Use the address `wrangler deploy` printed. The tool is Arabic only, so show it
only when the page is in Arabic.

```jsx
import { useEffect, useRef } from "react";

export function TrainingCheck() {
  const box = useRef(null);
  useEffect(() => {
    const s = document.createElement("script");
    s.src = "https://factive-try.YOUR-SUBDOMAIN.workers.dev/embed.js";
    s.async = true;
    box.current.appendChild(s);
    const el = box.current;
    return () => { el.innerHTML = ""; };
  }, []);
  return <div ref={box} style={{ margin: "24px 0" }} />;
}
```

On a plain HTML page the same thing is one line where the tool should appear:

```html
<script src="https://factive-try.YOUR-SUBDOMAIN.workers.dev/embed.js"></script>
```

It is up to 492 px wide, grows with its content and takes the site's light look. The page's `utm_source`
(for example `ig`) is saved as the sign-up's source.

## Where the data is

- **D1 `factive-try`**: `people` (name, phone, source) and `sets` (exercise id and name from the Factive database, our count, the person's count, seconds per rep).
- **R2 `factive-try-videos`**: only the videos people agreed to give, named `person/set`.

There is no public way to read any of it; use the Cloudflare dashboard and keep access to the few who need it.
"Delete my data" on the video page removes the person's rows and videos.

Sets we counted wrong and have a video for, which is what improves the counting:

```sql
SELECT name, tool, counted, actual, video FROM sets WHERE video IS NOT NULL AND actual IS NOT counted;
```

The analysis does not learn by itself: these clips are used to adjust `public/analysis.js` and re-test it.

## Local run

```sh
npx wrangler d1 execute factive-try --local --file schema.sql
npx wrangler dev
```

## Exercises

`public/library.js` is a copy of the Factive database. When the database changes, update it there: `tool` is the movement
in `exercises.js` (or `library.js`) that the analysis follows, `null` when a video cannot show it.

### Pictures

Each exercise shows a drawing of its equipment (`gear` in `library.js`, drawn in `gear.js`). To show a real photo instead,
put a square JPEG of about 200x200 in `public/photos/` and add its name to the exercise in `library.js`:
`"photo":"lat-pulldown.jpg"`. Exercises on the same machine can share one photo. If a photo does not load, the drawing is shown.
