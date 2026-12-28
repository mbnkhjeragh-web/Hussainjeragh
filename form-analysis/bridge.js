/* Lets a phone app open this page inside itself (WebView): ?ex=<exercise id> skips the choice of exercise, and the result goes
   back to the app as JSON. Nothing else is sent, and the video never leaves the phone. See README.md. */
(function () {
  'use strict';
  var q = new URLSearchParams(location.search), id = q.get('ex'), tag = q.get('ref') || null;
  if (id && window.FormExercises.byId(id)) window.FormUI.start(id);
  function send(o) {
    var s = JSON.stringify(o), w = window;
    if (w.ReactNativeWebView) w.ReactNativeWebView.postMessage(s);                                             // React Native
    else if (w.Factive && w.Factive.postMessage) w.Factive.postMessage(s);                                     // Flutter channel or Android interface named "Factive"
    else if (w.webkit && w.webkit.messageHandlers && w.webkit.messageHandlers.Factive) w.webkit.messageHandlers.Factive.postMessage(s);   // iOS
  }
  window.addEventListener('form-result', function () {
    var st = window.FormApp.state, res = st.res, m = st.hud; if (!res || !m) return; var e = window.FormHud.effort(res);
    send({ type: 'factive-form-result', ref: tag, exercise: res.ex.id, reps: m.reps.length, seconds: m.reps.map(function (r) { return r.time; }), fastReps: m.reps.filter(function (r) { return r.fast; }).length,
      failure: e.zone === null ? null : e.zone, seatLiftReps: m.seat && m.seat.known ? m.seat.reps : null, clear: res.quality.level !== 'low' && !(res.quality.hiddenFrac > 0.1), message: m.say[0] + '، ' + m.say[1] });
  });
})();
