/* Factive exercise form analysis: pure maths, no browser APIs.
   Input: pose landmarks per frame (pixels) + an exercise definition. Output: reps, phases, metrics, scores. */
(function (root) {
  'use strict';

  var SIDE = {
    left: { sh: 11, el: 13, wr: 15, hip: 23, kn: 25, an: 27, heel: 29, toe: 31 },
    right: { sh: 12, el: 14, wr: 16, hip: 24, kn: 26, an: 28, heel: 30, toe: 32 }
  };
  // Each measured angle and the three joints that define it (the angle is at the middle joint).
  var ANGLE_JOINTS = { elbow: ['sh', 'el', 'wr'], shoulder: ['hip', 'sh', 'el'], knee: ['hip', 'kn', 'an'], hip: ['sh', 'hip', 'kn'] };

  var ENGINE = {
    minVis: 0.5,       // landmark visibility below this is treated as "not seen"
    hystMin: 25,       // smallest swing (degrees) of the main angle that can count as a rep
    hystFrac: 0.35,    // ... or this share of the whole set's range, whichever is larger
    speedFrac: 0.10,   // a phase counts as moving above this share of its peak angular speed
    speedMin: 12,      // ... never below this many degrees per second
    partialFrac: 0.6,  // a movement under this share of the median range is treated as a partial, not a rep
    shortRatio: 0.7,   // a limb segment under this share of its usual on-screen length is pointing at the camera
    maxGapSec: 0.9,    // longest tracking gap that is filled by interpolation
    weakVis: 0.1,      // a joint hidden for a moment: the tracker's own guess of where it is, above this visibility,
    weakSec: 1.2,      // ... is used for up to this long, so that a rep is not lost behind a weight or a machine
    travelFrac: 0.4,   // share of the set's largest body travel that a real rep must have
    minRepSec: 0.5,    // a whole rep, there and back, cannot be shorter than this
    edge: 0.05         // point A and point B are read where the first and last 5% of the path are crossed
  };

  // Share of the votes from which a count is called sure or fairly sure (checked on sets that were not used for fitting).
  var SURE = { high: 0.8, medium: 0.5, near: 0.8 };

  function merge(a, b) {
    var out = {}, k;
    for (k in a) out[k] = (a[k] && typeof a[k] === 'object' && !Array.isArray(a[k])) ? merge(a[k], {}) : a[k];
    for (k in (b || {})) {
      if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k])) out[k] = merge(out[k] || {}, b[k]);
      else if (b[k] !== undefined && b[k] !== null) out[k] = b[k];
    }
    return out;
  }
  function fin(v) { return typeof v === 'number' && isFinite(v); }
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function ramp(v, full, zero) { return clamp01((v - zero) / (full - zero)); }
  function pct(arr, p) {
    var a = []; for (var i = 0; i < arr.length; i++) if (fin(arr[i])) a.push(arr[i]);
    if (!a.length) return NaN;
    a.sort(function (x, y) { return x - y; });
    var k = (a.length - 1) * p, lo = Math.floor(k), hi = Math.ceil(k);
    return a[lo] + (a[hi] - a[lo]) * (k - lo);
  }
  function mean(arr) {
    var s = 0, c = 0; for (var i = 0; i < arr.length; i++) if (fin(arr[i])) { s += arr[i]; c++; }
    return c ? s / c : NaN;
  }
  function angleAt(ax, ay, bx, by, cx, cy) {
    var ux = ax - bx, uy = ay - by, vx = cx - bx, vy = cy - by;
    var d = Math.sqrt((ux * ux + uy * uy) * (vx * vx + vy * vy));
    if (!d) return NaN;
    var c = (ux * vx + uy * vy) / d;
    return Math.acos(c > 1 ? 1 : c < -1 ? -1 : c) * 180 / Math.PI;
  }
  function interp(a, maxGap) {
    var n = a.length, i = 0;
    while (i < n) {
      if (fin(a[i])) { i++; continue; }
      var s = i; while (i < n && !fin(a[i])) i++;
      if (s > 0 && i < n && (i - s) <= maxGap) {
        var v0 = a[s - 1], v1 = a[i];
        for (var j = s; j < i; j++) a[j] = v0 + (v1 - v0) * (j - s + 1) / (i - s + 1);
      }
    }
    return a;
  }
  function smoothOnce(a, h) {
    var n = a.length, out = new Float64Array(n);
    for (var i = 0; i < n; i++) {
      if (!fin(a[i])) { out[i] = NaN; continue; }
      var s = 0, c = 0;
      for (var j = Math.max(0, i - h); j <= Math.min(n - 1, i + h); j++) if (fin(a[j])) { s += a[j]; c++; }
      out[i] = s / c;
    }
    return out;
  }
  function smooth(a, h) { return smoothOnce(smoothOnce(a, h), h); }
  // Drops single wild readings (a joint that jumps for a frame or two) before smoothing: anything far from the
  // median of its neighbours is replaced by that median.
  function despike(a, h) {
    var n = a.length, out = Float64Array.from(a), i, j;
    for (i = 0; i < n; i++) {
      if (!fin(a[i])) continue;
      var w = []; for (j = Math.max(0, i - h); j <= Math.min(n - 1, i + h); j++) if (fin(a[j])) w.push(a[j]);
      if (w.length < 5) continue;
      var m = pct(w, 0.5), d = pct(w.map(function (x) { return Math.abs(x - m); }), 0.5);
      if (Math.abs(a[i] - m) > Math.max(6, 4.5 * d)) out[i] = m;
    }
    return out;
  }

  function rawTrack(frames, idx) {
    var n = frames.length, x = new Float64Array(n), y = new Float64Array(n), v = new Float64Array(n);
    for (var i = 0; i < n; i++) {
      var p = frames[i].lm ? frames[i].lm[idx] : null;
      if (p) { x[i] = p.x; y[i] = p.y; v[i] = p.v; } else { x[i] = NaN; y[i] = NaN; v[i] = 0; }
    }
    return { x: x, y: y, v: v };
  }

  function sideStats(frames, side, names, minVis) {
    var J = SIDE[side], th = [], vs = [], ok = 0;
    for (var i = 0; i < frames.length; i++) {
      var lm = frames[i].lm; if (!lm) continue;
      var a = lm[J[names[0]]], b = lm[J[names[1]]], c = lm[J[names[2]]];
      var v = Math.min(a.v, b.v, c.v); vs.push(v);
      if (v >= minVis) { ok++; th.push(angleAt(a.x, a.y, b.x, b.y, c.x, c.y)); }
    }
    var range = th.length > 5 ? pct(th, 0.95) - pct(th, 0.05) : 0;
    var valid = frames.length ? ok / frames.length : 0, vis = vs.length ? mean(vs) : 0;
    return { range: range, valid: valid, vis: vis, score: range * valid * vis };
  }

  // Alternating turning points of s, ignoring wiggles smaller than H. Reps run max -> min -> max of s.
  function findExtrema(th, H) {
    var n = th.length, ext = [], i0 = 0;
    while (i0 < n && !fin(th[i0])) i0++;
    if (i0 >= n) return ext;
    var hi = i0, lo = i0, dir = 0;
    for (var i = i0 + 1; i < n; i++) {
      if (!fin(th[i])) {            // tracking lost: do not join movement across the hole
        closeUp(); dir = 0; ext.push({ i: i, type: 'gap' });
        while (i < n && !fin(th[i])) i++;
        if (i >= n) break; hi = lo = i; continue;
      }
      if (dir >= 0) {
        if (th[i] > th[hi]) hi = i;
        else if (th[hi] - th[i] >= H) { ext.push({ i: hi, type: 'max' }); dir = -1; lo = i; continue; }
      }
      if (dir <= 0) {
        if (th[i] < th[lo]) lo = i;
        else if (th[i] - th[lo] >= H) { ext.push({ i: lo, type: 'min' }); dir = 1; hi = i; }
      }
    }
    closeUp();
    return ext;
    // The clip may end (or tracking may drop) while the movement is returning: accept that last turning point.
    function closeUp() {
      var last = ext.length ? ext[ext.length - 1] : null;
      if (last && last.type === 'min' && dir === 1 && th[hi] - th[last.i] >= H) ext.push({ i: hi, type: 'max', tail: true });
    }
  }
  function repsFrom(s, H) {
    var ext = findExtrema(s, H), reps = [];
    for (var i = 0; i + 2 < ext.length; i++) {
      if (ext[i].type !== 'max' || ext[i + 1].type !== 'min' || ext[i + 2].type !== 'max') continue;
      reps.push({ a: ext[i].i, b: ext[i + 1].i, c: ext[i + 2].i, tail: !!ext[i + 2].tail });
    }
    return reps;
  }
  function rangeOf(a, s, e) {
    var lo = Infinity, hi = -Infinity;
    for (var i = s; i <= e; i++) if (fin(a[i])) { if (a[i] < lo) lo = a[i]; if (a[i] > hi) hi = a[i]; }
    return hi >= lo ? hi - lo : NaN;
  }

  /* When a limb is covered, the tracker often puts it in a wrong place with full confidence: the angle leaps away and leaps back,
     and one rep is read as two. A leap is a change several times faster than this set's own movement. Between a leap and the
     opposite leap that undoes it, the reading is dropped and the gap is bridged like any other. An explosive but real lift is
     fast too, but the limb keeps its length: a leap must also change the limb's length on screen by a third (la, lb). */
  function leaps(a, la, lb, dt) {
    var n = a.length, w = Math.max(2, Math.round(0.1 / dt)), d = new Float64Array(n), mv = [], i, ev = [], out = [];
    for (i = 0; i + w < n; i++) { d[i] = a[i + w] - a[i]; if (fin(d[i]) && Math.abs(d[i]) > 2) mv.push(Math.abs(d[i])); }
    var lim = Math.max(20, 3 * pct(mv, 0.7)); if (!fin(lim)) return out;
    for (i = 0; i + w < n; i++) {
      if (!(Math.abs(d[i]) >= lim)) continue;
      var sg = d[i] > 0 ? 1 : -1, s = i; while (i + 1 + w < n && d[i + 1] * sg >= lim) i++;
      ev.push({ s: s, e: i + w, sg: sg, d: a[i + w] - a[s] });
    }
    function jump(l, x, y) { return Math.min(l[x], l[y]) < 0.67 * Math.max(l[x], l[y]); }
    ev = ev.filter(function (z) { var x = Math.max(0, z.s - 1), y = Math.min(n - 1, z.e + 1); return jump(la, x, y) || jump(lb, x, y); });
    for (i = 0; i + 1 < ev.length; i++) {
      var p = ev[i], q = ev[i + 1];
      if (p.sg !== q.sg && (q.e - p.s) * dt <= 1.6 && Math.abs(a[q.e] - a[p.s]) < 0.6 * Math.max(Math.abs(p.d), Math.abs(q.d))) { out.push([p.s, q.e]); i++; }
    }
    return out;
  }

  /* ex = { primary, secondary|null, rest:'max'|'min', eccFirst:bool, criteria:[...], limits:{rom,ecc,drift,sway}, view }
     rest = where the main angle sits between reps (max = joint open). eccFirst = the rep starts with the lowering. */
  function analyze(input, ex, userOpts) {
    var o = merge(ENGINE, userOpts), frames = input.frames, dt = input.dt, n = frames.length, i, k;
    var pj = ANGLE_JOINTS[ex.primary], FC = o.count === false ? null : (root.FormCount || (typeof require === 'function' ? require('./count.js') : null)), K = FC && FC.count(frames, dt, ex);
    var ks = K && K.sides !== 'turns' ? { L: 'left', R: 'right' }[K.key.slice(-1)] : null;   // the side the count was read from
    var stats = { left: sideStats(frames, 'left', pj, o.minVis), right: sideStats(frames, 'right', pj, o.minVis) };
    var side = (userOpts && (userOpts.side === 'left' || userOpts.side === 'right')) ? userOpts.side
      : ks ? ks : (stats.left.score >= stats.right.score ? 'left' : 'right');
    var J = SIDE[side];

    // Joints this exercise needs. A frame is used only when all of them are seen clearly.
    var need = {}; pj.forEach(function (x) { need[x] = 1; });
    need.sh = 1; need.hip = 1;
    // The "keep it still" angle is optional: if its joints are hidden in most frames where the main angle is visible
    // (e.g. dark trousers on a dark floor), it is dropped for this clip instead of throwing the whole clip away.
    var secondaryDropped = false;
    if (ex.secondary) {
      var extra = ANGLE_JOINTS[ex.secondary].filter(function (x) { return !need[x]; });
      if (extra.length) {
        var bT = Object.keys(need).map(function (x) { return rawTrack(frames, J[x]); }), eT = extra.map(function (x) { return rawTrack(frames, J[x]); }), nb = 0, ne = 0;
        for (i = 0; i < n; i++) {
          var vb = 1, ve = 1; bT.forEach(function (q) { vb = Math.min(vb, q.v[i]); }); eT.forEach(function (q) { ve = Math.min(ve, q.v[i]); });
          if (vb >= o.minVis) { nb++; if (ve >= o.minVis) ne++; }
        }
        if (nb > 0 && ne < 0.5 * nb) {
          secondaryDropped = true; ex = merge(ex, {}); ex.secondary = null;
          ex.criteria = ex.criteria.filter(function (c) { return c !== 'drift'; });
        }
      }
      if (ex.secondary) ANGLE_JOINTS[ex.secondary].forEach(function (x) { need[x] = 1; });
    }
    var names = Object.keys(need), T = {};
    names.forEach(function (x) { T[x] = rawTrack(frames, J[x]); });
    // Each joint stands on its own: a hidden hip must not throw away a rep of an arm that is in plain sight.
    var validCount = 0, visSum = 0;
    for (i = 0; i < n; i++) {
      var v = 1; for (k = 0; k < pj.length; k++) v = Math.min(v, T[pj[k]].v[i]);
      visSum += v; if (v >= o.minVis) validCount++;
    }
    names.forEach(function (x) {
      var q = T[x], a = 0, b, m, main = pj.indexOf(x) >= 0;
      while (a < n) {
        if (q.v[a] >= o.minVis) { a++; continue; }
        b = a; while (b < n && q.v[b] < o.minVis) b++;
        var brief = main && a > 0 && b < n && (b - a) * dt <= o.weakSec;
        for (m = a; m < b; m++) if (!(brief && q.v[m] >= o.weakVis)) { q.x[m] = NaN; q.y[m] = NaN; }
        a = b;
      }
    });
    var pq = pj.map(function (x) { return T[x]; }), rawA = new Float64Array(n), spk = Math.max(3, Math.round(0.1 / dt));
    for (i = 0; i < n; i++) rawA[i] = pq.every(function (q) { return fin(q.x[i]); }) ? angleAt(pq[0].x[i], pq[0].y[i], pq[1].x[i], pq[1].y[i], pq[2].x[i], pq[2].y[i]) : NaN;
    var len = function (u, z) { var l = new Float64Array(n); for (var m = 0; m < n; m++) l[m] = Math.sqrt(Math.pow(u.x[m] - z.x[m], 2) + Math.pow(u.y[m] - z.y[m], 2)); return despike(l, spk); };
    leaps(despike(rawA, spk), len(pq[0], pq[1]), len(pq[2], pq[1]), dt).forEach(function (z) { for (var m = z[0]; m <= z[1]; m++) pq.forEach(function (q) { q.x[m] = NaN; q.y[m] = NaN; }); });
    var hiddenN = 0; for (i = 0; i < n; i++) if (!pq.every(function (q) { return fin(q.x[i]) && q.v[i] >= o.minVis; })) hiddenN++;
    var maxGap = Math.max(1, Math.round(o.maxGapSec / dt)), h = Math.max(1, Math.round(0.035 / dt)), hs = Math.max(3, Math.round(0.1 / dt));
    names.forEach(function (x) { T[x].x = smooth(interp(despike(T[x].x, hs), maxGap), h); T[x].y = smooth(interp(despike(T[x].y, hs), maxGap), h); });

    // Which way the person faces (+1 = towards the right edge of the picture). Only sets the sign of the live read-outs.
    var toe = rawTrack(frames, J.toe), heel = rawTrack(frames, J.heel), nose = rawTrack(frames, 0), fd = [];
    for (i = 0; i < n; i++) if (toe.v[i] >= o.minVis && heel.v[i] >= o.minVis) fd.push(toe.x[i] - heel.x[i]);
    if (fd.length < 5) { fd = []; for (i = 0; i < n; i++) if (fin(nose.x[i]) && fin(T.sh.x[i])) fd.push(nose.x[i] - T.sh.x[i]); }
    var facing = (pct(fd, 0.5) >= 0) ? 1 : -1;

    var ang = {}, t = new Float64Array(n), lean = new Float64Array(n), phi = null;
    Object.keys(ANGLE_JOINTS).forEach(function (a) {
      var q = ANGLE_JOINTS[a]; if (!T[q[0]] || !T[q[1]] || !T[q[2]]) return;
      var arr = new Float64Array(n);
      for (var m = 0; m < n; m++) arr[m] = fin(T[q[0]].x[m]) && fin(T[q[1]].x[m]) && fin(T[q[2]].x[m]) ? angleAt(T[q[0]].x[m], T[q[0]].y[m], T[q[1]].x[m], T[q[1]].y[m], T[q[2]].x[m], T[q[2]].y[m]) : NaN;
      ang[a] = arr;
    });
    if (T.el) phi = new Float64Array(n);
    for (i = 0; i < n; i++) {
      t[i] = frames[i].t;
      var sx = T.sh.x[i], sy = T.sh.y[i], hx = T.hip.x[i], hy = T.hip.y[i];
      if (!fin(sx) || !fin(hx)) { lean[i] = NaN; if (phi) phi[i] = NaN; continue; }
      lean[i] = -facing * Math.atan2(sx - hx, -(sy - hy)) * 180 / Math.PI;            // + = leaning back
      if (phi) {
        var dx = hx - sx, dy = hy - sy, ux = T.el.x[i] - sx, uy = T.el.y[i] - sy;
        phi[i] = -facing * Math.atan2(dx * uy - dy * ux, dx * ux + dy * uy) * 180 / Math.PI;   // + = elbow in front of the torso
      }
    }
    var P = ang[ex.primary];
    // For a "keep it still" check the signed upper-arm angle is used, so a swing through the torso line is fully counted.
    var S2 = ex.secondary ? (ex.secondary === 'shoulder' && phi ? phi : ang[ex.secondary]) : null;

    // Scale from the person's height: eye-to-ankle is about 0.897 of stature (eye 0.936, ankle 0.039).
    var cmPerPx = null;
    if (o.heightCm > 0) {
      var le = rawTrack(frames, 2), re = rawTrack(frames, 5), la = rawTrack(frames, 27), ra = rawTrack(frames, 28), bp = [];
      for (i = 0; i < n; i++) if (Math.min(le.v[i], re.v[i]) >= o.minVis && Math.max(la.v[i], ra.v[i]) >= o.minVis) {
        var ay = la.v[i] >= ra.v[i] ? la.y[i] : ra.y[i];
        bp.push(ay - (le.y[i] + re.y[i]) / 2);
      }
      var bodyPx = pct(bp, 0.5);
      if (bp.length >= 5 && bodyPx > 50) cmPerPx = 0.897 * o.heightCm / bodyPx;
    }

    // Reps: s is the main angle turned so that the rest position is always a maximum.
    var setRange = pct(P, 0.95) - pct(P, 0.05);
    var H = Math.max(o.hystMin, o.hystFrac * (fin(setRange) ? setRange : 0));
    var neg = new Float64Array(n); for (i = 0; i < n; i++) neg[i] = -P[i];
    var rMax = repsFrom(P, H), rMin = repsFrom(neg, H);
    // Which end is the rest position? The reading with more reps wins (a clip that starts at the other end gives one
    // more rep that way). But when the exercise's usual reading has evenly timed reps and the other one does not,
    // the extra "rep" is a pause or set-up movement, so the usual reading is kept.
    function cv(list) {
      if (list.length < 2) return NaN;
      var d = list.map(function (x) { return x.c - x.a; }), m = mean(d), sq = 0;
      d.forEach(function (x) { sq += (x - m) * (x - m); });
      return Math.sqrt(sq / d.length) / m;
    }
    var usual = ex.rest === 'min' ? rMin : rMax, other = ex.rest === 'min' ? rMax : rMin, rest = ex.rest;
    if (other.length > usual.length && !(usual.length >= 2 && cv(other) - cv(usual) > 0.25)) rest = ex.rest === 'min' ? 'max' : 'min';
    var s = rest === 'max' ? P : neg, reps = rest === 'max' ? rMax : rMin;
    // If the clip turned out to rest at the other end, the first half of each rep is the other phase.
    var eccFirst = rest === ex.rest ? !!ex.eccFirst : !ex.eccFirst;

    /* The voted count (count.js) decides which movements are reps; everything below measures those. Its reading is turned so that the
       rest position is a maximum, and a reading that is a distance is stretched to 90 "degrees" for the set's usual rep. */
    if (K) {
      var turned = function (z) {
        var am = pct(z.p.map(function (x) { return Math.max(x.L, x.R); }), 0.5), f = z.ang ? 1 : 90 / am, y = new Float64Array(n); for (var m = 0; m < n; m++) y[m] = -z.s[m] * f; return y;
      }, src = {};
      if (K.sides === 'turns') ['left', 'right'].forEach(function (sd) { var p = K.reps.filter(function (x) { return x.side === sd; }); if (p.length) src[sd] = turned({ p: p, s: p[0].s, ang: p[0].ang }); });
      else src.one = turned({ p: K.reps, s: K.s, ang: K.ang });
      var on = 0, off = n - 1; while (on < n && !frames[on].lm) on++; while (off > on && !frames[off].lm) off--;   // when the person is on screen
      reps = K.reps.map(function (x, k) {
        var half = (k === 0 && x.L < 0.7 * x.R && x.a <= on + 3) || (k === K.reps.length - 1 && x.R < 0.7 * x.L && x.c >= off - 3);   // cut off by the video: counted, but its time is unknown
        return { a: x.a, b: x.b, c: x.c, half: half, arm: x.side || null, own: src[x.side || 'one'] };
      });
      // One more try after the last rep that did not get there: kept as a partial, it tells of failure.
      if (src.one) {
        var last = reps[reps.length - 1], amp = pct(reps.map(function (x) { return src.one[x.a] - src.one[x.b]; }), 0.5), more = repsFrom(src.one, 0.2 * amp).filter(function (x) { return x.a >= last.c - 2; })[0];
        if (more && (more.b - last.b) * dt < 8) { more.own = src.one; more.arm = null; more.after = true; reps.push(more); }
      }
      s = src.one || src[Object.keys(src)[0]]; rest = ex.rest; eccFirst = !!ex.eccFirst;
    }
    function speeds(s) { var vel = new Float64Array(n);
    for (i = 0; i < n; i++) {
      var i1 = Math.max(0, i - w), i2 = Math.min(n - 1, i + w);
      vel[i] = (fin(s[i1]) && fin(s[i2]) && i2 > i1) ? (s[i2] - s[i1]) / ((i2 - i1) * dt) : NaN;
    } return vel; }
    var w = Math.max(1, Math.round(0.05 / dt)), vel = speeds(s);
    var kept = [];
    reps.forEach(function (Q) { if (!Q.own) Q.own = s; var f = kept.filter(function (z) { return z.s === Q.own; })[0]; if (!f) kept.push(f = { s: Q.own, v: Q.own === s ? vel : speeds(Q.own) }); Q.vel = f.v; });
    /* One phase, from turning point st to turning point en. The clock starts where the first 5% of the path is crossed and
       stops where the last 5% begins, read between frames, so waiting at either end is never counted as moving.
       A joint that creeps while resting is cut off by the speed check, which only applies near the two ends: a slow
       "sticking point" in the middle of a hard rep stays inside the rep. */
    function moving(st, en, s, vel) {
      var p0 = s[st], d = s[en] - p0, pk = 0, j, mid = -1, u = function (k) { return (s[k] - p0) / d; };
      for (j = st; j <= en; j++) { if (Math.abs(vel[j]) > pk) pk = Math.abs(vel[j]); if (mid < 0 && u(j) >= 0.5) mid = j; }
      var avg = 0; if (mid < 0) mid = (st + en) >> 1;
      var thr = Math.max(o.speedMin / 2, o.speedFrac * 0.6 * pk), i0 = mid, i1 = mid, sg = d < 0 ? -1 : 1;
      while (i0 > st && u(i0) > o.edge && !(u(i0) < 0.15 && sg * vel[i0] < thr)) i0--;
      while (i1 < en && u(i1) < 1 - o.edge && !(u(i1) > 0.85 && sg * vel[i1] < thr)) i1++;
      function cross(level, lo, hi) {          // exact moment, between two frames, at which the level is passed
        for (var k = lo; k < hi; k++) if (u(k) <= level && u(k + 1) > level) return k + (level - u(k)) / (u(k + 1) - u(k));
        return NaN;
      }
      var f0 = u(i0) <= o.edge && i0 < mid ? cross(o.edge, i0, mid) : i0, f1 = i1 > mid && u(i1) >= 1 - o.edge ? cross(1 - o.edge, i1 - 1, i1) : i1;
      if (!fin(f0)) f0 = i0; if (!fin(f1)) f1 = i1;
      // Speed over the middle 80% of the path: the steadiest reading, used to compare reps with each other.
      var c0 = cross(0.1, i0, mid), c1 = NaN; for (j = mid; j < i1; j++) if (u(j) <= 0.9 && u(j + 1) > 0.9) { c1 = j + (0.9 - u(j)) / (u(j + 1) - u(j)); break; }
      var core = fin(c0) && fin(c1) && c1 > c0 ? Math.abs(d) * 0.8 / ((c1 - c0) * dt) : Math.abs(d) / Math.max(dt, (f1 - f0) * dt);
      // The soft start and stop hide in that 5%. Typical lifts spend about 30% of their time there (between a fully soft and
      // an abrupt start), so it is added back evenly at both ends, never past the turning points.
      if (fin(c0) && fin(c1) && f1 > f0) {
        var more = (f1 - f0) * (1 / 0.7 - 1) / 2;
        f0 = Math.max(st, f0 - more); f1 = Math.min(en, f1 + more); i0 = Math.round(f0); i1 = Math.round(f1);
      }
      avg = Math.abs(d) / Math.max(dt, (f1 - f0) * dt);
      return { s: i0, e: i1, thr: Math.max(o.speedMin, o.speedFrac * pk), time: (f1 - f0) * dt, f0: f0, f1: f1, core: core, burst: pk / avg };
    }
    reps.forEach(function (Q) {
      var m1 = moving(Q.a, Q.b, Q.own, Q.vel), m2 = moving(Q.b, Q.c, Q.own, Q.vel);
      Q.i1s = m1.s; Q.i1e = m1.e; Q.i2s = m2.s; Q.i2e = m2.e; Q.thr = m1.thr; Q.m1 = m1; Q.m2 = m2;
    });
    var wrist = T.wr || null;
    for (var r = 0; r < reps.length; r++) {
      var R = reps[r], j, nx = reps[r + 1], end, cut = false, vel = R.vel;
      if (nx && nx.a === R.c) end = nx.i1s;
      else {
        end = R.i2e; for (j = R.i2e + 1; j < n && fin(vel[j]) && Math.abs(vel[j]) < R.thr; j++) end = j;
        cut = R.tail || end >= n - 1 - w || !fin(vel[end + 1]);
      }
      var t1 = R.m1.time, t2 = R.m2.time, mc = eccFirst ? R.m2 : R.m1, me = eccFirst ? R.m1 : R.m2;
      R.n = r + 1; R.include = true; R.iEnd = end; R.eccFirst = eccFirst;
      R.tStart = t[R.i1s]; R.tEnd = t[end];
      R.startAng = P[R.a]; R.turnAng = P[R.b]; R.rom = Math.abs(R.own[R.a] - R.own[R.b]);
      R.con = eccFirst ? t2 : t1; R.ecc = eccFirst ? t1 : t2;
      R.peak = Math.max(0, R.m2.f0 - R.m1.f1) * dt; R.speed = R.rom / Math.max(dt, R.con); R.core = mc.core; R.burst = me.burst; R.btm = (end - R.i2e) * dt; R.cut = cut;
      R.drift = S2 ? rangeOf(S2, R.i1s, R.i2e) : NaN; R.sway = rangeOf(lean, R.i1s, R.i2e);
      var cs = eccFirst ? R.i2s : R.i1s, ce = eccFirst ? R.i2e : R.i1e;
      R.degSpeed = R.con > 0 ? Math.abs(R.own[ce] - R.own[cs]) / R.con : NaN;
      R.cmSpeed = null;
      if (cmPerPx && wrist && R.con > 0) {
        var dist = 0; for (j = cs + 1; j <= ce; j++) dist += Math.sqrt(Math.pow(wrist.x[j] - wrist.x[j - 1], 2) + Math.pow(wrist.y[j] - wrist.y[j - 1], 2));
        R.cmSpeed = dist / R.con * cmPerPx;
      }
      scoreRep(R, ex);
    }

    if (K) reps.forEach(function (x) { x.partial = !!x.after; x.blip = false; x.include = !x.partial; delete x.own; delete x.vel; });
    else {
    // A movement far shorter than the set's typical rep (e.g. picking up the bar) is marked partial and left out by default.
    // Nobody lifts and returns a weight in under half a second: such a "rep" is the tracker's point jumping. The same goes
    // for one that lasts under a third of the set's typical rep.
    var spans = reps.map(function (x) { return (x.i2e - x.i1s) * dt; });
    var medSpan = pct(spans.filter(function (d) { return d >= o.minRepSec; }), 0.5);
    reps.forEach(function (x, k) { x.blip = spans[k] < o.minRepSec || spans[k] < medSpan / 3; });
    // Second opinion, from the body's position instead of the joint's angle. In a squat or lunge the shoulders really go down
    // towards the feet; in a pull-up, pulldown or push-up the shoulders and hands really come closer. Bending a knee to step
    // or walk out does neither, so a "rep" with under 40% of the set's largest such travel is not one.
    var travel = bodyTravel(frames, ex.id, n, Math.max(1, Math.round(0.1 / dt)));
    if (travel) {
      var dips = reps.map(function (x) { return Math.max(travel[x.a], travel[x.c]) - travel[x.b]; }), big = Math.max.apply(null, dips.filter(fin));
      if (big >= 0.25) reps.forEach(function (x, k) { if (fin(dips[k]) && dips[k] < o.travelFrac * big) x.blip = true; });
    }
    var medRom = pct(reps.filter(function (x) { return !x.blip; }).map(function (x) { return x.rom; }), 0.5);
    reps.forEach(function (x) { x.partial = x.blip || (reps.length >= 3 && x.rom < o.partialFrac * medRom); if (x.partial) x.include = false; });
    // Getting into position: a first movement clearly bigger than every later rep, with a long wait after it, is not a rep.
    if (reps.length >= 4) {
      var f = reps[0], later = reps.slice(1), rest1 = later.slice(0, -1).map(function (x) { return x.btm; });
      if (f.rom > 1.2 * Math.max.apply(null, later.map(function (x) { return x.rom; })) && f.btm > 0.8 && f.btm > 2 * pct(rest1, 0.5)) { f.partial = true; f.include = false; }
    }
    }

    // Foreshortening: a limb moving in the camera's plane keeps its length on screen. If one of the two segments of the
    // main angle shrinks a lot, the limb is pointing towards or away from the camera and the 2D angle cannot be trusted.
    var pA = T[pj[0]], pB = T[pj[1]], pC = T[pj[2]], l1 = new Float64Array(n), l2 = new Float64Array(n), ratio = new Float64Array(n);
    for (i = 0; i < n; i++) {
      l1[i] = fin(pB.x[i]) && fin(pA.x[i]) ? Math.sqrt(Math.pow(pA.x[i] - pB.x[i], 2) + Math.pow(pA.y[i] - pB.y[i], 2)) : NaN;
      l2[i] = fin(pB.x[i]) && fin(pC.x[i]) ? Math.sqrt(Math.pow(pC.x[i] - pB.x[i], 2) + Math.pow(pC.y[i] - pB.y[i], 2)) : NaN;
    }
    var ref1 = pct(l1, 0.9), ref2 = pct(l2, 0.9), inRep = 0, shortN = 0;
    for (i = 0; i < n; i++) ratio[i] = fin(l1[i]) && fin(l2[i]) ? Math.min(l1[i] / ref1, l2[i] / ref2) : NaN;
    reps.forEach(function (x) {
      var seg = []; for (var m = x.i1s; m <= x.i2e; m++) if (fin(ratio[m])) { seg.push(ratio[m]); inRep++; if (ratio[m] < o.shortRatio) shortN++; }
      x.flat = pct(seg, 0.05); x.unreliable = x.flat < o.shortRatio - 0.1;
    });

    // Camera angle: shoulder-to-shoulder width against torso length is small from the side, large from the front.
    var os = rawTrack(frames, side === 'left' ? 12 : 11), sr = [];
    for (i = 0; i < n; i++) if (fin(T.sh.x[i]) && fin(T.hip.x[i]) && os.v[i] > 0) {
      var tl = Math.sqrt(Math.pow(T.sh.x[i] - T.hip.x[i], 2) + Math.pow(T.sh.y[i] - T.hip.y[i], 2));
      if (tl > 0) sr.push(Math.abs(os.x[i] - T.sh.x[i]) / tl);
    }
    var q = { secondaryDropped: secondaryDropped, hiddenFrac: n ? hiddenN / n : 0, validFrac: n ? validCount / n : 0, visMean: n ? visSum / n : 0, sideRatio: pct(sr, 0.5), fps: 1 / dt,
      width: input.width, height: input.height, detected: 0 };
    for (i = 0; i < n; i++) if (frames[i].lm) q.detected++;
    q.detectedFrac = n ? q.detected / n : 0;
    q.viewOk = ex.view === 'side' ? !(q.sideRatio > 0.35) : ex.view === 'front' ? !(q.sideRatio < 0.5) : true;
    q.viewBad = ex.view === 'side' ? q.sideRatio > 0.6 : ex.view === 'front' ? q.sideRatio < 0.5 : false;
    q.shortFrac = inRep ? shortN / inRep : 0;
    q.level = (q.validFrac < 0.8 || q.viewBad || q.shortFrac > 0.2 || !reps.length) ? 'low'
      : (q.validFrac >= 0.95 && q.viewOk && q.visMean >= 0.8 && q.shortFrac <= 0.05) ? 'high' : 'medium';

    // With a vote, the vote says how sure the count is. The camera angle no longer decides, because depth and body distances are read too.
    if (K) {
      q.sure = K.share; q.near = K.near; q.sides = K.sides; q.each = K.each || null; q.key = K.key;
      q.level = K.share >= SURE.high ? 'high' : K.share >= SURE.medium && K.near >= SURE.near ? 'medium' : 'low';
    }
    return { side: side, sideStats: stats, facing: facing, dt: dt, n: n, H: H, cmPerPx: cmPerPx, opts: o, ex: ex, rest: rest,
      series: { t: t, primary: P, secondary: S2, lean: lean, s: s, T: T }, joints: J, reps: reps, quality: q };
  }

  // Height of the shoulders over the feet (squat, lunge) or distance in height between shoulders and hands (pull-up, pulldown,
  // push-up), in trunk lengths, steadied over a short window. Null when the exercise has no such travel or it was not seen.
  function bodyTravel(frames, id, n, w) {
    var legs = id === 'squat' || id === 'lunge';
    if (!legs && id !== 'lat_pulldown' && id !== 'pushup') return null;
    var y = [], trunk = [], out = new Float64Array(n), i;
    for (i = 0; i < n; i++) {
      var m = frames[i].lm; y.push(NaN); if (!m) continue;
      var sh = (m[11].y + m[12].y) / 2, far = legs ? Math.max(m[27].y, m[28].y) : (m[15].y + m[16].y) / 2;
      var seen = Math.max(m[11].v, m[12].v) >= 0.5 && (legs ? Math.max(m[27].v, m[28].v) >= 0.3 : Math.max(m[15].v, m[16].v) >= 0.6);
      if (!seen) continue;
      y[i] = Math.abs(far - sh);
      trunk.push(Math.hypot((m[23].x + m[24].x - m[11].x - m[12].x) / 2, (m[23].y + m[24].y - m[11].y - m[12].y) / 2));
    }
    var T0 = pct(trunk, 0.8);
    if (trunk.length < 0.7 * n || !(T0 > 0)) return null;
    for (i = 0; i < n; i++) out[i] = pct(y.slice(Math.max(0, i - w), i + w + 1), 0.5) / T0;
    return out;
  }

  // Each enabled criterion is worth the same share of 100.
  function scoreRep(R, ex) {
    var L = ex.limits, crit = ex.criteria, max = 100 / crit.length, s = {}, total = 0;
    var val = { rom: R.rom, ecc: R.ecc, drift: R.drift, sway: R.sway };
    crit.forEach(function (k) { var x = max * ramp(val[k], L[k].full, L[k].zero); s[k] = fin(x) ? x : 0; total += s[k]; });
    R.scores = s; R.max = max; R.score = total;
    R.lost = crit.map(function (k) { return [k, max - s[k]]; }).filter(function (x) { return x[1] >= 0.5; }).sort(function (x, y) { return y[1] - x[1]; });
    return R;
  }

  function summarize(reps, ex) {
    var rs = reps.filter(function (r) { return r.include; }), m = rs.length;
    if (!m) return { count: 0 };
    function avg(list, key) { return mean(list.map(function (r) { return typeof key === 'function' ? key(r) : r[key]; })); }
    var best = rs[0], worst = rs[0];
    rs.forEach(function (r) { if (r.score > best.score) best = r; if (r.score < worst.score) worst = r; });
    var half = Math.floor(m / 2), A = rs.slice(0, half), B = rs.slice(m - half);
    var keys = ['score', 'rom', 'con', 'ecc', 'drift', 'sway', 'degSpeed', 'startAng', 'turnAng'], out = { count: m, best: best, worst: worst, avg: {}, first: {}, second: {} };
    keys.forEach(function (k) { out.avg[k] = avg(rs, k); if (half) { out.first[k] = avg(A, k); out.second[k] = avg(B, k); } });
    out.half = half;
    out.lost = ex.criteria.map(function (k) { return [k, rs[0].max - avg(rs, function (r) { return r.scores[k]; })]; })
      .sort(function (x, y) { return y[1] - x[1]; });
    out.speedChange = (m >= 2 && rs[0].degSpeed > 0) ? (rs[m - 1].degSpeed - rs[0].degSpeed) / rs[0].degSpeed : NaN;
    return out;
  }

  // Speeds with the noise taken out: after the fastest rep, speed can only hold or fall (pool-adjacent-violators fit).
  function fallingFit(v) {
    var out = []; v.forEach(function (x) {
      out.push({ s: x, c: 1 });
      while (out.length > 1 && out[out.length - 2].s / out[out.length - 2].c < out[out.length - 1].s / out[out.length - 1].c) { var z = out.pop(), y = out[out.length - 1]; y.s += z.s; y.c += z.c; }
    });
    var r = []; out.forEach(function (b) { for (var i = 0; i < b.c; i++) r.push(b.s / b.c); }); return r;
  }

  /* How close the set came to muscle failure, from how much the lifting speed fell between the fastest rep and the last.
     Speed loss follows closeness to failure well within a set (Gonzalez-Badillo 2017, Rodriguez-Rosell 2020) but differs
     between people and exercises (Mansfield 2023, Jukic 2024), so the answer is a zone, never an exact number of reps.
     Legs reach failure at a smaller speed loss than arms and chest, hence two sets of cut-offs. The cut-offs are approximate. */
  var ZONES = { upper: [0.20, 0.35, 0.50], lower: [0.15, 0.28, 0.42] };
  function effort(res) {
    var rs = res.reps.filter(function (r) { return r.include && !r.half; }), m = rs.length, out = { zone: null, loss: NaN, why: '', sure: 'low', failed: false };
    if (m < 4) { out.why = 'few'; return out; }
    if (res.quality.level === 'low') { out.why = 'video'; return out; }
    var v = rs.map(function (r) { return r.speed; }), top = 0, i;
    if (!v.every(fin)) { out.why = 'video'; return out; }
    // The fastest rep is looked for in the first two thirds; a rep that is faster only because it was cut short is not used.
    var med = pct(rs.map(function (r) { return r.rom; }), 0.5);
    for (i = 1; i < Math.ceil(m * 2 / 3); i++) if (v[i] > v[top] && rs[i].rom > 0.85 * med) top = i;
    // The start speed is the mean of the two fastest early reps, so one lucky reading cannot make the set look more tired than it was.
    var early = v.slice(0, Math.max(2, Math.ceil(m / 2))).sort(function (a, b) { return b - a; }), base = Math.min(v[top], (early[0] + early[1]) / 2);
    var fit = fallingFit([base].concat(v.slice(top + 1))), last = fit[fit.length - 1]; out.loss = Math.max(0, 1 - last / fit[0]); out.top = rs[top].n;
    // A last lift that starts, slows right down and does not get there is failure itself.
    var after = res.reps[res.reps.length - 1];
    if (after && after.partial && !after.eccFirst && !after.unreliable && after.n > rs[m - 1].n && after.rom > 0.25 * med && after.speed < 0.6 * fit[0]) out.failed = true;
    var cut = ZONES[res.ex.group === 'الأرجل' ? 'lower' : 'upper'];
    out.zone = out.failed || out.loss >= cut[2] ? 3 : out.loss >= cut[1] ? 2 : out.loss >= cut[0] ? 1 : 0; out.cut = cut;
    // How far the reading can be trusted: scatter around the falling line, and whether he lifted slowly on purpose from the start.
    var sq = 0; fit.forEach(function (x, k) { var e = ((k ? v[top + k] : base) - x) / fit[0]; sq += e * e; }); out.scatter = Math.sqrt(sq / fit.length);
    out.slowStart = pct(rs.slice(0, 3).map(function (r) { return r.con; }), 0.5) > 2;
    out.sure = out.failed ? 'high' : out.scatter > 0.12 || (out.slowStart && out.zone < 2) ? 'low' : out.scatter < 0.06 && m >= 6 && res.quality.level === 'high' ? 'high' : 'medium';
    return out;
  }

  /* Tempo: A to B is the lift, B to A is the way back. target = { con, ecc } in seconds, the least time that counts as controlled.
     A rep passes when both ways take at least the target, less 0.15 s for the camera's own error. */
  function tempo(res, target) {
    var rs = res.reps.filter(function (r) { return r.include; }), tol = 0.15, n = { con: 0, ecc: 0, both: 0 };
    rs.forEach(function (r) {
      r.okCon = r.con >= target.con - tol; r.okEcc = r.ecc >= target.ecc - tol; r.ok = r.okCon && r.okEcc;
      if (r.okCon) n.con++; if (r.okEcc) n.ecc++; if (r.ok) n.both++;
    });
    var m = rs.length, med = function (k) { return pct(rs.map(function (r) { return r[k]; }), 0.5); };
    return { count: m, con: med('con'), ecc: med('ecc'), ok: n, share: m ? n.both / m : 0, target: target,
      worst: n.both === m ? null : n.ecc <= n.con ? 'ecc' : 'con' };
  }

  var api = { effort: effort, tempo: tempo, ZONES: ZONES, analyze: analyze, scoreRep: scoreRep, summarize: summarize, ENGINE: ENGINE, SIDE: SIDE, ANGLE_JOINTS: ANGLE_JOINTS, merge: merge };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FormAnalysis = api;
})(typeof window !== 'undefined' ? window : this);
