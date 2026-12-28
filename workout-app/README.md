# Factive workout app: prototype with instant feedback

Static files, no build. `advice.js` holds the reply rules and decides which sets reach the coach.
Accounts, sending to a real coach and storage on a server are not built: everything stays in one browser.

To analyse real videos, put the tracking files in `mp/` beside `index.html`: from the npm package `@mediapipe/tasks-vision@0.10.14`
take `vision_bundle.mjs` (saved as `vision_bundle.js`), `wasm/vision_wasm_internal.js` and `wasm/vision_wasm_internal.wasm`; and the
MediaPipe "pose landmarker full" model saved as `pose_full.task`.
