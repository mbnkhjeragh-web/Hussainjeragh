/* Turns one analysed set into the reply the trainee reads at once, and decides whether a coach has to look.
   The rules are coaching defaults, all in this file, meant to be changed by the head coach. */
(function () {
  'use strict';
  function mid(a) { a.sort(function (x, y) { return x - y; }); return a.length ? a[(a.length - 1) >> 1] : null; }
  // The numbers of a set, in the shape a real app would save.
  function facts(res) {
    var m = window.FormHud.model(res), e = window.FormHud.effort(res), fast = m.reps.filter(function (r) { return r.fast; }).length;
    return { reps: m.reps.length, times: m.reps.map(function (r) { return r.time; }), cut: m.reps.map(function (r) { return r.half; }), fast: fast, zone: e.zone, failed: !!e.failed, seat: m.seat && m.seat.known ? m.seat.reps : null,
      clear: res.quality.level !== 'low', view: res.ex.view === 'front' ? 'من الأمام' : 'من الجنب', each: res.quality.sides === 'turns' ? res.quality.each : null,
      one: /^[LR]$/.test(res.quality.sides) && /curl|raise|overhead/.test(res.ex.id) && res.ex.primary !== 'knee',   // only one arm was seen working; the other may be hidden
       avg: mid(m.reps.filter(function (r) { return !r.half; }).map(function (r) { return r.time; })), tested: res.ex.tested === 'yes' };
  }
  // f = facts, reps = the count after any correction, lo-hi = the target range.
  function advise(f, reps, lo, hi) {
    // When the person counted otherwise, our reading of how near failure they were does not hold either.
    // Arms taking turns: the weight is judged by the repetitions of one arm, whichever way the person counts them.
    var half = f.each ? f.reps / 2 : null, own = half !== null && Math.abs(reps - half) <= 1, per = half === null || own ? reps : Math.round(reps / 2);
    var a = { tone: 'good', title: '', next: '', coach: false, why: '' }, zone = Math.abs(reps - f.reps) > 1 && !own ? null : f.zone, hard = zone !== null && zone >= 2, off = f.seat ? f.seat.length : 0;
    if (!f.reps) return { tone: 'none', title: 'تعذّر عدّ التكرارات', next: 'صوّر مرة أخرى ' + (f.view || 'من الجنب') + '، مع إظهار جسمك كاملًا.', coach: false, why: 'الفيديو غير واضح' };
    // An unsure count is no ground for advice about the weight.
    if (!f.clear && reps === f.reps && !f.told) return { tone: 'none', title: 'العدد تقريبي', next: 'في المرة القادمة صوّر ' + (f.view || 'من الجنب') + '، مع إظهار جسمك كاملًا.', coach: true, why: 'التصوير غير واضح بما يكفي' };
    if (off >= 2) { a.tone = 'bad'; a.title = 'ثبّت جلستك على المقعد'; a.next = 'استخدم الوزن نفسه أو أخف قليلًا، وحافظ على ثبات ظهرك وجلستك.'; a.why = 'ارتفع عن المقعد في ' + off + ' تكرارات'; a.coach = true; }
    else if (f.fast >= Math.max(2, f.reps / 3)) { a.tone = 'mid'; a.title = 'تمهّل أكثر'; a.next = 'استخدم الوزن نفسه، وخذ ثانيتين أو أكثر في كل تكرار.'; a.why = 'سريع في ' + f.fast + ' من ' + f.reps; }
    else if (zone === null) { a.tone = 'none'; a.title = 'سرعتك ممتازة'; a.next = per < 4 ? 'صوّر المجموعة كاملة لنعرف قربك من الفشل العضلي.' : 'استمر بالوزن نفسه.'; }
    else if (hard && per < lo) { a.tone = 'mid'; a.title = 'الوزن ثقيل عليك'; a.next = 'خفّف الوزن قليلًا حتى تصل إلى ' + lo + ' تكرارات على الأقل.'; }
    else if (hard && per >= hi) { a.title = 'ممتاز، أنت جاهز لوزن أعلى'; a.next = 'زِد الوزن قليلًا في المجموعة القادمة.'; }
    else if (hard) { a.title = 'مجموعة ممتازة'; a.next = 'استمر بالوزن نفسه، وحاول زيادة تكرار.'; }
    else if (per >= hi) { a.tone = 'mid'; a.title = 'الوزن خفيف عليك'; a.next = 'زِد الوزن في المجموعة القادمة.'; }
    else { a.tone = 'mid'; a.title = 'يمكنك بذل جهد أكبر'; a.next = 'استخدم الوزن نفسه، واستمر حتى يصبح الرفع بطيئًا وصعبًا.'; }
    if (!f.clear) { a.coach = true; a.why = a.why || 'التصوير غير واضح بما يكفي'; }
    return a;
  }
  // A first draft for the coach, to send as it is or to change.
  function draft(q) {
    if (q.reason === 'pain') return 'أوقف هذا التمرين اليوم. أين مكان الألم بالضبط، ومتى تشعر به؟';
    if (q.reason === 'ask') return 'شاهدت المجموعة. ' + q.next;
    return (q.title ? q.title + '. ' : '') + q.next;
  }
  window.Advice = { facts: facts, advise: advise, draft: draft };
})();
