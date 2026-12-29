/* A small drawing of the equipment for every exercise in library.js (its `gear` field), seen from the side, drawn for this page.
   A real photo replaces the drawing when the exercise has a `photo` in library.js: see README. */
(function (root) {
  'use strict';
  // f: steel frame, p: pad, w: weight, c: cable, h: handle
  const L = (k, d) => `<path class="${k}" d="${d}"/>`, W = (x, y, w, h) => `<rect class="w" x="${x}" y="${y}" width="${w}" height="${h}" rx="1.5"/>`, O = (x, y, r) => `<circle class="w" cx="${x}" cy="${y}" r="${r}"/><circle class="o" cx="${x}" cy="${y}" r="${r / 3}"/>`;
  const floor = L('g', 'M5 59H59');
  const db = (x, y) => L('h', `M${x - 6} ${y}h12`) + W(x - 10, y - 5, 5, 10) + W(x + 5, y - 5, 5, 10);
  const bar = y => L('f', `M4 ${y}H60`) + W(9, y - 10, 5, 20) + W(15, y - 7, 4, 14) + W(45, y - 7, 4, 14) + W(50, y - 10, 5, 20);
  const stack = (x, y) => [0, 1, 2, 3, 4].map(i => W(x, y + i * 5, 11, 4)).join('');
  const tower = L('f', 'M10 58V6H30') + stack(5, 32) + L('c', 'M10 8V32') + `<circle class="o2" cx="31" cy="8" r="3"/>`;
  const flat = L('f', 'M18 58V44M46 58V44') + L('p', 'M10 42H54'), incline = L('f', 'M26 58V46M44 58V46') + L('p', 'M50 45H30L14 21'), decline = L('f', 'M16 58V36M48 58V48') + L('p', 'M10 34L54 48');
  const seat = L('f', 'M20 58V46M34 58V46') + L('p', 'M36 44H20L15 18');
  const smith = L('f', 'M12 58V5H52V58');
  const D = {
    barbell: bar(32), ezbar: L('f', 'M4 32H22L27 26L32 34L37 26L42 32H60') + W(8, 22, 5, 20) + W(51, 22, 5, 20), dumbbell: `<g transform="rotate(-25 32 32)">${L('f', 'M20 32H44') + W(8, 20, 7, 24) + W(16, 23, 5, 18) + W(43, 23, 5, 18) + W(49, 20, 7, 24)}</g>`,
    kettlebell: L('f', 'M22 28C16 8 48 8 42 28') + `<circle class="w" cx="32" cy="41" r="16"/><circle class="o" cx="32" cy="41" r="5"/>`,
    rack: L('f', 'M16 58V8M48 58V8') + bar(20) + floor,
    bench_bar: flat + L('f', 'M14 44V18') + O(17, 18, 10), bench_db: flat + db(20, 24) + db(44, 24),
    incline_bar: incline + L('f', 'M10 58V10') + O(16, 11, 8), incline_db: incline + db(46, 20), decline_bar: decline + L('f', 'M12 36V14') + O(16, 14, 9),
    seat_bar: seat + L('f', 'M10 58V10') + O(16, 9, 7), seat_db: seat + db(44, 26), step_db: W(10, 46, 44, 6) + L('f', 'M16 52V58M48 52V58') + db(20, 28) + db(44, 28),
    smith: smith + bar(26) + floor, smith_flat: smith + L('p', 'M18 46H46') + L('f', 'M24 58V48M40 58V48') + bar(24), smith_incline: smith + L('p', 'M46 47H32L22 30') + L('f', 'M30 58V49M42 58V49') + bar(18), smith_decline: smith + L('p', 'M18 38L46 50') + L('f', 'M22 58V42M42 58V50') + bar(20),
    cable_high: tower + L('c', 'M34 9V26') + L('h', 'M26 28H42') + floor, cable_rope: tower + L('c', 'M34 9V24') + L('h', 'M34 24L28 38M34 24L40 38') + floor,
    cable_low: L('f', 'M10 58V6H18') + stack(5, 24) + `<circle class="o2" cx="18" cy="53" r="3"/>` + L('c', 'M21 52L44 34') + L('h', 'M40 27L49 40') + floor, cable_mid: L('f', 'M10 58V6H18') + stack(5, 30) + `<circle class="o2" cx="18" cy="24" r="3"/>` + L('c', 'M21 24H46') + L('h', 'M47 17V31') + floor,
    cable_two: L('f', 'M8 58V6H56V58') + stack(3, 34) + stack(50, 34) + L('c', 'M12 10L26 32M52 10L38 32') + L('h', 'M23 34L29 30M35 30L41 34') + floor,
    cable_seat: L('f', 'M8 58V6H14') + stack(3, 32) + L('c', 'M12 22L34 26') + L('h', 'M35 20V32') + L('f', 'M42 58V48') + L('p', 'M34 46H48L53 22'),
    pulldown: L('f', 'M8 58V5H38') + stack(3, 32) + L('c', 'M36 7V18') + L('h', 'M22 23L27 18H45L50 23') + L('f', 'M38 58V47') + L('p', 'M30 45H48M27 36H36'), cable_row: L('f', 'M8 58V8H14') + stack(3, 28) + L('c', 'M12 40H34') + L('h', 'M35 34V46') + L('f', 'M20 58V44M40 58V52M56 58V52') + L('p', 'M36 50H60'),
    row_machine: L('f', 'M12 58V20L34 14M48 58V48') + O(12, 24, 8) + L('p', 'M34 22V38M40 46H56') + L('h', 'M34 14L46 24V32'), row_db: L('f', 'M26 58V46M44 58V46') + L('p', 'M50 45H34L16 22') + db(14, 48), tbar: L('f', 'M6 54L50 26') + L('h', 'M44 18L54 34') + O(38, 34, 11) + floor, tbar_pad: L('f', 'M6 54L40 36M46 58V34') + L('p', 'M42 34L56 14') + O(28, 42, 10) + floor,
    pullup: L('f', 'M10 58V8H54V58') + L('h', 'M16 8L12 14M48 8L52 14M26 8V13M38 8V13') + floor, assisted: L('f', 'M10 58V6H52') + stack(5, 32) + L('h', 'M44 6L52 13M30 6V12') + L('p', 'M26 44H48') + L('f', 'M37 46V56H14'), dips: L('f', 'M14 58V28M50 58V28M14 50H50') + L('h', 'M8 26H24M40 26H56') + floor, low_bar: L('f', 'M12 58V20M52 58V20') + bar(24) + floor,
    mat: L('p', 'M6 54H58') + `<circle class="w" cx="13" cy="44" r="5"/>` + L('b', 'M20 46H36L45 34L53 50'), plank: L('p', 'M6 56H58') + `<circle class="w" cx="12" cy="32" r="5"/>` + L('b', 'M18 37L54 49M20 38V51H11'), pushup: L('p', 'M6 56H58') + `<circle class="w" cx="12" cy="24" r="5"/>` + L('b', 'M18 30L55 51M20 31V52'), pushup_up: L('p', 'M4 38H24') + L('f', 'M8 58V40M20 58V40') + `<circle class="w" cx="13" cy="12" r="5"/>` + L('b', 'M19 18L56 55M20 19L18 34') + floor, pushup_down: L('p', 'M38 38H60') + L('f', 'M42 58V40M56 58V40') + `<circle class="w" cx="9" cy="33" r="5"/>` + L('b', 'M16 36L54 32M18 36V56') + floor,
    body: `<circle class="w" cx="28" cy="10" r="5"/>` + L('b', 'M28 18V34L42 38V56M28 34L20 48L8 54') + floor,
    decline_mat: decline + L('p', 'M52 38H58'), ab_machine: seat + L('f', 'M8 58V8H26') + stack(3, 32) + L('p', 'M28 16V26') + L('h', 'M26 8L36 14'),
    chest_machine: seat + L('f', 'M8 58V10L30 10L36 24') + O(9, 16, 7) + L('h', 'M36 24H50M50 18V30'), incline_machine: L('f', 'M22 58V48M38 58V48') + L('p', 'M42 46H26L14 24') + L('f', 'M8 58V8L30 8L40 18') + O(9, 14, 7) + L('h', 'M40 18L50 10M46 6L54 14'), decline_machine: seat + L('f', 'M8 58V10L30 10L36 28') + O(9, 16, 7) + L('h', 'M36 28L50 38M46 43L54 33'), lying_machine: flat + L('f', 'M8 58V8H28L34 18') + O(10, 14, 7) + L('h', 'M28 20H42'), stand_press: L('f', 'M10 58V10H30L38 26') + O(11, 18, 8) + L('p', 'M22 18V42') + L('h', 'M38 26H52M52 20V32') + floor,
    shoulder_machine: seat + L('f', 'M8 58V6H28') + O(9, 24, 7) + L('h', 'M28 6L44 14M38 15H52'), pec_deck: L('f', 'M32 58V48M12 14H52M32 14V8') + L('p', 'M32 16V40M22 46H42M12 20V36M52 20V36') + floor, reverse_fly: L('f', 'M32 58V48M10 12H54M32 12V6') + L('p', 'M32 22V38M22 46H42') + L('h', 'M10 12V30M54 12V30') + floor, lateral_machine: L('f', 'M32 58V48M32 14V8') + L('p', 'M32 14V40M22 46H42') + L('f', 'M32 24L16 30M32 24L48 30') + L('p', 'M12 26L18 38M52 26L46 38') + floor,
    preacher: L('f', 'M34 58V34M52 58V48') + L('p', 'M36 28L16 44M46 46H58') + O(14, 28, 7), preacher_db: L('f', 'M34 58V34M52 58V48') + L('p', 'M36 28L16 44M46 46H58') + db(14, 26), curl_machine: L('f', 'M34 58V34M52 58V48M34 36L18 58') + L('p', 'M38 28L22 40M46 46H58') + L('f', 'M24 42L12 24') + O(24, 52, 6) + L('h', 'M8 26L16 20'),
    tri_machine: seat + L('f', 'M8 58V8H18') + stack(3, 32) + L('f', 'M36 34L46 20') + L('h', 'M42 16L52 23') + L('p', 'M32 35H40'), press_down: seat + L('f', 'M8 58V8H30L38 32') + O(9, 16, 7) + L('h', 'M34 32H50'), pullover: seat + L('f', 'M8 58V6H34L46 22') + stack(3, 32) + L('p', 'M42 26L52 18'),
    leg_press: L('f', 'M6 58H58M22 58L52 18') + L('p', 'M24 50H14L6 30') + L('f', 'M36 12L56 28') + O(52, 14, 8), hack: L('f', 'M6 58H58M14 58L44 8') + L('p', 'M26 46L42 19M44 26L50 16') + O(40, 10, 7) + L('f', 'M10 50L26 58'), leg_ext: L('f', 'M16 58V46M32 58V46M36 44L46 54') + L('p', 'M36 43H16L11 18') + `<circle class="r" cx="49" cy="52" r="5"/>` + W(3, 34, 7, 20), leg_curl: L('f', 'M16 58V42M40 58V42M42 38L54 26') + L('p', 'M6 36L26 40L46 38') + `<circle class="r" cx="55" cy="25" r="5"/>` + floor, leg_curl_seat: L('f', 'M16 58V46M32 58V46M36 44L50 46') + L('p', 'M36 43H16L11 18M26 34H38') + `<circle class="r" cx="54" cy="46" r="5"/>`, leg_curl_stand: L('f', 'M20 58V8M20 40L40 50') + L('p', 'M26 14V34') + `<circle class="r" cx="44" cy="50" r="5"/>` + L('h', 'M20 10H34') + O(16, 46, 7) + floor,
    hip_machine: L('f', 'M6 58H58M14 58V38M44 58V30M20 32H44') + L('p', 'M8 36H20M26 26H38') + O(48, 28, 9), hip_bar: L('f', 'M12 58V42M24 58V42') + L('p', 'M6 40H30') + O(46, 36, 13) + floor, hip_db: L('f', 'M12 58V42M24 58V42') + L('p', 'M6 40H30') + db(46, 40) + floor,
    calf_seat: L('f', 'M14 58V46M44 58V32M30 32H50') + L('p', 'M6 44H24M28 27H38') + O(48, 30, 7) + W(28, 52, 12, 6), calf_stand: L('f', 'M12 58V8H34') + stack(7, 32) + L('p', 'M30 14H46') + W(30, 51, 18, 7), shrug_machine: L('f', 'M12 58V14L44 30') + O(18, 18, 8) + L('h', 'M40 34H54') + L('f', 'M46 30V34') + floor
  };
  root.FactiveGear = {
    LIST: Object.keys(D),
    svg: k => `<svg class="gear" viewBox="0 0 64 64" aria-hidden="true">${D[k] || ''}</svg>`,
    // The exercise's own photo when it has one, else the picture of its kind of equipment. The drawing is shown only if the picture fails to load.
    html: x => `<img class="gear" data-gear="${x.gear}" src="photos/${encodeURIComponent(x.photo || x.gear + '.webp')}" alt="" loading="lazy" width="320" height="320">`
  };
  // error events of images do not bubble, so they are caught on the way down
  if (root.document) root.document.addEventListener('error', e => { const g = e.target.dataset && e.target.dataset.gear; if (g) e.target.outerHTML = root.FactiveGear.svg(g); }, true);
})(window);
