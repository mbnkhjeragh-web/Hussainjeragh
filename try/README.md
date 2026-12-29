# فاكتف: نسخة العوام

صفحة مستقلة، بدون تسجيل: الفيديو، ثم التمرين (234 تمرين من قاعدة بيانات فاكتف)، ثم النتيجة. الفيديو ينحفظ تلقائيًا مع فريق فاكتف، ويقدر الشخص يحذفه.
التحليل يصير على هاتف الشخص. كل ملفات أداة التتبّع موجودة في `public/mp`، فما تعتمد على موقع خارجي (الخط فقط من Google Fonts).

## Deploy

One Cloudflare Worker, `factive-form-check`, with the same pages and the same `/api` addresses as the Netlify version in `web/`.
Needs Node 22+.

```sh
cd try
npx wrangler login
npx wrangler d1 create factive-form-check                 # copy the database_id it prints into wrangler.toml
npx wrangler d1 execute factive-form-check --remote --file schema.sql
npx wrangler r2 bucket create factive-form-check-videos   # R2 must be enabled on the account first
npx wrangler deploy
npx wrangler secret put ADMIN_TOKEN                       # password of /admin.html, 16 characters or more; never write it in a file here
```

The database and the address `factive-form-check.factive.workers.dev` exist already; on that account only `npx wrangler deploy` is needed
after a change. `publish.mjs` does the same from a Claude cloud session, where the page upload of `wrangler deploy` is refused.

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
    s.src = "https://factive-form-check.YOUR-SUBDOMAIN.workers.dev/embed.js";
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
<script src="https://factive-form-check.YOUR-SUBDOMAIN.workers.dev/embed.js"></script>
```

It is up to 492 px wide, grows with its content and takes the site's light look. The page's `utm_source`
(for example `ig`) is saved as the source.

## Where the data is

- **D1 `factive-form-check`**: `people` (one row for each phone or computer that got a result: a random number and the source; no names or phone numbers) and `sets` (exercise id and name from the Factive database, our count, the person's count, seconds per rep, number of video pieces).
- **R2 `factive-form-check-videos`**: the video of every analysed set in pieces of 3 MB, named `person/set/0000`, `0001`, ... The person is told up front and can delete it. `chunks` in `sets` is above 0 only when all the pieces arrived.

`/admin.html` lists the results and downloads the videos; it asks for `ADMIN_TOKEN`. Give that password only to the few who need it.
"Delete my data" on the video page removes the person's rows and videos. Nothing is deleted by itself after a time.

Sets we counted wrong and have a video for, which is what improves the counting. `actual` is empty unless the person corrected
the count (nobody is asked), so also look at some of the others:

```sql
SELECT id, name, tool, counted, actual FROM sets WHERE chunks > 0 AND actual <> counted;
```

The analysis does not learn by itself: these clips are used to adjust `public/count.js` and re-test it.

## Local run

```sh
npx wrangler d1 execute factive-form-check --local --file schema.sql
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
