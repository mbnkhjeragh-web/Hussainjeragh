/* Exercise definitions. The limits are coaching defaults chosen by the tool's author, editable in the page;
   they are not a scientific standard. tested: 'yes' = rep count checked by eye on real coach videos; 'partial' = ran on one real coach video with sane angles,
   count not fully verified, one rep missed, or the only real clips are filmed at the wrong angle; 'no' = only checked on synthetic movement. */
(function (root) {
  'use strict';
  var ANGLE = { elbow: 'الكوع', shoulder: 'الكتف', knee: 'الركبة', hip: 'الورك' };
  var VIEW = { side: 'جانبي', front: 'أمامي أو خلفي' };
  function ex(id, group, name, view, primary, rest, eccFirst, rom, o) {
    o = o || {};
    var crit = ['rom', 'ecc'], limits = { rom: { full: rom[0], zero: rom[1] }, ecc: { full: 2, zero: 0.3 }, con: { full: 1, zero: 0.3 } };   // con is used by the tempo result only, not by the coach's score
    if (o.secondary) { crit.push('drift'); limits.drift = { full: o.drift[0], zero: o.drift[1] }; }
    if (o.sway) { crit.push('sway'); limits.sway = { full: o.sway[0], zero: o.sway[1] }; }
    return { id: id, group: group, name: name, view: view, primary: primary, rest: rest, eccFirst: !!eccFirst,
      secondary: o.secondary || null, driftName: o.driftName || '', driftTip: o.driftTip || '', criteria: crit, limits: limits, tested: o.tested || 'no', note: o.note || '' };
  }
  var upperArm = { secondary: 'shoulder', driftName: 'ثبات العضد', driftTip: 'ثبّت العضد والكوع بجانب الجسم.' };
  function w(a, b) { var out = {}, k; for (k in a) out[k] = a[k]; for (k in b) out[k] = b[k]; return out; }

  var LIST = [
    ex('biceps_curl', 'البايسبس', 'ثني البايسبس (كيبل، دمبل، بار)', 'side', 'elbow', 'max', false, [110, 50],
      w(upperArm, { driftName: 'ثبات الكوع', drift: [10, 40], sway: [4, 15], tested: 'yes' })),
    ex('triceps_pushdown', 'الترايسبس', 'دفع الترايسبس للأسفل (كيبل)', 'side', 'elbow', 'min', false, [90, 40],
      w(upperArm, { drift: [10, 35], sway: [4, 15], tested: 'yes' })),
    ex('triceps_overhead', 'الترايسبس', 'تمديد الترايسبس فوق الرأس', 'side', 'elbow', 'min', false, [90, 40],
      w(upperArm, { drift: [12, 40], sway: [5, 15], tested: 'partial' })),
    ex('lateral_raise', 'الأكتاف', 'الرفع الجانبي', 'front', 'shoulder', 'min', false, [70, 35],
      { secondary: 'elbow', driftName: 'ثبات انثناء الكوع', driftTip: 'حافظ على انثناء خفيف وثابت في الكوع.', drift: [15, 45], sway: [4, 15], tested: 'partial' }),
    ex('front_raise', 'الأكتاف', 'الرفع الأمامي', 'side', 'shoulder', 'min', false, [75, 35],
      { secondary: 'elbow', driftName: 'ثبات انثناء الكوع', driftTip: 'حافظ على انثناء خفيف وثابت في الكوع.', drift: [15, 45], sway: [4, 15], tested: 'yes' }),
    ex('shoulder_press', 'الأكتاف', 'ضغط الأكتاف فوق الرأس', 'front', 'elbow', 'min', false, [80, 40], { sway: [4, 15], tested: 'partial' }),
    ex('chest_press_machine', 'الصدر', 'ضغط الصدر بالجهاز (جالس)', 'side', 'elbow', 'min', false, [80, 40], { sway: [4, 12], tested: 'partial' }),
    ex('bench_press', 'الصدر', 'ضغط الصدر على البنش (بار، دمبل، سميث)', 'side', 'elbow', 'max', true, [80, 40], { tested: 'yes' }),
    ex('pushup', 'الصدر', 'تمرين الضغط (Push-up)', 'side', 'elbow', 'max', true, [80, 40],
      { secondary: 'hip', driftName: 'استقامة الجسم', driftTip: 'حافظ على الجسم خطًّا واحدًا من الكتف إلى الكعب.', drift: [8, 30], tested: 'partial' }),
    ex('incline_bench', 'الصدر العلوي', 'ضغط الصدر العلوي على البنش المائل (بار، دمبل، سميث)', 'side', 'elbow', 'max', true, [80, 40], { tested: 'partial' }),
    ex('incline_press_machine', 'الصدر العلوي', 'ضغط الصدر العلوي بالجهاز (جالس)', 'side', 'elbow', 'min', false, [80, 40], { sway: [4, 12], tested: 'yes' }),
    ex('low_cable_fly', 'الصدر العلوي', 'تفتيح الصدر العلوي بالكيبل (من الأسفل للأعلى)', 'side', 'shoulder', 'min', false, [60, 30],
      { secondary: 'elbow', driftName: 'ثبات انثناء الكوع', driftTip: 'حافظ على انثناء خفيف وثابت في الكوع.', drift: [15, 45], sway: [4, 15] }),
    ex('rear_delt_fly', 'الأكتاف', 'التفتيح الخلفي (Reverse fly)', 'front', 'shoulder', 'min', false, [85,40],
      { secondary: 'elbow', driftName: 'ثبات انثناء الكوع', driftTip: 'حافظ على انثناء خفيف وثابت في الكوع.', drift: [15, 45], sway: [5, 18], tested: 'partial' }),
    ex('lat_pulldown', 'الظهر', 'السحب العلوي (Lat Pulldown)', 'front', 'elbow', 'max', false, [90, 45], { sway: [6, 20], tested: 'partial' }),
    ex('seated_row', 'الظهر', 'التجديف جالسًا (كيبل أو جهاز)', 'side', 'elbow', 'max', false, [80, 40], { sway: [8, 25], tested: 'yes' }),
    ex('squat', 'الأرجل', 'القرفصاء (سكوات)', 'side', 'knee', 'max', true, [90, 45], { tested: 'yes' }),
    ex('lunge', 'الأرجل', 'الطعن (Lunge)', 'side', 'knee', 'max', true, [80, 40], { sway: [5, 15], tested: 'partial' }),
    ex('leg_press', 'الأرجل', 'ضغط الأرجل (Leg Press)', 'side', 'knee', 'max', true, [80, 40], { tested: 'yes' }),
    ex('leg_extension', 'الأرجل', 'تمديد الأرجل (Leg Extension)', 'side', 'knee', 'min', false, [80, 40],
      { secondary: 'hip', driftName: 'ثبات الجلوس', driftTip: 'ثبّت الظهر والورك على المقعد.', drift: [8, 25] }),
    ex('leg_curl', 'الأرجل', 'ثني الأرجل (Leg Curl)', 'side', 'knee', 'max', false, [80, 40],
      { secondary: 'hip', driftName: 'ثبات الورك', driftTip: 'ثبّت الورك على المقعد ولا ترفعه.', drift: [8, 25], tested: 'yes' }),
    ex('rdl', 'الأرجل', 'الرفعة الرومانية (RDL)', 'side', 'hip', 'max', true, [70, 35],
      { secondary: 'knee', driftName: 'ثبات الركبة', driftTip: 'حافظ على انثناء خفيف وثابت في الركبة.', drift: [20, 50], tested: 'partial' }),
    ex('hip_thrust', 'الأرجل', 'دفع الورك (Hip Thrust)', 'side', 'hip', 'min', false, [60, 30], { tested: 'yes' })
  ];
  var api = { LIST: LIST, ANGLE: ANGLE, VIEW: VIEW, byId: function (id) { for (var i = 0; i < LIST.length; i++) if (LIST[i].id === id) return LIST[i]; return null; } };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FormExercises = api;
})(typeof window !== 'undefined' ? window : this);
