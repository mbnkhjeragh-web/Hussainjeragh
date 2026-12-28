/* Reads a video frame by frame and tracks the body in it, on the phone itself. Same code as the exercise analysis tool. */
(function () {
  'use strict';
  var BASE = new URL('mp', location.href.split('#')[0]).href, state = { tsBase: 0, vision: null, cancel: false }, ready = null;
  function once(el, ev, ms) {
    return new Promise(function (res) {
      var done = false, t = setTimeout(fin, ms || 4000);
      function fin() { if (done) return; done = true; clearTimeout(t); el.removeEventListener(ev, fin); res(); }
      el.addEventListener(ev, fin);
    });
  }

  async function createLandmarker() {
    if (!state.vision) {
      var mod = await import(BASE + '/vision_bundle.js');
      state.vision = { mod: mod, fileset: await mod.FilesetResolver.forVisionTasks(BASE) };
    }
    var V = state.vision, lastErr;
    for (var d of ['GPU', 'CPU']) {
      try {
        var lm = await V.mod.PoseLandmarker.createFromOptions(V.fileset, {
          baseOptions: { modelAssetPath: BASE + '/pose_full.task', delegate: d }, runningMode: 'VIDEO', numPoses: 1,
          minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5
        });
        state.delegate = d; return lm;
      } catch (e) { lastErr = e; }
    }
    throw lastErr;
  }

  // The video's own frame rate, measured from a short muted playback. Sampling at that rate reads each frame once.
  async function detectFps(v) {
    if (!v.requestVideoFrameCallback) return 30;
    var times = [];
    try {
      await new Promise(function (res) {
        var stop = setTimeout(res, 2500);
        function cb(now, meta) { times.push(meta.mediaTime); if (times.length >= 16) { clearTimeout(stop); res(); } else v.requestVideoFrameCallback(cb); }
        v.requestVideoFrameCallback(cb); v.play().catch(res);
      });
    } catch (e) { }
    v.pause();
    var d = []; for (var i = 1; i < times.length; i++) if (times[i] > times[i - 1]) d.push(times[i] - times[i - 1]);
    if (d.length < 5) return 30;
    d.sort(function (a, b) { return a - b; });
    var fps = 1 / d[Math.floor(d.length / 2)];
    var common = [24, 25, 30, 50, 60]; for (var k = 0; k < common.length; k++) if (Math.abs(fps - common[k]) < 1.2) fps = common[k];
    return Math.max(15, Math.min(60, fps));
  }

  function toLm(out, W, Hh) {
    var raw = out.landmarks && out.landmarks[0]; if (!raw) return null;
    var lm = new Array(33); for (var k = 0; k < 33; k++) lm[k] = { x: raw[k].x * W, y: raw[k].y * Hh, v: raw[k].visibility === undefined ? 1 : raw[k].visibility };
    return lm;
  }

  /* Fast reading: the video plays muted and every frame the browser presents is tracked. The playback speed follows
     the tracking speed so that frames are not skipped. Resolves to null when the browser does not deliver frames
     (old browser, hidden tab); the caller then falls back to frame-by-frame seeking. */
  function trackByPlayback(v, landmarker, fps, W, Hh, show) {
    return new Promise(function (resolve) {
      if (!v.requestVideoFrameCallback) return resolve(null);
      var samples = [], lastT = -1, ema = 50, done = false, dog = null, n = 0;
      function rate() { return Math.max(0.1, Math.min(1, 0.5 / (fps * ema / 1000))); }
      function finish(ok) { if (done) return; done = true; clearTimeout(dog); v.pause(); v.removeEventListener('ended', onEnd); resolve(ok ? samples : null); }
      function onEnd() { finish(true); }
      function arm() { clearTimeout(dog); dog = setTimeout(function () { finish(v.ended || v.currentTime >= v.duration - 0.3); }, 3000); }
      function cb(now, meta) {
        if (done) return;
        if (state.cancel) return finish(false);
        var t = meta.mediaTime;
        if (t > lastT + 1e-4) {
          var a = performance.now(), out = landmarker.detectForVideo(v, state.tsBase + Math.round(t * 1000));
          ema = ema * 0.9 + (performance.now() - a) * 0.1; lastT = t; samples.push({ t: t, lm: toLm(out, W, Hh) }); n++;
          if (n % 8 === 0) { v.playbackRate = rate(); show(samples[samples.length - 1].lm, t / v.duration, n); }
        }
        arm(); v.requestVideoFrameCallback(cb);
      }
      v.addEventListener('ended', onEnd);
      v.playbackRate = rate(); arm();
      v.requestVideoFrameCallback(cb); v.play().catch(function () { finish(false); });
    });
  }
  // Puts the tracked frames on an even time grid (the maths expects a fixed step).
  function resample(samples, fps, duration) {
    var dt = 1 / fps, total = Math.max(1, Math.floor(duration * fps)), out = [], j = 0;
    for (var i = 0; i < total; i++) {
      var t = (i + 0.5) * dt, lm = null;
      while (j + 1 < samples.length && samples[j + 1].t <= t) j++;
      var a = samples[j], b = samples[j + 1] || null;
      if (a && a.t > t) { b = a; a = null; }
      if (a && b && a.lm && b.lm && b.t - a.t <= 4 * dt) {
        var u = (t - a.t) / (b.t - a.t); lm = new Array(33);
        for (var k = 0; k < 33; k++) lm[k] = { x: a.lm[k].x + (b.lm[k].x - a.lm[k].x) * u, y: a.lm[k].y + (b.lm[k].y - a.lm[k].y) * u, v: Math.min(a.lm[k].v, b.lm[k].v) };
      } else if (a && a.lm && Math.abs(t - a.t) <= dt) lm = a.lm;
      else if (b && b.lm && Math.abs(b.t - t) <= dt) lm = b.lm;
      out.push({ t: t, lm: lm });
    }
    return out;
  }
  async function trackBySeek(v, landmarker, fps, W, Hh, show) {
    var dt = 1 / fps, total = Math.max(1, Math.floor(v.duration * fps)), frames = [];
    for (var i = 0; i < total; i++) {
      if (state.cancel) return null;
      var t = Math.min(v.duration - 0.001, (i + 0.5) * dt);
      v.currentTime = t; await once(v, 'seeked', 3000);
      var lm = toLm(landmarker.detectForVideo(v, state.tsBase + Math.round(t * 1000)), W, Hh);
      frames.push({ t: t, lm: lm });
      if (i % 3 === 0) { show(lm, (i + 1) / total, i + 1); await new Promise(function (r) { setTimeout(r, 0); }); }
    }
    return frames;
  }

  function warm() { if (!ready) { ready = createLandmarker(); ready.catch(function () { ready = null; }); } return ready; }
  // url -> { frames, meta }, or null when cancelled. show(fraction) reports progress.
  async function track(url, show) {
    state.cancel = false; var lm = await warm(), v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'auto'; v.style.cssText = 'position:fixed;left:0;bottom:0;width:2px;height:2px;opacity:.01;pointer-events:none';
    document.body.appendChild(v); v.src = url;
    try {
      await once(v, 'loadeddata', 15000);
      if (!v.videoWidth || !isFinite(v.duration)) throw new Error('video');
      var W = v.videoWidth, H = v.videoHeight, fps = await detectFps(v), need = Math.max(1, Math.floor(v.duration * fps)), frames = null, on = function (l, x) { show(x); };
      v.currentTime = 0; await once(v, 'seeked', 3000);
      var got = await trackByPlayback(v, lm, fps, W, H, on); state.tsBase += Math.round(v.duration * 1000) + 1000;
      if (got && got.length >= 0.7 * need) frames = resample(got, fps, v.duration);
      else if (!state.cancel) { frames = await trackBySeek(v, lm, fps, W, H, on); state.tsBase += Math.round(v.duration * 1000) + 1000; }
      return state.cancel || !frames ? null : { frames: frames, meta: { dt: 1 / fps, width: W, height: H } };
    } finally { v.pause(); v.removeAttribute('src'); v.load(); v.remove(); }
  }
  window.Track = { warm: warm, run: track, cancel: function () { state.cancel = true; } };
})();
