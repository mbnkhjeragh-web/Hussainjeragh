/* Muscle figures: names, what each muscle does, which exercise trains it, and the drawing code.
   The shapes live in muscle-shapes.js. The exercise map is the usual coaching classification;
   it is not a measurement: the page measures joint angles, not muscle activity. */
(function (root) {
  'use strict';
  var SH = root.MuscleShapes;
  // id, Arabic name, scientific name, side of the body it is shown on, what it does
  var LIST = [
    ['chest', 'الصدر', 'Pectoralis major', 'front', 'الصدر', 'تدفع الذراع إلى الأمام وتضمّها نحو منتصف الجسم.'],
    ['chest_up', 'الصدر العلوي', 'Pectoralis major (clavicular)', 'front', 'الصدر', 'الجزء القريب من الترقوة. ترفع الذراع إلى الأمام وتساعد في الدفع المائل للأعلى.'],
    ['serratus', 'المسننة الأمامية', 'Serratus anterior', 'front', 'الصدر', 'على جانب القفص الصدري. تثبّت لوح الكتف وتدفعه إلى الأمام في نهاية الضغط.'],
    ['delt_front', 'الكتف الأمامي', 'Anterior deltoid', 'front', 'الأكتاف', 'ترفع الذراع إلى الأمام، وتساعد في كل تمارين الدفع.'],
    ['delt_side', 'الكتف الجانبي', 'Lateral deltoid', 'front', 'الأكتاف', 'ترفع الذراع إلى الجانب، وهي التي تعطي الكتف عرضه.'],
    ['delt_rear', 'الكتف الخلفي', 'Posterior deltoid', 'back', 'الأكتاف', 'تسحب الذراع إلى الخلف، وتعمل مع تمارين السحب.'],
    ['traps', 'الترابيس العلوي', 'Upper trapezius', 'back', 'الظهر', 'بين الرقبة والكتف. ترفع لوح الكتف إلى الأعلى.'],
    ['midback', 'وسط الظهر', 'Middle and lower trapezius, rhomboids', 'back', 'الظهر', 'تقرّب لوحي الكتف من بعضهما عند السحب نحو الجسم.'],
    ['cuff', 'عضلات لوح الكتف', 'Infraspinatus, teres major', 'back', 'الظهر', 'فوق لوح الكتف. تدير الذراع وتثبّت مفصل الكتف.'],
    ['lats', 'المجنص', 'Latissimus dorsi', 'back', 'الظهر', 'أعرض عضلات الظهر. تسحب الذراع من الأعلى إلى الأسفل ومن الأمام إلى الخلف.'],
    ['erector', 'أسفل الظهر', 'Erector spinae', 'back', 'الظهر', 'على جانبي العمود الفقري. تفرد الظهر وتحافظ على استقامته.'],
    ['biceps', 'البايسبس', 'Biceps brachii', 'front', 'الذراع', 'تثني الكوع وتقلب الكف إلى الأعلى.'],
    ['triceps', 'الترايسبس', 'Triceps brachii', 'back', 'الذراع', 'خلف العضد. تفرد الكوع، وهي أكبر من البايسبس.'],
    ['forearm', 'الساعد', 'Forearm flexors and extensors', 'front', 'الذراع', 'تمسك الوزن وتثبّت الرسغ.'],
    ['abs', 'البطن', 'Rectus abdominis', 'front', 'الوسط', 'تثني الجذع إلى الأمام وتثبّته أثناء التمارين.'],
    ['obliques', 'الخواصر', 'External oblique', 'front', 'الوسط', 'على جانبي البطن. تلفّ الجذع وتميله وتمنع تأرجحه.'],
    ['glutes', 'المؤخرة', 'Gluteus maximus', 'back', 'الأرجل', 'أقوى عضلة تفرد الورك، كالنهوض من القرفصاء ودفع الورك.'],
    ['glute_med', 'المؤخرة الجانبية', 'Gluteus medius', 'back', 'الأرجل', 'أعلى الورك من الجانب. تثبّت الحوض عند الوقوف على رجل واحدة.'],
    ['quads', 'الفخذ الأمامي', 'Quadriceps', 'front', 'الأرجل', 'أربع عضلات تفرد الركبة.'],
    ['hams', 'الفخذ الخلفي', 'Hamstrings', 'back', 'الأرجل', 'تثني الركبة وتساعد في فرد الورك.'],
    ['adductors', 'الفخذ الداخلي', 'Hip adductors', 'front', 'الأرجل', 'تقرّب الفخذين من بعضهما، وتساعد في القرفصاء العميقة.'],
    ['calves', 'السمانة', 'Gastrocnemius, soleus', 'back', 'الأرجل', 'ترفع الكعب عن الأرض، ويساعد جزء منها في ثني الركبة.'],
    ['tibialis', 'مقدمة الساق', 'Tibialis anterior', 'front', 'الأرجل', 'ترفع مقدمة القدم نحو الساق.']
  ].map(function (m) { return { id: m[0], name: m[1], latin: m[2], view: m[3], area: m[4], does: m[5] }; });
  var AREAS = ['الصدر', 'الأكتاف', 'الظهر', 'الذراع', 'الوسط', 'الأرجل'];
  // p = main muscles, s = helping muscles
  var EX = {
    biceps_curl: { p: ['biceps'], s: ['forearm'] },
    triceps_pushdown: { p: ['triceps'], s: [] },
    triceps_overhead: { p: ['triceps'], s: [] },
    lateral_raise: { p: ['delt_side'], s: ['delt_front', 'traps'] },
    front_raise: { p: ['delt_front'], s: ['delt_side', 'chest_up'] },
    shoulder_press: { p: ['delt_front', 'delt_side'], s: ['triceps', 'traps', 'chest_up'] },
    chest_press_machine: { p: ['chest'], s: ['chest_up', 'delt_front', 'triceps'] },
    bench_press: { p: ['chest'], s: ['chest_up', 'delt_front', 'triceps'] },
    pushup: { p: ['chest'], s: ['chest_up', 'delt_front', 'triceps', 'serratus', 'abs'] },
    incline_bench: { p: ['chest_up'], s: ['chest', 'delt_front', 'triceps'] },
    incline_press_machine: { p: ['chest_up'], s: ['chest', 'delt_front', 'triceps'] },
    low_cable_fly: { p: ['chest_up'], s: ['chest', 'delt_front'] },
    lat_pulldown: { p: ['lats'], s: ['biceps', 'midback', 'cuff', 'delt_rear'] },
    seated_row: { p: ['midback', 'lats'], s: ['delt_rear', 'biceps', 'cuff'] },
    squat: { p: ['quads', 'glutes'], s: ['adductors', 'erector'] },
    lunge: { p: ['quads', 'glutes'], s: ['adductors', 'hams', 'glute_med'] },
    leg_press: { p: ['quads'], s: ['glutes', 'adductors'] },
    leg_extension: { p: ['quads'], s: [] },
    leg_curl: { p: ['hams'], s: ['calves'] },
    rdl: { p: ['hams', 'glutes'], s: ['erector', 'adductors', 'forearm'] },
    hip_thrust: { p: ['glutes'], s: ['hams', 'adductors'] }
  };
  function byId(id) { for (var i = 0; i < LIST.length; i++) if (LIST[i].id === id) return LIST[i]; return null; }
  // Exercises that train a muscle: main ones first.
  function exercisesFor(mid) {
    var p = [], s = [];
    Object.keys(EX).forEach(function (k) { if (EX[k].p.indexOf(mid) >= 0) p.push(k); else if (EX[k].s.indexOf(mid) >= 0) s.push(k); });
    return { p: p, s: s };
  }

  // ---------- drawing ----------
  var COL = { skin: '#2c313a', edge: '#4b525e', hair: '#1b1e24', base: '#59606d', p: '#f13b3b', s: '#a9544f' };
  function piece(q, rich) {
    return '<path d="' + q[0] + '" fill="currentColor"/>' + (rich ? '<path d="' + q[0] + '" fill="url(#mxv)"/>' : '') +
      '<path d="' + q[1] + '" fill="none" stroke="#0b0d10" stroke-opacity=".3" stroke-width="1.1" stroke-linecap="round"/>';
  }
  function defs() {
    var out = '<defs><radialGradient id="mxv" cx=".42" cy=".34" r=".72"><stop offset="0" stop-color="#fff" stop-opacity=".3"/><stop offset=".5" stop-color="#fff" stop-opacity=".02"/><stop offset="1" stop-color="#000" stop-opacity=".38"/></radialGradient>' +
      '<linearGradient id="mxs" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".35"/><stop offset=".3" stop-color="#fff" stop-opacity=".07"/><stop offset=".7" stop-color="#fff" stop-opacity=".07"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient>';
    ['front', 'back'].forEach(function (v) {
      var S = SH[v];
      out += '<g id="mx-' + v + '-body"><path d="' + S.outline + '" fill="' + COL.skin + '" stroke="' + COL.edge + '" stroke-width="2"/><path d="' + S.outline + '" fill="url(#mxs)"/>' +
        '<g style="color:#3b424d">' + S.skin.map(function (d) { return '<path d="' + d + '" fill="currentColor"/>'; }).join('') + S.neutral.map(function (q) { return piece(q); }).join('') + '</g>' +
        '<path d="' + S.hair.join('') + '" fill="' + COL.hair + '"/></g>';
      var all = '', fib = '';
      Object.keys(S.muscles).forEach(function (m) {
        out += '<g id="mx-' + v + '-' + m + '">' + S.muscles[m].map(function (q) { return piece(q, true); }).join('') + '</g>';
        S.muscles[m].forEach(function (q) { all += q[0]; fib += q[1]; });
      });
      // One flat path for every muscle at rest: used by the small figures, so a page full of them stays light.
      out += '<g id="mx-' + v + '-rest"><path d="' + all + '" fill="' + COL.base + '"/><path d="' + fib + '" fill="none" stroke="#0b0d10" stroke-opacity=".3" stroke-width="1.1"/></g>';
    });
    return out + '</defs>';
  }
  function mount() {
    if (document.getElementById('mxSprite')) return;
    var d = document.createElement('div');
    d.innerHTML = '<svg id="mxSprite" width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true">' + defs() + '</svg>';
    document.body.insertBefore(d.firstChild, document.body.firstChild);
  }
  function role(m, set) { return set.p.indexOf(m) >= 0 ? 'p' : set.s.indexOf(m) >= 0 ? 's' : ''; }
  function boxOf(ids, view) {
    var b = null; ids.forEach(function (m) {
      var q = SH[view].box[m]; if (!q) return;
      b = b ? [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[2]), Math.max(b[3], q[3])] : q.slice();
    });
    return b;
  }
  function full(view) { return view === 'front' ? '62 78 604 1294' : '781 78 604 1294'; }
  // A square crop around the given muscles, always wide enough to see where on the body they are.
  function crop(ids, view) {
    var b = boxOf(ids, view); if (!b) return full(view);
    var s = Math.max((b[2] - b[0]) * 1.3, (b[3] - b[1]) * 1.3, 330), cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
    return [cx - s / 2, cy - s / 2, s, s].map(Math.round).join(' ');
  }
  function inner(view, set, rich) {
    var u = function (id, x) { return '<use href="#mx-' + view + '-' + id + '" ' + (x || '') + '/>'; }, out = u('body');
    if (!rich) return out + u('rest') + set.s.concat(set.p).filter(function (m) { return SH[view].muscles[m]; }).map(function (m) { return u(m, 'style="color:' + COL[role(m, set)] + '"'); }).join('');
    return out + Object.keys(SH[view].muscles).map(function (m) { return u(m, 'style="color:' + (COL[role(m, set)] || COL.base) + '" data-m="' + m + '"'); }).join('');
  }
  function names(ids) { return ids.map(function (m) { return byId(m).name; }).join('، '); }
  // Small still figure, cropped on the main muscles. view: 'front' | 'back' | undefined = where the first main muscle is best seen.
  function thumb(set, view) {
    view = view || byId(set.p[0]).view;
    return '<svg viewBox="' + crop(set.p, view) + '" role="img" aria-label="' + names(set.p) + '" preserveAspectRatio="xMidYMid slice">' + inner(view, set, false) + '</svg>';
  }
  // Whole body, every muscle separately selectable.
  function body(view, set) {
    return '<svg class="mxbody" viewBox="' + full(view) + '" role="group" aria-label="' + (view === 'front' ? 'الجسم من الأمام' : 'الجسم من الخلف') + '">' + inner(view, set, true) + '</svg>';
  }
  // Recolours a mounted body without redrawing it, so the change can fade.
  function paint(el, set) {
    el.querySelectorAll('use[data-m]').forEach(function (u) { var r = role(u.dataset.m, set); u.style.color = COL[r] || COL.base; u.classList.toggle('on', r === 'p'); });
  }
  // The same figure as a picture, for the report canvas.
  function image(view, set, h) {
    return new Promise(function (res) {
      var vb = full(view).split(' '), w = Math.round(h * vb[2] / vb[3]);
      var s = '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="' + w + '" height="' + h + '" viewBox="' + full(view) + '">' + defs() + inner(view, set, true).replace(/href=/g, 'xlink:href=') + '</svg>';
      var im = new Image(); im.onload = function () { res(im); }; im.onerror = function () { res(null); };
      im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
    });
  }
  root.FormMuscles = { LIST: LIST, AREAS: AREAS, EX: EX, COL: COL, byId: byId, names: names, exercisesFor: exercisesFor, mount: mount, thumb: thumb, body: body, paint: paint, image: image };
})(window);
