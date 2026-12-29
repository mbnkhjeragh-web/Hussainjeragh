/* Public try-out: sign up, pick an exercise, film a set, see the result, confirm the count, and optionally give the video. */
(() => {
  'use strict';
  const $ = s => document.querySelector(s), EX = window.FormExercises, MV = window.FormMoves, KEY = 'factive-try';
  // The exercises whose counting has been checked on real people, or that move the same way as one that has.
  const LIST = [['squat', 'سكوات'], ['pushup', 'ضغط (Push-up)'], ['front_raise', 'رفع أمامي'], ['lateral_raise', 'رفع جانبي'], ['biceps_curl', 'بايسبس'], ['lat_pulldown', 'سحب علوي أو عقلة'], ['lunge', 'لانج'], ['leg_press', 'ليق برس'], ['leg_curl', 'ليق كيرل'], ['hip_thrust', 'هيب ثرست']];
  let me = {}; try { me = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { }
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(me)); } catch { } };
  const source = (new URLSearchParams(location.search).get('from') || '').slice(0, 40);
  let ex = null, cur = null, token = 0;
  const top = '<div class="top"><img src="logo.png" alt="Factive" height="26"><span>نسخة تجريبية</span></div>';
  const fig = id => `<svg viewBox="${MV.BOX}" data-move="${id}" aria-hidden="true">${MV.draw(id, .6)}</svg>`;
  function show(html) { $('#view').innerHTML = top + html; toTop(); const h = $('#view h1'); if (h) { h.tabIndex = -1; h.style.outline = '0'; h.focus({ preventScroll: true }); } }
  // Inside another site (see embed.js) the frame grows with the page, so that visitors never get a scroll box within a page.
  const FRAMED = window.parent !== window; if (FRAMED) document.body.classList.add('framed');
  const tell = m => window.parent.postMessage(Object.assign({ factiveTry: 1 }, m), '*');
  let first = true;
  function toTop() { scrollTo(0, 0); if (FRAMED && !first) tell({ top: 1 }); first = false; }
  if (FRAMED) new ResizeObserver(() => tell({ height: Math.ceil($('#view').getBoundingClientRect().height) })).observe($('#view'));
  const say = t => { $('#live').textContent = t; };

  async function post(path, data) {
    const r = await fetch('api/' + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
    if (!r.ok) throw Object.assign(new Error('api ' + r.status), { status: r.status }); return r.json();
  }
  // Signing up never blocks the analysis: if the server cannot be reached the details wait here and are sent with the result.
  let signing = null;
  function signUp() {
    if (me.id) return Promise.resolve();
    if (!signing) signing = post('start', { name: me.name, phone: me.phone, source }).then(r => { me.id = r.id; me.key = r.key; keep(); }).finally(() => { signing = null; });
    return signing;
  }
  async function saveSet(c) {
    await signUp(); const data = { exercise: c.ex, counted: c.f.reps, actual: c.actual, times: c.f.times, zone: c.f.zone };
    try { return (await post('set', { id: me.id, key: me.key, ...data })).set; }
    catch (e) { if (e.status !== 401) throw e; delete me.id; delete me.key; await signUp(); return (await post('set', { id: me.id, key: me.key, ...data })).set; }
  }

  // ---------- screens ----------
  function hello() {
    show(`<h1>صوّر مجموعتك واعرف نتيجتك</h1><p class="lead">نعطيك عدد تكراراتك وسرعتك وقربك من الفشل العضلي.</p>
      <form class="card" id="f" novalidate><label>الاسم<input id="name" autocomplete="name" maxlength="80"></label>
      <label>رقم الواتساب<input id="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" dir="ltr" style="text-align:right"></label>
      <button class="btn">ابدأ</button><p class="err" id="err" role="alert"></p></form>
      <p class="note">نحفظ اسمك ورقمك ونتيجتك عند فاكتف، وممكن نتواصل معك على الواتساب. الفيديو يتحلل على جهازك، وما ينحفظ عندنا إلا إذا وافقت بعد النتيجة.</p>`);
    $('#name').value = me.name || ''; $('#phone').value = me.phone || '';
    $('#f').onsubmit = e => {
      e.preventDefault();
      const name = $('#name').value.trim(), phone = $('#phone').value.replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 1776).replace(/\D/g, '');
      if (!name) { $('#err').textContent = 'اكتب اسمك.'; return $('#name').focus(); }
      if (phone.length < 8 || phone.length > 15) { $('#err').textContent = 'رقم الواتساب مو صحيح.'; return $('#phone').focus(); }
      me = { name, phone }; keep(); signUp().catch(() => { }); pick();
    };
  }
  function pick() {
    window.Track.warm().catch(() => { });
    show(`<h1>شنو تمرينك؟</h1><p class="lead">هذي التمارين المتوفرة الحين.</p><div class="grid">${LIST.map(([id, n]) => `<button type="button" data-ex="${id}">${fig(id)}${n}</button>`).join('')}</div>
      <button type="button" class="link" id="del">احذف بياناتي وفيديوهاتي</button>`);
    $('#view').querySelectorAll('[data-ex]').forEach(b => { b.onclick = () => { ex = b.dataset.ex; film(); }; }); $('#del').onclick = askForget;
  }
  function film(err) {
    const front = EX.byId(ex).view === 'front';
    show(`<h1>${LIST.find(x => x[0] === ex)[1]}</h1>${fig(ex).replace('<svg', '<svg class="big"')}<section class="card"><ul class="steps">
      <li><svg viewBox="0 0 24 24"><rect x="8" y="2" width="8" height="14" rx="2"/><path d="M12 16v3M7 22l5-3 5 3"/></svg><span>ثبّت الهاتف وأبعده 2 إلى 3 أمتار</span></li>
      <li><svg viewBox="0 0 24 24"><circle cx="12" cy="5" r="2.5"/><path d="M12 8v7M7 11h10M12 15l-3 6M12 15l3 6"/></svg><span>صوّر ${front ? 'من الأمام' : 'من الجنب'}، وجسمك كامل ظاهر</span></li>
      <li><svg viewBox="0 0 24 24"><path d="M4 12h16M7 7v10M17 7v10"/></svg><span>4 تكرارات أو أكثر، والفيديو أقل من دقيقة</span></li></ul>
      <button type="button" class="btn" id="go"><i class="cam"></i>صوّر أو اختر فيديو</button><p class="err" id="err" role="alert"></p></section>
      <button type="button" class="link" id="back">غيّر التمرين</button>`);
    $('#err').textContent = err || ''; $('#go').onclick = () => $('#file').click(); $('#back').onclick = pick;
  }
  async function analyse(file) {
    const mine = ++token, url = URL.createObjectURL(file), t0 = Date.now(); let seen = 0;
    show(`<h1>نحلّل مجموعتك</h1>${fig(ex).replace('<svg', '<svg class="big"')}<progress id="bar" max="1"></progress><p class="note" id="pn" style="text-align:center">أول مرة تاخذ وقت أطول. خلّ الصفحة مفتوحة.</p><button type="button" class="btn line" id="stop">إلغاء</button>`);
    $('#stop').onclick = () => { token++; window.Track.cancel(); URL.revokeObjectURL(url); film(); };
    try {
      const out = await window.Track.run(url, x => { if (mine !== token) return; seen = x; $('#bar').value = x; const left = (Date.now() - t0) / 1000 / x * (1 - x); $('#pn').textContent = left > 90 ? `باقي ${Math.round(left / 60)} دقايق تقريبًا` : left > 40 ? 'باقي دقيقة تقريبًا' : 'باقي أقل من دقيقة'; });
      if (mine !== token || !out) return;
      window.FormApp.state.frames = out.frames;
      const res = window.FormAnalysis.analyze({ frames: out.frames, dt: out.meta.dt, width: out.meta.width, height: out.meta.height }, EX.byId(ex), {}), f = window.Advice.facts(res);
      cur = { ex, file, url, meta: out.meta, n: res.n, f, hud: f.reps ? window.FormHud.model(res) : null, actual: f.reps }; result();
    } catch (e) {
      console.error(e); if (mine !== token) return; URL.revokeObjectURL(url);
      film(e.message === 'video' ? 'ما قدرنا نفتح الفيديو. جرّب فيديو ثاني.' : seen ? 'وقف التحليل. جرّب فيديو أقصر.' : 'ما قدرنا نحمّل أداة التحليل. تأكد من الإنترنت وجرّب مرة ثانية.');
    }
  }
  function result() {
    const c = cur, a = window.Advice.advise(c.f, c.f.reps, 6, 12);
    show(`<section class="card say ${a.tone}"><h1 style="color:var(--c);margin:0">${a.title}</h1><p>${a.next}</p></section>` + (c.f.reps ? `<div class="player"></div><section class="card ask" id="ask"></section>` : '') +
      `<button type="button" class="btn ${c.f.reps ? 'line' : ''}" id="again">صوّر مجموعة ثانية</button><p class="note" style="text-align:center">نتيجة تقريبية من الفيديو، وما تغني عن المدرب.</p>`);
    say(a.title); $('#again').onclick = () => { URL.revokeObjectURL(c.url); cur = null; pick(); };
    if (c.f.reps) { player(c); askCount(c); }
  }
  function askCount(c) {
    $('#ask').innerHTML = `<h2>حسبنا لك ${c.f.reps === 1 ? 'تكرار واحد' : c.f.reps === 2 ? 'تكرارين' : c.f.reps <= 10 ? c.f.reps + ' تكرارات' : c.f.reps + ' تكرار'}. صحيح؟</h2><div class="two"><button type="button" class="btn" id="yes">إي، صحيح</button><button type="button" class="btn soft" id="no">لا</button></div>`;
    $('#yes').onclick = () => { c.actual = c.f.reps; confirm(c); };
    $('#no').onclick = () => {
      $('#ask').innerHTML = `<h2>كم سويت؟</h2><div class="count"><span>عدد التكرارات</span><div><button type="button" id="up" aria-label="زيد تكرار">+</button><output>${c.actual}</output><button type="button" id="dn" aria-label="نقّص تكرار">−</button></div></div><button type="button" class="btn" id="ok">تم</button>`;
      const step = d => { c.actual = Math.max(0, Math.min(99, c.actual + d)); $('#ask output').textContent = c.actual; }; $('#up').onclick = () => step(1); $('#dn').onclick = () => step(-1); $('#ok').onclick = () => confirm(c);
    };
  }
  function confirm(c) {
    c.saved = saveSet(c); c.saved.catch(e => console.error(e));
    if (c.file.size > 90 * 1024 * 1024) return thanks();
    $('#ask').innerHTML = `<h2>تعطينا الفيديو عشان نحسّن التحليل؟</h2><p class="note">اختياري. يشوفه فريق فاكتف بس، وتقدر تحذفه أي وقت من صفحة التمارين على نفس الجهاز.</p><div class="two"><button type="button" class="btn" id="give">إي، أوافق</button><button type="button" class="btn soft" id="skip">لا، شكرًا</button></div><p class="err" id="err" role="alert"></p>`;
    $('#skip').onclick = thanks;
    $('#give').onclick = async () => {
      const b = $('#give'); b.disabled = $('#skip').disabled = true; b.textContent = 'نرسله…';
      try {
        const set = await (c.saved = c.saved.catch(() => saveSet(c)));
        const r = await fetch('api/video?set=' + encodeURIComponent(set), { method: 'PUT', headers: { 'content-type': c.file.type.startsWith('video/') ? c.file.type : 'video/mp4', 'x-id': me.id, 'x-key': me.key }, body: c.file });
        if (!r.ok && r.status !== 409) throw new Error('video ' + r.status); if (cur === c) thanks('وصلنا الفيديو. شكرًا لك.');
      } catch (e) { console.error(e); if (cur !== c) return; b.disabled = $('#skip').disabled = false; b.textContent = 'جرّب مرة ثانية'; $('#err').textContent = 'ما انرسل الفيديو. تأكد من الإنترنت.'; }
    };
  }
  function thanks(t) { const s = typeof t === 'string' ? t : 'شكرًا لك.'; $('#ask').innerHTML = `<p class="sent">${s}</p>`; say(s); }
  function askForget() {
    show(`<h1>نحذف بياناتك؟</h1><p class="lead">ينحذف اسمك ورقمك ونتائجك وفيديوهاتك من عندنا.</p><div class="two"><button type="button" class="btn" id="yesDel">إي، احذفها</button><button type="button" class="btn soft" id="noDel">لا</button></div><p class="err" id="err" role="alert"></p>`);
    $('#noDel').onclick = pick; $('#yesDel').onclick = forget;
  }
  async function forget() {
    const b = $('#yesDel'); b.disabled = true;
    try { if (signing) await signing.catch(() => { }); if (me.id) await post('delete', { id: me.id, key: me.key }).catch(e => { if (e.status !== 401) throw e; }); me = {}; try { localStorage.removeItem(KEY); } catch { } hello(); say('انحذفت بياناتك.'); }
    catch (e) { console.error(e); b.disabled = false; $('#err').textContent = 'ما قدرنا نحذفها الحين. تأكد من الإنترنت وجرّب مرة ثانية.'; }
  }
  function player(c) {
    const p = $('.player'), W = c.meta.width, H = c.meta.height; p.style.cssText = `aspect-ratio:${W}/${H};width:min(100%,calc(${FRAMED ? '460px' : '50vh'}*${W / H}))`;
    p.innerHTML = '<video playsinline muted preload="auto"></video><canvas></canvas><button type="button" class="play" aria-label="شغّل الفيديو"></button>';
    const v = p.querySelector('video'), cv = p.querySelector('canvas'), g = cv.getContext('2d'), b = p.querySelector('.play'), k = Math.min(1, 900 / W) * (W < 700 ? 1.5 : 1); v.src = c.url; cv.width = W * k; cv.height = H * k; let last = -1;
    const paint = () => { if (!p.isConnected) return; requestAnimationFrame(paint); const i = v.ended ? c.n - 1 : Math.min(c.n - 1, Math.floor(v.currentTime / c.meta.dt)); if (i === last) return; last = i; g.clearRect(0, 0, cv.width, cv.height); window.FormHud.paint(g, cv.width, cv.height, i, c.hud); };
    ['play', 'pause', 'ended'].forEach(n => v.addEventListener(n, () => { b.hidden = !v.paused; }));
    p.onclick = () => { if (v.paused) v.play().catch(() => { }); else v.pause(); };
    (document.fonts ? document.fonts.load('700 20px "Readex Pro"') : Promise.resolve()).finally(() => { paint(); v.play().catch(() => { }); });
  }
  $('#file').addEventListener('change', function () { const f = this.files[0]; this.value = ''; if (f) analyse(f); });
  const calm = matchMedia('(prefers-reduced-motion: reduce)'); let lastT = 0;
  const tick = t => { requestAnimationFrame(tick); if (calm.matches || document.hidden || t - lastT < 50) return; lastT = t; document.querySelectorAll('svg[data-move]').forEach(s => { const r = s.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) s.innerHTML = MV.draw(s.dataset.move, MV.phase(s.dataset.move, t / 1000).t); }); };
  requestAnimationFrame(tick);
  window.FactiveTry = { analyse(id, file) { ex = id; analyse(file); } };
  if (me.name && me.phone) { // signed up before, on this device
    signUp().catch(() => { }); pick(); } else hello();
})();
