/* Extra features around the analysis: filming guide, left/right comparison, coach calibration, report image.
   Loaded before app.js; app.js calls the three on* hooks and exposes window.FormApp. */
(function () {
  'use strict';
  var FA = window.FormAnalysis, EX = window.FormExercises, $ = function (id) { return document.getElementById(id); };
  function A() { return window.FormApp; }
  var JOINT = { sh: 'الكتف', el: 'الكوع', wr: 'الرسغ', hip: 'الورك', kn: 'الركبة', an: 'الكاحل' };
  function mean(a) { var s = 0; a.forEach(function (x) { s += x; }); return a.length ? s / a.length : NaN; }
  function pct(a, p) { var b = a.slice().sort(function (x, y) { return x - y; }), i = (b.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return b[lo] + (b[hi] - b[lo]) * (i - lo); }
  function download(blob, name) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000); }

  // ---------- 1. filming guide ----------
  // Seen from above: where the phone stands, how far, and which way the person faces.
  function guideSvg(view) {
    var side = view === 'side', px = side ? 285 : 180, py = side ? 78 : 188, H = side ? 150 : 252;
    var t = function (x, y, s, c, w) { return '<text x="' + x + '" y="' + y + '" text-anchor="middle" font-size="16" font-weight="' + (w || 500) + '" fill="' + c + '">' + s + '</text>'; };
    var phone = function (x, y, r) { return '<g transform="translate(' + x + ',' + y + ') rotate(' + r + ')"><path d="M0 0 L-34 118 L34 118Z" fill="#f13b3b" opacity=".08"/><rect x="-22" y="-7" width="44" height="13" rx="4" fill="#14161a"/><circle cx="-13" cy="5" r="3.2" fill="#f13b3b"/></g>'; };
    return '<svg viewBox="0 0 360 ' + H + '" role="img" aria-label="الهاتف على بُعد مترين إلى ثلاثة أمتار ' + (side ? 'من جانب اللاعب' : 'أمام اللاعب') + '"><rect width="360" height="' + H + '" rx="14" fill="#f7f7f6" stroke="#e2e2df"/>' +
      (side ? phone(44, 78, -90) + '<path d="M66 78H236" stroke="#f13b3b" stroke-width="2.5" stroke-dasharray="7 6"/>' + t(150, 62, '2 إلى 3 أمتار', '#c81e1e', 700) + t(46, 128, 'الهاتف', '#2b2d31')
        : phone(180, 26, 0) + '<path d="M180 44V158" stroke="#f13b3b" stroke-width="2.5" stroke-dasharray="7 6"/>' + t(248, 104, '2 إلى 3 أمتار', '#c81e1e', 700) + t(236, 32, 'الهاتف', '#2b2d31')) +
      '<g transform="translate(' + px + ',' + py + ')"><ellipse rx="42" ry="15" fill="#fff" stroke="#14161a" stroke-width="2.5"/><circle r="14" fill="#f13b3b"/><path d="M-6 -13 L0 -23 L6 -13Z" fill="#f13b3b"/></g>' +
      t(px, py + 46, 'اللاعب من فوق', '#2b2d31') + '</svg>';
  }
  function onExercise(ex) {
    var el = $('guide'); if (!el) return;
    var need = FA.ANGLE_JOINTS[ex.primary].slice();
    if (ex.secondary) FA.ANGLE_JOINTS[ex.secondary].forEach(function (j) { if (need.indexOf(j) < 0) need.push(j); });
    ['sh', 'hip'].forEach(function (j) { if (need.indexOf(j) < 0) need.push(j); });
    var where = ex.view === 'side'
      ? 'ضع الكاميرا على جانب اللاعب تمامًا، من جهة الطرف الذي يؤدي الحركة.'
      : 'ضع الكاميرا أمام اللاعب أو خلفه مباشرة، وفي منتصف الجسم.';
    el.innerHTML = guideSvg(ex.view) + '<ul class="tips" style="margin:0"><li>' + where + '</li>' +
      '<li>ثبّت الهاتف على ارتفاع ' + EX.ANGLE[ex.primary] + ' تقريبًا، ولا تحمله باليد.</li>' +
      '<li>يجب أن تظهر هذه المفاصل طوال المجموعة: ' + need.map(function (j) { return JOINT[j]; }).join('، ') + '.</li>' +
      '<li>صوّر مجموعة واحدة فقط، وابدأ التسجيل قبل أول عدّة بثانيتين.</li></ul>';
  }

  // ---------- 2. left / right comparison (front-view exercises) ----------
  var symKey = null;
  function renderSym(res, fresh) {
    var card = $('symCard'); if (!card) return;
    var ex = res.ex, st = A().state, f = A().f;
    if (ex.view !== 'front') { card.hidden = true; return; }
    card.hidden = false;
    var key = st.url + '|' + ex.id + '|' + (st.opts && st.opts.heightCm);
    if (fresh || key !== symKey || !st.sym) {
      symKey = key; st.sym = {};
      ['right', 'left'].forEach(function (side) {
        var o = {}; if (st.opts && st.opts.heightCm) o.heightCm = st.opts.heightCm; o.side = side;
        try { var r = FA.analyze(st.input, ex, o); st.sym[side] = FA.summarize(r.reps, ex); } catch (e) { st.sym[side] = { count: 0 }; }
      });
    }
    var R = st.sym.right, L = st.sym.left;
    if (!R.count || !L.count) { $('symBody').innerHTML = '<p class="warn">لم تُرصد عدّات مكتملة في إحدى الجهتين، فلا يمكن المقارنة.</p>'; return; }
    var rows = [['عدد العدّات', R.count, L.count, 0, ''], ['متوسط المدى الحركي', R.avg.rom, L.avg.rom, 0, '°'], ['زاوية ' + EX.ANGLE[ex.primary] + ' عند نهاية الحركة', R.avg.turnAng, L.avg.turnAng, 0, '°'],
      ['زمن الرفع أو الدفع', R.avg.con, L.avg.con, 2, ' ث'], ['زمن النزول أو الرجوع', R.avg.ecc, L.avg.ecc, 2, ' ث']];
    var html = '<div class="tablewrap"><table><thead><tr><th>المؤشر</th><th>اليمنى</th><th>اليسرى</th><th>الفرق</th></tr></thead><tbody>' + rows.map(function (r) {
      var d = r[1] - r[2];
      return '<tr><td>' + r[0] + '</td><td class="num">' + f(r[1], r[3]) + r[4] + '</td><td class="num">' + f(r[2], r[3]) + r[4] + '</td><td class="num">' + (d > 0 ? '+' : '') + f(d, r[3]) + r[4] + '</td></tr>';
    }).join('') + '</tbody></table></div>';
    var dRom = Math.abs(R.avg.rom - L.avg.rom), note;
    if (!res.quality.viewOk || res.quality.shortFrac > 0.2) note = '<p class="warn">التصوير ليس أماميًا تمامًا أو الطرف يتجه نحو الكاميرا، والفرق بين الجهتين قد يكون سببه زاوية التصوير لا أداء اللاعب. لا تعتمد على هذه المقارنة قبل إعادة التصوير.</p>';
    else if (dRom >= 10) note = '<p class="warn">فرق المدى بين الجهتين <span class="num">' + f(dRom, 0) + '°</span>. راجع الفيديو: هل إحدى الذراعين أو الرجلين تتأخر أو لا تكمل الحركة؟</p>';
    else note = '<p class="note">الجهتان متقاربتان في المدى (الفرق <span class="num">' + f(dRom, 0) + '°</span>).</p>';
    $('symBody').innerHTML = html + note + '<p class="note">حدّ «الفرق الملحوظ» (10°) اجتهادي. المقارنة مؤشر للمراجعة بالعين، وليست تشخيصًا.</p>';
  }

  // ---------- 3. coach calibration ----------
  var MKEY = 'factive-form-marks-v1', marks = {};
  try { marks = JSON.parse(localStorage.getItem(MKEY) || '{}') || {}; } catch (e) { marks = {}; }
  function saveMarks() { try { localStorage.setItem(MKEY, JSON.stringify(marks)); } catch (e) { } }
  var HIGHER = { rom: true, ecc: true, drift: false, sway: false }, ROUND = { rom: 1, ecc: 0.05, drift: 1, sway: 1 }, MIN_GOOD = 5;
  var proposal = null;
  function rnd(v, k) { var s = ROUND[k]; return Math.round(Math.round(v / s) * s * 100) / 100; }
  function syncMarks(res) {
    var st = A().state, id = res.ex.id, bag = marks[id] = marks[id] || {}, name = st.fileName || 'video';
    res.reps.forEach(function (r) {
      var key = name + '#' + r.n;
      if (r.mark) bag[key] = { mark: r.mark, rom: r.rom, ecc: r.ecc, drift: r.drift, sway: r.sway }; else delete bag[key];
    });
    saveMarks();
  }
  function restoreMarks(res) {
    var st = A().state, bag = marks[res.ex.id] || {}, name = st.fileName || 'video';
    res.reps.forEach(function (r) { var m = bag[name + '#' + r.n]; if (m && !r.mark) r.mark = m.mark; });
  }
  function avgScore(list, ex) {
    return mean(list.map(function (m) { return FA.scoreRep({ rom: m.rom, ecc: m.ecc, drift: m.drift, sway: m.sway }, ex).score; }));
  }
  function propose(ex) {
    var bag = marks[ex.id] || {}, all = Object.keys(bag).map(function (k) { return bag[k]; });
    var G = all.filter(function (m) { return m.mark === 'good'; }), B = all.filter(function (m) { return m.mark === 'bad'; });
    if (G.length < MIN_GOOD) return { error: 'يلزم ' + MIN_GOOD + ' عدّات «صحيحة» على الأقل لهذا التمرين. الموجود الآن: ' + G.length + '.' };
    var limits = {}, notes = [];
    ex.criteria.forEach(function (k) {
      var up = HIGHER[k], g = G.map(function (m) { return m[k]; }).filter(isFinite), b = B.map(function (m) { return m[k]; }).filter(isFinite);
      var old = ex.limits[k], width = Math.abs(old.full - old.zero);
      if (g.length < MIN_GOOD) { limits[k] = { full: old.full, zero: old.zero }; return; }
      // Three out of four "correct" reps get the full mark on this criterion.
      var full = rnd(pct(g, up ? 0.25 : 0.75), k);
      var worse = b.filter(function (v) { return up ? v < full : v > full; }), zero;
      if (worse.length >= 2) zero = rnd(pct(worse, 0.5), k);
      else { zero = rnd(up ? full - width : full + width, k); notes.push(A().critName(ex, k)); }
      if (up && zero >= full) zero = rnd(full - width, k);
      if (!up && zero <= full) zero = rnd(full + width, k);
      if (up) zero = Math.max(0, zero);
      limits[k] = { full: full, zero: zero };
    });
    var next = FA.merge(ex, {}); next.limits = {}; ex.criteria.forEach(function (k) { next.limits[k] = limits[k]; });
    return { limits: limits, nGood: G.length, nBad: B.length, keptWidth: notes,
      before: { good: avgScore(G, ex), bad: B.length ? avgScore(B, ex) : NaN }, after: { good: avgScore(G, next), bad: B.length ? avgScore(B, next) : NaN } };
  }
  function renderCal(res) {
    var box = $('calBody'); if (!box) return;
    var ex = res.ex, f = A().f, bag = marks[ex.id] || {}, all = Object.keys(bag).map(function (k) { return bag[k]; });
    var g = all.filter(function (m) { return m.mark === 'good'; }).length, b = all.length - g;
    var videos = {}; Object.keys(bag).forEach(function (k) { videos[k.replace(/#\d+$/, '')] = 1; });
    var html = '<p>العدّات المقيَّمة لتمرين «' + ex.name + '»: <b class="num">' + g + '</b> صحيحة و<b class="num">' + b + '</b> خاطئة، من <b class="num">' + Object.keys(videos).length + '</b> فيديو.</p>';
    if (proposal && proposal.exId === ex.id) {
      var p = proposal;
      if (p.error) html += '<p class="warn">' + p.error + '</p>';
      else {
        html += '<div class="tablewrap"><table><thead><tr><th>المعيار</th><th>الحد الكامل الحالي</th><th>المقترح</th><th>حد الصفر الحالي</th><th>المقترح</th></tr></thead><tbody>' + ex.criteria.map(function (k) {
          return '<tr><td>' + A().critName(ex, k) + '</td><td class="num">' + ex.limits[k].full + '</td><td class="num"><b>' + p.limits[k].full + '</b></td><td class="num">' + ex.limits[k].zero + '</td><td class="num"><b>' + p.limits[k].zero + '</b></td></tr>';
        }).join('') + '</tbody></table></div>' +
          '<p class="note">متوسط درجة العدّات الصحيحة: <span class="num">' + f(p.before.good, 0) + '</span> بالحدود الحالية و<span class="num">' + f(p.after.good, 0) + '</span> بالمقترحة. ' +
          (p.nBad ? 'متوسط درجة العدّات الخاطئة: <span class="num">' + f(p.before.bad, 0) + '</span> ثم <span class="num">' + f(p.after.bad, 0) + '</span>.' : 'لا توجد عدّات «خاطئة» مقيَّمة، فحدود الصفر بقيت على مسافتها الحالية.') +
          (p.nBad && p.keptWidth.length ? ' لم تكفِ العدّات الخاطئة لضبط حد الصفر في: ' + p.keptWidth.join('، ') + '.' : '') + '</p>' +
          '<div class="row"><button class="primary" id="calApply">اعتمد الحدود المقترحة</button></div>';
      }
    }
    box.innerHTML = html;
  }
  function onMarks(res) { syncMarks(res); proposal = null; renderCal(res); }
  function calSay(t) { $('calMsg').textContent = t; }
  function wireCal() {
    if (!$('calCard')) return;
    $('calCard').addEventListener('click', function (e) {
      var st = A().state, res = st.res, id = e.target.id; if (!res) return;
      if (id === 'calPropose') { proposal = propose(res.ex); proposal.exId = res.ex.id; renderCal(res); }
      if (id === 'calApply' && proposal && proposal.limits) { var lim = proposal.limits, ex = res.ex.id; proposal = null; A().setLimits(ex, lim); }
      if (id === 'calClear') {
        if (!e.target.dataset.sure) {
          e.target.dataset.sure = '1'; e.target.textContent = 'اضغط مرة ثانية للحذف النهائي'; calSay('سيُحذف كل تقييم سجّلته لهذا التمرين على هذا الجهاز.');
          setTimeout(function () { delete e.target.dataset.sure; e.target.textContent = 'مسح تقييمات هذا التمرين'; calSay(''); }, 5000); return;
        }
        delete marks[res.ex.id]; saveMarks(); res.reps.forEach(function (r) { r.mark = ''; }); proposal = null; A().setLimits(res.ex.id, A().getSaved()[res.ex.id] || {});
      }
      if (id === 'calExport') {
        var data = { app: 'factive-form-analysis', version: 1, settings: A().getSaved(), marks: marks };
        download(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }), 'factive-form-settings.json');
      }
      if (id === 'calImportBtn') $('calImport').click();
    });
    $('calImport').addEventListener('change', function () {
      var file = this.files[0]; if (!file) return; var inp = this;
      file.text().then(function (txt) {
        var d = JSON.parse(txt);
        if (!d || d.app !== 'factive-form-analysis' || typeof d.settings !== 'object') throw new Error('bad file');
        if (d.marks && typeof d.marks === 'object') { marks = d.marks; saveMarks(); }
        proposal = null; A().setSaved(d.settings); calSay('تم استيراد الإعدادات.');
      }).catch(function () { calSay('الملف ليس ملف إعدادات صالحًا لهذه الأداة.'); }).then(function () { inp.value = ''; });
    });
  }

  // ---------- 4. report image ----------
  var FONT = '"Readex Pro","Segoe UI",Tahoma,sans-serif', RW = 1080, RH = 1920, reportBlob = null;
  function plain(html) { var d = document.createElement('div'); d.innerHTML = html; return d.textContent; }
  function wrap(g, text, maxW) {
    var words = text.split(/\s+/), lines = [], cur = '';
    words.forEach(function (w) { var t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; });
    if (cur) lines.push(cur); return lines;
  }
  function loadImg(src) { return new Promise(function (res) { var im = new Image(); im.onload = function () { res(im); }; im.onerror = function () { res(null); }; im.src = src; }); }
  async function grabFrame(res, rep) {
    var st = A().state, vid = $('video'), W = st.meta.width, H = st.meta.height, back = vid.currentTime, wasPaused = vid.paused;
    vid.pause();
    var i = rep.b, t = res.series.t[i];
    if (Math.abs(vid.currentTime - t) > 1e-3) { vid.currentTime = t; await A().once(vid, 'seeked', 4000); }
    await new Promise(function (r) { requestAnimationFrame(function () { setTimeout(r, 60); }); });
    var c = document.createElement('canvas'); c.width = W; c.height = H; var g = c.getContext('2d');
    g.drawImage(vid, 0, 0, W, H); A().paintOverlay(g, W, H, i);
    vid.currentTime = back; if (!wasPaused) vid.play().catch(function () { });
    return c;
  }
  async function buildReport() {
    var st = A().state, res = st.res, ex = res.ex, f = A().f, colorFor = A().colorFor, s = FA.summarize(res.reps, ex);
    if (!s.count) throw new Error('لا توجد عدّات محتسبة لإعداد التقرير.');
    try { await Promise.all([document.fonts.load('700 40px "Readex Pro"'), document.fonts.load('400 28px "Readex Pro"')]); } catch (e) { }
    var frame = await grabFrame(res, s.best), logo = await loadImg('logo.png');
    var c = document.createElement('canvas'); c.width = RW; c.height = RH; var g = c.getContext('2d');
    var R = RW - 50, Lx = 50, CW = RW - 100;
    function text(t, x, y, font, color, align) { g.font = font + ' ' + FONT; g.fillStyle = color; g.direction = 'rtl'; g.textAlign = align || 'right'; g.textBaseline = 'alphabetic'; g.fillText(t, x, y); }
    function card(x, y, w, h) { g.fillStyle = '#fff'; g.strokeStyle = '#e5e7eb'; g.lineWidth = 2; g.beginPath(); g.roundRect(x, y, w, h, 22); g.fill(); g.stroke(); }
    g.fillStyle = '#f6f6f6'; g.fillRect(0, 0, RW, RH);
    // header
    g.fillStyle = '#fff'; g.fillRect(0, 0, RW, 150); g.fillStyle = '#f13b3b'; g.fillRect(0, 150, RW, 8);
    if (logo) { var lh = 70, lw = logo.width * lh / logo.height; g.drawImage(logo, R - lw, 40, lw, lh); }
    text('تقرير أداء التمرين', Lx, 96, '700 40px', '#000', 'left');
    // title block
    text(ex.name, R, 232, '700 44px', '#000');
    var who = ($('repName').value || '').trim(), date = new Date(), ds = ('0' + date.getDate()).slice(-2) + '/' + ('0' + (date.getMonth() + 1)).slice(-2) + '/' + date.getFullYear();
    text((who ? 'المشترك: ' + who + '  ·  ' : '') + 'التاريخ: ' + ds, R, 286, '400 28px', '#6b7280');
    // best rep on the left, the muscles it trains on the right
    var fy = 320, fh = 600, mw = 310, vw = CW - mw - 20, mx0 = R - mw; card(Lx, fy, vw, fh);
    g.save(); g.beginPath(); g.roundRect(Lx + 2, fy + 2, vw - 4, fh - 4, 20); g.clip(); g.fillStyle = '#14161a'; g.fillRect(Lx, fy, vw, fh);
    var sc = Math.min(vw / frame.width, fh / frame.height), dw = frame.width * sc, dh = frame.height * sc;
    g.drawImage(frame, Lx + (vw - dw) / 2, fy + (fh - dh) / 2, dw, dh); g.restore();
    g.fillStyle = 'rgba(0,0,0,.65)'; g.beginPath(); g.roundRect(Lx + vw - 330, fy + 20, 310, 52, 26); g.fill();
    text('أفضل عدّة: رقم ' + s.best.n + ' من ' + s.count, Lx + vw - 175, fy + 56, '500 26px', '#fff', 'center');
    g.fillStyle = '#14161a'; g.beginPath(); g.roundRect(mx0, fy, mw, fh, 22); g.fill();
    var M = window.FormMuscles, set = M.EX[ex.id] || { p: [], s: [] }, views = [];
    set.p.forEach(function (m) { var v = M.byId(m).view; if (views.indexOf(v) < 0) views.push(v); });
    var ih = views.length > 1 ? 318 : 420, figs = await Promise.all(views.map(function (v) { return M.image(v, set, ih); })), iw = ih * 604 / 1294;
    figs.forEach(function (im, i) { if (im) g.drawImage(im, mx0 + mw / 2 + (i - figs.length / 2) * iw, fy + (views.length > 1 ? 60 : 18), iw, ih); });
    text('تعمل بقوة', mx0 + mw / 2, fy + 474, '400 22px', '#aab0ba', 'center');
    g.font = '700 28px ' + FONT; g.direction = 'rtl';
    wrap(g, M.names(set.p), mw - 30).slice(0, 2).forEach(function (l, i) { text(l, mx0 + mw / 2, fy + 514 + i * 40, '700 28px', '#fff', 'center'); });
    // the two answers, in the page's own words
    var V = window.FormUI.verdict(res), e = V.e, t = V.t, sy = 945, i, seg = (CW - 60 - 24) / 4;
    card(Lx, sy, CW, 270); text('هل تعبت العضلة كفاية؟', R - 30, sy + 46, '600 26px', '#62666e'); text(V.fail, R - 30, sy + 104, '700 48px', '#000');
    for (i = 0; i < 4; i++) { g.fillStyle = e.zone !== null && i <= e.zone ? V.color : '#e2e2df'; g.fillRect(R - 30 - seg - i * (seg + 8), sy + 130, seg, 30); }
    g.font = '400 25px ' + FONT; g.direction = 'rtl'; wrap(g, V.left ? 'عدّات بقيت فيك: تقريبًا ' + V.left + '. ' + V.why : V.why, CW - 60).slice(0, 2).forEach(function (l, k) { text(l, R - 30, sy + 204 + k * 38, '400 25px', '#333'); });
    var ty = sy + 294; card(Lx, ty, CW, 400); text('هل سرعتك صحيحة؟', R - 30, ty + 46, '600 26px', '#62666e'); text(V.tempo, R - 30, ty + 104, '700 48px', '#000');
    [['con', V.w[0], R - 30], ['ecc', V.w[1], R - 30 - 270]].forEach(function (b) {
      text(b[1], b[2], ty + 170, '400 24px', '#62666e'); text(f(t[b[0]], 1) + ' ث', b[2], ty + 228, '700 50px', { good: '#15803d', mid: '#b45309', bad: '#c81e1e' }[V.rate(b[0])]);
      text('المطلوب ' + ex.limits[b[0]].full + ' ث أو أكثر', b[2], ty + 270, '400 22px', '#62666e'); if (t.ok[b[0]] < t.count) text('سريع في ' + (t.count - t.ok[b[0]]) + ' من ' + t.count, b[2], ty + 304, '600 22px', '#c81e1e');
    });
    text('سرعة صحيحة في ' + t.ok.both + ' من ' + t.count, R - 30, ty + 350, '600 28px', '#000');
    var rs = res.reps.filter(function (r) { return r.include; }), bx = Lx + 30, bw = 400 / rs.length, tall = Math.max.apply(null, rs.map(function (r) { return Math.max(r.con, r.ecc); }).concat(2));
    rs.forEach(function (r, k) {
      var x = bx + k * bw, w = Math.min(22, bw / 2 - 4), hc = 190 * r.con / tall, he = 190 * r.ecc / tall, y0 = ty + 345;
      g.fillStyle = r.okEcc ? '#9aa1ad' : '#f13b3b'; g.fillRect(x + bw / 2 - w - 1, y0 - he, w, he); g.fillStyle = r.okCon ? '#14161a' : '#f13b3b'; g.fillRect(x + bw / 2 + 1, y0 - hc, w, hc);
      text(String(r.n), x + bw / 2, y0 + 30, '400 20px', '#62666e', 'center');
    });
    var ny = ty + 424, note = ($('repNote').value || '').trim(); g.fillStyle = '#14161a'; g.beginPath(); g.roundRect(Lx, ny, CW, 140, 22); g.fill();
    text(note ? 'ملاحظة المدرب' : 'المرة القادمة', R - 30, ny + 40, '600 24px', '#c3c8d0'); g.font = '600 28px ' + FONT; g.direction = 'rtl';
    wrap(g, note || V.next, CW - 60).slice(0, 2).forEach(function (l, k) { text(l, R - 30, ny + 82 + k * 40, '600 28px', '#fff'); });
    // footer
    var q = { high: 'عالية', medium: 'متوسطة', low: 'منخفضة' }[res.quality.level];
    text('موثوقية القياس: ' + q + '  ·  تقييم آلي مساعد، والمرجع هو تقييم المدرب.', RW / 2, RH - 62, '400 22px', res.quality.level === 'low' ? '#b91c1c' : '#6b7280', 'center');
    text('factive.app', RW / 2, RH - 26, '500 22px', '#f13b3b', 'center');
    return c;
  }
  // The client's picture: the last frame of the video with the result on it, under the Factive logo.
  async function buildSimple() {
    var st = A().state, res = st.res, vid = $('video'), W = st.meta.width, H = st.meta.height, i = res.n - 1, back = vid.currentTime, wasPaused = vid.paused;
    try { await Promise.all([document.fonts.load('700 40px "Readex Pro"'), document.fonts.load('600 28px "Readex Pro"')]); } catch (e) { }
    var logo = await loadImg('logo.png'); vid.pause();
    var t = Math.max(0, Math.min(vid.duration || 1e9, res.series.t[i]) - 0.02);
    if (Math.abs(vid.currentTime - t) > 1e-3) { vid.currentTime = t; await A().once(vid, 'seeked', 4000); }
    await new Promise(function (r) { requestAnimationFrame(function () { setTimeout(r, 60); }); });
    var k = 1080 / W, bar = 130, c = document.createElement('canvas'); c.width = 1080; c.height = Math.round(H * k) + bar; var g = c.getContext('2d');
    g.fillStyle = '#14161a'; g.fillRect(0, 0, c.width, c.height);
    if (logo) { var lh = 62, lw = logo.width * lh / logo.height; g.drawImage(logo, 1080 - 40 - lw, 34, lw, lh); }
    var fs = 40; do { g.font = '700 ' + fs + 'px ' + FONT; fs -= 2; } while (g.measureText(res.ex.name).width > 560 && fs > 20);
    g.fillStyle = '#fff'; g.direction = 'rtl'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(res.ex.name, 40, bar / 2);
    g.save(); g.translate(0, bar); g.drawImage(vid, 0, 0, 1080, c.height - bar); window.FormHud.paint(g, 1080, c.height - bar, i, st.hud); g.restore();
    if (wasPaused) vid.currentTime = back; else { vid.currentTime = back; vid.play().catch(function () { }); }
    return c;
  }
  function wireReport() {
    if (!$('repCard')) return;
    [['repBuild', buildSimple], ['repFull', buildReport]].forEach(function (z) { $(z[0]).addEventListener('click', function () {
      var btn = this; btn.disabled = true; $('repMsg').textContent = 'جارٍ تجهيز الصورة…'; window.FormUI.go($('repCard'), 'center');
      z[1]().then(function (c) {
        return new Promise(function (r) { c.toBlob(r, 'image/png'); });
      }).then(function (blob) {
        reportBlob = blob; var img = $('repImg'); if (img.src) URL.revokeObjectURL(img.src);
        img.src = URL.createObjectURL(blob); img.hidden = false; $('repSave').hidden = false;
        $('repShare').hidden = !(navigator.canShare && navigator.canShare({ files: [new File([blob], 'report.png', { type: 'image/png' })] }));
        $('repMsg').textContent = document.body.classList.contains('embed') ? 'اضغط مطوّلًا على الصورة لحفظها أو إرسالها.' : ''; img.onload = function () { window.FormUI.go(img, 'center'); };
      }).catch(function (e) { $('repMsg').textContent = String(e && e.message || e); }).then(function () { btn.disabled = false; });
    }); });
    function name() { var st = A().state, who = ($('repName').value || '').trim(); return 'تقرير ' + st.res.ex.name.replace(/[\\/:*?"<>|]/g, ' ') + (who ? ' - ' + who.replace(/[\\/:*?"<>|]/g, ' ') : '') + '.png'; }
    $('repSave').addEventListener('click', function () { if (reportBlob) download(reportBlob, name()); });
    $('repShare').addEventListener('click', function () {
      if (!reportBlob) return;
      navigator.share({ files: [new File([reportBlob], name(), { type: 'image/png' })], title: 'تقرير أداء التمرين' }).catch(function () { });
    });
  }

  function onRender(res, fresh) {
    if (fresh) { proposal = null; reportBlob = null; if ($('repImg')) { $('repImg').hidden = true; $('repSave').hidden = true; $('repShare').hidden = true; } }
    renderSym(res, fresh); renderCal(res);
  }
  window.FormExtras = { onExercise: onExercise, onBefore: function (res, fresh) { if (fresh) restoreMarks(res); }, onRender: onRender, onMarks: onMarks, _propose: propose, _buildReport: buildReport };
  wireCal(); wireReport();
})();
