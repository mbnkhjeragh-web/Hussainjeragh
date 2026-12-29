/* Turns one analysed set into the reply the trainee reads at once, and decides whether a coach has to look.
   The rules are coaching defaults, all in this file, meant to be changed by the head coach. */
(function () {
  'use strict';
  // The numbers of a set, in the shape a real app would save.
  function facts(res) {
    var m = window.FormHud.model(res), e = window.FormHud.effort(res), fast = m.reps.filter(function (r) { return r.fast; }).length;
    return { reps: m.reps.length, times: m.reps.map(function (r) { return r.time; }), fast: fast, zone: e.zone, failed: !!e.failed, seat: m.seat && m.seat.known ? m.seat.reps : null,
      clear: res.quality.validFrac >= 0.8 && res.quality.level !== 'low' && !(res.quality.hiddenFrac > 0.1), tested: res.ex.tested === 'yes' };
  }
  // f = facts, reps = the count after any correction, lo-hi = the target range.
  function advise(f, reps, lo, hi) {
    var a = { tone: 'good', title: '', next: '', coach: false, why: '' }, hard = f.zone >= 2, off = f.seat ? f.seat.length : 0;
    if (!f.reps) return { tone: 'none', title: 'ما قدرنا نحسب التكرارات', next: 'صوّر مرة ثانية: جسمك كامل، والهاتف ثابت وبعيد 2 إلى 3 أمتار.', coach: false, why: 'الفيديو غير واضح' };
    if (off >= 2) { a.tone = 'bad'; a.title = 'ثبّت جلستك على المقعد'; a.next = 'نفس الوزن أو أخف شوي، وخلّ ظهرك وجلستك ثابتين.'; a.why = 'ارتفع عن المقعد في ' + off + ' تكرارات'; a.coach = true; }
    else if (f.fast >= Math.max(2, f.reps / 3)) { a.tone = 'mid'; a.title = 'تمهّل أكثر'; a.next = 'نفس الوزن، وخذ ثانيتين أو أكثر في كل تكرار.'; a.why = 'سريع في ' + f.fast + ' من ' + f.reps; }
    else if (f.zone === null) { a.tone = 'none'; a.title = 'سرعتك ممتازة'; a.next = reps < 4 ? 'صوّر المجموعة كاملة عشان نعرف قربك من الفشل العضلي.' : 'كمّل بنفس الوزن.'; }
    else if (hard && reps < lo) { a.tone = 'mid'; a.title = 'الوزن ثقيل عليك'; a.next = 'نزّل الوزن شوي لين توصل ' + lo + ' تكرارات على الأقل.'; }
    else if (hard && reps >= hi) { a.title = 'ممتاز، جاهز لوزن أعلى'; a.next = 'زيد الوزن شوي في المجموعة الجاية.'; }
    else if (hard) { a.title = 'مجموعة ممتازة'; a.next = 'كمّل بنفس الوزن، وحاول تزيد تكرار.'; }
    else if (reps >= hi) { a.tone = 'mid'; a.title = 'الوزن خفيف عليك'; a.next = 'زيد الوزن في المجموعة الجاية.'; }
    else { a.tone = 'mid'; a.title = 'تقدر تعطي أكثر'; a.next = 'نفس الوزن، وكمّل لين يصير الرفع بطيء وصعب.'; }
    if (!f.clear) { a.coach = true; a.why = a.why || 'التصوير مو واضح كفاية'; }
    return a;
  }
  // A first draft for the coach, to send as it is or to change.
  function draft(q) {
    if (q.reason === 'pain') return 'وقّف هالتمرين اليوم. وين مكان الألم بالضبط، ومتى يطلع لك؟';
    if (q.reason === 'ask') return 'شفت المجموعة. ' + q.next;
    return (q.title ? q.title + '. ' : '') + q.next;
  }
  window.Advice = { facts: facts, advise: advise, draft: draft };
})();
