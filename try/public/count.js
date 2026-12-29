/* Counts the repetitions. Instead of trusting one joint angle on one side, it reads the same movement in many ways: angles in the
   picture and in depth, distances between joints, the height of the body, left, right and both together. Each reading votes for a
   number, weighted by how well that kind of reading did on labelled sets and by how steady it is in this video. The winner gives the
   moments of the reps, and the share of the votes says how sure the count is.
   In: frames [{ lm: [{ x, y, v, w: [x, y, z] metres }] }], dt, the exercise. Out: null, or { n, reps: [{ a, b, c }], s, share, both, sides }.
   Settings and weights were fitted on one half of the labelled sets (Countix, MM-Fit) and checked on the other half. */
(function (root) {
  'use strict';
  var O = { hs: [0.25, 0.35, 0.45, 0.55], hw: [1, 1, 1, 0.3], pp: 4, cv: 4, am: 0.5, st: 1, co: 2, nb: 0.2, part: 0.35, minPer: 0.45, again: 0.7, deg: 45, len: 0.35, alt: 0, rise: 0.3, rise0: 0, fall: 0, gapf: 2.2, ampf: 0.55, ampo: 1.6, lev: 0.3, rest: 0.6, move: 0, beat: 1.8, edge: 0.4, levE: 0.55, ampE: 0.35, restE: 0.6, soft: 1.25, quick: 0, post: 0.4, postk: 3, vis: 0.5, long: 7, seen: 0.35, arms: 1, gape: 2.6, own: 1, half: 0.45 };
  // How often each kind of reading gave the exact count on the labelled sets used for fitting (S = one side, M = mean of both sides,
  // X = the more bent side). The last four rows are for exercises without labelled sets of their own.
  var BASE = 0.35, PRIOR = {
    seated_row: { ea2M: .65, ea2S: .75, ea3M: .71, ea3S: .69, sw2M: .72, sw2S: .78, sw3M: .77, sw3S: .77, swyM: .61, swyS: .85 },
    shoulder_press: { ea2M: .86, ea2S: .88, ea3M: .86, ea3S: .88, sw2M: .84, sw2S: .86, sw3M: .82, sw3S: .81, wyM: .04, wyS: .02 },
    lunge: { ha2M: .52, ha2S: .21, ha2X: .65, ha3M: .55, ha3S: .27, ha3X: .63, hd2M: .62, hd2S: .44, hd2X: .65, hd3M: .68, hd3S: .53, hd3X: .66, hpA: .66, hpY: .70, ka2M: .71, ka2S: .54, ka2X: .72, ka3M: .71, ka3S: .59, ka3X: .67, noseY: .69, shA: .54, shY: .62 },
    pushup: { ea2M: .46, ea2S: .46, ea3M: .33, ea3S: .38, noseY: .26, shY: .23, sw2M: .66, sw2S: .67, sw3M: .61, sw3S: .61, swyM: .68, swyS: .64 },
    ab_hip: { ha2M: .52, ha2S: .45, ha2X: .43, ha3M: .46, ha3S: .48, ha3X: .43, noseKnee: .42, noseY: .37, shHip: .46, shY: .41, sk2M: .42, sk2S: .34, sk2X: .33, sk3M: .43, sk3S: .47, sk3X: .48 },
    triceps_overhead: { ea2M: .49, ea2S: .54, ea3M: .68, ea3S: .76, sw2M: .70, sw2S: .70, sw3M: .61, sw3S: .61, wyM: .04, wyS: .03 },
    lateral_raise: { eyM: .97, eyS: .98, sa2M: .90, sa2S: .91, sa3M: .83, sa3S: .81, wh3M: .77, wh3S: .60, wyM: .92, wyS: .96 },
    squat: { ha2M: .76, ha2S: .72, ha2X: .84, ha3M: .83, ha3S: .80, ha3X: .84, hd2M: .85, hd2S: .84, hd2X: .82, hd3M: .86, hd3S: .83, hd3X: .84, hpA: .82, hpY: .87, ka2M: .82, ka2S: .73, ka2X: .87, ka3M: .87, ka3S: .85, ka3X: .86, noseY: .80, shA: .83, shY: .83 },
    bench_press: { ea2M: .29, ea2S: .37, ea3M: .42, ea3S: .31, sw2M: .34, sw2S: .33, sw3M: .47, sw3S: .28, swyM: .36, swyS: .36 },
    front_raise: { eyM: .57, eyS: .57, sa2M: .51, sa2S: .49, sa3M: .55, sa3S: .55, wh3M: .56, wh3S: .57, wyM: .55, wyS: .60 },
    lat_pulldown: { ea2M: .46, ea2S: .45, ea3M: .49, ea3S: .42, noseY: .57, shY: .58, sw2M: .46, sw2S: .44, sw3M: .46, sw3S: .44, swyM: .46, swyS: .45 },
    triceps_pushdown: { ea2M: .28, ea2S: .39, ea3M: .39, ea3S: .36, sw2M: .41, sw2S: .40, sw3M: .41, sw3S: .42, swyM: .43, swyS: .47 },
    elbow: { ea2M: .50, ea2S: .55, ea3M: .56, ea3S: .54, noseY: .42, shY: .41, sw2M: .59, sw2S: .60, sw3M: .59, sw3S: .56, swyM: .51, swyS: .55, wyM: .04, wyS: .03 },
    shoulder: { eyM: .77, eyS: .78, sa2M: .70, sa2S: .70, sa3M: .69, sa3S: .68, wh3M: .67, wh3S: .59, wyM: .73, wyS: .78 },
    knee: { ha2M: .64, ha2S: .47, ha2X: .75, ha3M: .69, ha3S: .54, ha3X: .73, hd2M: .73, hd2S: .64, hd2X: .73, hd3M: .77, hd3S: .68, hd3X: .75, hpA: .74, hpY: .78, ka2M: .77, ka2S: .64, ka2X: .80, ka3M: .79, ka3S: .72, ka3X: .77, noseY: .75, shA: .69, shY: .73 },
    hip: { ha2M: .52, ha2S: .45, ha2X: .43, ha3M: .46, ha3S: .48, ha3X: .43, noseKnee: .42, noseY: .37, shHip: .46, shY: .41, sk2M: .42, sk2S: .34, sk2X: .33, sk3M: .43, sk3S: .47, sk3X: .48 }
  };
  function fin(v) { return typeof v === 'number' && isFinite(v); }
  function pct(a, p) {
    var b = [], i; for (i = 0; i < a.length; i++) if (fin(a[i])) b.push(a[i]);
    if (!b.length) return NaN; b.sort(function (x, y) { return x - y; });
    var k = (b.length - 1) * p, l = Math.floor(k), h = Math.ceil(k); return b[l] + (b[h] - b[l]) * (k - l);
  }
  function angle(a, b, c) {
    var d = 0, x = 0, y = 0, i, u, v; for (i = 0; i < a.length; i++) { u = a[i] - b[i]; v = c[i] - b[i]; d += u * v; x += u * u; y += v * v; }
    var q = Math.sqrt(x * y); return q > 0 ? Math.acos(Math.max(-1, Math.min(1, d / q))) * 180 / Math.PI : NaN;
  }
  function dist(a, b) { var s = 0, i; for (i = 0; i < a.length; i++) s += (a[i] - b[i]) * (a[i] - b[i]); return Math.sqrt(s); }
  var NO = [NaN, NaN, NaN];

  var OVER = { shoulder_press: 1, triceps_overhead: 1 };   // the hands are over the shoulders at the far end

  // Which readings an exercise has, and which way each one goes at the far end of a rep (+1 = grows, -1 = shrinks).
  function plan(ex) {
    var far = ex.rest === 'max' ? -1 : 1, id = ex.id, p = {};
    // Movements that no joint angle of the four shows well: the shoulders rise to the ears, the heels rise, the hands come together, the wrist bends.
    if (id === 'shrug') return { es: -1, shY: -1, shHip: 1 };
    if (id === 'calf_raise') return { ank2: 1, ank3: 1, hl: 1, shY: -1, noseY: -1, hpY: -1, knY: -1 };
    if (id === 'chest_fly') return { ww2: -1, ww3: -1, ee2: -1, ee3: -1 };
    if (id === 'wrist_curl') return { wa2: -1, wa3: -1 };
    if (ex.primary === 'elbow') {
      p = { ea2: far, ea3: far, sw2: far, sw3: far, swy: far };
      if (OVER[id]) { delete p.swy; p.wy = 1; }
      if (id === 'pushup' || id === 'dip') { p.shY = 1; p.noseY = 1; }
      if (id === 'lat_pulldown') { p.shY = -1; p.noseY = -1; }
    } else if (ex.primary === 'shoulder') p = { sa2: far, sa3: far, ey: far, wy: far, wh3: far };
    else if (ex.primary === 'knee') {
      p = { ka2: far, ka3: far, hd2: far, hd3: far };
      if (id === 'squat' || id === 'lunge') { p.ha2 = -1; p.ha3 = -1; p.shY = 1; p.noseY = 1; p.hpY = 1; p.shA = -1; p.hpA = -1; }
      else if (id === 'leg_press') { p.ha2 = -1; p.ha3 = -1; }
    } else if (id === 'ab_hip') p = { ha2: -1, ha3: -1, sk2: -1, sk3: -1, shHip: 1, noseKnee: -1, shY: -1, noseY: -1 };
    else if (id === 'hip_thrust') p = { ha2: 1, ha3: 1, sk2: 1, sk3: 1, hpY: -1 };
    else p = { ha2: -1, ha3: -1, sk2: -1, sk3: -1, shY: 1, noseY: 1, shA: -1 };
    return p;
  }
  var SIDED = { ea2: 1, ea3: 1, sw2: 1, sw3: 1, swy: 1, sa2: 1, sa3: 1, ey: 1, wy: 1, wh3: 1, ka2: 1, ka3: 1, hd2: 1, hd3: 1, ha2: 1, ha3: 1, sk2: 1, sk3: 1, es: 1, ank2: 1, ank3: 1, hl: 1, wa2: 1, wa3: 1 };

  /* A covered hand or foot is often put in a wrong place with full confidence: the limb suddenly looks much shorter, then jumps back.
     Those frames are left out. A limb that only turns towards the camera shortens smoothly and stays in. */
  function misplaced(frames, up, end, dt) {
    var n = frames.length, L = new Float64Array(n).fill(NaN), bad = new Uint8Array(n), w = Math.max(1, Math.round(0.1 / dt)), i, j;
    for (i = 0; i < n; i++) { var m = frames[i].lm; if (m && Math.min(m[up].v, m[end].v) >= 0.35) L[i] = Math.hypot(m[up].x - m[end].x, m[up].y - m[end].y); }
    var full = pct(L, 0.8); if (!(full > 0)) return bad;
    for (i = 1; i < n; i++) {
      if (!(L[i] < 0.6 * full)) continue;
      var a = i, b = i; while (b + 1 < n && !(L[b + 1] >= 0.6 * full)) b++;
      var before = NaN, after = NaN; for (j = Math.max(0, a - w); j < a; j++) if (L[j] > (before || 0) || !fin(before)) before = L[j]; for (j = b + 1; j <= Math.min(n - 1, b + w); j++) if (L[j] > (after || 0) || !fin(after)) after = L[j];
      var x = L[Math.min(b, a + w)], y = L[Math.max(a, b - w)];
      if ((b - a) * dt <= 1.5 && before - x > 0.4 * full && after - y > 0.4 * full) for (j = Math.max(0, a - w); j <= Math.min(n - 1, b + w); j++) bad[j] = 1;
      i = b;
    }
    return bad;
  }
  function readings(frames, want, dt) {
    var n = frames.length, S = {}, i, tr = [], sw = [];
    function put(k, v) { if (fin(v)) (S[k] = S[k] || new Float64Array(n).fill(NaN))[i] = v; }
    for (i = 0; i < n; i++) {
      var q = frames[i].lm; if (!q) continue;
      if (Math.min(q[11].v, q[12].v, q[23].v, q[24].v) >= 0.3) tr.push(Math.hypot((q[23].x + q[24].x - q[11].x - q[12].x) / 2, (q[23].y + q[24].y - q[11].y - q[12].y) / 2));
      if (Math.min(q[11].v, q[12].v) >= 0.3) sw.push(Math.hypot(q[11].x - q[12].x, q[11].y - q[12].y));
    }
    S._at = { x: new Float64Array(n).fill(NaN), y: new Float64Array(n).fill(NaN), X: new Float64Array(n).fill(NaN), Y: new Float64Array(n).fill(NaN) };
    var J = limbs(want), hits = [0, 0], got = 0;
    var U = Math.max(pct(tr, 0.8) || 0, 1.2 * pct(sw, 0.8) || 0) || 1;   // the body's size on the screen
    var limb = want.ea2 || want.wy || want.sw2 ? [[13, 15], [14, 16]] : want.ka2 ? [[25, 27], [26, 28]] : null, miss = limb && limb.map(function (q) { return misplaced(frames, q[0], q[1], dt); });
    for (i = 0; i < n; i++) {
      var m = frames[i].lm; if (!m) continue;
      var P = function (k) { return [m[k].x, m[k].y]; }, W = function (k) { return m[k].w || NO; }, V = function () { var v = 1; for (var a = 0; a < arguments.length; a++) v = Math.min(v, m[arguments[a]].v); return v; };
      for (var s = 0; s < 2; s++) {
        var c = s ? 'R' : 'L', sh = 11 + s, el = 13 + s, wr = 15 + s, hp = 23 + s, kn = 25 + s, an = 27 + s;
        var lost = miss && miss[s][i];
        if (!lost && want.ea2 && V(sh, el, wr) >= 0.35) { put('ea2' + c, angle(P(sh), P(el), P(wr))); put('ea3' + c, angle(W(sh), W(el), W(wr))); }
        if (!lost && want.sw2 && V(sh, wr) >= 0.35) { put('sw2' + c, dist(P(sh), P(wr)) / U); put('sw3' + c, dist(W(sh), W(wr)) * 2); put('swy' + c, Math.abs(m[wr].y - m[sh].y) / U); }
        if (want.sa2 && V(sh, el) >= 0.35) { if (m[hp].v >= 0.2) { put('sa2' + c, angle(P(hp), P(sh), P(el))); put('sa3' + c, angle(W(hp), W(sh), W(el))); } put('ey' + c, (m[sh].y - m[el].y) / U); }
        if (!lost && want.wy && V(sh, wr) >= 0.35) { put('wy' + c, (m[sh].y - m[wr].y) / U); if (m[hp].v >= 0.2) put('wh3' + c, dist(W(hp), W(wr)) * 2); }
        if (!lost && want.ka2 && V(hp, kn, an) >= 0.3) { put('ka2' + c, angle(P(hp), P(kn), P(an))); put('ka3' + c, angle(W(hp), W(kn), W(an))); }
        if (!lost && want.hd2 && V(hp, an) >= 0.3) { put('hd2' + c, dist(P(hp), P(an)) / U); put('hd3' + c, dist(W(hp), W(an)) * 2); }
        if (want.ha2 && V(sh, hp, kn) >= 0.3) { put('ha2' + c, angle(P(sh), P(hp), P(kn))); put('ha3' + c, angle(W(sh), W(hp), W(kn))); }
        if (want.sk2 && V(sh, kn) >= 0.3) { put('sk2' + c, dist(P(sh), P(kn)) / U); put('sk3' + c, dist(W(sh), W(kn)) * 2); }
        if (want.es && V(sh, 7 + s) >= 0.35) put('es' + c, (m[sh].y - m[7 + s].y) / U);
        if (want.ank2 && V(kn, an, 31 + s) >= 0.3) { put('ank2' + c, angle(P(kn), P(an), P(31 + s))); put('ank3' + c, angle(W(kn), W(an), W(31 + s))); }
        if (want.hl && V(29 + s, 31 + s) >= 0.3) put('hl' + c, (m[31 + s].y - m[29 + s].y) / U);
        if (want.wa2 && V(el, wr, 19 + s) >= 0.3) { put('wa2' + c, angle(P(el), P(wr), P(19 + s))); put('wa3' + c, angle(W(el), W(wr), W(19 + s))); }
      }
      got++; for (s = 0; s < 2; s++) if (V.apply(null, J.map(function (j) { return j + s; })) >= 0.5) hits[s]++;
      if (V(11, 12) >= 0.3) { S._at.X[i] = (m[11].x + m[12].x) / 2 / U; S._at.Y[i] = (m[11].y + m[12].y) / 2 / U; }
      if (V(23, 24) >= 0.3) { S._at.x[i] = (m[23].x + m[24].x) / 2 / U; S._at.y[i] = (m[23].y + m[24].y) / 2 / U; }
      var top = V(11, 12) >= 0.4, sy = (m[11].y + m[12].y) / 2, hy = (m[23].y + m[24].y) / 2;
      if (want.shY && top) put('shY', sy / U);
      if (want.noseY && m[0].v >= 0.4) put('noseY', m[0].y / U);
      if (want.hpY && V(23, 24) >= 0.4) put('hpY', hy / U);
      if (want.knY && V(25, 26) >= 0.4) put('knY', (m[25].y + m[26].y) / 2 / U);
      if (want.ww2 && V(15, 16) >= 0.35) { put('ww2', dist(P(15), P(16)) / U); put('ww3', dist(W(15), W(16)) * 2); }
      if (want.ee2 && V(13, 14) >= 0.35) { put('ee2', dist(P(13), P(14)) / U); put('ee3', dist(W(13), W(14)) * 2); }
      if (want.shA && Math.max(m[27].v, m[28].v) >= 0.2) { var g = Math.max(m[27].v >= 0.2 ? m[27].y : -1e9, m[28].v >= 0.2 ? m[28].y : -1e9); if (top) put('shA', (g - sy) / U); if (V(23, 24) >= 0.3) put('hpA', (g - hy) / U); }
      if (want.shHip && top) put('shHip', (hy - sy) / U);
      if (want.noseKnee && m[0].v >= 0.3 && Math.max(m[25].v, m[26].v) >= 0.3) put('noseKnee', dist(P(0), [(m[25].x + m[26].x) / 2, (m[25].y + m[26].y) / 2]) / U);
    }
    S._v = { L: got ? hits[0] / got : 0, R: got ? hits[1] / got : 0 };
    return S;
  }
  // The joints that move in the exercise, left side.
  function limbs(want) { return want.ea2 || want.wy || want.wa2 ? [13, 15] : want.ka2 || want.ank2 ? [25, 27] : want.es || want.ww2 ? [11, 13] : [11, 25]; }
  function fill(a, gap) {
    var n = a.length, i = 0, j; while (i < n) {
      if (fin(a[i])) { i++; continue; } var s = i; while (i < n && !fin(a[i])) i++;
      if (i - s <= gap && (s > 0 || i < n)) { var v0 = s > 0 ? a[s - 1] : a[i], v1 = i < n ? a[i] : a[s - 1]; for (j = s; j < i; j++) a[j] = v0 + (v1 - v0) * (j - s + 1) / (i - s + 1); }
    } return a;
  }
  function middle(a, h) { var o = new Float64Array(a.length), i; for (i = 0; i < a.length; i++) o[i] = fin(a[i]) ? pct(a.subarray(Math.max(0, i - h), i + h + 1), 0.5) : NaN; return o; }
  function box(a, h) { var n = a.length, o = new Float64Array(n), i, j; for (i = 0; i < n; i++) { if (!fin(a[i])) { o[i] = NaN; continue; } var s = 0, c = 0; for (j = Math.max(0, i - h); j <= Math.min(n - 1, i + h); j++) if (fin(a[j])) { s += a[j]; c++; } o[i] = s / c; } return o; }
  function clean(a, dt) { var h = Math.max(1, Math.round(0.07 / dt)); return box(box(middle(fill(Float64Array.from(a), Math.round(0.9 / dt)), Math.max(1, Math.round(0.1 / dt))), h), h); }

  // Turning points of s that are at least H apart in height, with the open one at the end of the video.
  function turns(s, H) {
    var n = s.length, e = [], i = 0, k; while (i < n && !fin(s[i])) i++; if (i >= n) return e;
    var hi = i, lo = i, d = 0;
    for (k = i + 1; k < n; k++) {
      if (!fin(s[k])) continue;
      if (d >= 0) { if (s[k] > s[hi]) hi = k; else if (s[hi] - s[k] >= H) { e.push({ i: hi, t: 1 }); d = -1; lo = k; continue; } }
      if (d <= 0) { if (s[k] < s[lo]) lo = k; else if (s[k] - s[lo] >= H) { e.push({ i: lo, t: -1 }); d = 1; hi = k; } }
    }
    if (d === 1) e.push({ i: hi, t: 1 }); if (d === -1) e.push({ i: lo, t: -1 }); return e;
  }
  // Far ends of the reps in one reading, at one threshold.
  function peaks(s, r, h, dt, o, gate, rise, at, id, still, down) {   // down: the rep starts with the lowering, so the lift comes after the far end
    var e = turns(s, h * r), P = [], i, j;
    if (o.again > 0 && e.length > 4) {   // one big movement before or after the set must not hide the reps
      var d = []; for (i = 1; i < e.length; i++) d.push(Math.abs(s[e[i].i] - s[e[i - 1].i])); var m = pct(d, 0.5); if (m < o.again * r) e = turns(s, h * m);
    }
    for (i = 0; i < e.length; i++) if (e[i].t > 0) {
      var x = e[i].i, l = i ? e[i - 1].i : null, q = i + 1 < e.length ? e[i + 1].i : null;
      if (l === null) { l = x; for (j = x; j >= 0; j--) if (s[j] < s[l]) l = j; } if (q === null) { q = x; for (j = x; j < s.length; j++) if (s[j] < s[q]) q = j; }
      P.push({ a: l, b: x, c: q, L: s[x] - s[l], R: s[x] - s[q] });
    }
    // Drops half movements, and of two far ends closer than any person can lift the lower one.
    var big = P.map(function (p) { return Math.max(p.L, p.R); }), md = pct(big, 0.5);
    P = P.filter(function (p) { return Math.max(p.L, p.R) >= o.part * md && p.L >= rise * md && p.R >= o.fall * md && !(gate && gate[p.b] === 0); });
    for (i = 1; i < P.length; i++) if ((P[i].b - P[i - 1].b) * dt < o.minPer) { P.splice(s[P[i].b] > s[P[i - 1].b] ? i - 1 : i, 1); i = Math.max(0, i - 2); }
    // A rep the video cuts off at its very start or end counts only when enough of it is seen.
    if (o.edge && P.length > 2) {
      var du = pct(P.slice(1, -1).map(function (p) { return p.c - p.a; }), 0.5), f0 = P[0], f1 = P[P.length - 1];
      if (f1.R < 0.5 * f1.L && f1.c >= s.length - 3 && f1.c - f1.a < o.edge * du) P.pop();
      if (f0.L < 0.5 * f0.R && f0.a <= 2 && f0.c - f0.a < o.edge * du) P.shift();
    }
    // A rep that the video cuts in two counts only when its lift is seen: a set filmed from the top of its first lift, or one that
    // ends on the way down with no way back up, would otherwise count one too many. A lift that is seen counts without its lowering.
    if (o.half && P.length > 2) {
      var mh = pct(P.map(function (p) { return Math.max(p.L, p.R); }), 0.5), h1 = P[P.length - 1], h0 = P[0];
      if (down) { if (h1.c >= s.length - 3 && h1.R < o.half * mh) P.pop(); }
      else if (h0.a <= 2 && h0.L < o.half * mh) P.shift();
    }
    // Lifting the weight over the head from the chest is not a rep of an overhead extension. Sitting up once more to leave is not a sit-up.
    if (P.length > 1 && id === 'triceps_overhead' && gate) { var low = 0; for (j = Math.max(0, P[0].a - 3); j <= P[0].a + 3 && j < gate.length; j++) low += gate[j] ? 0 : 1; if (low > 3) P.shift(); }
    if (P.length > 3 && id === 'ab_hip') { var y = P[P.length - 1], gs = []; for (i = 1; i < P.length - 1; i++) gs.push(P[i].b - P[i - 1].b); if (y.R < 0.3 * y.L && y.b - P[P.length - 2].b > 1.3 * pct(gs, 0.5)) P.pop(); }
    // Walking in, taking the weight and putting it back: at the two ends, a movement that is far apart in time or of another size.
    for (var go = true; go && P.length > 4;) {
      go = false; var g = [], z = P.length, u; for (i = 1; i < z; i++) g.push(P[i].b - P[i - 1].b);
      var mg = pct(g, 0.5), ma = pct(P.map(function (p) { return p.L + p.R; }), 0.5);
      // (The last reps before failure are often shorter: at the usual beat they stay.)
      for (u = 0; u < 2 && !go; u++) {
        var In = P.slice(u ? 0 : 1, u ? z - 1 : z), am = ma / 2, p = P[u ? z - 1 : 0], tb = pct(In.map(function (q) { return s[q.b]; }), 0.5), ta = pct(In.map(function (q) { return s[u ? q.a : q.c]; }), 0.5), gp = g[u ? z - 2 : 0], beat = u && gp < o.soft * Math.max(mg, g[z - 3]), cut = u ? p.R < 0.5 * p.L && p.c >= s.length - 3 : p.L < 0.5 * p.R && p.a <= 2, x = cut ? 1 : (p.L + p.R) / ma;   // cut off by the video itself
        if ((o.gapf && gp > (u && p.c - p.a > 0.75 * gp ? o.gape : o.gapf) * mg) || x < (beat ? o.ampE : o.ampf) || (o.ampo && x > o.ampo) || Math.abs(s[p.b] - tb) > (beat ? o.levE : o.lev) * am || Math.abs(s[u ? p.a : p.c] - ta) > (u ? o.restE : o.rest) * am || (o.move && away(at, p.b, In) > o.move) || (o.quick && !cut && !(u ? p.c >= s.length - 3 : p.a <= 2) && p.c - p.a < o.quick * pct(In.map(function (q) { return q.c - q.a; }), 0.5)) || (o.post && still && left(at, p, In, In[u ? In.length - 1 : 0], o))) { P.splice(u ? z - 1 : 0, 1); go = true; }
      }
    }
    return P;
  }
  // How far the body stands from where it is at the other reps, in body sizes.
  function away(at, i, In) {
    if (!at || !fin(at.x[i])) return 0;
    var x = pct(In.map(function (q) { return at.x[q.b]; }), 0.5), y = pct(In.map(function (q) { return at.y[q.b]; }), 0.5); return Math.hypot(at.x[i] - x, at.y[i] - y) || 0;
  }
  // Has the person got up, sat back or not sat down yet? The trunk is then clearly somewhere else than at the same moment of the other reps.
  function left(at, p, In, by, o) {
    if (!at) return false;
    return [['X', 'Y'], ['x', 'y']].some(function (k) {
      var v = In.map(function (q) { return [at[k[0]][q.b], at[k[1]][q.b]]; }).filter(function (q) { return fin(q[0]) && fin(q[1]); }); if (v.length < 3 || !fin(at[k[0]][p.b])) return false;
      var x = pct(v.map(function (q) { return q[0]; }), 0.5), y = pct(v.map(function (q) { return q[1]; }), 0.5), d = pct(v.map(function (q) { return Math.hypot(q[0] - x, q[1] - y); }), 0.5);
      var lim = Math.max(o.post, o.postk * d);   // (When the rep beside it is there too, it was the camera that moved.)
      return Math.hypot(at[k[0]][p.b] - x, at[k[1]][p.b] - y) > lim && !(Math.hypot(at[k[0]][p.b] - at[k[0]][by.b], at[k[1]][p.b] - at[k[1]][by.b]) < lim);
    });
  }
  function kind(k) { return k.replace(/[LR]$/, 'S'); }
  function votes(S, keys, sign, ex, dt, o) {
    // Arms that hang straight before a press, sitting up before the first sit-up, or the hands held together while lying down for a fly, look like the far end of a rep: there the first
    // rep must really be seen to rise.
    var out = [], start = ex.id === 'ab_hip' || ex.id === 'chest_fly' || (ex.primary === 'elbow' && ex.rest === 'min') ? o.rise : o.rise0;
    keys.forEach(function (k) {
      var a = S[k]; if (!a) return; var cov = 0, i, n = a.length; for (i = 0; i < n; i++) if (fin(a[i])) cov++; cov /= n; if (cov < 0.4) return;
      var s = (S._c = S._c || {})[k] || (S._c[k] = clean(a, dt)), sg = sign[k.replace(/[LRMX]$/, '')], t = s; if (sg < 0) { t = new Float64Array(n); for (i = 0; i < n; i++) t[i] = -s[i]; }
      var r = pct(t, 0.97) - pct(t, 0.03); if (!(r > 0)) return;
      o.hs.forEach(function (h, hi) {
        var P = peaks(t, r, h, dt, o, S._g, start, S._at, ex.id, o.arms ? (ex.primary === 'elbow' || ex.primary === 'shoulder') && ex.id !== 'pushup' && ex.id !== 'dip' : true, !!ex.eccFirst), d = [], i; for (i = 1; i < P.length; i++) d.push((P[i].b - P[i - 1].b) * dt);
        var m = pct(d, 0.5), cv = d.length > 1 ? Math.min(1, 1.5 * pct(d.map(function (x) { return Math.abs(x - m); }), 0.5) / m) : 0.3, am = P.map(function (p) { return Math.max(p.L, p.R); });
        out.push({ k: k, h: hi, s: t, r: r, cov: cov, vis: see(S, k), beat: P.length ? pct(P.map(function (p) { return (p.c - p.a) * dt; }), 0.5) : 0, ang: /^(ea|sa|ka|ha|ank|wa)/.test(k), P: P, cv: cv, am: am.length ? 1 - pct(am, 0.2) / Math.max.apply(null, am) : 0 });
      });
    });
    return out;
  }
  function see(S, k) { var v = S._v, c = k.slice(-1); return !v || !SIDED[k.slice(0, -1)] ? 1 : c === 'L' || c === 'R' ? v[c] : Math.min(v.L, v.R); }
  function weight(v, ex, o) {
    var p = (PRIOR[ex.id] || PRIOR[ex.primary] || {})[kind(v.k)]; if (p === undefined) p = BASE;
    return Math.pow(p, o.pp) * Math.exp(-o.cv * v.cv - o.am * v.am) * Math.pow(Math.min(1, v.r / (v.ang ? o.deg : o.len)), o.st) * Math.pow(v.cov, o.co) * o.hw[v.h] * Math.pow(Math.max(0.1, v.vis), o.vis) * (o.long && v.beat > o.long ? Math.exp(-(v.beat - o.long) / 2) : 1);
  }
  function decide(V, ex, o) {
    var t = {}, sum = 0, best = 0, bw = -1, k; V.forEach(function (v) { v.w = weight(v, ex, o); t[v.P.length] = (t[v.P.length] || 0) + v.w; sum += v.w; }); if (!sum) return null;
    for (k in t) { var w = t[k] + o.nb * ((t[+k - 1] || 0) + (t[+k + 1] || 0)); if (w > bw) { bw = w; best = +k; } }
    var top = null; V.forEach(function (v) { if (v.P.length === best && (!top || v.w > top.w)) top = v; });
    return top && best ? { n: best, top: top, share: t[best] / sum, near: (t[best] + (t[best - 1] || 0) + (t[best + 1] || 0)) / sum } : null;
  }
  // Do the arms take turns, or does only one work? Read from how the two sides move against each other.
  function sides(S, bases, dt) {
    var one = 0, turn = 0, all = 0, L = 0, R = 0;
    bases.forEach(function (b) {
      var l = S[b + 'L'], r = S[b + 'R']; if (!l || !r) return; S._c = S._c || {};
      l = S._c[b + 'L'] = S._c[b + 'L'] || clean(l, dt); r = S._c[b + 'R'] = S._c[b + 'R'] || clean(r, dt);
      var rl = pct(l, 0.95) - pct(l, 0.05), rr = pct(r, 0.95) - pct(r, 0.05), ml = 0, mr = 0, c = 0, i, xy = 0, xx = 0, yy = 0;
      for (i = 0; i < l.length; i++) if (fin(l[i]) && fin(r[i])) { ml += l[i]; mr += r[i]; c++; } if (c < 0.4 * l.length) return; ml /= c; mr /= c;
      for (i = 0; i < l.length; i++) if (fin(l[i]) && fin(r[i])) { xy += (l[i] - ml) * (r[i] - mr); xx += (l[i] - ml) * (l[i] - ml); yy += (r[i] - mr) * (r[i] - mr); }
      all++; L += rl; R += rr; if (Math.min(rl, rr) < 0.45 * Math.max(rl, rr)) one++; else if (xy / Math.sqrt(xx * yy) < O.alt) turn++;
    });
    return !all ? 'both' : turn > all / 2 ? 'turns' : one > all / 2 ? (L > R ? 'L' : 'R') : 'both';
  }
  // 1 where a hand is above the shoulders, 0 where both are seen below them.
  function over(frames) {
    return frames.map(function (f) { var m = f.lm; if (!m) return 1; var l = m[15].v >= 0.35 ? m[11].y - m[15].y : NaN, r = m[16].v >= 0.35 ? m[12].y - m[16].y : NaN; return (fin(l) || fin(r)) && !(l > 0) && !(r > 0) ? 0 : 1; });
  }
  /* Someone walks past the camera and the tracker follows them for a moment: the body jumps to another place, or is lost, and is then
     back where it was. The pictures in between belong to the other person and are left out. */
  function own(frames, dt) {
    var n = frames.length, C = [], T = [], i, j, k;
    for (i = 0; i < n; i++) { var m = frames[i].lm; if (!m) { C.push(null); continue; } var sx = (m[11].x + m[12].x) / 2, sy = (m[11].y + m[12].y) / 2, hx = (m[23].x + m[24].x) / 2, hy = (m[23].y + m[24].y) / 2; C.push([sx, sy, hx, hy]); T.push(Math.hypot(sx - hx, sy - hy)); }
    var U = pct(T, 0.5), far = function (a, b) { return Math.min(Math.hypot(a[0] - b[0], a[1] - b[1]), Math.hypot(a[2] - b[2], a[3] - b[3])); }; if (!(U > 0)) return frames;
    var step = Math.max(1, Math.round(0.1 / dt)), long = Math.round(3 / dt), out = null;
    for (i = step; i < n; i++) {
      if (!C[i - step]) continue; var from = C[i - step], lost = !C[i];
      if (!lost && far(C[i], from) < 0.45 * U) continue;
      if (lost) { for (k = i; k < n && !C[k]; k++); if (k >= n || k - i > long || far(C[k], from) < 0.45 * U) { i = Math.max(i, k); continue; } }   // only lost for a moment, not somebody else
      for (j = i + 1; j < n && j - i <= long; j++) if (C[j] && far(C[j], from) < 0.3 * U) break;
      if (j >= n || j - i > long) continue;
      var size = []; for (k = i; k < j; k++) if (C[k]) size.push(Math.hypot(C[k][0] - C[k][2], C[k][1] - C[k][3])); var z = pct(size, 0.5) / Math.hypot(from[0] - from[2], from[1] - from[3]);
      var calm = 0; for (k = Math.max(0, i - step - Math.round(2 / dt)); k < i - step; k++) if (C[k]) calm = Math.max(calm, far(C[k], from));
      if (!(z > 1.2 || z < 0.7) || calm > 0.3 * U) continue;   // the same size, or a body that was moving anyway: the person's own movement
      out = out || frames.slice(); for (k = Math.max(0, i - step); k < Math.min(n, j + step); k++) out[k] = { t: frames[k].t, lm: null };
      i = j + step;
    }
    return out || frames;
  }
  function count(frames, dt, ex, opts) {
    var o = {}, k; for (k in O) o[k] = O[k]; for (k in (opts || {})) o[k] = opts[k];
    if (o.own) frames = own(frames, dt); var sign = plan(ex), S = readings(frames, sign, dt), n = frames.length, all = Object.keys(sign), sided = all.filter(function (b) { return SIDED[b]; }), mid = all.filter(function (b) { return !SIDED[b]; });
    S._g = OVER[ex.id] ? over(frames) : null;
    // On a pulldown machine the shoulders sink as the bar comes down; in a pull-up the whole body rises. Which one this video shows is
    // read from the arm: the body's far end is taken where the arm's is, not half a rep later.
    if (ex.id === 'lat_pulldown') {
      var arm = (S._v.L >= S._v.R ? S.swyL || S.swyR : S.swyR || S.swyL), bk = ['shY', 'noseY'];
      bk.forEach(function (key) {
        var y = S[key]; if (!arm || !y) return; var mx = 0, my = 0, c = 0, xy = 0, xx = 0, yy = 0, j;
        for (j = 0; j < n; j++) if (fin(arm[j]) && fin(y[j])) { mx += arm[j]; my += y[j]; c++; } if (c < 0.4 * n) return; mx /= c; my /= c;
        for (j = 0; j < n; j++) if (fin(arm[j]) && fin(y[j])) { xy += (arm[j] - mx) * (y[j] - my); xx += (arm[j] - mx) * (arm[j] - mx); yy += (y[j] - my) * (y[j] - my); }
        var co = xy / Math.sqrt(xx * yy); if (Math.abs(co) > 0.3) sign[key] = co > 0 ? -1 : 1;
      });
    }
    var arms = ex.primary === 'elbow' || ex.primary === 'shoulder', how = arms ? sides(S, sided, dt) : 'both', list = [], i;
    if (how === 'turns' && o.seen && Math.min(S._v.L, S._v.R) < o.seen) how = 'both';   // an arm that is hidden cannot be seen taking turns
    if (how === 'turns') {
      var l = decide(votes(S, sided.map(function (b) { return b + 'L'; }), sign, ex, dt, o), ex, o), r = decide(votes(S, sided.map(function (b) { return b + 'R'; }), sign, ex, dt, o), ex, o);
      if (l && r) {
        var both = l.top.P.map(function (p) { return { a: p.a, b: p.b, c: p.c, L: p.L, R: p.R, side: 'left', s: l.top.s, r: l.top.r, ang: l.top.ang }; }).concat(r.top.P.map(function (p) { return { a: p.a, b: p.b, c: p.c, L: p.L, R: p.R, side: 'right', s: r.top.s, r: r.top.r, ang: r.top.ang }; }));
        both.sort(function (x, y) { return x.b - y.b; });
        // The arms take turns with a steady beat: at the two ends, whatever breaks it is not part of the set.
        for (var go = both.length > 4; go && both.length > 4;) {
          var g = [], z = both.length; for (i = 1; i < z; i++) g.push(both[i].b - both[i - 1].b); var mg = pct(g, 0.5), f = both[0], e = both[z - 1]; go = false;
          if (g[0] > o.beat * mg || (both[1].side === f.side && both[2].side !== f.side) || f.L < 0.3 * f.R) { both.shift(); go = true; }
          else if (g[z - 2] > o.beat * mg || (both[z - 2].side === e.side && both[z - 3].side !== e.side) || e.R < 0.3 * e.L) { both.pop(); go = true; }
        }
        l.n = both.filter(function (p) { return p.side === 'left'; }).length; r.n = both.length - l.n;
        return { n: both.length, reps: both, s: l.top.s, r: l.top.r, key: l.top.k, ang: l.top.ang, share: Math.min(l.share, r.share), near: Math.min(l.near, r.near), sides: 'turns', each: [l.n, r.n] };
      }
      how = 'both';
    }
    sided.forEach(function (b) {
      if (how === 'L' || how === 'R') { list.push(b + how); return; }
      list.push(b + 'L', b + 'R'); var a = S[b + 'L'], c = S[b + 'R']; if (!a || !c) return;
      var M = S[b + 'M'] = new Float64Array(n), X = arms || sign[b] > 0 ? null : (S[b + 'X'] = new Float64Array(n));
      for (i = 0; i < n; i++) { var ok = fin(a[i]) && fin(c[i]); M[i] = ok ? (a[i] + c[i]) / 2 : NaN; if (X) X[i] = ok ? Math.min(a[i], c[i]) : NaN; }
      list.push(b + 'M'); if (X) list.push(b + 'X');
    });
    var V = votes(S, list.concat(mid), sign, ex, dt, o), d = decide(V, ex, o); if (!d) return null;
    return { n: d.n, reps: d.top.P, s: d.top.s, r: d.top.r, key: d.top.k, ang: d.top.ang, share: d.share, near: d.near, sides: how, votes: opts && opts.keep ? V : null };
  }
  var api = { count: count, own: own, O: O, PRIOR: PRIOR, kind: kind, plan: plan, _: { votes: votes, decide: decide, readings: readings, sides: sides, weight: weight } };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FormCount = api;
})(typeof window !== 'undefined' ? window : this);
