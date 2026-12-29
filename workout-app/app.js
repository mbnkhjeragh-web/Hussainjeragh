/* The prototype app: today's workout, filming a set, the instant reply, and the coach's inbox.
   What people type stays in this browser. Videos stay in memory only and are gone after a reload. */
{
  const $ = (s, r = document) => r.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const EX = window.FormExercises, V = window.FormMoves, A = window.Advice, LO = 6, HI = 12, KEY = 'factive-app-1';
  // tool = the exercise the analysis engine is told to look for: the app knows it, so the trainee never picks it.
  const DAY = [
    { name: 'Atlantis plate loaded Machine incline chest press', area: 'الصدر العلوي', tool: 'incline_press_machine', prev: [[264.6, 7], [264.6, 6], [242.5, 7], [242.5, 6]], view: 'من الجنب' },
    { name: 'Hammer strength Machine two arm row', area: 'الظهر', tool: 'seated_row', prev: [[180, 10], [180, 9], [180, 8], [160, 10]], view: 'من الجنب' },
    { name: 'Lying Leg Curl', area: 'خلفية الفخذ', tool: 'leg_curl', prev: [[90, 10], [90, 9], [90, 8]], view: 'من الجنب' },
    { name: 'Cable Crossover Lateral Raise', area: 'الكتف الجانبي', tool: 'lateral_raise', prev: [[15, 12], [15, 11], [15, 10], [15, 9]], view: 'من الأمام', demo: true },
    { name: 'Seated Incline Dumbbell Curls', area: 'البايسبس', tool: 'biceps_curl', prev: [[30, 10], [30, 9], [30, 8], [25, 10]], view: 'من الجنب' },
    { name: 'Leg Extension', area: 'أمامية الفخذ', tool: 'leg_extension', prev: [[120, 12], [120, 11], [120, 10], [120, 9]], view: 'من الجنب' }
  ];
  let db = { sets: {}, inbox: [], log: [] }; try { db = Object.assign(db, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { } };
  const clips = {};                       // id -> { url, frames, meta, res, hud }
  const setOf = (e, s) => db.sets[e + '-' + s] || (db.sets[e + '-' + s] = {});
  const fig = (id, cls) => `<svg class="${cls}" viewBox="${V.BOX}" data-move="${id}" aria-hidden="true">${V.draw(id, .6)}</svg>`;
  const nextSet = e => { const i = DAY[e].prev.findIndex((_, s) => !setOf(e, s).done); return i < 0 ? DAY[e].prev.length - 1 : i; };
  const back = (h, t) => `<header><a class="back" href="${h}" aria-label="رجوع"></a><h1>${t}</h1></header>`;
  let job = null, draft = null;           // the set being filmed; its result before it is saved

  // ---------- trainee ----------
  const views = {
    home: () => `<header><h1>التمارين</h1><img src="logo.png" alt="Factive" height="28"></header>
      <section class="card hero"><div><h2>صوّر مجموعتك وخذ الرد فورًا</h2><p>التكرارات والسرعة وقربك من الفشل العضلي.</p><a class="btn" href="#set-4">جرّبها الحين</a></div>${fig('lateral_raise', '')}</section>
      <div class="week"><h2>تمارين الأسبوع</h2><span>الأسبوع 17 من 26</span></div>
      <a class="card day now" href="#day"><i>يوم<b>1</b></i><span><b>Full Body</b><small>6 تمارين، 23 مجموعة</small></span></a>
      <div class="card day"><i>يوم<b>2</b></i><span><b>Full Body</b><small>7 تمارين، 25 مجموعة</small></span></div>
      <div class="card day rest"><i>يوم<b>3</b></i><span><b>يوم راحة</b></span></div>
      <p class="sample">نموذج للتجربة. الأوزان السابقة وبعض التمارين أمثلة.</p>`,
    day: () => back('#home', 'Full Body') + DAY.map((d, e) => {
      const n = d.prev.filter((_, s) => setOf(e, s).done).length;
      return `<a class="card ex" href="#set-${e + 1}">${fig(d.tool, 'pic')}<div><span class="tag">${d.area}</span><h3 class="en">${d.name}</h3><small class="${n === d.prev.length ? 'ok' : ''}">${n ? `خلصت ${n} من ${d.prev.length} مجموعات` : `${d.prev.length} مجموعات، ${LO} إلى ${HI} تكرار`}</small></div></a>`;
    }).join(''),
    set: e => {
      const d = DAY[e], now = nextSet(e), all = d.prev.every((_, s) => setOf(e, s).done);
      return back('#day', `تمرين ${e + 1} من ${DAY.length}`) + `<section class="card ex top">${fig(d.tool, 'pic')}<div><span class="tag">${d.area}</span><h2 class="en">${d.name}</h2></div></section>
      <section class="card sets"><div class="row hd"><span></span><span>السابق</span><span>الوزن lb</span><span>التكرار</span><span></span></div>` + d.prev.map((p, s) => {
        const x = setOf(e, s), f = x.fb;
        return `<div class="row"><b>${s + 1}</b><span class="prev"><bdi>${p[0]} lb</bdi><br><bdi>× ${p[1]}</bdi></span>
          <input id="w${e}-${s}" data-s="${s}" data-k="w" inputmode="decimal" aria-label="وزن المجموعة ${s + 1}" value="${esc(x.w)}" placeholder="${p[0]}">
          <input id="r${e}-${s}" data-s="${s}" data-k="r" inputmode="numeric" aria-label="تكرارات المجموعة ${s + 1}" value="${esc(x.r)}">
          <button type="button" class="tick" data-tick="${s}" aria-pressed="${!!x.done}" aria-label="خلصت المجموعة ${s + 1}"></button></div>` +
          (f ? `<div class="fb ${f.tone}"><span><b>${esc(f.title)}.</b> ${esc(f.next)}</span></div>` : '') + (x.reply ? `<div class="fb good"><span><b>المدرب:</b> ${esc(x.reply)}</span></div>` : '');
      }).join('') + `</section>` + (all ? `<a class="btn" href="#${e + 1 < DAY.length ? 'set-' + (e + 2) : 'day'}">${e + 1 < DAY.length ? 'التمرين التالي' : 'خلصت التمرين'}</a>` :
        `<a class="btn" href="#film-${e + 1}"><i class="cam"></i>صوّر المجموعة ${now + 1} وخذ الرد</a>`) + `<button type="button" class="btn line" data-pain="${e}">أحس بألم في هذا التمرين</button>`;
    },
    film: e => {
      const d = DAY[e];
      return back('#set-' + (e + 1), `المجموعة ${nextSet(e) + 1}`) + `${fig(d.tool, 'big')}<section class="card"><ul class="steps">
        <li><svg viewBox="0 0 24 24"><rect x="8" y="2" width="8" height="14" rx="2"/><path d="M12 16v3M7 22l5-3 5 3"/></svg><span>ثبّت الهاتف وأبعده 2 إلى 3 أمتار</span></li>
        <li><svg viewBox="0 0 24 24"><circle cx="12" cy="5" r="2.5"/><path d="M12 8v7M7 11h10M12 15l-3 6M12 15l3 6"/></svg><span>صوّر ${d.view}، وجسمك كامل ظاهر</span></li></ul>
        <button type="button" class="btn" id="pick"><i class="cam"></i>صوّر أو اختر فيديو</button>${d.demo ? '<button type="button" class="btn soft" id="demo">جرّب بمثال جاهز</button>' : ''}
        <p class="note" id="err" role="alert" style="text-align:center;margin-top:12px">الفيديو يتحلل على هاتفك.</p></section>`;
    },
    run: () => `<header><h1>نحلّل مجموعتك</h1></header>${fig(DAY[job.e].tool, 'big')}<progress id="bar" max="1"></progress><p class="note" id="pn" style="text-align:center">أول مرة تاخذ وقت أطول.</p><button type="button" class="btn line" id="stop">إلغاء</button>`,
    done: () => {
      const q = draft, a = q.a = A.advise(q.f, q.reps, LO, HI), ok = q.f.reps > 0;
      return back('#set-' + (q.e + 1), `المجموعة ${q.s + 1}`) + `<section class="card say ${a.tone}"><h2>${a.title}</h2><p>${a.next}</p></section>` + (ok ? `<div class="player" data-clip="${q.id}"></div>
        <section class="card count"><span>عدد التكرارات</span><div><button type="button" data-n="1" aria-label="زيد تكرار">+</button><output>${q.reps}</output><button type="button" data-n="-1" aria-label="نقّص تكرار">−</button></div></section>
        <button type="button" class="btn" id="keep">احفظ المجموعة</button>` : `<a class="btn" href="#film-${q.e + 1}">صوّر مرة ثانية</a>`) +
        `<button type="button" class="btn line" id="ask">${ok ? 'احفظ واسأل المدرب' : 'أرسلها للمدرب'}</button><p class="note" style="text-align:center">${a.coach ? 'المدرب بيشوف هالمجموعة بعد، لأن ' + (a.why.startsWith('ال') ? a.why : 'التحليل لاحظ: ' + a.why) + '.' : 'نتيجة تقريبية من الفيديو.'}</p>`;
    },
    replies: () => {
      const r = db.inbox.filter(q => !q.sample).slice().reverse();
      return `<header><h1>ردود المدرب</h1></header>` + (r.length ? r.map(q => `<section class="card"><p class="note">${esc(DAY[q.e].area)}، المجموعة ${q.s + 1}</p>${q.reply ? `<p style="font-size:18px">${esc(q.reply)}</p>` : '<p>وصلت للمدرب، وبيرد عليك.</p>'}</section>`).join('') : '<section class="card empty"><h2>ما عندك رسائل</h2><p class="note">إذا سألت المدرب عن مجموعة، يطلع رده هني.</p></section>');
    }
  };
  function render(keepScroll) {
    let h = location.hash.slice(1) || 'home', [v, n] = h.split('-'), e = Math.min(DAY.length, Math.max(1, +n || 1)) - 1;
    if (!views[v] || (v === 'run' && !job) || (v === 'done' && !draft)) v = 'home';
    if (v === 'replies') { db.inbox.forEach(q => { if (q.reply) q.seen = true; }); save(); }
    $('#view').innerHTML = views[v](e); $('#view').dataset.v = v; $('#view').dataset.e = e; document.body.dataset.v = v; if (!keepScroll) scrollTo(0, 0);
    v === 'replies' ? $('#tabReply').setAttribute('aria-current', 'page') : $('#tabReply').removeAttribute('aria-current'); v !== 'replies' ? $('#tabWork').setAttribute('aria-current', 'page') : $('#tabWork').removeAttribute('aria-current');
    if (v === 'film') window.Track.warm().catch(() => { });
    mount($('#view')); badges(); if (v === 'done') { const p = $('#view video'); if (p) { const x = p.play(); if (x) x.catch(() => { }); } }
  }
  const go = h => location.hash === '#' + h ? render() : location.hash = h;
  function badges() {
    const w = db.inbox.filter(q => !q.reply).length, u = db.inbox.filter(q => !q.sample && q.reply && !q.seen).length;
    $('#badge').hidden = !w; $('#badge').textContent = w; $('#cbadge').hidden = !u; $('#cbadge').textContent = u;
  }

  // ---------- filming and analysis ----------
  function finish(url, frames, meta) {
    window.FormApp.state.frames = frames;
    const res = window.FormAnalysis.analyze({ frames, dt: meta.dt, width: meta.width, height: meta.height }, EX.byId(DAY[job.e].tool), {}), f = A.facts(res), id = 'c' + Date.now();
    clips[id] = { url, meta, n: res.n, res, frames, hud: f.reps ? window.FormHud.model(res) : null };
    draft = { id, e: job.e, s: job.s, f, reps: f.reps, a: A.advise(f, f.reps, LO, HI) }; job = null; go('done'); $('#live').textContent = 'وصل الرد: ' + draft.a.title;
  }
  function problem(text, site) { const e = job ? job.e : 0; job = null; go('film-' + (e + 1)); setTimeout(() => { const p = $('#err'); if (p) { p.textContent = text; p.style.color = 'var(--bad)'; if (site) p.insertAdjacentHTML('afterend', '<a class="btn" style="margin-top:12px" target="_blank" rel="noopener" href="https://form-check.samprep.workers.dev/app/">افتح موقع التحليل</a>'); } }, 60); }
  async function analyse(file) {
    const e = +$('#view').dataset.e, me = job = { e, s: nextSet(e) }, url = URL.createObjectURL(file); go('run');
    const t0 = Date.now(); let seen = 0;
    try {
      const out = await window.Track.run(url, x => { const b = $('#bar'); if (!b || job !== me) return; b.value = x; seen = x; const left = (Date.now() - t0) / 1000 / x * (1 - x); $('#pn').textContent = left > 90 ? 'باقي ' + Math.round(left / 60) + ' دقايق تقريبًا' : left > 40 ? 'باقي دقيقة تقريبًا' : 'باقي أقل من دقيقة'; });
      if (job !== me) return; if (!out) return problem('انلغى التحليل.'); finish(url, out.frames, out.meta);
    } catch (err) { console.error(err); if (job !== me) return; const vid = /^(video|long)$/.test(err.message); problem(err.message === 'long' ? 'الفيديو طويل. خلّه أقل من دقيقتين.' : vid ? 'ما قدرنا نفتح الفيديو. جرّب فيديو ثاني.' : seen ? 'وقف التحليل. جرّب مرة ثانية.' : 'هذي الصفحة نموذج، وما تحلل فيديوهات على هالجهاز. حلّل فيديوك على موقعنا.', !vid && !seen); }
  }
  async function demo() {
    const e = +$('#view').dataset.e; job = { e, s: nextSet(e) }; $('#demo').disabled = true;
    try { const j = await (await fetch('demo.json')).json(), dt = j.meta.dt; finish('demo.mp4', j.frames.map((f, i) => ({ t: (i + .5) * dt, lm: f && f.map(p => ({ x: p[0], y: p[1], v: p[2] })) })), j.meta); }
    catch (err) { console.error(err); problem('ما قدرنا نفتح المثال.'); }
  }
  // The video with the result drawn on it. Used by the trainee and by the coach.
  function mount(root) {
    root.querySelectorAll('.player[data-clip]').forEach(p => {
      const c = clips[p.dataset.clip]; if (!c) return; const W = c.meta.width, H = c.meta.height;
      p.style.cssText = `aspect-ratio:${W}/${H};width:min(100%,calc(${p.closest('#coach') ? 50 : 46}vh*${W / H}))`;
      p.innerHTML = '<video playsinline muted preload="auto"></video><canvas></canvas><button type="button" class="play" aria-label="شغّل الفيديو"></button>';
      const v = $('video', p), cv = $('canvas', p), g = cv.getContext('2d'), b = $('.play', p); v.src = c.url;
      const k = Math.min(1, 900 / W) * (W < 700 ? 1.5 : 1); cv.width = W * k; cv.height = H * k; let last = -1;
      const paint = () => { if (!p.isConnected) return; requestAnimationFrame(paint); const i = v.ended ? c.n - 1 : Math.min(c.n - 1, Math.floor(v.currentTime / c.meta.dt)); if (i === last) return; last = i; g.clearRect(0, 0, cv.width, cv.height); window.FormApp.state.frames = c.frames; window.FormHud.body(g, cv.width / W, i, c.res); window.FormHud.paint(g, cv.width, cv.height, i, c.hud); };
      const btn = () => { b.hidden = !v.paused; }; ['play', 'pause', 'ended'].forEach(n => v.addEventListener(n, btn));
      p.onclick = () => { if (v.paused) { const r = v.play(); if (r) r.catch(() => { }); } else v.pause(); };
      (document.fonts ? document.fonts.load('700 20px "Readex Pro"') : Promise.resolve()).finally(paint);
    });
  }
  // Saves the set. It reaches the coach only when it has to, or when the trainee asks.
  function keep(ask) {
    const q = draft, a = q.a, x = setOf(q.e, q.s); if (q.f.reps) { x.r = q.reps; x.done = true; x.w = x.w || DAY[q.e].prev[q.s][0]; x.fb = { tone: a.tone, title: a.title, next: a.next }; }
    const item = { id: q.id, e: q.e, s: q.s, w: x.w, reps: q.reps, f: q.f, tone: a.tone, title: a.title, next: a.next };
    if (ask || a.coach) send(Object.assign(item, { reason: ask ? 'ask' : 'auto', why: ask ? 'يسأل المدرب' : a.why })); else db.log.push(item);
    draft = null; save(); renderCoach(); go('set-' + (q.e + 1)); $('#live').textContent = ask || a.coach ? 'انحفظت المجموعة ووصلت للمدرب.' : 'انحفظت المجموعة.';
  }
  function send(q) { db.inbox.push(q); save(); }

  // ---------- coach ----------
  function renderCoach() {
    const w = db.inbox.filter(q => !q.reply), done = db.log.concat(db.inbox.filter(q => q.reply)).slice(-8).reverse();
    w.sort((a, b) => (b.reason === 'pain') - (a.reason === 'pain'));
    $('#coach').innerHTML = `<header><h1>صندوق المدرب</h1></header><div class="tot"><div class="card a"><b class="n">${db.log.length}</b><span>انرد عليها فورًا</span></div><div class="card b"><b class="n">${w.length}</b><span>تنتظر ردك</span></div></div>` +
      (w.length ? w.map(q => `<section class="card q" data-id="${esc(q.id)}"><header><h3><span class="note">${q.sample ? 'مشترك (مثال)' : 'مشترك تجريبي'}</span><span class="en" style="text-align:right">${DAY[q.e].name}</span></h3><span class="why ${q.reason === 'pain' ? 'bad' : q.reason === 'ask' ? 'none' : 'mid'}">${esc(q.why)}</span></header>
        <ul>${q.reason === 'pain' ? '' : `<li>المجموعة ${q.s + 1}</li>`}${q.w ? `<li><bdi>${esc(q.w)} lb</bdi></li>` : ''}${q.f && q.f.reps ? `<li>${q.reps} تكرارات</li>${q.f.fast ? `<li>${q.f.fast} سريعة</li>` : ''}<li>${q.f.zone === null ? 'التعب غير معروف' : ['بعيد عن الفشل', 'متوسط التعب', 'قريب من الفشل', 'وصل للفشل تقريبًا'][q.f.zone]}</li>` : ''}</ul>
        ${clips[q.id] && clips[q.id].hud ? `<div class="player" data-clip="${esc(q.id)}"></div>` : ''}
        <textarea id="t-${esc(q.id)}" aria-label="ردك">${esc(q.typed ?? A.draft(q))}</textarea><button type="button" class="btn" data-send="${esc(q.id)}">أرسل الرد</button></section>`).join('') :
        '<section class="card empty"><h2>ما في شي ينتظرك</h2><p class="note">يوصلك بس الألم، والأخطاء المتكررة، والفيديو غير الواضح، واللي يسألك.</p></section>') +
      (done.length ? `<section class="card"><h2 style="font-size:18px;font-weight:500;margin-bottom:4px">آخر الردود</h2>${done.map(q => `<div class="log ${q.reply ? 'none' : q.tone}"><b>${esc(DAY[q.e].area)}، مجموعة ${q.s + 1}</b><span class="note">${q.reply ? 'رد المدرب' : esc(q.title)}</span></div>`).join('')}</section>` : '') +
      '<button type="button" class="btn line" id="reset">ابدأ التجربة من جديد</button>';
    mount($('#coach')); badges();
  }
  $('#coach').addEventListener('input', ev => { const q = db.inbox.find(q => 't-' + q.id === ev.target.id); if (q) { q.typed = ev.target.value; save(); } });
  $('#coach').addEventListener('click', ev => {
    const b = ev.target.closest('[data-send]');
    if (b) { const q = db.inbox.find(q => q.id === b.dataset.send), t = $('textarea', b.parentNode).value.trim(); if (!t) return $('textarea', b.parentNode).focus(); q.reply = t; if (!q.sample && q.reason !== 'pain') setOf(q.e, q.s).reply = t; save(); renderCoach(); if (/^(set|replies)$/.test($('#view').dataset.v)) render(true); $('#live').textContent = 'انرسل الرد.'; }
    if (ev.target.id === 'reset') { db = fresh(); draft = job = null; save(); renderCoach(); go('home'); }
  });

  // ---------- events ----------
  $('#view').addEventListener('input', ev => { const i = ev.target; if (i.dataset.k) { setOf(+$('#view').dataset.e, +i.dataset.s)[i.dataset.k] = i.value; save(); } });
  $('#view').addEventListener('click', ev => {
    const t = ev.target.closest('button'), e = +$('#view').dataset.e; if (!t) return;
    if (t.dataset.tick) { const s = +t.dataset.tick, x = setOf(e, s); x.done = !x.done; if (x.done) { x.w = x.w || DAY[e].prev[s][0]; } save(); render(true); const n = $(`[data-tick="${s}"]`); if (n) n.focus(); }
    else if (t.dataset.pain) { if (!db.inbox.some(q => q.reason === 'pain' && q.e === e && !q.reply && !q.sample)) send({ id: 'p' + Date.now(), e, s: nextSet(e), reason: 'pain', why: 'ألم' }); renderCoach(); t.outerHTML = '<p class="sent" role="status">وقّف التمرين. وصلت للمدرب أولًا.</p>'; }
    else if (t.id === 'pick') $('#file').click(); else if (t.id === 'demo') demo(); else if (t.id === 'stop') { const n = job.e; window.Track.cancel(); job = null; go('film-' + (n + 1)); }
    else if (t.dataset.n) { draft.reps = Math.max(1, draft.reps + +t.dataset.n); const a = draft.a = A.advise(draft.f, draft.reps, LO, HI); $('output').textContent = draft.reps; $('.say').className = 'card say ' + a.tone; $('.say h2').textContent = a.title; $('.say p').textContent = a.next; }
    else if (t.id === 'keep') keep(false); else if (t.id === 'ask') keep(true);
  });
  $('#file').addEventListener('change', function () { const f = this.files[0]; this.value = ''; if (f) analyse(f); });
  $('#roles').addEventListener('click', ev => { const b = ev.target.closest('[data-role]'); if (!b) return; document.body.dataset.role = b.dataset.role; document.querySelectorAll('#roles button').forEach(x => x.setAttribute('aria-pressed', x === b)); scrollTo(0, 0); });
  addEventListener('hashchange', () => render());
  const calm = matchMedia('(prefers-reduced-motion: reduce)'); let tick = 0;
  const move = now => { requestAnimationFrame(move); if (calm.matches || document.hidden || now - tick < 40) return; tick = now; document.querySelectorAll('#view svg[data-move]').forEach(s => { const r = s.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) s.innerHTML = V.draw(s.dataset.move, V.phase(s.dataset.move, now / 1000).t); }); };

  function fresh() { return { sets: {}, log: [], inbox: [{ id: 's1', sample: true, e: 0, s: 1, w: 200, reps: 8, reason: 'auto', why: 'ارتفع عن المقعد في 3 تكرارات', f: { reps: 8, fast: 0, zone: 2 }, title: 'ثبّت جلستك على المقعد', next: 'نفس الوزن أو أخف شوي، وخلّ ظهرك وجلستك ثابتين.' }] }; }
  if (!db.inbox.length && !db.log.length && !Object.keys(db.sets).length) db = fresh();
  render(); renderCoach(); requestAnimationFrame(move);
}
