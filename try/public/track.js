/* Reads a video and tracks the body in it, on the phone itself.
   It must never hang: one video at a time, every wait has a limit, and after any failure the tracker is built again.
   Errors carry a message the page understands: 'video' (cannot be opened), 'long', 'load' (tracker did not load), 'stuck'. */
(function () {
  'use strict';
  var BASE = new URL('mp', location.href.split('#')[0]).href;
  var MAX_SEC = 120, LOAD_MS = 90000, STALL_MS = 25000, SAMPLE = 24;   // tracked pictures per second of video that we aim for. Fewer is faster but changes the count (13 a second did in 27 of 147 real clips)
  var ready = null, tsBase = 0, current = null, queue = Promise.resolve(), cpuOnly = false, loaded = 0;   // loaded: how much of the tracker is here, 0 to 1

  function limit(p, ms, msg) {
    return new Promise(function (res, rej) { var t = setTimeout(function () { rej(new Error(msg)); }, ms); p.then(function (x) { clearTimeout(t); res(x); }, function (e) { clearTimeout(t); rej(e); }); });
  }
  function once(el, ev, ms) {
    return new Promise(function (res) {
      var t = setTimeout(function () { fin(false); }, ms), on = function () { fin(true); };
      function fin(ok) { clearTimeout(t); el.removeEventListener(ev, on); res(ok); }
      el.addEventListener(ev, on);
    });
  }

  // ---------- the tracker ----------
  // The model file, counting how much has arrived.
  async function bytes(r) {
    if (!r.body || !r.body.getReader) return new Uint8Array(await r.arrayBuffer());
    var total = +r.headers.get('content-length') || 9398198, parts = [], n = 0, rd = r.body.getReader();
    for (;;) { var x = await rd.read(); if (x.done) break; parts.push(x.value); n += x.value.length; loaded = 0.7 * Math.min(1, n / total); }
    var out = new Uint8Array(n), at = 0; parts.forEach(function (p) { out.set(p, at); at += p.length; }); return out;
  }
  async function build() {
    var mod = await import(BASE + '/vision_bundle.js'), files = await mod.FilesetResolver.forVisionTasks(BASE);
    var r = await fetch(BASE + '/pose_full.task'); if (!r.ok) throw new Error('model ' + r.status);
    var model = await bytes(r), last;
    for (var d of cpuOnly ? ['CPU'] : ['GPU', 'CPU']) {
      try {
        var lm = await limit(mod.PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetBuffer: model.slice(), delegate: d }, runningMode: 'VIDEO', numPoses: 1,
          minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5 }), 30000, 'delegate ' + d);
        return { lm: lm, kind: d };
      } catch (e) { last = e; }
    }
    throw last;
  }
  function warm() {
    if (!ready) {
      var p = ready = limit(build(), LOAD_MS, 'slow').then(function (x) { loaded = 1; return x; }, function (e) { if (ready === p) ready = null; loaded = 0; console.error(e); throw new Error('load'); });
    }
    return ready;
  }
  function reset() { var old = ready; ready = null; if (old) old.then(function (t) { try { t.lm.close(); } catch (e) { } }, function () { }); }

  // ---------- one video ----------
  function toLm(out, W, H) {
    var raw = out.landmarks && out.landmarks[0]; if (!raw) return null;
    var deep = out.worldLandmarks && out.worldLandmarks[0];   // the same joints in metres, with depth: the count does not depend on the camera angle
    return raw.map(function (p, i) { var o = { x: p.x * W, y: p.y * H, v: p.visibility === undefined ? 1 : p.visibility }, d = deep && deep[i]; if (d) o.w = [d.x, d.y, d.z]; return o; });
  }
  // The video's own frame rate, from a short muted playback; 30 is enough for the maths, so faster video is read at 30.
  async function detectFps(v) {
    if (!v.requestVideoFrameCallback) return 30;
    var times = [];
    await new Promise(function (res) {
      var stop = setTimeout(res, 1500);
      function cb(now, m) { times.push(m.mediaTime); if (times.length >= 14) { clearTimeout(stop); res(); } else v.requestVideoFrameCallback(cb); }
      v.requestVideoFrameCallback(cb); v.play().catch(res);
    });
    v.pause();
    var d = []; for (var i = 1; i < times.length; i++) if (times[i] > times[i - 1]) d.push(times[i] - times[i - 1]);
    if (d.length < 5) return 30;
    d.sort(function (a, b) { return a - b; }); var fps = 1 / d[Math.floor(d.length / 2)];
    [24, 25, 30, 50, 60].forEach(function (c) { if (Math.abs(fps - c) < 1.2) fps = c; });
    return Math.max(24, Math.min(30, fps));
  }

  // Tracks the pictures as the muted video plays; the playback slows down to what the phone can follow.
  function byPlaying(v, job, detect) {
    return new Promise(function (resolve, reject) {
      if (!v.requestVideoFrameCallback || document.hidden) return resolve(null);
      var out = [], last = -1, ema = 50, over = false, dog = null, n = 0;
      function rate() { return Math.max(0.1, Math.min(1, 0.8 / (SAMPLE * ema / 1000))); }
      function end(x, err) { if (over) return; over = true; clearTimeout(dog); document.removeEventListener('visibilitychange', hide); v.removeEventListener('ended', done); v.pause(); err ? reject(err) : resolve(x); }
      function done() { end(out); }
      function hide() { if (document.hidden) end(null); }       // the browser stops delivering pictures: read them one by one instead
      function arm() { clearTimeout(dog); dog = setTimeout(function () { end(v.ended || v.currentTime >= v.duration - 0.3 ? out : null); }, 3000); }
      function cb(now, m) {
        if (over) return; if (job.cancel) return end(null);
        try {
          if (m.mediaTime > last + 1e-4) {
            var a = performance.now(), lm = detect(m.mediaTime); ema = ema * 0.9 + Math.min(1000, performance.now() - a) * 0.1; last = m.mediaTime; out.push({ t: last, lm: lm }); n++;
            if (n % 6 === 0) { v.playbackRate = rate(); job.tick(last / v.duration); }
          }
        } catch (e) { return end(null, e); }
        arm(); v.requestVideoFrameCallback(cb);
      }
      document.addEventListener('visibilitychange', hide); v.addEventListener('ended', done); v.playbackRate = rate(); arm();
      v.requestVideoFrameCallback(cb); v.play().catch(function () { end(null); });
    });
  }
  // Reads the given stretches of the video picture by picture: slower than playing, but nothing is skipped.
  async function bySeeking(v, job, detect, parts) {
    var step = 1 / 15, out = [], missed = 0, times = [];
    parts.forEach(function (p) { var n = Math.max(1, Math.round((p[1] - p[0]) / step)); for (var i = 0; i < n; i++) times.push(p[0] + (i + 0.5) * (p[1] - p[0]) / n); });
    for (var i = 0; i < times.length; i++) {
      if (job.cancel) return null;
      // A page that is not on screen is given no new pictures: every seek would show the same old one, and the still body would be
      // counted as dozens of tiny reps. Wait until the page is back.
      while (document.hidden && !job.cancel) await new Promise(function (r) { setTimeout(r, 300); });
      if (job.cancel) return null;
      var wait = once(v, 'seeked', 2500); v.currentTime = times[i];
      if (await wait) { missed = 0; out.push({ t: times[i], lm: detect(times[i]) }); } else if (++missed >= 4) throw new Error('stuck');
      if (i % 3 === 0) { job.tick((i + 1) / times.length); await new Promise(function (r) { setTimeout(r, 0); }); }
    }
    return out;
  }
  // Stretches that the playback jumped over because the phone was busy; a rep could be hidden in them.
  function gaps(s, duration) {
    var out = [], last = 0;
    s.concat({ t: duration }).forEach(function (x) { if (x.t - last > 0.2) out.push([last, x.t]); last = x.t; });
    return out;
  }
  // Puts the tracked pictures on an even time grid (the maths expects a fixed step); gaps up to 0.2 s are filled.
  function resample(s, fps, duration) {
    var dt = 1 / fps, total = Math.max(1, Math.floor(duration * fps)), out = [], j = 0;
    for (var i = 0; i < total; i++) {
      var t = (i + 0.5) * dt, lm = null; while (j + 1 < s.length && s[j + 1].t <= t) j++;
      var a = s[j], b = s[j + 1] || null; if (a && a.t > t) { b = a; a = null; }
      if (a && b && a.lm && b.lm && b.t - a.t <= 0.2) {
        var u = (t - a.t) / (b.t - a.t); lm = a.lm.map(function (p, k) { var q = b.lm[k]; var o = { x: p.x + (q.x - p.x) * u, y: p.y + (q.y - p.y) * u, v: Math.min(p.v, q.v) }; if (p.w && q.w) o.w = p.w.map(function (z, d) { return z + (q.w[d] - z) * u; }); return o; });
      } else if (a && a.lm && t - a.t <= 1.5 * dt) lm = a.lm; else if (b && b.lm && b.t - t <= 1.5 * dt) lm = b.lm;
      out.push({ t: t, lm: lm });
    }
    return out;
  }

  async function read(url, job) {
    var v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'auto'; v.style.cssText = 'position:fixed;left:0;bottom:0;width:2px;height:2px;opacity:.01;pointer-events:none';
    document.body.appendChild(v);
    try {
      var bad = once(v, 'error', 20000).then(function (e) { if (e) return 'error'; }), got = once(v, 'loadeddata', 20000).then(function (ok) { return ok ? 'ok' : 'error'; });
      v.src = url; v.load(); var state = await Promise.race([got, bad.then(function (x) { return x || got; })]);
      if (state !== 'ok' || !v.videoWidth || !isFinite(v.duration) || !(v.duration > 0)) throw new Error('video');
      if (v.duration > MAX_SEC) throw new Error('long');
      var tool = await warm(); if (job.cancel) return null; job.beat();
      // The tracker works on small pictures anyway: shrinking them first keeps 4K video from choking the phone.
      var W = v.videoWidth, H = v.videoHeight, k = Math.min(1, 1280 / Math.max(W, H)), cv = document.createElement('canvas'); cv.width = Math.round(W * k); cv.height = Math.round(H * k);
      var g = cv.getContext('2d', { alpha: false }), fps = await detectFps(v), lastTs = 0;
      function detect(t) { g.drawImage(v, 0, 0, cv.width, cv.height); lastTs = Math.max(lastTs + 1, Math.round(t * 1000)); return toLm(tool.lm.detectForVideo(cv, tsBase + lastTs), W, H); }
      function next() { tsBase += lastTs + 1000; lastTs = 0; }
      try {
        // The very first picture can take seconds while the tracker warms up: do it before the video plays, or reps are skipped.
        var back = once(v, 'seeked', 3000); v.currentTime = 0; await back; job.beat(); detect(0); detect(0); next(); job.beat();
        var s = await byPlaying(v, job, detect) || []; next();
        var holes = gaps(s, v.duration);
        if (holes.length && !job.cancel) {
          var lost = holes.reduce(function (a, p) { return a + p[1] - p[0]; }, 0);
          if (lost > 0.5 * v.duration) { s = []; holes = [[0, v.duration]]; }
          job.rest(); var more = await bySeeking(v, job, detect, holes); if (more) s = s.concat(more).sort(function (a, b) { return a.t - b.t; });
        }
      } finally { next(); }
      if (job.cancel) return null;
      if (tool.kind === 'GPU' && s.filter(function (x) { return x.lm; }).length < 0.05 * s.length) { cpuOnly = true; reset(); throw new Error('blind'); }   // some phones' graphics chips see nothing
      var frames = resample(s, fps, v.duration); if (window.FormCount && window.FormCount.own) frames = window.FormCount.own(frames, 1 / fps);   // without anyone who walked past
      return { frames: frames, meta: { dt: 1 / fps, width: W, height: H } };
    } finally { v.pause(); v.removeAttribute('src'); v.load(); v.remove(); }
  }

  // Progress: playing fills 0 to 0.9, picking up what was skipped the rest; a second try goes on from where the first one stopped.
  // One try, with a watchdog: no progress for STALL_MS while the page is visible counts as stuck.
  function attempt(url, job, show) {
    return new Promise(function (res, rej) {
      var from = job.top, to = from < 0.8 ? 0.9 : 0.98, one = { cancel: job.cancel, tick: function (x) { one.beat(); if (one.cancel || job.cancel) return; job.top = Math.max(job.top, from + (to - from) * Math.min(1, x)); show(job.top); }, rest: function () { from = job.top; to = 0.98; }, beat: function () { seen = Date.now(); on = true; } };
      var seen = 0, on = false, dog = setInterval(function () {
        if (job.cancel) one.cancel = true;
        var now = Date.now(); if (document.hidden || now - round > 3000) seen = now; round = now;      // the phone was locked or busy: start waiting again
        if (on && now - seen > STALL_MS) { one.cancel = true; clearInterval(dog); rej(new Error('stuck')); }
      }, 500), round = Date.now();
      read(url, one).then(res, rej).finally(function () { clearInterval(dog); });
    });
  }
  // url -> { frames, meta }, or null when cancelled. show(fraction) reports progress. A new video cancels the one before it.
  function run(url, show) {
    if (current) current.cancel = true;
    var job = current = { cancel: false, top: 0 };
    function known(e) { return /^(video|long|load)$/.test(e.message); }
    var mine = queue.then(function () {
      if (job.cancel) return null;
      return attempt(url, job, show).catch(function (e) {
        if (known(e)) throw e;
        reset(); if (job.cancel) return null;
        console.warn('trying again after', e); return attempt(url, job, show).catch(function (e2) { if (!known(e2)) reset(); throw e2; });
      });
    });
    queue = mine.catch(function () { });
    return mine;
  }
  window.Track = { warm: warm, run: run, loaded: function () { return loaded; }, cancel: function () { if (current) current.cancel = true; } };
})();
