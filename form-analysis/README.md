# Form analysis: opening it from the Factive app

Open the hosted page in a WebView from the exercise screen:

    https://<your-host>/form-analysis/?ex=incline_press_machine&ref=<your set id>

- `ex` is the exercise id (see `exercises.js`). Keep a table in the app from each machine to one of these ids. Without it, the trainee is asked.
- `ref` is any id of yours, returned unchanged. Do not put a name, phone or email in it.

When the result is ready, and again each time the trainee corrects the count, the page posts one JSON string:

    { "type": "factive-form-result", "ref": "123", "exercise": "incline_press_machine", "reps": 8,
      "seconds": [2.4, 2.6], "fastReps": 1, "failure": 2, "seatLiftReps": [], "clear": true, "message": "..." }

`failure` goes from 0 (far) to 3 (nearly at failure), or `null` when it is unknown.

| App built with | Receive it in |
|---|---|
| React Native | `onMessage` of `react-native-webview` |
| Flutter | a JavaScript channel named `Factive` (`webview_flutter`) |
| iOS (Swift) | a `WKScriptMessageHandler` named `Factive` |
| Android (Kotlin) | `addJavascriptInterface` named `Factive` with `postMessage(String)` |

The app must allow choosing a video: Android needs `onShowFileChooser`; iOS needs the camera and photo-library usage texts.
The page downloads the tracking library from jsdelivr and the model from Google on first use. The video is analysed on the phone.
Limits are coaching defaults, not a medical or scientific standard.
