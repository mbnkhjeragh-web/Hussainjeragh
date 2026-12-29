/* Public try-out: sign up, give a video, pick the exercise (the body is already being tracked meanwhile), see the result,
   and optionally let us keep the video. The count is shown, not asked about; a wrong one can be corrected. */
(() => {
  'use strict';
  const OWN = ['ab_hip', 'pullover', 'fly_down', 'dip', 'press_down', 'upright_row'];   // no drawn figure for these yet
  const $ = s => document.querySelector(s), EX = window.FormExercises, MV = Object.assign({ has: id => !!EX.byId(id) && !OWN.includes(id) }, window.FormMoves), KEY = 'factive-try';
  const LIB = window.FactiveLibrary, GEAR = window.FactiveGear, AREAS = ['صدر', 'ظهر', 'أكتاف', 'بايسبس وسواعد', 'ترايسبس', 'أرجل', 'أرداف', 'بطن'];
  const FACE = { 'صدر': 'bench_bar', 'ظهر': 'pulldown', 'أكتاف': 'shoulder_machine', 'بايسبس وسواعد': 'ezbar', 'ترايسبس': 'cable_rope', 'أرجل': 'leg_press', 'أرداف': 'hip_machine', 'بطن': 'ab_machine' };
  // The database is in English; people also type the Arabic names.
  const WORDS = [['سكوات|القرفصاء', 'squat'], ['بنش|بنج', 'bench'], ['ضغط ارضي|بوش ?اب', 'push up'], ['عقله|بول ?اب', 'pull'], ['ديدليفت|رفعه مميته', 'deadlift'], ['لانج|طعن', 'lunge'], ['هيب ?ثرست', 'hip thrust'], ['ليق ?برس|ليج ?برس', 'leg press'], ['ليق ?كيرل|ليج ?كيرل', 'leg curl'], ['اكستنشن|تمديد', 'extension'], ['بايسبس|باي', 'curl'], ['ترايسبس|تراي', 'tricep'], ['رفرفه|رفع جانبي', 'lateral raise'], ['رفع امامي', 'front raise'], ['كتف|اكتاف', 'shoulder'], ['سحب|لات', 'pulldown'], ['تجديف|رو', 'row'], ['بلانك', 'plank'], ['ديبس|متوازي', 'dip'], ['ترابيس|شراق', 'shrug'], ['بطات|سمانه|كاف', 'calf'], ['تفتيح|فلاي', 'fly'], ['كرنش|طحن', 'crunch'], ['دمبل', 'dumbbell'], ['بار', 'bar'], ['كيبل', 'cable'], ['سميث', 'smith'], ['جهاز', 'machine'], ['صدر', 'chest']];
  const plain = t => t.toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[-’']/g, ' ').replace(/\s+/g, ' ').trim();
  const RANK = { direct: 0, close: 1, none: 2 };
  function search(q) {
    let t = plain(q); WORDS.forEach(([a, e]) => { t = t.replace(new RegExp('(^| )(ال)?(' + a + ')(?= |$)', 'g'), ' ' + e); });
    const w = t.split(' ').filter(Boolean); return LIB.filter(x => { const n = plain(x.name) + ' ' + plain(x.part) + ' ' + plain(x.area); return w.every(k => n.includes(k) || (k === 'dumbbell' && /\bdb\b/.test(n))); }).sort((a, b) => RANK[a.fit] - RANK[b.fit]);
  }
  let me = {}; try { me = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { }
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(me)); } catch { } };
  const source = (new URLSearchParams(location.search).get('from') || '').slice(0, 40);
  let clip = null, cur = null, token = 0;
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
  // One row for one video: written as soon as there is a result, and updated when the exercise or the count is corrected.
  function store(c) {
    const k = c.clip, run = async () => {
      const send = () => post('set', { id: me.id, key: me.key, set: k.set, exercise: c.x.id, name: c.x.name, tool: c.x.tool, counted: c.f ? c.f.reps : null, actual: c.actual, times: c.f ? c.f.times : [], zone: c.f ? c.f.zone : null });
      await signUp();
      try { k.set = (await send()).set; }
      catch (e) {
        if (e.status === 401) { delete me.id; delete me.key; await signUp(); } else if (e.status !== 404) throw e;
        k.set = undefined; k.set = (await send()).set;
      }
      return k.set;
    };
    k.saving = (k.saving || Promise.resolve()).catch(() => { }).then(run); k.saving.catch(e => console.error(e)); return k.saving;
  }

  // Country code, flag, name, and how many digits a mobile number has there (null = not checked).
  const LANDS = [['965', '🇰🇼', 'الكويت', 8], ['966', '🇸🇦', 'السعودية', 9], ['971', '🇦🇪', 'الإمارات', 9], ['974', '🇶🇦', 'قطر', 8], ['973', '🇧🇭', 'البحرين', 8], ['968', '🇴🇲', 'عُمان', 8], ['964', '🇮🇶', 'العراق', 10], ['962', '🇯🇴', 'الأردن', 9], ['961', '🇱🇧', 'لبنان', null], ['963', '🇸🇾', 'سوريا', 9], ['970', '🇵🇸', 'فلسطين', 9], ['967', '🇾🇪', 'اليمن', 9], ['20', '🇪🇬', 'مصر', 10], ['249', '🇸🇩', 'السودان', 9], ['218', '🇱🇾', 'ليبيا', 9], ['216', '🇹🇳', 'تونس', 8], ['213', '🇩🇿', 'الجزائر', 9], ['212', '🇲🇦', 'المغرب', 9], ['90', '🇹🇷', 'تركيا', 10], ['98', '🇮🇷', 'إيران', 10], ['91', '🇮🇳', 'الهند', 10], ['44', '🇬🇧', 'بريطانيا', 10], ['1', '🇺🇸', 'أمريكا وكندا', 10], ['49', '🇩🇪', 'ألمانيا', null], ['33', '🇫🇷', 'فرنسا', 9], ['34', '🇪🇸', 'إسبانيا', 9], ['61', '🇦🇺', 'أستراليا', 9]];
  const land = cc => LANDS.find(l => l[0] === cc) || LANDS[0];
  // What was typed or filled in by the phone -> { cc, phone } with the full number, or null. A number that already carries its code wins over the menu.
  function number(text, cc) {
    const t = text.replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 1776).trim(), fits = (l, n) => l[3] ? n.length === l[3] : n.length >= 6 && n.length <= 12;
    let d = t.replace(/\D/g, ''); const full = /^\+/.test(t) || d.startsWith('00'); if (d.startsWith('00')) d = d.slice(2);
    if (full) { const l = LANDS.filter(x => d.startsWith(x[0])).sort((a, b) => b[0].length - a[0].length)[0]; if (!l) return d.length >= 8 && d.length <= 15 ? { cc: '', phone: d } : null; cc = l[0]; d = d.slice(cc.length); }
    const l = land(cc); if (!fits(l, d) && d.startsWith(cc) && fits(l, d.slice(cc.length))) d = d.slice(cc.length);
    d = d.replace(/^0+/, ''); return fits(l, d) ? { cc, phone: cc + d } : null;
  }

  // ---------- screens ----------
  function hello(other) {
    show(`<h1>صوّر مجموعتك واعرف نتيجتك</h1><p class="lead">تكراراتك، سرعتك، وقربك من الفشل العضلي.</p>
      <form class="card" id="f" novalidate><label>الاسم<input id="name" autocomplete="name" maxlength="80"></label>
      <label for="phone">رقم الواتساب</label><div class="tel" dir="ltr"><span class="cc"><span id="ccv" aria-hidden="true"></span><select id="cc" aria-label="رمز الدولة">${LANDS.map(l => `<option value="${l[0]}">${l[1]} ${l[2]} \u200e+${l[0]}</option>`).join('')}</select></span><input id="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="22"></div>
      <button class="btn">ابدأ</button><p class="err" id="err" role="alert"></p></form>
      <p class="note">نحفظ اسمك ورقمك ونتيجتك، وممكن نراسلك. فيديوك يبقى بجهازك إلا إذا وافقت نحفظه.</p>`);
    const cc = $('#cc'), flag = () => { const l = land(cc.value); $('#ccv').textContent = l[1] + ' +' + l[0]; }; cc.onchange = () => { flag(); $('#phone').focus(); };
    if (!other && me.name) { $('#name').value = me.name; if (me.cc) cc.value = me.cc; $('#phone').value = me.cc ? me.phone.slice(me.cc.length) : me.phone ? '+' + me.phone : ''; } flag();
    $('#f').onsubmit = e => {
      e.preventDefault();
      const name = $('#name').value.trim(), tel = number($('#phone').value, cc.value);
      if (!name) { $('#err').textContent = 'اكتب اسمك.'; return $('#name').focus(); }
      if (!tel) { $('#err').textContent = 'رقم الواتساب مو صحيح.'; return $('#phone').focus(); }
      if (name !== me.name || tel.phone !== me.phone) me = { name, phone: tel.phone }; me.cc = tel.cc; keep(); signUp().catch(() => { }); film();
    };
  }
  function film(err) {
    window.Track.warm().catch(() => { });
    show(`${err ? '<p class="oops" role="alert"></p>' : ''}<h1>حط فيديو مجموعتك</h1><section class="card film">
      <div class="shots"><figure class="yes"><img src="photos/film_ok.webp" alt="" width="480" height="640"><figcaption>كامل ومن الجنب</figcaption></figure><figure class="no"><img src="photos/film_bad.webp" alt="" width="480" height="640"><figcaption>قريب ومقصوص</figcaption></figure></div>
      <ul class="tips"><li><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="2" width="8" height="13" rx="2"/><path d="M12 15v3M6 22l6-4 6 4"/></svg>ثبّت الهاتف</li>
      <li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6v12M21 6v12M6 12h12M9 9l-3 3 3 3M15 9l3 3-3 3"/></svg>بعيد 2-3 م</li>
      <li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9V4l3 2M19 15v5l-3-2M5.5 7a8 8 0 0 1 14 4M18.5 17a8 8 0 0 1-14-4"/></svg><span><bdi dir="ltr">4+</bdi> تكرارات</span></li></ul>
      <button type="button" class="btn" id="go"><i class="cam"></i>صوّر أو اختر فيديو</button></section>
      <div class="foot"><button type="button" class="link" id="who"></button><button type="button" class="link" id="del">احذف بياناتي</button></div>`);
    $('#who').textContent = `مو ${me.name}؟`; $('#who').hidden = !me.name; $('#who').onclick = () => hello(true); if (err) $('.oops').textContent = err; $('#go').onclick = () => $('#file').click(); $('#del').onclick = askForget;
  }
  function drop() { token++; if (clip) { if (!clip.out) window.Track.cancel(); URL.revokeObjectURL(clip.url); } clip = cur = null; }
  // Tracking does not depend on the exercise, so it starts at once and is usually well under way when the exercise is chosen.
  function take(file) {
    drop(); const c = clip = { file, url: URL.createObjectURL(file), t0: Date.now(), at: 0, out: null, err: null };
    c.done = window.Track.run(c.url, x => { c.at = x; if (clip === c) bar(); }).then(out => { if (!out) throw new Error('cancelled'); c.out = out; }).catch(e => { c.err = e; }).then(() => { if (clip === c) bar(); });
    pick();
  }
  function bar() {
    const b = $('#bar'); if (!b || !clip) return; const x = clip.at, left = (Date.now() - clip.t0) / 1000 / x * (1 - x), n = $('#pn');
    if (clip.out) { b.value = 1; n.textContent = 'الفيديو جاهز'; } else if (clip.err) return failed(clip);
    else if (x) { b.value = x; n.textContent = (left > 90 ? `باقي ${Math.round(left / 60)} دقايق تقريبًا` : left > 40 ? 'باقي دقيقة تقريبًا' : 'باقي أقل من دقيقة'); }
  }
  function failed(c) {
    console.error(c.err); const m = c.err.message; drop();
    film(m === 'video' ? 'ما قدرنا نفتح الفيديو. جرّب فيديو ثاني.' : m === 'long' ? 'الفيديو طويل. خلّه أقل من دقيقتين.' : m === 'load' ? 'ما قدرنا نحمّل أداة التحليل. تأكد من الإنترنت وجرّب مرة ثانية.' : 'وقف التحليل. جرّب مرة ثانية أو فيديو أقصر.');
  }
  // A small still of the chosen video, so that it is plain that it arrived. Without one the tick alone is shown.
  function still(c) {
    const put = () => { const t = $('.got .thumb'); if (t && c.still && clip === c) t.style.backgroundImage = `url(${c.still})`; };
    if (c.still !== undefined) return put(); c.still = '';
    const v = document.createElement('video'), end = () => { clearTimeout(stop); v.removeAttribute('src'); v.load(); }, stop = setTimeout(end, 8000);
    v.muted = v.playsInline = true; v.preload = 'auto'; v.onerror = () => clearTimeout(stop);
    v.onloadeddata = () => {
      try { const k = 160 / Math.min(v.videoWidth, v.videoHeight), a = document.createElement('canvas'); a.width = v.videoWidth * k; a.height = v.videoHeight * k; a.getContext('2d').drawImage(v, 0, 0, a.width, a.height); c.still = a.toDataURL('image/jpeg', .7); put(); } catch (e) { console.error(e); }
      v.onerror = null; end();
    };
    v.src = c.url + '#t=0.1';
  }
  const row = x => `<button type="button" class="exc" data-ex="${esc(x.id)}">${GEAR.html(x)}<b dir="ltr">${esc(x.name)}</b><small>${esc(x.part)}${x.fit === 'none' ? ' · بدون تحليل' : x.fit === 'close' ? ' · تقريبي' : ''}</small></button>`;
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function pick() {
    show(`<div class="got"><span class="thumb"></span><div><b>اخترت الفيديو</b><small id="pn">نحلّله الحين…</small><progress id="bar" max="1"></progress></div></div><h1>شنو التمرين؟</h1>
      <input type="search" id="find" placeholder="ابحث بالعربي أو الإنجليزي" aria-label="ابحث عن التمرين" autocomplete="off"><div id="list"></div><button type="button" class="link" id="other">غيّر الفيديو</button>`);
    const list = $('#list'), home = () => { list.innerHTML = `<div class="grid">${AREAS.map(a => `<button type="button" data-area="${a}"><img src="photos/${FACE[a]}.webp" alt="" width="320" height="320">${a}<small>${LIB.filter(x => x.area === a).length} تمرين</small></button>`).join('')}</div>`; };
    const rows = (l, title) => { list.innerHTML = (title ? `<div class="arearow"><h2>${title}</h2><button type="button" data-home>كل العضلات</button></div>` : '') + (l.length ? `<div class="exs">${l.map(row).join('')}</div>` : '<p class="note" style="text-align:center;padding:16px 0">ما لقينا هالتمرين. جرّب اسم ثاني أو اختر العضلة.</p>'); };
    home(); still(clip); bar(); $('#other').onclick = () => { drop(); film(); };
    $('#find').oninput = e => { const q = e.target.value.trim(); q ? rows(search(q).slice(0, 30)) : home(); };
    list.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.area) { $('#find').value = ''; rows(LIB.filter(x => x.area === b.dataset.area).sort((p, q) => RANK[p.fit] - RANK[q.fit]), b.dataset.area); }
      else if ('home' in b.dataset) home(); else if (b.dataset.ex) choose(LIB.find(x => x.id === b.dataset.ex));
    };
  }
  async function choose(x) {
    const c = clip, mine = ++token; if (!c) return film();
    if (x.tool && !c.out && !c.err) {
      show(`<h1>نحلّل مجموعتك</h1>${MV.has(x.tool) ? fig(x.tool).replace('<svg', '<svg class="big"') : ''}<progress id="bar" max="1"></progress><p class="note" id="pn" style="text-align:center">أول مرة تاخذ وقت أطول</p><button type="button" class="link" id="stop">غيّر التمرين</button>`);
      $('#stop').onclick = () => { token++; pick(); }; bar(); await c.done; if (mine !== token || clip !== c) return;
    }
    if (x.tool && c.err) return failed(c);
    let f = null, res = null;
    if (x.tool) { const o = c.out; window.FormApp.state.frames = o.frames; res = window.FormAnalysis.analyze({ frames: o.frames, dt: o.meta.dt, width: o.meta.width, height: o.meta.height }, EX.byId(x.tool), {}); f = window.Advice.facts(res); }
    cur = { x, clip: c, file: c.file, url: c.url, meta: c.out && c.out.meta, n: res && res.n, f, res, hud: f && f.reps ? window.FormHud.model(res) : null, actual: null }; result();
  }
  const NEAR = ['بعيد', 'متوسط', 'قريب', 'وصلت'];
  const reps = n => n === 1 ? 'تكرار واحد' : n === 2 ? 'تكرارين' : n <= 10 ? n + ' تكرارات' : n + ' تكرار';
  const word = c => c.f ? window.Advice.advise(c.f, c.actual || c.f.reps, 6, 12) : { tone: 'none', title: 'هالتمرين ما نحلله للحين', next: 'فيديوك بيساعدنا نضيفه.' };
  // The three numbers: how many, how long one took, how close to failure.
  function tiles(c) {
    const f = c.f, n = c.actual || f.reps, sure = f.clear || f.told, slow = f.avg >= 2, t = f.avg !== null, z = !sure || Math.abs(n - f.reps) > 1 && !(f.each && Math.abs(n - f.reps / 2) <= 1) ? null : f.zone, each = f.each && n === f.reps && f.each[0] === f.each[1] ? f.each[0] + ' لكل ذراع' : f.one && n === f.reps ? 'ذراع وحدة' : !sure ? 'تقريبًا' : '';
    return `<div class="tiles"><div><small>التكرارات</small><b>${n}</b><span>${each || '&nbsp;'}</span></div>
      <div class="${!t ? 'none' : slow ? 'good' : 'mid'}"><small>مدة التكرار</small>${t ? `<b>${f.avg.toFixed(1)}<i>ث</i></b>` : '<b class="t">غير معروفة</b>'}<span>${!t ? '&nbsp;' : f.fast ? f.fast === f.reps ? 'كلها سريعة' : f.fast + ' سريعة' : 'سرعة صحيحة'}</span></div>
      <div class="${z === null ? 'none' : z >= 2 ? 'good' : 'mid'}"><small>قرب الفشل</small><b class="t">${z === null ? 'غير معروف' : NEAR[z]}</b><span class="meter" aria-hidden="true">${[0, 1, 2, 3].map(k => `<i${z !== null && k <= z ? ' class="on"' : ''}></i>`).join('')}</span></div></div>`;
  }
  function verdict(c) {
    const a = word(c), s = $('#say'); s.className = 'card say ' + a.tone;
    s.innerHTML = `<h1>${a.title}</h1><p>${a.next}</p>${c.f && c.f.reps ? tiles(c) + '<button type="button" class="fix" id="fix">العدد مو صحيح؟</button>' : ''}`;
    if ($('#fix')) $('#fix').onclick = () => correct(c); return a;
  }
  function result() {
    const c = cur, got = c.f && c.f.reps;
    show(`<div class="chosen">${GEAR.html(c.x)}<span dir="ltr">${esc(c.x.name)}</span><button type="button" id="change">غيّر التمرين</button></div>
      <section id="say"></section>${got ? '<div class="player"></div>' : ''}<section class="card ask" id="ask"></section>
      <button type="button" class="btn ${got ? 'line' : ''}" id="again">صوّر مجموعة ثانية</button>${c.f ? `<p class="note" style="text-align:center">النتيجة تقريبية، والمرجع مدربك</p>` : ''}`);
    say(verdict(c).title); $('#again').onclick = () => { drop(); film(); }; $('#change').onclick = () => { cur = null; pick(); };
    if (got) player(c); store(c); askVideo(c);
  }
  // Only for the person who sees that the count is wrong: nobody is asked about it.
  function correct(c) {
    let n = c.actual || c.f.reps; const b = $('#fix');
    b.outerHTML = `<div class="count" id="fixer"><span>العدد الصحيح</span><div><button type="button" id="dn" aria-label="نقّص تكرار">−</button><output>${n}</output><button type="button" id="up" aria-label="زيد تكرار">+</button></div><button type="button" class="btn" id="ok">حفظ</button></div>`;
    const step = d => { n = Math.max(1, Math.min(99, n + d)); $('#fixer output').textContent = n; }; $('#up').onclick = () => step(1); $('#dn').onclick = () => step(-1);
    $('#ok').onclick = () => { c.actual = n; c.f.told = true; verdict(c); store(c); say('انحفظ العدد: ' + n); };
  }
  function askVideo(c) {
    const k = c.clip, box = $('#ask'); if (k.answer || c.file.size > 90 * 1024 * 1024) { box.hidden = k.answer !== 'yes'; return thanks('وصلنا الفيديو. شكرًا لك.', true); }
    box.innerHTML = `<h2>نحفظ فيديوك عشان نحسّن التحليل؟</h2><p class="note">اختياري. يشوفه فريق فاكتف بس، وتقدر تحذفه بعدين.</p><div class="two"><button type="button" class="btn" id="give">أوافق</button><button type="button" class="btn soft" id="skip">لا، شكرًا</button></div><p class="err" id="err" role="alert"></p>`;
    $('#skip').onclick = () => { k.answer = 'no'; thanks('شكرًا لك.'); };
    $('#give').onclick = async () => {
      const b = $('#give'); b.disabled = $('#skip').disabled = true; b.textContent = 'نرسله…';
      try {
        const set = await k.saving.catch(() => store(c));
        const r = await fetch('api/video?set=' + encodeURIComponent(set), { method: 'PUT', headers: { 'content-type': c.file.type.startsWith('video/') ? c.file.type : 'video/mp4', 'x-id': me.id, 'x-key': me.key }, body: c.file });
        if (!r.ok && r.status !== 409) throw new Error('video ' + r.status); k.answer = 'yes'; if (cur && cur.clip === k) thanks('وصلنا الفيديو. شكرًا لك.');
      } catch (e) { console.error(e); if (cur !== c) return; b.disabled = $('#skip').disabled = false; b.textContent = 'جرّب مرة ثانية'; $('#err').textContent = 'ما انرسل الفيديو. تأكد من الإنترنت.'; }
    };
  }
  function thanks(s, quiet) { $('#ask').innerHTML = `<p class="sent">${s}</p>`; if (!quiet) say(s); }
  function askForget() {
    show(`<h1>نحذف بياناتك؟</h1><p class="lead">ينحذف اسمك ورقمك ونتائجك وفيديوهاتك من عندنا.</p><div class="two"><button type="button" class="btn" id="yesDel">إي، احذفها</button><button type="button" class="btn soft" id="noDel">لا</button></div><p class="err" id="err" role="alert"></p>`);
    $('#noDel').onclick = () => film(); $('#yesDel').onclick = forget;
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
    const paint = () => { if (!p.isConnected) return; requestAnimationFrame(paint); const i = v.ended ? c.n - 1 : Math.min(c.n - 1, Math.floor(v.currentTime / c.meta.dt)); if (i === last) return; last = i; g.clearRect(0, 0, cv.width, cv.height); window.FormHud.body(g, cv.width / W, i, c.res); window.FormHud.paint(g, cv.width, cv.height, i, c.hud); };
    ['play', 'pause', 'ended'].forEach(n => v.addEventListener(n, () => { b.hidden = !v.paused; }));
    p.onclick = () => { if (v.paused) v.play().catch(() => { }); else v.pause(); };
    (document.fonts ? document.fonts.load('700 20px "Readex Pro"') : Promise.resolve()).finally(() => { paint(); v.play().catch(() => { }); });
  }
  $('#file').addEventListener('change', function () { const f = this.files[0]; this.value = ''; if (f) take(f); });
  const calm = matchMedia('(prefers-reduced-motion: reduce)'); let lastT = 0;
  const tick = t => { requestAnimationFrame(tick); if (calm.matches || document.hidden || t - lastT < 50) return; lastT = t; document.querySelectorAll('svg[data-move]').forEach(s => { const r = s.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) s.innerHTML = MV.draw(s.dataset.move, MV.phase(s.dataset.move, t / 1000).t); }); };
  requestAnimationFrame(tick);
  window.FactiveTry = { example(file, id) { take(file); choose(LIB.find(x => x.id === id)); } };
  if (me.name && me.phone) { // signed up before, on this device
    signUp().catch(() => { }); film(); } else hello();
})();
