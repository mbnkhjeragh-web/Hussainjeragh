/* What the client sees on the video: the rep number with a running clock, the list of rep times, and one sentence at the end.
   The same drawing is used on the live video and on the shared picture, so the two never disagree. */
(function () {
  'use strict';
  var FONT = '"Readex Pro","Segoe UI",Tahoma,sans-serif', C = { good: '#22c55e', mid: '#ffa51f' };
  // The rule: one rep takes at least 2 seconds. On time is green, however slow; under that it is too fast (orange).
  var LEAST = 2;
  function one(v) { return Math.round(v * 10) / 10; }

  // A slanted camera spoils the angles, not the clock: when the joints are seen well, the slowing down is still read.
  function effort(res) {
    var q = res.quality, r = res;
    if (q.sure === undefined && q.level === 'low' && q.validFrac >= 0.8) { r = Object.assign({}, res); r.quality = Object.assign({}, q, { level: 'medium' }); }
    var e = window.FormAnalysis.effort(r), g = growth(res); e.rise = g;
    if (e.why || e.failed) return e;
    if (!g) { e.zone = null; e.why = 'video'; return e; }
    var cut = GROW[res.ex.group === 'الأرجل' ? 'lower' : 'upper'];
    e.zone = g.x >= cut[2] ? 3 : g.x >= cut[1] ? 2 : g.x >= cut[0] ? 1 : 0; return e;
  }
  /* How near failure: the reps take longer as the muscle tires. The usual time early in the set (median of the first half) against the
     time at the end (median of the last three reps, or the shorter of the last two in a short set). The whole rep is timed because that came
     out the same on every run of a video, which the speed of the lift alone did not. The limits are the author's choice, worked out from
     the usual ones for the speed of the lift. Slowing down on purpose looks the same. */
  var GROW = { upper: [1.12, 1.28, 1.5], lower: [1.1, 1.2, 1.35] };
  function growth(res) {
    if (res.quality.sides === 'turns') return null;   // arms that take turns: a rep's time holds the other arm's turn and the rest between, so it says nothing of tiredness
    var t = timed(res).filter(function (r) { return !r.half; }).map(function (r) { return r.time; }), m = t.length; if (m < 4) return null;
    var f = t.slice(0, Math.ceil(m / 2)).sort(function (a, b) { return a - b; }), from = (f[(f.length - 1) >> 1] + f[f.length >> 1]) / 2, to = m < 6 ? Math.min(t[m - 1], t[m - 2]) : Math.min(median(t.slice(-3)), (t[m - 1] + t[m - 2]) / 2);   // tiredness lasts to the end: slow reps followed by a quick last one were a pause
    return from > 0 && to > 0.7 * from ? { from: from, to: to, x: to / from } : null;
  }
  function median(a) { var b = a.slice().sort(function (x, y) { return x - y; }); return b.length ? b[Math.floor((b.length - 1) / 2)] : NaN; }
  function clean(a, w) { return a.map(function (v, i) { return median(a.slice(Math.max(0, i - w), i + w + 1).filter(isFinite)); }); }

  /* When each rep starts and ends. For arm exercises the clock follows the hand itself (its path away from the shoulder and back),
     because with a slanted camera the elbow angle wanders while the hand does not. Checked on a real video: 0.05 to 0.15 s off on
     average. Other exercises, and reps where the hand is lost, keep the engine's own times. */
  function clock(res, reps) {
    var frames = window.FormApp.state.frames, own = reps.map(function (r) { return { a: r.i1s, b: r.i2e }; });
    if (['elbow', 'shoulder'].indexOf(res.ex.primary) < 0 || res.quality.sides === 'turns' || !frames || frames.length !== res.n || !reps.length) return own;
    var S = res.joints.sh, E = res.side === 'left' ? 15 : 16, n = res.n, i, X = [], Y = [];
    for (i = 0; i < n; i++) { var lm = frames[i].lm, ok = lm && lm[E].v >= .5 && lm[S].v >= .5; X.push(ok ? lm[E].x - lm[S].x : NaN); Y.push(ok ? lm[E].y - lm[S].y : NaN); }
    X = clean(X, 3); Y = clean(Y, 3);
    // Direction of the hand's path, from the rest position to the far end of the reps.
    var dx = median(reps.map(function (r) { return X[r.b] - X[r.i1s]; }).filter(isFinite)), dy = median(reps.map(function (r) { return Y[r.b] - Y[r.i1s]; }).filter(isFinite)), L = Math.sqrt(dx * dx + dy * dy);
    if (!(L > 0)) return own;
    var d = X.map(function (x, k) { return (x * dx + Y[k] * dy) / L; }), avg = d.map(function (v, k) { var q = d.slice(Math.max(0, k - 2), k + 3).filter(isFinite); return q.length ? q.reduce(function (a, b) { return a + b; }, 0) / q.length : NaN; });
    d = avg;
    var room = Math.round(.4 / res.dt);
    return reps.map(function (r, k) {
      var from = k ? Math.max(reps[k - 1].b, r.i1s - 2 * room) : Math.max(0, r.i1s - room), to = k < reps.length - 1 ? Math.min(reps[k + 1].b, r.i2e + 2 * room) : Math.min(n - 1, r.i2e + room), p = r.b, j;
      for (j = r.i1s; j <= r.i2e; j++) if (d[j] > d[p]) p = j;
      var l0 = Infinity, l1 = Infinity; for (j = from; j <= p; j++) if (d[j] < l0) l0 = d[j]; for (j = p; j <= to; j++) if (d[j] < l1) l1 = d[j];
      if (!isFinite(l0) || !isFinite(l1) || !isFinite(d[p]) || d[p] - l0 < .4 * L || d[p] - l1 < .4 * L) return own[k];
      var a = p, b = p; while (a > from && !(d[a] <= l0 + .1 * (d[p] - l0))) a--; while (b < to && !(d[b] <= l1 + .1 * (d[p] - l1))) b++;
      var q = (b - a) / Math.max(1, own[k].b - own[k].a); return q > .5 && q < 2 ? { a: a, b: b } : own[k];
    });
  }

  /* Did the hips leave the seat? The seated height is where the hips are most of the time during the reps; a rep is flagged when they
     rise above it by a tenth of the trunk's length (about 5 cm) for a quarter of a second. The camera cannot see the contact itself:
     someone who hovers for the whole set, or lifts by less than that, is not caught. A rise that never comes back down is the person
     sitting down or getting up, not a lift during the set. The limits are the author's choice. */
  var SEAT = { chest_press_machine: 1, incline_press_machine: 1, bench_press: 1, incline_bench: 1, seated_row: 1,
    shoulder_press: 2, triceps_overhead: 2, lateral_raise: 2, front_raise: 2 },   // 2 = done seated or standing: looked at only when seated. Curls are left out: the arm pad hides the hips, and the guess was wrong on real clips.
    // The lat pulldown is left out: its thigh pad hides the hip from the camera and holds the person down; three coach demos were flagged on most reps.
    // The leg machines (extension, curl, press) are left out too: the tracked hip point moves with the thighs there, and every rep of clean coach demos was flagged
    FEET_MOVE = { leg_extension: 1, leg_press: 1, leg_curl: 1 }, RISE = 0.1, HOLD = 0.25;
  function seat(res, list) {
    var frames = window.FormApp.state.frames, kind = SEAT[res.ex.id], L = res.side === 'left' ? 0 : 1, n = res.n, i;
    if (!kind || !list.length || !frames || frames.length !== n) return null;
    var from = list[0].a, to = list[list.length - 1].b, seen = 0, hip = [], foot = [], trunk = [], thigh = [];
    for (i = 0; i < n; i++) {
      var lm = frames[i].lm, h = lm && lm[23 + L], s = lm && lm[11 + L], k = lm && lm[25 + L], a = lm && lm[27 + L], ok = h && h.v >= .6 && s.v >= .5, on = i >= from && i <= to;
      hip.push(ok ? h.y : NaN); foot.push(a && a.v >= .6 ? a.y : NaN);
      if (ok && on) { seen++; trunk.push(Math.hypot(s.x - h.x, s.y - h.y)); if (k.v >= .5) thigh.push(k.y - h.y); }
    }
    var T = median(trunk), known = seen >= .8 * (to - from + 1) && T > 0;
    if (kind === 2 && !(known && thigh.length >= .5 * seen && median(thigh) < .55 * T)) return null;   // standing, or cannot tell
    if (!known) return { known: false };
    var w = Math.max(2, Math.round(.1 / res.dt)), level = function (v) { var q = v.slice(from, to + 1).filter(isFinite).sort(function (x, y) { return x - y; }); return q[Math.floor(q.length * .8)]; };
    hip = clean(hip, w); foot = clean(foot, w); var h0 = level(hip), f0 = level(foot), up = [], run = 0, need = Math.round(HOLD / res.dt);
    for (i = 0; i <= n; i++) {
      var rise = i < n && i >= from && i <= to ? h0 - hip[i] : NaN;
      if (!FEET_MOVE[res.ex.id] && isFinite(foot[i]) && isFinite(f0)) rise -= Math.max(0, f0 - foot[i]);   // the whole picture moved: the phone, not the person
      up.push(false); if (rise >= RISE * T) run++; else { if (run >= need && i - run > from && i <= to) for (var j = i - run; j < i; j++) up[j] = true; run = 0; }
    }
    return { known: true, up: up, reps: list.filter(function (r) { return !r.half && up.slice(r.a, r.b + 1).filter(Boolean).length >= need; }).map(function (r) { return r.n; }) };
  }
  function seatNote(x, count) {
    if (!x.known) return ['#9aa1ad', 'تعذّرت رؤية جلستك على المقعد'];
    var q = x.reps, m = q.length; if (!m) return [C.good, 'جلستك ثابتة على المقعد'];
    return [C.mid, 'ارتفعت عن المقعد في ' + (m === count && m > 1 ? 'كل التكرارات' : m > 3 ? m + ' من ' + count + ' تكرارات' : 'التكرار ' + q.join(' و'))];
  }

  // The counted reps with their times.
  function timed(res) {
    var S = res.series.t, reps = res.reps.filter(function (r) { return r.include; }), ck = clock(res, reps);
    var list = reps.map(function (r, k) { return { n: k + 1, a: ck[k].a, b: ck[k].b, half: !!r.half, time: one(S[ck[k].b] - S[ck[k].a]) }; });
    // Holding the weight still before the first rep, or after the last one, is not part of its time.
    if (list.length > 3) { var typ = median(list.map(function (r) { return r.time; })); [list[0], list[list.length - 1]].forEach(function (r) { if (r.time > 2.5 * typ) r.half = true; }); }
    return list;
  }

  // Everything the drawing needs, worked out once per analysis.
  function model(res) {
    var e = effort(res), S = res.series.t, reps = res.reps.filter(function (r) { return r.include; }), list = timed(res);
    var whole = list.filter(function (r) { return !r.half; }), usual = median(whole.slice(0, Math.max(1, Math.ceil(whole.length / 2))).map(function (r) { return r.time; })), fast = 0;
    list.forEach(function (r) { r.fast = !r.half && r.time < LEAST; if (r.fast) fast++; r.color = r.half ? '#d3d6dc' : r.fast ? C.mid : C.good; });
    // Two short lines under the main sentence: the speed, and whether the body stayed still (only where the exercise asks for it).
    var notes = [fast ? [C.mid, 'سريع في ' + fast + ' من ' + list.length + '، اجعل كل تكرار فوق ثانيتين'] : [C.good, 'سرعتك صحيحة، كل تكرار فوق ثانيتين']];
    if (res.ex.criteria.indexOf('sway') >= 0 && res.quality.validFrac >= .8) {
      var w = res.ex.limits.sway, sw = median(reps.map(function (r) { return r.sway; }).filter(isFinite));
      if (isFinite(sw)) notes.push(sw <= (w.full + w.zero) / 2 ? [C.good, 'جسمك ثابت'] : [C.mid, 'جسمك يتحرك، احرص على الثبات أكثر']);
    }
    var st = seat(res, list); if (st) notes.push(seatNote(st, list.length));
    var slow = whole.length && whole[whole.length - 1].time >= 1.15 * usual, say;
    if (e.zone === null) say = e.why === 'few' ? ['التكرارات قليلة', 'صوّر 4 تكرارات أو أكثر', '#4b5563'] : ['الفيديو غير واضح', 'صوّر مرة أخرى من مكان أبعد', '#4b5563'];
    else if (e.failed) say = ['آخر محاولة لم تكتمل', 'أي أنك وصلت إلى الفشل العضلي', '#dc2626'];
    else if (e.zone >= 2) say = [slow ? 'آخر التكرارات أبطأ' : 'أصبح رفعك أبطأ في النهاية', e.zone === 3 ? 'أي أنك وصلت تقريبًا إلى الفشل العضلي' : 'أي أنك اقتربت من الفشل العضلي', '#dc2626'];
    else if (e.zone === 1) say = [slow ? 'آخر التكرارات أبطأ قليلًا' : 'أصبح رفعك أبطأ قليلًا', 'يمكنك إكمال تكرارين إضافيين', '#b45309'];
    else say = ['لم تتباطأ في رفعك', 'أي أنك ما زلت بعيدًا عن الفشل العضلي', '#15803d'];
    var last = res.reps[res.reps.length - 1];
    return { reps: list, say: say, notes: notes, seat: st, up: st && st.up, end: last ? Math.max(last.i2e, list.length ? list[list.length - 1].b : 0) : Infinity, t: S, n: res.n };
  }

  function box(g, x, y, w, h, r, fill) { g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); }
  function text(g, s, x, y, size, weight, color, align, maxW) {
    g.font = weight + ' ' + size + 'px ' + FONT;
    if (maxW) { var w = g.measureText(s).width; if (w > maxW) g.font = weight + ' ' + size * maxW / w + 'px ' + FONT; }
    g.fillStyle = color; g.direction = 'rtl'; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y);
  }

  // The tracked body: thin white lines, with the limbs that do the work in red. k = canvas pixels per video pixel.
  var LINES = [[11, 12], [11, 23], [12, 24], [23, 24], [11, 13], [13, 15], [12, 14], [14, 16], [23, 25], [25, 27], [24, 26], [26, 28]],
    WORK = { elbow: [11, 13, 15, 12, 14, 16], shoulder: [23, 11, 13, 24, 12, 14], knee: [23, 25, 27, 24, 26, 28], hip: [11, 23, 25, 12, 24, 26] };
  function body(g, k, i, res) {
    var frames = window.FormApp.state.frames, n = frames.length, P = {}, on = WORK[res.ex.primary], u = g.canvas.width / 100;
    function at(j) {
      if (j in P) return P[j]; var x = 0, y = 0, c = 0;
      for (var q = Math.max(0, i - 1); q <= Math.min(n - 1, i + 1); q++) { var m = frames[q].lm; if (m && m[j].v >= .5) { x += m[j].x; y += m[j].y; c++; } }
      return P[j] = c > 1 ? [x / c * k, y / c * k] : null;
    }
    g.lineCap = 'round';
    [0, 1].forEach(function (work) { LINES.forEach(function (l) {
      var a = at(l[0]), b = at(l[1]), w = on.indexOf(l[0]) >= 0 && on.indexOf(l[1]) >= 0 && Math.abs(l[0] - l[1]) !== 1; if (!a || !b || w !== !!work) return;
      g.strokeStyle = w ? '#ff4d45' : 'rgba(255,255,255,.55)'; g.lineWidth = (w ? 1.1 : .6) * u; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
    }); });
    on.forEach(function (j) { var a = at(j); if (!a) return; g.fillStyle = '#fff'; g.beginPath(); g.arc(a[0], a[1], 1.15 * u, 0, 7); g.fill(); });
  }

  // Draws the state at frame i on a canvas of W x H.
  function paint(g, W, H, i, m) {
    if (!m || !m.reps.length) return;
    var u = Math.min(W, H * 0.62) / 100, cur = null, done = [];
    m.reps.forEach(function (r) { if (i >= r.a) cur = r; if (i >= r.b) done.push(r); });
    var final = i >= m.end || i >= m.n - 1;
    // running clock
    if (cur) {
      var over = i >= cur.b, v = over ? cur.time : Math.min(cur.time, m.t[i] - m.t[cur.a]), bw = 54 * u, bx = (W - bw) / 2;
      box(g, bx, 3 * u, bw, 22 * u, 4 * u, 'rgba(0,0,0,.68)');
      var off = m.up && m.up[i]; text(g, 'التكرار ' + cur.n + (over && cur.fast ? ' · سريع' : ''), W / 2, 8.6 * u, 5.6 * u, 600, '#fff', 'center');
      if (off) { box(g, bx, 26 * u, bw, 9 * u, 3 * u, C.mid); text(g, 'ارتفعت عن المقعد', W / 2, 30.6 * u, 5.4 * u, 700, '#14161a', 'center'); }
      text(g, v.toFixed(1) + ' ث', W / 2, 17.8 * u, 10.5 * u, 700, over ? cur.color : '#fff', 'center');
    }
    // finished reps; the rows shrink, then split into two columns, so that a long set still fits above the last sentence
    if (done.length) {
      var y0 = 30 * u, foot = 26 * u + 10 * u * m.notes.length, room = H - foot - 3 * u - y0, all = m.reps.length, cols = room / all < 7 * u ? 2 : 1, per = Math.ceil(all / cols), row = Math.min(11 * u, room / per), fs = Math.min(6.4 * u, row * 0.62), cw = 33 * u;
      for (var c = 0; c < cols; c++) {
        var part = done.slice(c * per, (c + 1) * per), x = 2.5 * u + c * (cw + 1.5 * u); if (!part.length) continue;
        box(g, x, y0, cw, part.length * row + 2 * u, 3 * u, 'rgba(0,0,0,.68)');
        part.forEach(function (r, k) {
          var y = y0 + u + (k + .5) * row;
          if (k) { g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(x + 2.5 * u, y - row / 2, cw - 5 * u, Math.max(1, .25 * u)); }
          text(g, String(r.n), x + cw - 3 * u, y, fs * .82, 600, '#fff', 'right');
          text(g, r.time.toFixed(1) + ' ث', x + 3 * u, y, fs, 700, r.color, 'left');
        });
      }
    }
    // the one sentence
    if (final) {
      var sw = 92 * u, sx = (W - sw) / 2, sy = H - (26 + 10 * m.notes.length) * u;
      box(g, sx, sy, sw, 23 * u, 4 * u, m.say[2]);
      text(g, m.say[0], W / 2, sy + 7.6 * u, 8 * u, 700, '#fff', 'center', sw - 6 * u);
      text(g, m.say[1], W / 2, sy + 16.6 * u, 5.8 * u, 600, '#fff', 'center', sw - 6 * u);
      m.notes.forEach(function (x, k) {
        var y = sy + (24 + 10 * k) * u; box(g, sx, y, sw, 9 * u, 3 * u, 'rgba(0,0,0,.78)');
        g.fillStyle = x[0]; g.beginPath(); g.arc(sx + sw - 5.5 * u, y + 4.5 * u, 1.9 * u, 0, 7); g.fill();
        text(g, x[1], sx + sw - 10 * u, y + 4.7 * u, 5.2 * u, 600, '#fff', 'right', sw - 14 * u);
      });
    }
  }
  // The same result in words, for screen readers.
  function words(m) { return m.reps.map(function (r) { return 'التكرار ' + r.n + ': ' + r.time.toFixed(1) + ' ثانية' + (r.fast ? ' (سريع)' : ''); }).join('، ') + '. ' + m.say[0] + '، ' + m.say[1] + '. ' + m.notes.map(function (x) { return x[1]; }).join('. ') + '.'; }
  window.FormHud = { effort: effort, model: model, paint: paint, body: body, words: words };
})();
