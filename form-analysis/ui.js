/* The client's path: one screen per step (muscle, exercise, phone, video, result), moving figures, and the coach switch.
   Each screen has an address (#muscle, #phone ...) so the phone's back button works.
   The <select id="ex"> stays the single source of truth for the chosen exercise; app.js listens to it. */
(function () {
  'use strict';
  var M = window.FormMuscles, V = window.FormMoves, EX = window.FormExercises, $ = function (id) { return document.getElementById(id); };
  var current = null, picked = null, cur = 'muscle', touched = false;
  var calmQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  function calm() { return calmQ.matches; }
  function mapOf(id) { return M.EX[id] || { p: [], s: [] }; }
  function app() { return window.FormApp; }
  function short(e) { return e.name.replace(/\s*\(.*\)/, ''); }
  function go(el, block) { el.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: block || 'start' }); }

  // ---------- screens ----------
  var DOT = { muscle: 1, exercise: 1, phone: 2, video: 3 };
  function show(s) {
    if (s === 'result' && !(app() && app().state.res)) s = 'muscle';
    cur = s; document.body.dataset.at = s;
    document.querySelectorAll('.scr').forEach(function (x) { x.hidden = x.dataset.s !== s; });
    $('dots').hidden = !DOT[s];
    $('dots').querySelectorAll('li').forEach(function (l) { var d = +l.dataset.d; l.className = d < DOT[s] ? 'done' : d === DOT[s] ? 'now' : ''; if (d === DOT[s]) l.setAttribute('aria-current', 'step'); else l.removeAttribute('aria-current'); });
    if (s !== 'video') $('error').hidden = true;
    if (s === 'library') atlas();
    if (s === 'result') celebrate(); else $('video').pause();
    window.scrollTo(0, 0);
  }
  function step(s) { if (s === 'run') return show('run'); if (location.hash === '#' + s) show(s); else location.hash = s; }
  window.addEventListener('hashchange', function () { var h = location.hash.slice(1); if (document.querySelector('.scr[data-s="' + (h || 'muscle').replace(/[^a-z]/g, '') + '"]') && h !== 'run') show(h || 'muscle'); });

  // ---------- coach switch ----------
  var CK = 'factive-form-coach', coach = false; try { coach = localStorage.getItem(CK) === '1'; } catch (e) { }
  function setCoach(on) { coach = on; document.body.classList.toggle('coach', on); $('coachBtn').setAttribute('aria-pressed', on); try { localStorage.setItem(CK, on ? '1' : '0'); } catch (e) { } window.dispatchEvent(new Event('resize')); }
  $('coachBtn').addEventListener('click', function () { setCoach(!coach); if (coach && cur === 'result') go($('coachBox')); });

  // ---------- step 1: muscle ----------
  M.mount();
  $('bodies').innerHTML = ['front', 'back'].map(function (v) { return '<figure>' + M.body(v, { p: [], s: [] }) + '<figcaption>' + (v === 'front' ? 'من الأمام' : 'من الخلف') + '</figcaption></figure>'; }).join('');
  var GROUPS = [];
  EX.LIST.forEach(function (e) { var g = GROUPS.filter(function (x) { return x.name === e.group; })[0]; if (!g) GROUPS.push(g = { name: e.group, ex: [], m: [] }); g.ex.push(e.id); mapOf(e.id).p.forEach(function (m) { if (g.m.indexOf(m) < 0) g.m.push(m); }); });
  $('groups').innerHTML = GROUPS.map(function (g, i) { return '<button type="button" data-g="' + i + '">' + g.name + '</button>'; }).join('');
  // Until the first touch, the muscles light up one after another to show that they can be pressed.
  var demo = ['chest', 'delt_side', 'lats', 'biceps', 'abs', 'glutes', 'quads', 'triceps', 'hams'], di = 0;
  function hint() { if (touched || cur !== 'muscle' || calm() || document.hidden) return; M.paint($('bodies'), { p: [demo[di++ % demo.length]], s: [] }); }
  hint(); setInterval(hint, 1100);
  function choose(ms, title, exs) {
    touched = true; M.paint($('bodies'), { p: ms, s: [] }); $('mSay').textContent = title;
    if (!exs.p.length && !exs.s.length) { $('mSay').textContent = title + ': لا يوجد لها تمرين هنا حتى الآن. اختر عضلة أخرى.'; return; }
    picked = { title: title, exs: exs }; renderCards(); setTimeout(function () { step('exercise'); }, calm() ? 0 : 550);
  }
  // A finger is wider than some muscles: when the tap lands between them, take the nearest one within 16 px.
  $('bodies').addEventListener('click', function (e) {
    var u = e.target.closest('[data-m]'), r, k, el;
    for (r = 4; !u && r <= 16; r += 4) for (k = 0; !u && k < 8; k++) { el = document.elementFromPoint(e.clientX + r * Math.cos(k * Math.PI / 4), e.clientY + r * Math.sin(k * Math.PI / 4)); u = el && el.closest('[data-m]'); }
    if (u) choose([u.dataset.m], M.byId(u.dataset.m).name, M.exercisesFor(u.dataset.m));
  });
  $('groups').addEventListener('click', function (e) { var b = e.target.closest('[data-g]'); if (!b) return; var g = GROUPS[+b.dataset.g]; choose(g.m, g.name, { p: g.ex, s: [] }); });

  // ---------- step 1b: exercise ----------
  function renderCards() {
    var q = picked ? picked.exs : { p: EX.LIST.map(function (e) { return e.id; }), s: [] };
    $('exLead').textContent = picked ? picked.title : 'كل التمارين';
    $('exCards').innerHTML = q.p.concat(q.s).map(function (id) {
      var e = EX.byId(id), t = e.tested === 'yes' ? '' : e.tested === 'partial' ? 'اختبار أولي' : 'لم يُختبر';
      return '<button type="button" class="excard" data-ex="' + id + '"><svg data-move="' + id + '" aria-hidden="true"></svg><b>' + e.name + '</b>' + (q.s.indexOf(id) >= 0 ? '<small>تساعد فيه</small>' : '') + (t ? '<small class="co">' + t + '</small>' : '') + '</button>';
    }).join('');
    collect();
  }
  function select(id) { $('ex').value = id; $('ex').dispatchEvent(new Event('change')); }
  function start(id) { var st = app().state; st.frames = null; st.res = null; $('results').hidden = true; resetFile(); select(id); step('phone'); }
  $('exCards').addEventListener('click', function (e) { var b = e.target.closest('[data-ex]'); if (b) start(b.dataset.ex); });

  function onExercise(ex) {
    if (current && current.id === ex.id) return; current = ex;
    $('step2Ex').textContent = short(ex); ['moveBig', 'moveRun'].forEach(function (k) { $(k).dataset.move = ex.id; });
    $('viewSay').textContent = ex.view === 'side' ? 'صوّر من الجنب' : 'صوّر من الأمام';
    $('viewSub').textContent = 'هكذا يجب أن تظهر في الفيديو. ثبّت الهاتف ولا تحمله.';
    collect();
  }

  // ---------- moving figures ----------
  var figs = [];
  function collect() { figs = [].slice.call(document.querySelectorAll('svg[data-move]')); figs.forEach(function (s) { s.setAttribute('viewBox', V.BOX); s.innerHTML = V.draw(s.dataset.move, .6); }); }
  var last = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    if (now - last < 33 || calm() || document.hidden) return; last = now;
    figs.forEach(function (s) {
      if (!s.isConnected || !s.getClientRects().length) return;
      var r = s.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return;
      s.innerHTML = V.draw(s.dataset.move, V.phase(s.dataset.move, now / 1000).t);
    });
    if (guide && cur === 'result') pace(now / 1000);
    if (current) { var u = V.phase(current.id, now / 1000).up; ['pace'].forEach(function (k) { var t = u ? 'بقوة' : 'ببطء'; if ($(k).textContent !== t) { $(k).textContent = t; $(k).className = u ? 'up' : ''; } }); }
  }
  requestAnimationFrame(loop);

  // ---------- step 3: video ----------
  function resetFile() { $('file').value = ''; $('go').disabled = true; fileLook(null); }
  function fileLook(f) {
    var v = $('dropVid'); if (v.src) { URL.revokeObjectURL(v.src); v.removeAttribute('src'); }
    $('drop').classList.toggle('has', !!f); $('dropTitle').textContent = f ? f.name : 'أضف فيديو'; $('dropSub').textContent = f ? 'اضغط لتغييره' : 'من الألبوم أو الكاميرا';
    if (f) v.src = URL.createObjectURL(f) + '#t=0.5';
  }
  // The client adds the video and the analysis starts by itself; the coach may set options first.
  $('file').addEventListener('change', function () { var f = this.files[0]; fileLook(f); if (f && !coach) setTimeout(function () { $('go').click(); }, 350); });
  $('again').addEventListener('click', function () { picked = null; touched = false; });

  // ---------- result ----------
  // [headline, mark, about how many reps were left, bar colour]
  var ZONE = [['لا، كانت خفيفة عليك', 'bad', '4 أو أكثر', '#c81e1e'], ['تقريبًا، وتقدر تعطي أكثر', 'mid', '3 إلى 5', '#d97706'],
    ['نعم، تعبت كفاية', 'good', '1 إلى 3', '#15803d'], ['نعم، وصلت لآخر طاقتك', 'good', '0 أو 1', '#15803d']];
  var WORDS = { squat: ['الصعود', 'النزول'], lunge: ['الصعود', 'النزول'], pushup: ['الدفع', 'النزول'], bench_press: ['الدفع', 'النزول'], leg_press: ['الدفع', 'الرجوع'], chest_press_machine: ['الدفع', 'الرجوع'],
    triceps_pushdown: ['الدفع', 'الرجوع'], hip_thrust: ['الدفع', 'النزول'], lat_pulldown: ['السحب', 'الرجوع'], seated_row: ['السحب', 'الرجوع'], leg_curl: ['الثني', 'الرجوع'], leg_extension: ['التمديد', 'الرجوع'] };
  function words(ex) { return WORDS[ex.id] || ['الرفع', 'النزول']; }
  function secs(v) { return v < 1.05 && v > 0.95 ? 'ثانية' : v === 2 ? 'ثانيتين' : v + ' ثانية'; }
  // Everything the simple result says, in one place, so that the page and the shared picture never disagree.
  function verdict(res) {
    var FA = window.FormAnalysis, L = res.ex.limits, e = FA.effort(res), t = FA.tempo(res, { con: L.con.full, ecc: L.ecc.full }), w = words(res.ex), f = app().f, o = { e: e, t: t, w: w };
    if (e.zone === null) {
      o.fail = 'ما قدرنا نعرف'; o.mark = 'none'; o.why = o.note = e.why === 'few' ? 'العدّات قليلة. صوّر 4 عدّات أو أكثر.' : 'الفيديو غير واضح. صوّر مرة ثانية.';
    } else {
      o.fail = ZONE[e.zone][0]; o.mark = ZONE[e.zone][1]; o.left = ZONE[e.zone][2]; o.color = ZONE[e.zone][3];
      o.why = (e.failed ? 'آخر محاولة لم تكتمل.' : e.loss < 0.05 ? 'بقيت سرعتك نفسها إلى آخر عدّة، يعني العضلة لم تتعب.' : 'آخر عدّة كانت أبطأ من أسرع عدّة بنسبة ' + f(e.loss * 100, 0) + '%. كلما تعبت العضلة صارت أبطأ.');
      o.note = e.slowStart && e.zone < 2 ? 'كنت بطيئًا من أول عدّة، فقد تكون تعبت أكثر مما يظهر هنا.' : e.sure === 'low' ? 'سرعتك تغيّرت كثيرًا بين العدّات، فالنتيجة تقريبية.' : '';
    }
    var bad = t.worst, n = t.count, k = n - t.ok[bad || 'both'];
    o.rate = function (k) { return t.ok[k] >= n * 0.8 ? 'good' : t.ok[k] >= n / 2 ? 'mid' : 'bad'; };
    var c = o.rate('con'), d = o.rate('ecc'), both = c !== 'good' && d !== 'good' && Math.abs(t.ok.con - t.ok.ecc) < 2, up = w[0], down = w[1];
    o.slow = c === 'good' && d === 'good' ? null : both ? 'both' : bad;
    o.tMark = c === 'good' && d === 'good' ? 'good' : c === 'bad' || d === 'bad' ? 'bad' : 'mid';
    o.tempo = !o.slow ? 'نعم، سرعتك ممتازة' : both ? (o.tMark === 'bad' ? 'لا، أنت سريع' : 'أحيانًا تسرع') : (o.tMark === 'bad' ? 'لا، ' : 'أحيانًا ') + (bad === 'ecc' ? down : up) + ' سريع';
    var more = e.zone === 0 ? 'كمّل 4 عدّات زيادة' : e.zone === 1 ? 'كمّل عدّتين زيادة' : '';
    o.next = o.slow ? (both ? 'تمهّل: ' + secs(L.con.full) + ' لل' + up.slice(2) + ' و' + secs(L.ecc.full) + ' لل' + down.slice(2) : 'تمهّل في ' + (bad === 'ecc' ? down : up) + ': خذ ' + secs(bad === 'ecc' ? L.ecc.full : L.con.full)) + (more ? '، و' + more : '') + '.'
      : more ? more + '، بنفس السرعة.' : e.zone === null ? 'صوّر المجموعة كاملة.' : e.zone === 2 ? 'ممتاز. كرّرها مثلها.' : 'ممتاز. ارتح قبل المجموعة التالية.';
    o.fast = k; return o;
  }
  var sum = null, guide = null;
  // The figure in "next time" moves at the required speed and counts the seconds out loud, in writing.
  function pace(now) {
    if (!guide) return; var g = guide, all = g.con + g.ecc + 1, u = now % all, up = u < g.con + 0.5, len = up ? g.con : g.ecc, x = up ? u : u - g.con - 0.5, p = Math.min(1, x / len), e = p * p * (3 - 2 * p);
    $('nFig').innerHTML = V.draw(g.id, (up ? e : 1 - e) * (g.flip ? -1 : 1) + (g.flip ? 1 : 0));
    var way = g.w[up ? 0 : 1], c = String(Math.min(Math.ceil(len), Math.floor(x) + 1)); if ($('nWay').textContent !== way) $('nWay').textContent = way; if ($('nCount').textContent !== c) $('nCount').textContent = c;
  }
  function onRender(res) {
    var q = mapOf(res.ex.id), A = app(), s = sum = window.FormAnalysis.summarize(res.reps, res.ex), low = res.quality.level === 'low', side = res.ex.view === 'side' ? 'صوّر من الجنب' : 'صوّر من الأمام';
    $('results').classList.toggle('empty', !s.count); $('repCard').hidden = !s.count;
    $('noSay').textContent = 'تعذّر حساب العدّات'; $('noSub').textContent = 'صوّر مرة ثانية: جسمك كامل، والهاتف بعيد وثابت.';
    if (s.count) {
      var o = verdict(res), e = o.e, t = o.t, L = res.ex.limits;
      $('fSay').textContent = o.fail; $('fMark').className = 'mark ' + o.mark; $('fWhy').textContent = o.why; $('fNote').textContent = o.note;
      $('fLeft').hidden = $('fZones').hidden = e.zone === null; document.querySelector('#failCard .ends').hidden = e.zone === null; $('fNum').textContent = o.left ? 'تقريبًا ' + o.left : '';
      $('fZones').setAttribute('aria-label', o.fail); $('fZones').style.setProperty('--c', o.color || ''); $('fZones').querySelectorAll('i').forEach(function (z, i) { z.className = e.zone !== null && i <= e.zone ? 'on' : ''; });
      $('tSay').textContent = o.tempo; $('tMark').className = 'mark ' + o.tMark;
      // The two ends of the movement are drawn as two figures instead of letters.
      var pose = function (p) { return '<svg viewBox="' + V.BOX + '" aria-hidden="true">' + V.draw(res.ex.id, p) + '</svg>'; }, ends = res.ex.eccFirst ? [1, 0] : [0, 1];
      var box = function (k, a, b) {
        var ok = o.rate(k), miss = t.count - t.ok[k];
return '<div><div class="figs">' + pose(a) + '<i></i>' + pose(b) + '</div><div class="way">' + o.w[k === 'con' ? 0 : 1] + '<i class="mark ' + ok + '" aria-hidden="true"></i></div><p class="time"><bdi class="num">' + A.f(t[k], 1) + '</bdi><span>ثانية</span></p><p class="say">' + (ok === 'good' ? 'ممتاز' : miss === t.count ? 'سريع في كل العدّات' : 'سريع في ' + miss + '\u00a0من\u00a0' + t.count) + '</p></div>';
      };
      $('tPath').innerHTML = box('con', ends[0], ends[1]) + box('ecc', ends[1], ends[0]);
      guide = { id: res.ex.id, w: o.w, con: L.con.full, ecc: L.ecc.full, flip: res.ex.eccFirst }; $('nFig').setAttribute('viewBox', V.BOX); pace(0);
      var top = Math.max.apply(null, res.reps.map(function (r) { return Math.max(r.con, r.ecc); }).concat(2));
      $('repChips').innerHTML = res.reps.map(function (r, i) {
        var h = function (v, ok) { return '<i class="' + (r.include && !ok ? 'fast' : '') + '" style="height:' + (v / top * 100).toFixed(0) + '%"></i>'; };
        return '<button type="button" data-i="' + i + '" class="' + (r.include ? '' : 'off') + '" aria-label="عدّة ' + r.n + (r.include ? '' : ' غير مكتملة') + '، ' + o.w[0] + ' ' + A.f(r.con, 1) + ' ثانية، ' + o.w[1] + ' ' + A.f(r.ecc, 1) + ' ثانية"><div class="bars">' + h(r.con, r.okCon) + h(r.ecc, r.okEcc) + '</div><small>' + r.n + '</small><span class="num">' + A.f(r.con, 1) + '</span><span class="num">' + A.f(r.ecc, 1) + '</span></button>';
      }).join('');
      $('tKey').innerHTML = '<span class="key"><span><i></i>' + o.w[0] + '</span><span><i class="back2"></i>' + o.w[1] + '</span>' + (t.share < 1 ? '<span><i class="fast"></i>أسرع من المطلوب</span>' : '') + '</span>اضغط على أي عدّة لمشاهدتها في الفيديو.';
      $('nSay').textContent = o.next;
    }
    $('cWarn').textContent = !s.count ? '' : low ? 'التصوير غير واضح كفاية، فالأزمنة قد لا تكون دقيقة. ' + side + ' وأعد المحاولة.' : res.ex.tested !== 'yes' ? 'هذا التمرين ما زال تحت التجربة. راجع النتيجة مع مدربك.' : '';
    $('resMuscles').innerHTML = '<div class="resfig">' + M.body('front', q) + M.body('back', q) + '</div><div><p><b>تعمل بقوة:</b> ' + M.names(q.p) + '.</p>' + (q.s.length ? '<p><b>تساعد:</b> ' + M.names(q.s) + '.</p>' : '') +
      '<p class="note co">هذه العضلات التي يستهدفها التمرين عادةً. الأداة تقيس زوايا المفاصل، ولا تقيس نشاط العضلة نفسها.</p></div>';
    mark();
  }
  function celebrate() {
    if (!sum || !sum.count || calm()) return;
    var v = $('video'); v.loop = true; v.muted = true; var p = v.play(); if (p) p.catch(function () { });
  }
  function mark() {
    var res = app() && app().state.res; if (!res) return; var t = $('video').currentTime || 0;
    $('repChips').querySelectorAll('button').forEach(function (b) { var r = res.reps[+b.dataset.i]; b.setAttribute('aria-current', !!r && t >= r.tStart - .02 && t < r.tEnd); });
  }
  $('repChips').addEventListener('click', function (e) { var b = e.target.closest('[data-i]'); if (!b) return; $('video').currentTime = app().state.res.reps[+b.dataset.i].tStart + .01; go($('player'), 'center'); mark(); });
  $('video').addEventListener('timeupdate', mark); $('video').addEventListener('seeked', mark);

  // ---------- muscle library (drawn the first time it is opened) ----------
  function atlas() {
    if ($('atlas').children.length) return;
    $('atlas').innerHTML = M.AREAS.map(function (a) {
      return '<section class="area"><h3>' + a + '</h3><div class="mgrid">' + M.LIST.filter(function (m) { return m.area === a; }).map(function (m) {
        var r = M.exercisesFor(m.id), b = function (id) { return '<button type="button" class="' + (r.p.indexOf(id) >= 0 ? 'p' : 's') + '" data-ex="' + id + '">' + short(EX.byId(id)) + '</button>'; };
        return '<article class="mcard"><div class="mfig">' + M.thumb({ p: [m.id], s: [] }, m.view) + '</div><div class="mtxt"><h4>' + m.name + '</h4><p class="latin co" dir="ltr">' + m.latin + '</p><p>' + m.does + '</p><div class="exl">' + r.p.concat(coach || !r.p.length ? r.s : []).map(b).join('') + '</div></div></article>';
      }).join('') + '</div></section>';
    }).join('');
  }
  $('atlas').addEventListener('click', function (e) { var b = e.target.closest('[data-ex]'); if (b) start(b.dataset.ex); });

  setCoach(coach); renderCards();
  window.FormUI = { verdict: verdict, onExercise: onExercise, onRender: onRender, go: go, step: step };
  show(['library'].indexOf(location.hash.slice(1)) >= 0 ? 'library' : 'muscle');
})();
