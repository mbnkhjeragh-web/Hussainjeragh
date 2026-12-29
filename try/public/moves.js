/* Moving figures: a simple person doing each of the 21 exercises, with the working muscle glowing as it contracts.
   Angles are absolute: 0 = down, 90 = right (the way the person faces), 180 = up, -90 = left.
   Each move has two poses: r = resting end, w = working end. eccFirst comes from exercises.js. */
(function (root) {
  'use strict';
  var L = { tor: 54, ua: 31, fa: 29, th: 47, sh: 45 }, D = Math.PI / 180;
  var C = { far: '#343a45', body: '#5b6270', line: '#14161a', edge: '#828a99', red: [241, 59, 59], kit: '#c9ced6', kit2: '#8a919d' };
  function pt(p, a, l) { return [p[0] + l * Math.sin(a * D), p[1] + l * Math.cos(a * D)]; }
  function mix(a, b, t) { return typeof a === 'number' ? a + (b - a) * t : a.map(function (x, i) { return x + (b[i] - x) * t; }); }
  function n(v) { return v.toFixed(1); }
  function ang(a, b) { return Math.atan2(b[0] - a[0], b[1] - a[1]) / D; }
  // Middle joint of a two-part limb that must reach from a to b. dir = which side it bends to.
  function ik(a, b, l1, l2, dir) {
    var d = Math.min(l1 + l2 - .2, Math.hypot(b[0] - a[0], b[1] - a[1])), k = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - k * k)), g = ang(a, b);
    var m = pt(a, g, k); return pt(m, g + 90 * dir, h);
  }

  // ---- side view. hip or shoulder point, torso angle, then arm / leg by angles [upper, lower] or by the point to reach.
  var STAND = { hip: [117, 117.5], t: 180, foot: [116, 213] };
  function w(a, b) { var o = {}, k; for (k in a) o[k] = a[k]; for (k in b) o[k] = b[k]; return o; }
  var M = {
    biceps_curl: { r: w(STAND, { arm: [2, 12] }), w: w(STAND, { arm: [8, 152] }), kit: 'db' },
    triceps_pushdown: { r: w(STAND, { t: 174, arm: [10, 118] }), w: w(STAND, { t: 174, arm: [8, 14] }), kit: 'cableTop' },
    triceps_overhead: { r: w(STAND, { arm: [172, 312] }), w: w(STAND, { arm: [174, 182] }), kit: 'db' },
    front_raise: { r: w(STAND, { arm: [6, 10] }), w: w(STAND, { arm: [88, 94] }), kit: 'db' },
    chest_press_machine: { r: { hip: [92, 160], t: 184, hand: [118, 124], leg: [88, 4], bend: -1 }, w: { hip: [92, 160], t: 184, hand: [146, 116], leg: [88, 4], bend: -1 }, kit: 'press' },
    bench_press: { r: { hip: [138, 158], t: -90, hand: [90, 99], foot: [186, 213], bend: -1 }, w: { hip: [138, 158], t: -90, hand: [92, 143], foot: [186, 213], bend: -1 }, kit: 'bench' },
    pushup: { r: { sh: [82, 150], ankle: [207, 203], hand: [84, 210], bend: 1 }, w: { sh: [76, 185], ankle: [207, 203], hand: [84, 210], bend: 1 }, kit: 'floor' },
    incline_bench: { r: { hip: [122, 164], t: 228, hand: [86, 74], foot: [172, 213], bend: -1 }, w: { hip: [122, 164], t: 228, hand: [98, 118], foot: [172, 213], bend: -1 }, kit: 'incline' },
    incline_press_machine: { r: { hip: [92, 160], t: 186, hand: [112, 108], leg: [88, 4], bend: -1 }, w: { hip: [92, 160], t: 186, hand: [136, 78], leg: [88, 4], bend: -1 }, kit: 'press' },
    low_cable_fly: { r: w(STAND, { arm: [-12, 6] }), w: w(STAND, { arm: [84, 104] }), kit: 'cableLow' },
    seated_row: { r: { hip: [84, 164], t: 172, hand: [146, 126], foot: [164, 184], bend: -1 }, w: { hip: [84, 164], t: 184, hand: [103, 140], foot: [164, 184], bend: -1 }, kit: 'row' },
    squat: { r: w(STAND, { t: 176, hand: [126, 80], bend: -1 }), w: { hip: [86, 167], t: 150, hand: [119, 126], foot: [116, 213], bend: -1 }, kit: 'bar' },
    lunge: { r: { hip: [116, 126], t: 180, arm: [2, 4], foot: [146, 213], foot2: [84, 206] }, w: { hip: [116, 162], t: 178, arm: [2, 4], foot: [146, 213], foot2: [74, 206] }, kit: 'db' },
    leg_press: { r: { hip: [92, 178], t: 222, arm: [40, 70], foot: [152, 113] }, w: { hip: [92, 178], t: 222, arm: [40, 70], foot: [120, 145] }, kit: 'sled' },
    leg_extension: { r: { hip: [88, 156], t: 190, arm: [14, 24], leg: [90, -6] }, w: { hip: [88, 156], t: 190, arm: [14, 24], leg: [90, 82] }, kit: 'chair' },
    leg_curl: { r: { hip: [122, 154], t: -92, arm: [-30, -60], leg: [92, 92] }, w: { hip: [122, 154], t: -92, arm: [-30, -60], leg: [92, 196] }, kit: 'lie' },
    rdl: { r: w(STAND, { arm: [3, 3] }), w: { hip: [90, 123], t: 106, arm: [0, 0], foot: [116, 213] }, kit: 'barHand' },
    hip_thrust: { r: { sh: [74, 158], hip: [112, 193], hand: [106, 180], foot: [166, 213], bend: 1 }, w: { sh: [72, 154], hip: [126, 156], hand: [120, 143], foot: [166, 213], bend: 1 }, kit: 'thrust' },
    // ---- front view: angles of the right-hand arm, mirrored on the other side
    lateral_raise: { front: 1, r: { arm: [10, 14] }, w: { arm: [88, 92] }, kit: 'db' },
    shoulder_press: { front: 1, r: { arm: [72, 176] }, w: { arm: [160, 176] }, kit: 'db' },
    lat_pulldown: { front: 1, seat: 1, r: { arm: [148, 156] }, w: { arm: [46, 168] }, kit: 'pull' }
  };

  function limb(a, b, r1, r2, fill) { // tapered limb with round ends
    var g = ang(a, b), p = pt(a, g + 90, r1), q = pt(b, g + 90, r2), s = pt(b, g - 90, r2), u = pt(a, g - 90, r1);
    return '<path d="M' + n(p[0]) + ' ' + n(p[1]) + 'L' + n(q[0]) + ' ' + n(q[1]) + 'A' + r2 + ' ' + r2 + ' 0 0 1 ' + n(s[0]) + ' ' + n(s[1]) + 'L' + n(u[0]) + ' ' + n(u[1]) + 'A' + r1 + ' ' + r1 + ' 0 0 1 ' + n(p[0]) + ' ' + n(p[1]) + 'Z" fill="' + fill + '" stroke="' + C.line + '" stroke-width="1.6"/>';
  }
  // A muscle: a lens lying along a limb from share f0 to f1, off = distance from the bone (+ = left of the direction a to b), fat = half thickness.
  function lens(a, b, f0, f1, off, fat, heat) {
    if (!heat) return '';
    var g = ang(a, b), l = Math.hypot(b[0] - a[0], b[1] - a[1]), p = pt(pt(a, g, l * f0), g + 90, off), q = pt(pt(a, g, l * f1), g + 90, off), m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    var u = pt(m, g + 90, fat * 2), v = pt(m, g - 90, fat * 1.7), k = heat.main ? .35 + .65 * heat.t : .5;
    var col = heat.main ? 'rgb(' + mix([150, 58, 58], C.red, k).map(Math.round).join() + ')' : '#a9544f';
    return '<path d="M' + n(p[0]) + ' ' + n(p[1]) + 'Q' + n(u[0]) + ' ' + n(u[1]) + ' ' + n(q[0]) + ' ' + n(q[1]) + 'Q' + n(v[0]) + ' ' + n(v[1]) + ' ' + n(p[0]) + ' ' + n(p[1]) + 'Z" fill="' + col + '"' + (heat.main ? ' style="filter:drop-shadow(0 0 ' + n(1 + 6 * heat.t) + 'px rgba(241,59,59,' + n(.2 + .7 * heat.t) + '))"' : '') + '/>';
  }
  function dot(p, r, f, s) { return '<circle cx="' + n(p[0]) + '" cy="' + n(p[1]) + '" r="' + r + '" fill="' + f + '"' + (s === 0 ? '' : ' stroke="' + C.line + '" stroke-width="1.6"') + '/>'; }
  function line(a, b, wd, c) { return '<path d="M' + n(a[0]) + ' ' + n(a[1]) + 'L' + n(b[0]) + ' ' + n(b[1]) + '" stroke="' + (c || C.kit2) + '" stroke-width="' + wd + '" stroke-linecap="round"/>'; }
  function rect(x, y, a, b, r, c) { return '<rect x="' + x + '" y="' + y + '" width="' + a + '" height="' + b + '" rx="' + (r || 3) + '" fill="' + (c || '#3f4652') + '"/>'; }
  function plate(p, r) { return dot(p, r, '#2b303a') + dot(p, r * .62, 'none') + dot(p, r * .24, C.kit); }
  function dumb(p) { return '<g transform="translate(' + n(p[0]) + ' ' + n(p[1]) + ')"><rect x="-10" y="-2" width="20" height="4" fill="' + C.kit + '"/><rect x="-13" y="-7" width="7" height="14" rx="2" fill="#2b303a" stroke="' + C.kit2 + '"/><rect x="6" y="-7" width="7" height="14" rx="2" fill="#2b303a" stroke="' + C.kit2 + '"/></g>'; }

  function side(m, t, heat) {
    var p = {}, k; for (k in m.r) p[k] = k === 'bend' ? m.r[k] : mix(m.r[k], m.w[k], t);
    var hip, sh, kn, an, el, wr;
    if (p.ankle) { sh = p.sh; an = p.ankle; hip = mix(an, sh, .635); kn = mix(an, sh, .315); }
    else { hip = p.hip; sh = p.sh || pt(hip, p.t, L.tor); }
    var ta = ang(hip, sh);
    if (!an) { if (p.leg) { kn = pt(hip, p.leg[0], L.th); an = pt(kn, p.leg[1], L.sh); } else { an = [p.foot[0], p.foot[1]]; if (m.kit !== 'sled' && m.kit !== 'row') an[1] -= 5; kn = ik(hip, an, L.th, L.sh, 1); } }
    if (p.arm) { el = pt(sh, p.arm[0], L.ua); wr = pt(el, p.arm[1], L.fa); } else { wr = p.hand; el = ik(sh, wr, L.ua, L.fa, p.bend); }
    var sa = ang(kn, an), toeA = sa + 90, H = heat, back = '', out = '', K = m.kit;
    if (K === 'floor' || p.ankle) toeA = 40; else if (K === 'lie') toeA = sa + 30; else if (K === 'sled') toeA = 225; else if (K === 'row') toeA = 170; else if (K !== 'chair') toeA = 90;
    var kn2 = kn, an2 = an, toe2 = toeA;
    if (p.foot2) { an2 = [p.foot2[0], p.foot2[1] - 8]; kn2 = ik(hip, an2, L.th, L.sh, 1); toe2 = 45; }
    var head = pt(pt(sh, ta, 11), ta + (K === 'rdl' ? 12 : 0), 14), nk = pt(sh, ta, 8);
    // equipment behind
    if (K === 'press') back += rect(76, 166, 44, 7) + rect(68, 98, 8, 72) + line([94, 172], [94, 214], 5) + line([wr[0], wr[1] - 14], [wr[0], wr[1] + 14], 5, C.kit) + line([wr[0], wr[1] + 12], [172, 176], 4) + line([172, 176], [172, 214], 5);
    if (K === 'chair') back += rect(70, 163, 56, 8) + line([72, 164], [60, 98], 8, '#3f4652') + line([96, 170], [96, 214], 5) + line([128, 166], an, 4) + '';
    if (K === 'bench') back += rect(54, 167, 104, 8) + line([68, 174], [68, 214], 5) + line([144, 174], [144, 214], 5);
    if (K === 'incline') back += line([134, 176], [96, 176], 8, '#3f4652') + line([106, 172], [62, 122], 8, '#3f4652') + line([112, 178], [112, 214], 5) + line([78, 142], [78, 214], 5);
    if (K === 'cableLow') back += line([40, 40], [40, 214], 7) + dot([50, 198], 6, C.kit2) + line([50, 198], wr, 2, C.kit);
    if (K === 'lie') back += rect(48, 163, 126, 8) + line([62, 170], [62, 214], 5) + line([158, 170], [158, 214], 5);
    if (K === 'row') back += rect(60, 173, 62, 8) + line([90, 180], [90, 214], 5) + line([206, 60], [206, 214], 7) + rect(168, 168, 7, 36, 2) + line(wr, [206, 130], 2, C.kit) + dot([206, 130], 6, C.kit2);
    if (K === 'cableTop') back += line([196, 26], [196, 214], 7) + line([168, 28], [196, 28], 6) + dot([168, 32], 6, C.kit2) + line([168, 34], wr, 2, C.kit);
    if (K === 'sled') { var pl = pt(an, 135, 8), a1 = pt(pl, 45, 30), a2 = pt(pl, 225, 30); back += line([60, 140], [104, 196], 9, '#3f4652') + line([92, 196], [70, 214], 5) + line([110, 200], [204, 106], 5) + line(a1, a2, 7, C.kit); }
    if (K === 'thrust') back += rect(38, 166, 34, 46, 4) + '';
    // far side
    out += limb(hip, kn2, 11.5, 8, C.far) + limb(kn2, an2, 8, 4.6, C.far) + limb(an2, pt(an2, toe2, 14), 4.4, 3.2, C.far);
    if (K !== 'lie') out += limb([sh[0] - 3, sh[1]], [el[0] - 3, el[1] + 1], 7, 5, C.far) + limb([el[0] - 3, el[1] + 1], [wr[0] - 3, wr[1] + 1], 5, 3.6, C.far);
    // near side
    var leg = limb(hip, kn, 13, 8.8, C.body) + lens(hip, kn, .08, .95, 5.2, 4.6, H.quads) + lens(hip, kn, .16, .95, -5, 4.4, H.hams) + lens(hip, kn, .1, .6, 0, 3, H.adductors) +
      limb(kn, an, 8.8, 5, C.body) + lens(kn, an, .06, .62, -3.8, 3.4, H.calves) + limb(an, pt(an, toeA, 15), 5, 3.4, C.edge);
    var tor = limb(hip, sh, 13, 15, C.body) + lens(hip, sh, .5, 1.02, -6.5, 5.2, H.chest || H.chest_up) + (H.chest_up && H.chest_up.main ? lens(hip, sh, .74, 1.08, -7, 5.2, H.chest_up) : '') + lens(hip, sh, .04, .55, -6.5, 3.6, H.abs) + lens(hip, sh, .18, .82, 6.5, 5, H.lats) + lens(hip, sh, .52, 1.04, 9, 3.6, H.midback) + lens(hip, sh, .02, .55, 8, 3.2, H.erector) + dot(hip, 12.6, C.body, 0) + lens(pt(hip, ta, 13), pt(hip, ang(hip, kn), 13), 0, 1, -8.6, 5.4, H.glutes || H.glute_med);
    var hd = limb(sh, head, 6.5, 6, C.body) + dot(head, 12.5, C.edge);
    var arm = limb(sh, el, 8.6, 6, C.body) + lens(sh, el, .18, .98, 3.4, 3.4, H.biceps) + lens(sh, el, .14, .98, -3.4, 3.6, H.triceps) + dot(sh, 9.4, C.body) + lens(pt(sh, ta, 9), pt(sh, ang(sh, el), 11), 0, 1, H.delt_rear ? -1.5 : 1, 5, H.delt_front || H.delt_side || H.delt_rear) +
      limb(el, wr, 6, 4, C.body) + lens(el, wr, .04, .7, 0, 2.6, H.forearm) + dot(wr, 4.6, C.edge);
    out += K === 'lie' ? arm + tor + hd + leg : hd + leg + tor;
    if (K === 'bar') { var bp = pt(pt(sh, ta, 5), ta + 90, 9); out += plate(bp, 21); }
    if (K !== 'lie') out += arm;
    if (K === 'db') out += dumb(wr); if (K === 'barHand') out += plate(pt(wr, 0, 3), 19); if (K === 'bench' || K === 'incline') out += plate(pt(wr, 180, 5), 19); if (K === 'thrust') out += plate(pt(hip, 180, 14), 19);
    if (K === 'chair') out += dot(pt(pt(kn, sa, L.sh - 5), sa + 90, 9), 6, C.kit); if (K === 'lie') out += dot(pt(pt(kn, sa, L.sh - 4), sa + 90, 10), 6, C.kit); if (K === 'cableTop' || K === 'cableLow' || K === 'row') out += line(pt(wr, 90, 5), pt(wr, -90, 5), 5, C.kit);
    return back + out;
  }
  function front(m, t, heat) {
    var a = mix(m.r.arm, m.w.arm, t), H = heat, y0 = m.seat ? 24 : 0, out = '', back = '', S = [[1, 0], [-1, 0]], cx = 120, wrs = [];
    var hipY = 122 + y0, shY = 70 + y0;
    if (m.seat) back += rect(88, 156, 64, 8) + line([120, 164], [120, 214], 7) + line([120, 6], [120, 16], 5);
    S.forEach(function (q) {
      var s = q[0], hx = [cx + 11 * s, hipY];
      if (m.seat) { var k = [cx + 24 * s, 168], f = [cx + 26 * s, 206]; out += limb(hx, k, 12, 10, C.body) + limb(k, f, 9, 5, C.body) + limb(f, [f[0] + 4 * s, 211], 5, 4, C.edge); }
      else { var k1 = [cx + 14 * s, 168], f1 = [cx + 16 * s, 207]; out += limb(hx, k1, 12, 8.5, C.body) + limb(k1, f1, 8.5, 4.8, C.body) + limb(f1, [f1[0] + 5 * s, 211], 5, 4, C.edge); }
    });
    var T = 'M' + (cx - 30) + ' ' + (shY - 4) + 'Q' + cx + ' ' + (shY - 14) + ' ' + (cx + 30) + ' ' + (shY - 4) + 'Q' + (cx + 28) + ' ' + (shY + 26) + ' ' + (cx + 19) + ' ' + (hipY - 12) + 'L' + (cx + 22) + ' ' + (hipY + 4) + 'Q' + cx + ' ' + (hipY + 16) + ' ' + (cx - 22) + ' ' + (hipY + 4) + 'L' + (cx - 19) + ' ' + (hipY - 12) + 'Q' + (cx - 28) + ' ' + (shY + 26) + ' ' + (cx - 30) + ' ' + (shY - 4) + 'Z';
    out += limb([cx, shY], [cx, shY - 20], 8, 7, C.body) + '<path d="' + T + '" fill="' + C.body + '" stroke="' + C.line + '" stroke-width="1.6"/>';
    if (!H.lats) out += lens([cx + 25, shY + 2], [cx + 3, shY + 16], 0, 1, 0, 6, H.chest || H.chest_up) + lens([cx - 25, shY + 2], [cx - 3, shY + 16], 0, 1, 0, 6, H.chest || H.chest_up);
    out += lens([cx + 25, shY + 6], [cx + 6, hipY - 6], 0, 1, 0, 7, H.lats) + lens([cx - 25, shY + 6], [cx - 6, hipY - 6], 0, 1, 0, 7, H.lats) + lens([cx + 5, shY - 14], [cx + 24, shY - 5], 0, 1, 0, 3, H.traps) + lens([cx - 5, shY - 14], [cx - 24, shY - 5], 0, 1, 0, 3, H.traps) + (H.midback ? lens([cx + 6, shY - 6], [cx + 4, shY + 28], 0, 1, 0, 3.5, H.midback) + lens([cx - 6, shY - 6], [cx - 4, shY + 28], 0, 1, 0, 3.5, H.midback) : '');
    out += dot([cx, shY - 30], 13, C.edge);
    S.forEach(function (q) {
      var s = q[0], sh = [cx + 29 * s, shY + 2], el = pt(sh, a[0] * s, L.ua), wr = pt(el, a[1] * s, L.fa); wrs.push(wr);
      out += limb(sh, el, 8.6, 6, C.body) + lens(sh, el, .2, .95, 0, 3.4, H.biceps) + lens(sh, el, .2, .95, -3 * s, 3.2, H.triceps) + dot(sh, 10, C.body) + lens(pt(sh, a[0] * s + 180, 8), pt(sh, a[0] * s, 14), 0, 1, 1.5 * s, 5.2, H.delt_side || H.delt_front || H.delt_rear) + limb(el, wr, 6, 4, C.body) + dot(wr, 4.6, C.edge);
      if (m.kit === 'db') out += dumb(wr);
    });
    if (m.kit === 'pull') out += line([wrs[1][0] - 12, wrs[1][1]], [wrs[0][0] + 12, wrs[0][1]], 5, C.kit), back += line([cx, 10], [cx, wrs[0][1]], 2, C.kit);
    return back + out;
  }

  // t = 0 rest, 1 = working end. Returns SVG content for a 240 x 224 box.
  function draw(id, t) {
    var m = M[id], q = root.FormMuscles.EX[id], heat = {}, ecc = root.FormExercises.byId(id).eccFirst, hot = ecc ? .35 + .65 * Math.sin(Math.PI * Math.min(1, .25 + t * .75)) : t;
    q.s.forEach(function (k) { heat[k] = { main: false, t: hot }; }); q.p.forEach(function (k) { heat[k] = { main: true, t: hot }; });
    return '<ellipse cx="120" cy="217" rx="92" ry="5" fill="#000" opacity=".35"/>' + (m.front ? front(m, t, heat) : side(m, t, heat));
  }
  var ease = function (x) { return .5 - .5 * Math.cos(Math.PI * x); };
  // Timing teaches the pace: about 1 s for the effort, 2 s for the controlled way back.
  function phase(id, s) {
    var ecc = root.FormExercises.byId(id).eccFirst, a = ecc ? 2 : 1, b = ecc ? 1 : 2, per = a + b + .8, u = s % per;
    if (u < a) return { t: ease(u / a), up: !ecc };
    if (u < a + .3) return { t: 1, up: !ecc };
    if (u < a + .3 + b) return { t: 1 - ease((u - a - .3) / b), up: ecc };
    return { t: 0, up: ecc };
  }
  root.FormMoves = { M: M, draw: draw, phase: phase, BOX: '0 -12 240 236' };
})(window);
