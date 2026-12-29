/* Page logic: reads the video frame by frame, runs pose tracking in the browser, shows the results. */
(function () {
  'use strict';
  var FA = window.FormAnalysis, EX = window.FormExercises, $ = function (id) { return document.getElementById(id); };
  var MP_VERSION = '0.10.14';
  var LOCAL = window.FORM_ASSETS || null; // set only where the tracking files are served beside the page
  var MP_BASE = LOCAL ? LOCAL.base : 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@' + MP_VERSION;
  var MODELS = {
    heavy: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_heavy/float16/1/pose_landmarker_heavy.task',
    full: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task'
  };
  if (LOCAL && LOCAL.models) MODELS = LOCAL.models;
  var UNIT = { rom: '°', ecc: 'ث', con: 'ث', drift: '°', sway: '°' }, STEP = { rom: 5, ecc: 0.1, con: 0.1, drift: 1, sway: 1 };
  var state = { url: null, frames: null, meta: null, res: null, cancel: false, vision: null, tsBase: 0 };

  // ---------- exercises + settings ----------
  var SKEY = 'factive-form-settings-v2', saved = {};
  try { saved = JSON.parse(localStorage.getItem(SKEY) || '{}') || {}; } catch (e) { saved = {}; }
  function base() { return EX.byId($('ex').value); }
  function critName(ex, k) { return k === 'rom' ? 'المدى الحركي' : k === 'ecc' ? 'التحكم في النزول' : k === 'con' ? 'زمن الرفع (من أ إلى ب)' : k === 'drift' ? ex.driftName : 'ثبات الجذع'; }
  // The chosen exercise with the coach's saved limits applied.
  function currentEx() {
    var b = base(), ex = FA.merge(b, {}), s = saved[b.id] || {};
    b.criteria.concat('con').forEach(function (k) {
      if (s[k] && isFinite(s[k].full) && isFinite(s[k].zero) && +s[k].full !== +s[k].zero) ex.limits[k] = { full: +s[k].full, zero: +s[k].zero };
    });
    return ex;
  }
  (function fillExercises() {
    var groups = {}, order = [];
    EX.LIST.forEach(function (e) { if (!groups[e.group]) { groups[e.group] = []; order.push(e.group); } groups[e.group].push(e); });
    $('ex').innerHTML = order.map(function (g) {
      return '<optgroup label="' + g + '">' + groups[g].map(function (e) { return '<option value="' + e.id + '">' + e.name + (e.tested === 'yes' ? '' : e.tested === 'partial' ? ' · اختبار أولي' : ' · لم يُختبر') + '</option>'; }).join('') + '</optgroup>';
    }).join('');
    var last = null; try { last = localStorage.getItem('factive-form-exercise'); } catch (e) { }
    if (last && EX.byId(last)) $('ex').value = last;
  })();
  function renderExercise() {
    var ex = currentEx();
    $('exInfo').innerHTML = 'التصوير المطلوب: <b>' + EX.VIEW[ex.view] + '</b> · الزاوية المقيسة: <b>' + EX.ANGLE[ex.primary] + '</b> · ' +
      (ex.tested === 'yes' ? '<span style="color:var(--good)">مختبَر على فيديوهات مدرب حقيقية</span>' : ex.tested === 'partial' ? '<span class="warn">اختبار أولي؛ راجع النتيجة بعينك</span>' : '<span class="warn">لم يُختبر بعد على فيديو حقيقي؛ راجع النتيجة بعينك</span>');
    $('settings').innerHTML = ex.criteria.map(function (k) {
      return '<fieldset><legend>' + critName(ex, k) + ' (' + UNIT[k] + ')</legend><div class="row">' +
        '<label>الحد الكامل <input type="number" step="' + STEP[k] + '" data-k="' + k + '" data-f="full" value="' + ex.limits[k].full + '"></label>' +
        '<label>حد الصفر <input type="number" step="' + STEP[k] + '" data-k="' + k + '" data-f="zero" value="' + ex.limits[k].zero + '"></label></div></fieldset>';
    }).join('') + '<fieldset><legend>' + critName(ex, 'con') + ' (' + UNIT.con + ')</legend><div class="row"><label>أقل زمن مطلوب <input type="number" step="0.1" min="0.4" data-k="con" data-f="full" value="' + ex.limits.con.full + '"></label></div></fieldset>';
    if (window.FormExtras && window.FormApp) window.FormExtras.onExercise(ex);
    if (window.FormUI) window.FormUI.onExercise(ex);
    $('critNote').textContent = 'لهذا التمرين ' + ex.criteria.length + ' معايير، ولكل معيار ' + (100 / ex.criteria.length).toFixed(ex.criteria.length === 3 ? 1 : 0) + ' درجة.';
  }
  $('ex').addEventListener('change', function () {
    try { localStorage.setItem('factive-form-exercise', this.value); } catch (e) { }
    renderExercise(); if (state.frames) compute(true);
  });
  $('settings').addEventListener('change', function (e) {
    var k = e.target.dataset.k, fld = e.target.dataset.f, v = parseFloat(e.target.value), ex = currentEx();
    if (!k || !isFinite(v) || v === ex.limits[k][fld === 'full' ? 'zero' : 'full']) { renderExercise(); return; }
    saved[ex.id] = saved[ex.id] || {}; saved[ex.id][k] = { full: ex.limits[k].full, zero: ex.limits[k].zero }; saved[ex.id][k][fld] = v;
    try { localStorage.setItem(SKEY, JSON.stringify(saved)); } catch (err) { }
    rescore();
  });
  $('resetSettings').addEventListener('click', function () {
    delete saved[base().id]; try { localStorage.setItem(SKEY, JSON.stringify(saved)); } catch (err) { }
    renderExercise(); rescore();
  });
  renderExercise();

  // ---------- helpers ----------
  function f(v, d) { return (typeof v === 'number' && isFinite(v)) ? v.toFixed(d === undefined ? 1 : d) : '—'; }
  function colorFor(score, max) { var p = score / max; return p >= 0.8 ? '#16a34a' : p >= 0.55 ? '#d97706' : '#dc2626'; }
  function showError(msg) { $('error').textContent = msg; $('error').hidden = !msg; }
  function once(el, ev, ms) {
    return new Promise(function (res) {
      var done = false, t = setTimeout(fin, ms || 4000);
      function fin() { if (done) return; done = true; clearTimeout(t); el.removeEventListener(ev, fin); res(); }
      el.addEventListener(ev, fin);
    });
  }

  $('file').addEventListener('change', function () {
    var file = this.files[0]; $('go').disabled = !file; showError('');
    if (state.url) URL.revokeObjectURL(state.url);
    state.url = file ? URL.createObjectURL(file) : null; state.fileName = file ? file.name : '';
    if (file) warm();
  });
  // Tracking starts loading while the exercise is being chosen, so the wait after the tap is shorter.
  function warm() { var k = $('model').value; if (!state.warm || state.warmKey !== k) { state.warmKey = k; state.warm = createLandmarker(k); state.warm.catch(function () { state.warm = null; }); } return state.warm; }
  $('cancel').addEventListener('click', function () { state.cancel = true; });
  $('go').addEventListener('click', function () { run().catch(function (e) { console.error(e); fail(e); }); });

  function fail(e) {
    $('progress').hidden = true; $('go').disabled = false;
    var m = String(e && e.message || e);
    if (document.body.classList.contains('embed')) m = 'هذا الرابط للعرض فقط، ولا يحلّل الفيديو. استخدم موقع فاكتف.';
    else if (/Failed to fetch|import|NetworkError|dynamically imported/i.test(m)) m = 'تعذّر تحميل مكتبة تتبّع الحركة. تأكد من الاتصال بالإنترنت ثم أعد المحاولة. (' + m + ')';
    window.FormUI.step('video'); showError(m);
  }

  async function createLandmarker(modelKey) {
    if (!state.vision) {
      var mod = await import(MP_BASE + (LOCAL ? '/vision_bundle.js' : '/vision_bundle.mjs'));
      state.vision = { mod: mod, fileset: await mod.FilesetResolver.forVisionTasks(MP_BASE + (LOCAL ? '' : '/wasm')) };
    }
    var V = state.vision, lastErr;
    for (var d of ['GPU', 'CPU']) {
      try {
        var lm = await V.mod.PoseLandmarker.createFromOptions(V.fileset, {
          baseOptions: { modelAssetPath: MODELS[modelKey], delegate: d }, runningMode: 'VIDEO', numPoses: 1,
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

  // ---------- analysis run ----------
  function toLm(out, W, Hh) {
    var raw = out.landmarks && out.landmarks[0]; if (!raw) return null;
    var deep = out.worldLandmarks && out.worldLandmarks[0];   // in metres, with depth: the count does not depend on the camera angle
    var lm = new Array(33); for (var k = 0; k < 33; k++) { lm[k] = { x: raw[k].x * W, y: raw[k].y * Hh, v: raw[k].visibility === undefined ? 1 : raw[k].visibility }; if (deep) lm[k].w = [deep[k].x, deep[k].y, deep[k].z]; }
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

  async function run() {
    showError(''); state.cancel = false; $('go').disabled = true; $('results').hidden = true; $('progress').hidden = false; window.FormUI.step('run');
    $('progTitle').textContent = 'نجهّز التحليل…'; $('bar').removeAttribute('value'); $('progNote').textContent = 'أول مرة تأخذ دقيقة، وبعدها أسرع.';
    var landmarker = await warm(); state.warm = null;

    var v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto';
    v.style.cssText = 'position:fixed;left:0;bottom:0;width:2px;height:2px;opacity:.01;pointer-events:none'; document.body.appendChild(v); v.src = state.url;
    await once(v, 'loadeddata', 15000);
    if (!v.videoWidth || !isFinite(v.duration)) { v.remove(); landmarker.close(); throw new Error('تعذّر قراءة الفيديو. جرّب صيغة MP4.'); }
    var W = v.videoWidth, Hh = v.videoHeight, auto = $('fps').value === 'auto', fps = auto ? await detectFps(v) : +$('fps').value, fast = auto && !state.forceSeek;
    state.nativeFps = fps;
    var pc = $('procCanvas'), scale = Math.min(1, 640 / Math.max(W, Hh)); pc.width = Math.round(W * scale); pc.height = Math.round(Hh * scale);
    var pctx = pc.getContext('2d'), t0 = performance.now(), expected = Math.max(1, Math.floor(v.duration * fps));
    $('progTitle').textContent = 'نحلّل حركتك…'; $('bar').value = 0;
    function show(lm, frac, count) {
      pctx.drawImage(v, 0, 0, pc.width, pc.height);
      if (lm) drawSkeleton(pctx, lm, scale, null, true);
      $('bar').value = frac;
      var el = (performance.now() - t0) / 1000, left = frac > 0 ? Math.ceil(el / frac * (1 - frac)) : 0;
      $('progNote').textContent = 'المتبقي: ' + (left > 150 ? Math.round(left / 60) + ' دقائق' : left > 90 ? 'دقيقتان' : left > 45 ? 'دقيقة' : 'أقل من دقيقة');
    }
    var frames = null; state.method = 'seek'; state.coverage = 1;
    if (fast) {
      v.currentTime = 0; await once(v, 'seeked', 3000);
      var samples = await trackByPlayback(v, landmarker, fps, W, Hh, show);
      state.tsBase += Math.round(v.duration * 1000) + 1000;
      // Accept the fast pass only if it really saw most of the frames.
      if (samples && samples.length >= 0.7 * expected) { frames = resample(samples, fps, v.duration); state.method = 'play'; state.coverage = samples.length / expected; }
      else if (!state.cancel) { t0 = performance.now(); $('progTitle').textContent = 'نحلّل حركتك…'; }
    }
    if (!frames && !state.cancel) { frames = await trackBySeek(v, landmarker, fps, W, Hh, show); state.tsBase += Math.round(v.duration * 1000) + 1000; }
    state.elapsed = (performance.now() - t0) / 1000;
    var dur = v.duration; landmarker.close(); v.pause(); v.removeAttribute('src'); v.load(); v.remove();
    $('progress').hidden = true; $('go').disabled = false;
    if (!frames || state.cancel) { window.FormUI.step('video'); return; }
    state.frames = frames; state.meta = { dt: 1 / fps, width: W, height: Hh, duration: frames.length / fps, videoDuration: dur };
    compute(true); window.FormUI.step('result');
  }

  function compute(fresh) {
    var opts = {}, side = $('side').value, hcm = parseFloat($('heightCm').value);
    if (side !== 'auto') opts.side = side;
    if (hcm > 0) opts.heightCm = hcm;
    var keep = (!fresh && state.res) ? state.res.reps.map(function (r) { return [r.include, r.mark]; }) : null;
    state.input = { frames: state.frames, dt: state.meta.dt, width: state.meta.width, height: state.meta.height }; state.opts = opts;
    state.res = FA.analyze(state.input, currentEx(), opts);
    if (keep && keep.length === state.res.reps.length) state.res.reps.forEach(function (r, i) { r.include = keep[i][0]; r.mark = keep[i][1]; });
    render(fresh);
  }
  function rescore() {
    renderExercise();
    if (!state.res || state.res.ex.id !== base().id) return;
    var e = currentEx();
    if (state.res.quality.secondaryDropped) { e.secondary = null; e.criteria = e.criteria.filter(function (k) { return k !== 'drift'; }); }
    state.res.ex = e;
    state.res.reps.forEach(function (r) { FA.scoreRep(r, state.res.ex); });
    render(false);
  }
  $('side').addEventListener('change', function () { if (state.frames) compute(true); });
  $('heightCm').addEventListener('change', function () { if (state.frames) compute(false); });

  // ---------- rendering ----------
  function render(fresh) {
    var res = state.res, ex = res.ex; $('results').hidden = false; state.hud = window.FormHud.model(res);
    if (fresh) {
      var vid = $('video'), P = $('player'), W = state.meta.width, H = state.meta.height;
      P.style.aspectRatio = W + ' / ' + H; P.style.maxHeight = '74vh'; P.style.width = 'min(100%, calc(74vh * ' + (W / H) + '))';
      if (vid.dataset.url !== state.url) { vid.src = state.url; vid.dataset.url = state.url; }
      $('overlay').width = W; $('overlay').height = H;
    }
    if (window.FormExtras) window.FormExtras.onBefore(res, fresh);
    $('resTitle').textContent = ex.name;
    $('lbPrimary').textContent = 'زاوية ' + EX.ANGLE[ex.primary];
    $('lbSecondary').textContent = ex.secondary ? (ex.secondary === 'shoulder' ? 'تقدّم العضد عن الجذع' : 'زاوية ' + EX.ANGLE[ex.secondary]) : '—';
    $('lbVel').textContent = 'السرعة الزاوية (°/ث)';
    $('chartNote').textContent = 'منحنى زاوية ' + EX.ANGLE[ex.primary] + ' طوال المجموعة. اضغط على المنحنى أو على أي صف في الجدول للانتقال إلى العدّة.';
    $('hudTotal').textContent = res.reps.filter(function (r) { return r.include; }).length;
    renderSummary(); renderQuality(); renderFeedback(); renderTable(); drawChart(); tick(true);
    if (window.FormExtras) window.FormExtras.onRender(res, fresh);
    if (window.FormUI) window.FormUI.onRender(res, fresh);
  }

  function renderSummary() {
    var s = FA.summarize(state.res.reps, state.res.ex), el = $('summary');
    if (!s.count) { el.innerHTML = '<div style="grid-column:1/-1" class="warn">لم تُرصد عدّات مكتملة في هذا الفيديو. تأكد من اختيار التمرين الصحيح ومن زاوية التصوير.</div>'; return; }
    var c = [
      ['عدد العدّات', s.count], ['متوسط الدرجة', f(s.avg.score, 0) + ' / 100'],
      ['أفضل عدّة', '#' + s.best.n + ' (' + f(s.best.score, 0) + ')'], ['أضعف عدّة', '#' + s.worst.n + ' (' + f(s.worst.score, 0) + ')'],
      ['متوسط المدى الحركي', f(s.avg.rom, 0) + '°'], ['متوسط زمن الرفع أو الدفع', f(s.avg.con, 2) + ' ث'], ['متوسط زمن النزول أو الرجوع', f(s.avg.ecc, 2) + ' ث'],
      ['تغيّر السرعة (الأولى ← الأخيرة)', isFinite(s.speedChange) ? (s.speedChange > 0 ? '+' : '') + f(s.speedChange * 100, 0) + '%' : '—']
    ];
    el.innerHTML = c.map(function (x) { return '<div>' + x[0] + '<b' + (/ث$/.test(x[1]) ? '' : ' class="num"') + '>' + x[1] + '</b></div>'; }).join('');
  }

  function renderQuality() {
    var res = state.res, ex = res.ex, q = res.quality, items = [], names = { high: 'عالية', medium: 'متوسطة', low: 'منخفضة' };
    $('qPill').textContent = names[q.level]; $('qPill').className = 'pill q-' + q.level;
    if (ex.tested !== 'yes') items.push('<span class="warn">' + (ex.tested === 'partial' ? 'هذا التمرين اختُبر اختبارًا أوليًّا فقط.' : 'هذا التمرين لم يُختبر بعد على فيديو حقيقي.') + ' راجع عدد العدّات والزوايا بعينك قبل الاعتماد على النتيجة.</span>');
    if (q.shortFrac > 0.2) items.push('<span class="err">الطرف المتحرك يتجه نحو الكاميرا أو بعيدًا عنها في <span class="num">' + f(q.shortFrac * 100, 0) + '%</span> من لقطات العدّات، فالزوايا المقيسة غير موثوقة. أعد التصوير بالزاوية المطلوبة لهذا التمرين (' + EX.VIEW[ex.view] + ').</span>');
    else if (q.shortFrac > 0.05) items.push('<span class="warn">الطرف المتحرك يميل نحو الكاميرا في بعض اللقطات (<span class="num">' + f(q.shortFrac * 100, 0) + '%</span>)، وهذا يقلل دقة الزوايا.</span>');
    if (q.secondaryDropped) items.push('<span class="warn">معيار «' + base().driftName + '» لم يُحتسب في هذا الفيديو لأن مفاصله غير ظاهرة بوضوح، ووُزّعت الدرجة على باقي المعايير.</span>');
    items.push('الجهة المحلَّلة: ' + (res.side === 'left' ? 'اليسرى' : 'اليمنى') + ($('side').value === 'auto' ? ' (اختيار تلقائي)' : '') + '.');
    items.push('المفاصل المطلوبة لهذا التمرين ظاهرة بوضوح في <span class="num">' + f(q.validFrac * 100, 0) + '%</span> من اللقطات.' + (q.validFrac < 0.95 ? ' <span class="warn">اللقطات غير الواضحة تُستبعد، وقد تسقط معها عدّات.</span>' : ''));
    if (isFinite(q.sideRatio)) {
      if (ex.view === 'side') items.push(q.viewOk ? 'زاوية التصوير جانبية كما يجب.' : '<span class="warn">التصوير ليس جانبيًا تمامًا (نسبة عرض الكتفين ' + f(q.sideRatio, 2) + '). الزوايا المقيسة أقل دقة، ويُفضَّل إعادة التصوير من الجانب.</span>');
      else items.push(q.viewOk ? 'زاوية التصوير أمامية أو خلفية كما يجب.' : '<span class="warn">هذا التمرين يُصوَّر من الأمام أو الخلف، والتصوير الحالي مائل أو جانبي (نسبة عرض الكتفين ' + f(q.sideRatio, 2) + '). الزوايا المقيسة أقل دقة.</span>');
    }
    items.push('دقة الفيديو <span class="num">' + q.width + '×' + q.height + '</span>، والتحليل بمعدل <span class="num">' + f(q.fps, 0) + '</span> لقطة في الثانية' + (state.delegate ? ' (' + state.delegate + ')' : '') + '. ' + (state.method === 'play' ? 'القراءة السريعة التقطت <span class="num">' + f(Math.min(1, state.coverage) * 100, 0) + '%</span> من اللقطات' : 'القراءة لقطة بلقطة') + '، ومدة التحليل <span class="num">' + f(state.elapsed, 0) + '</span> ث.');
    if (Math.min(q.width, q.height) < 480) items.push('<span class="warn">دقة الفيديو منخفضة، وهذا يقلل دقة تتبّع المفاصل.</span>');
    if (res.cmPerPx) items.push('سرعة اليد بالسنتيمتر محسوبة من الطول المُدخل، وهي تقديرية.');
    items.push('القياس ثنائي الأبعاد من زاوية واحدة: الاتجاهات بين العدّات أوثق من الأرقام المطلقة.');
    $('quality').innerHTML = items.map(function (x) { return '<li>' + x + '</li>'; }).join('');
  }

  function renderFeedback() {
    var ex = state.res.ex, s = FA.summarize(state.res.reps, ex), L = ex.limits, out = [];
    state.feedback = [];
    if (!s.count) { $('feedback').innerHTML = '<li>لا توجد عدّات لتقييمها.</li>'; return; }
    var max = s.best.max;
    s.lost.forEach(function (x) {
      var k = x[0], lost = x[1]; if (lost < max * 0.08) return;
      var head = '<b>' + critName(ex, k) + '</b> (خسارة <span class="num">' + f(lost) + '</span> من <span class="num">' + f(max, max % 1 ? 1 : 0) + '</span>): ';
      if (k === 'ecc') out.push(head + 'متوسط زمن النزول أو الرجوع <span class="num">' + f(s.avg.ecc, 2) + '</span> ث. أرجِع الوزن ببطء وتحكّم، والمستهدف <span class="num">' + L.ecc.full + '</span> ث أو أكثر.');
      if (k === 'drift') out.push(head + 'التغيّر <span class="num">' + f(s.avg.drift, 0) + '°</span> في المتوسط خلال العدّة، والمستهدف أقل من <span class="num">' + L.drift.full + '°</span>. ' + ex.driftTip);
      if (k === 'sway') out.push(head + 'الجذع يتحرك <span class="num">' + f(s.avg.sway, 0) + '°</span> في المتوسط، والمستهدف أقل من <span class="num">' + L.sway.full + '°</span>. ثبّت الجسم، وخفّف الوزن إن لزم.');
      if (k === 'rom') out.push(head + 'متوسط المدى <span class="num">' + f(s.avg.rom, 0) + '°</span> (زاوية ' + EX.ANGLE[ex.primary] + ' من <span class="num">' + f(s.avg.startAng, 0) + '°</span> إلى <span class="num">' + f(s.avg.turnAng, 0) + '°</span>)، والمستهدف <span class="num">' + L.rom.full + '°</span> أو أكثر. أكمِل الحركة في طرفيها.');
    });
    if (s.half >= 2) {
      var d = s.second.score - s.first.score, parts = [], has = function (k) { return ex.criteria.indexOf(k) >= 0; };
      if (s.first.con > 0 && s.second.con / s.first.con >= 1.25) parts.push('زمن الرفع أو الدفع من <span class="num">' + f(s.first.con, 2) + '</span> إلى <span class="num">' + f(s.second.con, 2) + '</span> ث');
      if (has('drift') && s.second.drift - s.first.drift >= 4) parts.push(ex.driftName + ' من <span class="num">' + f(s.first.drift, 0) + '°</span> إلى <span class="num">' + f(s.second.drift, 0) + '°</span>');
      if (has('sway') && s.second.sway - s.first.sway >= 2) parts.push('حركة الجذع من <span class="num">' + f(s.first.sway, 0) + '°</span> إلى <span class="num">' + f(s.second.sway, 0) + '°</span>');
      if (s.first.rom - s.second.rom >= 8) parts.push('المدى من <span class="num">' + f(s.first.rom, 0) + '°</span> إلى <span class="num">' + f(s.second.rom, 0) + '°</span>');
      if (d <= -5 || parts.length) out.push('<b>أثر التعب</b>: متوسط النصف الأول <span class="num">' + f(s.first.score, 0) + '</span> والنصف الثاني <span class="num">' + f(s.second.score, 0) + '</span>' + (parts.length ? '؛ تغيّر ' + parts.join('، و') : '') + '.');
      else out.push('<b>الثبات عبر المجموعة</b>: الأداء متقارب بين النصف الأول (<span class="num">' + f(s.first.score, 0) + '</span>) والنصف الثاني (<span class="num">' + f(s.second.score, 0) + '</span>).');
    }
    if (!out.length) out.push('الأداء ضمن الحدود المستهدفة في كل المعايير.');
    state.feedback = out;
    $('feedback').innerHTML = out.map(function (x) { return '<li>' + x + '</li>'; }).join('');
  }

  function renderTable() {
    var res = state.res, ex = res.ex, cm = res.reps.some(function (r) { return r.cmSpeed; });
    var h = ['تُحتسب', '#', 'تقييم المدرب', 'الدرجة', 'زاوية ' + EX.ANGLE[ex.primary] + ' (بداية←نهاية)', 'المدى', 'الرفع/الدفع (ث)', 'توقف عند النهاية', 'النزول/الرجوع (ث)', 'توقف عند البداية'];
    if (ex.secondary) h.push(ex.driftName + ' (°)');
    h.push('حركة الجذع (°)', 'السرعة (°/ث)');
    if (cm) h.push('سرعة اليد (سم/ث)');
    h = h.concat(ex.criteria.map(function (k) { return 'درجة: ' + critName(ex, k); }), ['أكبر خسارة']);
    var rows = res.reps.map(function (r, i) {
      var c = ['<input type="checkbox" data-i="' + i + '"' + (r.include ? ' checked' : '') + '>', r.n + (r.partial ? ' <span class="warn" title="حركة جزئية">جزئية</span>' : '') + (r.unreliable ? ' <span class="err" title="الطرف يتجه نحو الكاميرا، والقياس غير موثوق">⚠</span>' : ''),
        '<select data-mark="' + i + '" class="mark"><option value="">—</option><option value="good"' + (r.mark === 'good' ? ' selected' : '') + '>صحيحة</option><option value="bad"' + (r.mark === 'bad' ? ' selected' : '') + '>خاطئة</option></select>',
        '<b style="color:' + colorFor(r.score, 100) + '">' + f(r.score, 0) + '</b>', f(r.startAng, 0) + '°→' + f(r.turnAng, 0) + '°', f(r.rom, 0) + '°',
        f(r.con, 2), f(r.peak, 2), f(r.ecc, 2), f(r.btm, 2) + (r.cut ? '*' : '')];
      if (ex.secondary) c.push(f(r.drift));
      c.push(f(r.sway), f(r.degSpeed, 0));
      if (cm) c.push(f(r.cmSpeed, 0));
      c = c.concat(ex.criteria.map(function (k) { return f(r.scores[k]); }), [r.lost.length ? critName(ex, r.lost[0][0]) + ' −' + f(r.lost[0][1]) : '—']);
      return '<tr data-i="' + i + '" class="' + (r.include ? '' : 'off') + '">' + c.map(function (x, j) { return '<td' + (j === c.length - 1 ? '' : ' class="num"') + '>' + x + '</td>'; }).join('') + '</tr>';
    });
    $('table').innerHTML = '<thead><tr>' + h.map(function (x) { return '<th>' + x + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.join('') + '</tbody>';
  }
  $('table').addEventListener('click', function (e) {
    var tr = e.target.closest('tr[data-i]'); if (!tr) return; var r = state.res.reps[+tr.dataset.i];
    if (e.target.type === 'checkbox') { r.include = e.target.checked; render(false); return; }
    if (e.target.closest('select')) return;
    $('video').currentTime = r.tStart; window.FormUI.go($('player'), 'center');
  });

  $('table').addEventListener('change', function (e) {
    if (e.target.dataset.mark === undefined) return;
    state.res.reps[+e.target.dataset.mark].mark = e.target.value;
    if (window.FormExtras) window.FormExtras.onMarks(state.res);
  });

  // ---------- chart ----------
  function drawChart() {
    var cv = $('chart'), res = state.res, S = res.series, dpr = window.devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
    cv.width = w * dpr; cv.height = h * dpr; var g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    var lo = 180, hi = 0, i; for (i = 0; i < res.n; i++) if (isFinite(S.primary[i])) { lo = Math.min(lo, S.primary[i]); hi = Math.max(hi, S.primary[i]); }
    if (hi <= lo) { lo = 0; hi = 180; }
    lo = Math.max(0, Math.floor((lo - 8) / 10) * 10); hi = Math.min(180, Math.ceil((hi + 8) / 10) * 10);
    var dur = state.meta.duration, X = function (t) { return 34 + (w - 44) * t / dur; }, Y = function (a) { return 10 + (h - 30) * (1 - (a - lo) / (hi - lo)); };
    g.font = '11px Segoe UI'; g.fillStyle = '#6b7280'; g.strokeStyle = '#e5e7eb'; g.lineWidth = 1; g.textAlign = 'left';
    [lo, (lo + hi) / 2, hi].forEach(function (a) { g.beginPath(); g.moveTo(34, Y(a)); g.lineTo(w - 10, Y(a)); g.stroke(); g.fillText(Math.round(a) + '°', 4, Y(a) + 4); });
    res.reps.forEach(function (r) {
      g.fillStyle = r.include ? colorFor(r.score, 100) + '26' : '#0000000d'; g.fillRect(X(r.tStart), 10, X(r.tEnd) - X(r.tStart), h - 30);
      g.fillStyle = r.include ? '#111827' : '#9ca3af'; g.textAlign = 'center'; g.fillText(r.n, (X(r.tStart) + X(r.tEnd)) / 2, h - 5);
    });
    g.strokeStyle = '#1f2937'; g.lineWidth = 1.8; g.beginPath(); var pen = false;
    for (i = 0; i < res.n; i++) { var a = S.primary[i]; if (!isFinite(a)) { pen = false; continue; } if (pen) g.lineTo(X(S.t[i]), Y(a)); else g.moveTo(X(S.t[i]), Y(a)); pen = true; }
    g.stroke();
    var t = $('video').currentTime || 0; g.strokeStyle = '#f13b3b'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(X(t), 6); g.lineTo(X(t), h - 18); g.stroke();
  }
  $('chart').addEventListener('click', function (e) {
    if (!state.res) return; var r = this.getBoundingClientRect(), w = r.width;
    var t = (e.clientX - r.left - 34) / (w - 44) * state.meta.duration; $('video').currentTime = Math.max(0, Math.min(state.meta.duration, t));
  });
  window.addEventListener('resize', function () { if (state.res) drawChart(); });

  // ---------- overlay + HUD ----------
  var BONES = [[11, 12], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28], [27, 29], [29, 31], [27, 31], [28, 30], [30, 32], [28, 32], [11, 13], [13, 15], [12, 14], [14, 16]];
  function drawSkeleton(g, lm, scale, skip, dots) {
    var lw = Math.max(2, g.canvas.width / 260);
    g.lineCap = 'round'; g.lineWidth = lw; g.strokeStyle = 'rgba(255,255,255,.8)';
    BONES.forEach(function (b) {
      var p = lm[b[0]], q = lm[b[1]]; if (p.v < 0.5 || q.v < 0.5) return;
      if (skip && skip.indexOf(b[0]) >= 0 && skip.indexOf(b[1]) >= 0) return;
      g.beginPath(); g.moveTo(p.x * scale, p.y * scale); g.lineTo(q.x * scale, q.y * scale); g.stroke();
    });
    if (dots) { g.fillStyle = '#4da3ff'; [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28].forEach(function (i) { var p = lm[i]; if (p.v >= 0.5) { g.beginPath(); g.arc(p.x * scale, p.y * scale, lw * 1.3, 0, 7); g.fill(); } }); }
  }
  function phaseAt(r, i) {
    var first = r.eccFirst ? ['نزول/رجوع', '#4da3ff'] : ['رفع/دفع', '#3ddc84'], second = r.eccFirst ? ['رفع/دفع', '#3ddc84'] : ['نزول/رجوع', '#4da3ff'];
    if (i < r.i1s) return null;
    if (i <= r.i1e) return first;
    if (i < r.i2s) return ['توقف عند نهاية الحركة', '#ff7ac8'];
    if (i <= r.i2e) return second;
    return ['توقف عند البداية', '#f5b83d'];
  }
  function repAt(res, i) { for (var k = 0; k < res.reps.length; k++) { var R = res.reps[k]; if (i >= R.i1s && i <= R.iEnd) return R; } return null; }
  // Draws the skeleton, the measured angle and its value for frame i on any canvas of the video's size.
  function paintOverlay(g, cw, ch, i) {
    var res = state.res, S = res.series, T = S.T, ex = res.ex, fr = state.frames[i];
    var rep = repAt(res, i), ph = rep ? phaseAt(rep, i) : null, col = ph ? ph[1] : '#f5b83d';
    var pj = FA.ANGLE_JOINTS[ex.primary], A = T[pj[0]], B = T[pj[1]], C = T[pj[2]];
    if (fr.lm) drawSkeleton(g, fr.lm, 1, pj.map(function (x) { return res.joints[x]; }), false);
    if (!isFinite(S.primary[i])) return;
    var lw = Math.max(4, cw / 130);
    g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(A.x[i], A.y[i]); g.lineTo(B.x[i], B.y[i]); g.lineTo(C.x[i], C.y[i]); g.stroke();
    [A, B, C].forEach(function (p) { g.fillStyle = '#fff'; g.beginPath(); g.arc(p.x[i], p.y[i], lw * 1.1, 0, 7); g.fill(); g.strokeStyle = col; g.lineWidth = lw / 2.5; g.stroke(); });
    var fs = Math.max(18, cw / 24), txt = Math.round(S.primary[i]) + '°'; g.font = '700 ' + fs + 'px Segoe UI'; g.direction = 'ltr';
    var tw = g.measureText(txt).width, bx = B.x[i] + fs * 0.9, by = B.y[i] - fs * 0.7;
    if (bx + tw + fs > cw) bx = B.x[i] - tw - fs * 1.7;
    by = Math.max(4, Math.min(ch - fs * 1.5, by));
    g.fillStyle = 'rgba(10,12,16,.85)'; g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); g.roundRect(bx, by, tw + fs * 0.8, fs * 1.4, fs * 0.3); g.fill(); g.stroke();
    g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(txt, bx + fs * 0.4, by + fs * 0.72);
  }
  var lastIdx = -1;
  function tick(force) {
    var res = state.res; if (!res) return;
    var vid = $('video'), i = Math.max(0, Math.min(res.n - 1, Math.floor((vid.currentTime || 0) / res.dt)));
    if (i === lastIdx && !force) return; lastIdx = i;
    var S = res.series, ex = res.ex, cv = $('overlay'), g = cv.getContext('2d');
    g.clearRect(0, 0, cv.width, cv.height);
    if (document.body.classList.contains('coach')) paintOverlay(g, cv.width, cv.height, i);
    window.FormHud.paint(g, cv.width, cv.height, i, state.hud);
    var rep = repAt(res, i), ph = rep ? phaseAt(rep, i) : null;
    // HUD: the score shown is always the rep's final score, never a running one.
    var w = Math.max(1, Math.round(0.05 / res.dt)), i1 = Math.max(0, i - w), i2 = Math.min(res.n - 1, i + w);
    var vel = (isFinite(S.primary[i1]) && isFinite(S.primary[i2]) && i2 > i1) ? (S.primary[i2] - S.primary[i1]) / ((i2 - i1) * res.dt) : NaN;
    $('lvTheta').textContent = f(S.primary[i], 0) + '°';
    $('lvPhi').textContent = S.secondary ? ((ex.secondary === 'shoulder' && S.secondary[i] > 0 ? '+' : '') + f(S.secondary[i], 0) + '°') : '—';
    $('lvLean').textContent = (S.lean[i] > 0 ? '+' : '') + f(S.lean[i], 1) + '°'; $('lvVel').textContent = f(Math.abs(vel), 0);
    $('hudRep').textContent = rep ? rep.n : '—'; $('hudPhase').innerHTML = ph ? '<span style="display:inline-block;width:9px;height:9px;border-radius:50%;margin-inline-end:6px;background:' + ph[1] + '"></span>' + ph[0] : '&nbsp;';
    var show = rep && rep.include;
    $('hudScore').textContent = show ? f(rep.score, 0) : '—';
    $('ringArc').style.strokeDashoffset = show ? 327 * (1 - rep.score / 100) : 327; $('ringArc').style.stroke = show ? colorFor(rep.score, 100) : '#e5e7eb';
    $('hudBars').innerHTML = ex.criteria.map(function (key) {
      var v = show ? rep.scores[key] : 0, mx = show ? rep.max : 1;
      return '<div class="bar"><div class="t"><span>' + critName(ex, key) + '</span><span class="num">' + (show ? f(v) + ' / ' + f(mx, mx % 1 ? 1 : 0) : '—') + '</span></div><i><u style="width:' + (v / mx * 100) + '%;background:' + colorFor(v, mx) + '"></u></i></div>';
    }).join('');
    drawChart();
  }
  (function loop() { tick(false); requestAnimationFrame(loop); })();

  // ---------- export ----------
  $('csv').addEventListener('click', function () {
    var res = state.res, ex = res.ex, rows = [['exercise', 'rep', 'included', 'partial', 'score', 'start_deg', 'turn_deg', 'rom_deg', 'concentric_s', 'hold_at_turn_s', 'eccentric_s', 'hold_at_rest_s', 'rest_cut', 'stability_deg', 'trunk_sway_deg', 'concentric_deg_per_s', 'hand_speed_cm_per_s'].concat(ex.criteria.map(function (k) { return 'score_' + k; }), ['start_s', 'end_s'])];
    res.reps.forEach(function (r) {
      rows.push([ex.id, r.n, r.include ? 1 : 0, r.partial ? 1 : 0, f(r.score, 1), f(r.startAng, 1), f(r.turnAng, 1), f(r.rom, 1), f(r.con, 2), f(r.peak, 2), f(r.ecc, 2), f(r.btm, 2), r.cut ? 1 : 0, ex.secondary ? f(r.drift, 1) : '', f(r.sway, 1), f(r.degSpeed, 0), r.cmSpeed ? f(r.cmSpeed, 0) : ''].concat(ex.criteria.map(function (k) { return f(r.scores[k], 1); }), [f(r.tStart, 2), f(r.tEnd, 2)]));
    });
    var blob = new Blob(['﻿' + rows.map(function (r) { return r.join(','); }).join('\r\n')], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = (state.fileName || 'video').replace(/\.[^.]+$/, '') + ' - تحليل.csv'; a.click();
  });
  $('print').addEventListener('click', function () { window.print(); });

  // Shared with extras.js (calibration, report, filming guide, side comparison).
  function store() { try { localStorage.setItem(SKEY, JSON.stringify(saved)); } catch (e) { } }
  window.FormApp = {
    state: state, f: f, colorFor: colorFor, critName: critName, currentEx: currentEx, base: base, paintOverlay: paintOverlay, once: once, redraw: function () { tick(true); }, refresh: function () { render(false); tick(true); window.dispatchEvent(new Event('form-result')); },
    getSaved: function () { return saved; },
    setSaved: function (obj) { saved = obj || {}; store(); rescore(); },
    setLimits: function (exId, limits) { if (saved[exId] && saved[exId].con && !limits.con) limits.con = saved[exId].con; saved[exId] = limits; store(); rescore(); }
  };
  if (window.FormExtras) window.FormExtras.onExercise(currentEx());
  // Hook for automated checks.
  window.__formState = state;
})();
