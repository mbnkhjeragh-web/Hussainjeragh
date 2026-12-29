# فاكتف: نسخة العوام

صفحة مستقلة، بدون تسجيل: الفيديو، ثم التمرين (234 تمرين من قاعدة بيانات فاكتف)، ثم النتيجة. الفيديو ينحفظ تلقائيًا مع فريق فاكتف، ويقدر الشخص يحذفه.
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

Only if you already ran an earlier `schema.sql`, which had names and phone numbers, run this once before you deploy:

```sh
npx wrangler d1 execute factive-try --remote --command "ALTER TABLE people DROP COLUMN name; ALTER TABLE people DROP COLUMN phone;"
```

Webinar link: add `?from=webinar`; it is saved in `people.source`.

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
(for example `ig`) is saved as the source.

## Where the data is

- **D1 `factive-try`**: `people` (one row for each phone or computer that got a result: a random number and the source; no names or phone numbers) and `sets` (exercise id and name from the Factive database, our count, the person's count, seconds per rep).
- **R2 `factive-try-videos`**: the video of every analysed set, named `person/set`. The person is told up front and can delete it.

There is no public way to read any of it; use the Cloudflare dashboard and keep access to the few who need it.
"Delete my data" on the video page removes the person's rows and videos.

Sets we counted wrong and have a video for, which is what improves the counting. `actual` is empty unless the person corrected
the count (nobody is asked), so also look at some of the others:

```sql
SELECT name, tool, counted, actual, video FROM sets WHERE video IS NOT NULL AND actual <> counted;
```

The analysis does not learn by itself: these clips are used to adjust `public/count.js` and re-test it.

## Local run

```sh
npx wrangler d1 execute factive-try --local --file schema.sql
npx wrangler dev
```

## Exercises

`public/library.js` is a copy of the Factive database. When the database changes, update it there: `tool` is the movement
in `exercises.js` (or `library.js`) that the analysis follows, `null` when a video cannot show it.

### Pictures

Every exercise shows a picture of its kind of equipment: `public/photos/<gear>.webp` (320x320), where `gear` is the value in
`library.js`. They are generated pictures of generic machines, not photos of a brand's own model. To show a photo of your own
machine, put a square picture in `public/photos/` and add its name to the exercise in `library.js`: `"photo":"panatta-row.jpg"`.
Exercises on the same machine can share one photo. If a picture does not load, the drawing in `gear.js` is shown.

## Counting

`count.js` counts the repetitions. It reads the movement in many ways at once (joint angles on the screen, joint angles in 3D,
distances, body height; left, right and both), lets every reading vote for a number, and trusts each reading as much as it
deserved on labelled sets of the same exercise. The share of the votes is the confidence: when it is low, the page asks the
person for the number instead of stating one. `analysis.js` then times each repetition and judges closeness to failure.
`count.js` must be loaded before `analysis.js`.
