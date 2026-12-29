/* Public try-out: give a video, pick the exercise (the body is already being tracked meanwhile), see the result.
   The video is saved with Factive after the result; the person is told up front and can delete it. The count is shown, not asked about; a wrong one can be corrected. */
(() => {
  'use strict';
  const $ = s => document.querySelector(s), EX = window.FormExercises, KEY = 'factive-try';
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
  // Nobody signs up. When the first result is saved, the server gives this device a number, so that its owner can delete it all later.
  let signing = null;
  function signUp() {
    if (me.id) return Promise.resolve();
    if (!signing) signing = post('start', { source }).then(r => { me = { id: r.id, key: r.key }; keep(); }).finally(() => { signing = null; });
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

  // ---------- screens ----------
  function film(err) {
    window.Track.warm().catch(() => { });
    show(`${err ? '<p class="oops" role="alert"></p>' : ''}<h1>حط فيديو مجموعتك</h1><section class="card film">
      <div class="shots"><figure class="yes"><img src="photos/film_ok.webp" alt="" width="480" height="640"><figcaption>كامل ومن الجنب</figcaption></figure><figure class="no"><img src="photos/film_bad.webp" alt="" width="480" height="640"><figcaption>قريب ومقصوص</figcaption></figure></div>
      <ul class="tips"><li><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="2" width="8" height="13" rx="2"/><path d="M12 15v3M6 22l6-4 6 4"/></svg>ثبّت الهاتف</li>
      <li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6v12M21 6v12M6 12h12M9 9l-3 3 3 3M15 9l3 3-3 3"/></svg>بعيد 2-3 م</li>
      <li><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9V4l3 2M19 15v5l-3-2M5.5 7a8 8 0 0 1 14 4M18.5 17a8 8 0 0 1-14-4"/></svg><span><bdi dir="ltr">4+</bdi> تكرارات</span></li></ul>
      <button type="button" class="btn" id="go"><i class="cam"></i>صوّر أو اختر فيديو</button></section>
      <p class="safe"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>نحفظ فيديوك بأمان معنا ولا نشاركه، وتقدر تحذفه</p>
      ${me.id ? '<button type="button" class="link" id="del">احذف بياناتي</button>' : ''}`);
    if (err) $('.oops').textContent = err; $('#go').onclick = () => $('#file').click(); if (me.id) $('#del').onclick = askForget;
  }
  function drop() { token++; if (clip) { if (!clip.out) window.Track.cancel(); URL.revokeObjectURL(clip.url); } clip = cur = null; }
  // Tracking does not depend on the exercise, so it starts at once and is usually well under way when the exercise is chosen.
  function take(file) {
    drop(); const c = clip = { file, url: URL.createObjectURL(file), t0: Date.now(), at: 0, cold: window.Track.loaded() < 1, pc: 1, out: null, err: null };
    c.done = window.Track.run(c.url, x => { c.at = x; }).then(out => { if (!out) throw new Error('cancelled'); c.out = out; }).catch(e => { c.err = e; }).then(() => { if (clip === c) bar(); });
    pick();
  }
  // How far it is, 1 to 100: fetching the tracker (first visit only), then reading the video. It never goes back, and keeps
  // creeping a little while a step gives no news, so that it does not look frozen.
  const LOAD = .25;
  function bar() {
    const b = $('#bar'), c = clip; if (!b || !c) return; if (c.err) return failed(c);
    const goal = 100 * (c.cold ? LOAD * window.Track.loaded() + (1 - LOAD) * c.at : c.at);
    if (c.out) c.pc = 100; else if (goal > c.pc) c.pc += Math.max(.4, (goal - c.pc) * .25); else if (c.pc < goal + 6) c.pc += .05;
    if (!c.out) c.pc = Math.min(99, c.pc);
    const n = Math.floor(c.pc); b.value = n; $('#pc').textContent = n + '%';
    if (c.out) { const w = $('#pn'); if (w) w.textContent = 'الفيديو جاهز'; $('#pc').classList.add('done'); b.parentNode.classList.add('done'); }
  }
  setInterval(bar, 100);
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
    show(`<div class="got"><span class="thumb"></span><div><b id="pn">جاري التحميل</b><span class="run"><progress id="bar" max="100"></progress></span></div><strong id="pc" dir="ltr">1%</strong></div><h1>اختر تمرينك</h1>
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
      show(`<section class="card load"><h1>جاري التحميل</h1><strong id="pc" dir="ltr">1%</strong><span class="run"><progress id="bar" max="100"></progress></span><p>انتظر، لا تسكّر الصفحة</p></section><button type="button" class="link" id="stop">غيّر التمرين</button>`);
      $('#stop').onclick = () => { token++; pick(); }; bar(); await c.done; if (mine !== token || clip !== c) return; bar(); if (!c.err) await new Promise(r => setTimeout(r, 400)); if (mine !== token || clip !== c) return;
    }
    if (x.tool && c.err) return failed(c);
    let f = null, res = null;
    if (x.tool) { const o = c.out; window.FormApp.state.frames = o.frames; res = window.FormAnalysis.analyze({ frames: o.frames, dt: o.meta.dt, width: o.meta.width, height: o.meta.height }, EX.byId(x.tool), {}); f = window.Advice.facts(res); }
    cur = { x, clip: c, file: c.file, url: c.url, meta: c.out && c.out.meta, n: res && res.n, f, res, hud: f && f.reps ? window.FormHud.model(res) : null, actual: null }; result();
  }
  const NEAR = ['بعيد', 'متوسط', 'قريب', 'وصلت'];
  const reps = n => n === 1 ? 'تكرار واحد' : n === 2 ? 'تكرارين' : n <= 10 ? n + ' تكرارات' : n + ' تكرار';
  const word = c => c.f ? window.Advice.advise(c.f, c.actual || c.f.reps, 6, 12) : { tone: 'none', title: 'هالتمرين ما نحلله للحين', next: 'جرّب تمرين ثاني.' };
  // The three numbers: how many, how long one took, how close to failure.
  function tiles(c) {
    const f = c.f, n = c.actual || f.reps, sure = f.clear || f.told, slow = f.avg >= 2, t = f.avg !== null, z = !sure || Math.abs(n - f.reps) > 1 && !(f.each && Math.abs(n - f.reps / 2) <= 1) ? null : f.zone, each = f.each && n === f.reps && f.each[0] === f.each[1] ? f.each[0] + ' لكل ذراع' : f.one && n === f.reps ? 'ذراع وحدة' : !sure ? 'تقريبًا' : '';
    return `<div class="tiles"><div><small>التكرارات</small><b>${n}</b><span>${each || '&nbsp;'}</span></div>
      <div class="${!t ? 'none' : slow ? 'good' : 'mid'}"><small>مدة التكرار</small>${t ? `<b>${f.avg.toFixed(1)}<i>ث</i></b>` : '<b class="t">غير معروفة</b>'}<span>${!t ? '&nbsp;' : f.fast ? f.fast === f.reps ? 'كلها سريعة' : f.fast + ' سريعة' : 'سرعة صحيحة'}</span></div>
      <div class="${z === null ? 'none' : z >= 2 ? 'good' : 'mid'}"><small>قرب الفشل</small><b class="t">${z === null ? 'غير معروف' : NEAR[z]}</b><span class="meter" aria-hidden="true">${[0, 1, 2, 3].map(k => `<i${z !== null && k <= z ? ' class="on"' : ''}></i>`).join('')}</span></div></div>`;
  }
  // The time of every rep as a bar: bars that grow towards the end mean that the muscle is getting close to failure.
  const GROWS = ['وقتك ثابت، يعني بعيد عن الفشل', 'وقتك بدأ يزيد، يعني بديت تتعب', 'وقتك يزيد، يعني قربت من الفشل', 'وقتك زاد وايد، وصلت للفشل تقريبًا'];
  function bars(c) {
    const f = c.f, n = f.reps, z = f.zone; if (z === null || !(f.clear || f.told) || (c.actual && c.actual !== n) || f.each || n < 4 || n > 20) return '';
    const top = Math.max(...f.times.filter((t, i) => !f.cut[i])), hot = z ? n - 3 : n;
    return `<div class="grow ${z >= 2 ? 'good' : z ? 'mid' : ''}"><small>وقت كل تكرار (ثانية)</small><div class="bars${n > 12 ? ' many' : ''}">${f.times.map((t, i) => `<span${f.cut[i] ? ' class="cut"' : i >= hot ? ' class="hot"' : ''}><em>${f.cut[i] ? '' : t.toFixed(1)}</em><i style="height:${Math.round(8 + 56 * Math.min(1, t / top))}px"></i></span>`).join('')}</div><p>${GROWS[z]}</p></div>`;
  }
  function verdict(c) {
    const a = word(c), s = $('#say'); s.className = 'card say ' + a.tone;
    s.innerHTML = `<h1>${a.title}</h1><p>${a.next}</p>${c.f && c.f.reps ? tiles(c) + bars(c) + '<button type="button" class="fix" id="fix">العدد مو صحيح؟</button>' : ''}`;
    if ($('#fix')) $('#fix').onclick = () => correct(c); return a;
  }
  function result() {
    const c = cur, got = c.f && c.f.reps;
    show(`<div class="chosen">${GEAR.html(c.x)}<span dir="ltr">${esc(c.x.name)}</span><button type="button" id="change">غيّر التمرين</button></div>
      <section id="say"></section>${got ? '<div class="player"></div>' : ''}
      <p class="saved" id="saved" hidden></p>
      <button type="button" class="btn" id="again">صوّر مجموعة ثانية</button>${c.f ? `<p class="note" style="text-align:center">النتيجة تقريبية، والمرجع مدربك</p>` : ''}`);
    say(verdict(c).title); $('#again').onclick = () => { drop(); film(); }; $('#change').onclick = () => { cur = null; pick(); };
    if (got) player(c); store(c); keepVideo(c);
  }
  // Only for the person who sees that the count is wrong: nobody is asked about it.
  function correct(c) {
    let n = c.actual || c.f.reps; const b = $('#fix');
    b.outerHTML = `<div class="count" id="fixer"><span>العدد الصحيح</span><div><button type="button" id="dn" aria-label="نقّص تكرار">−</button><output>${n}</output><button type="button" id="up" aria-label="زيد تكرار">+</button></div><button type="button" class="btn" id="ok">حفظ</button></div>`;
    const step = d => { n = Math.max(1, Math.min(99, n + d)); $('#fixer output').textContent = n; }; $('#up').onclick = () => step(1); $('#dn').onclick = () => step(-1);
    $('#ok').onclick = () => { c.actual = n; c.f.told = true; verdict(c); store(c); say('انحفظ العدد: ' + n); };
  }
  // The video is saved to Factive right after the result. The person was told at the start and can delete it, so nothing is asked here.
  async function keepVideo(c) {
    const k = c.clip; if (k.saved || c.file.size > 160 * 1024 * 1024) return; k.saved = true;
    const line = () => $('#saved'), upd = (t, done) => { const e = line(); if (e && cur && cur.clip === k) { e.hidden = false; e.textContent = (done ? '\u2713 ' : '') + t; e.classList.toggle('on', !!done); } };
    if (window.NO_SAVE) return upd('\u0641\u064a\u062f\u064a\u0648\u0643 \u0645\u062d\u0641\u0648\u0638 \u0628\u0623\u0645\u0627\u0646 \u0645\u0639\u0646\u0627', true);
    try {
      upd('\u0646\u062d\u0641\u0638 \u0641\u064a\u062f\u064a\u0648\u0643\u2026');
      const set = await (k.saving || store(c)).catch(() => store(c));
      const CH = 3 * 1024 * 1024, file = c.file, n = Math.max(1, Math.ceil(file.size / CH));
      for (let i = 0; i < n; i++) {
        if (!cur || cur.clip !== k) return;
        const part = file.slice(i * CH, Math.min(file.size, (i + 1) * CH));
        const res = await putChunk(set, i, n, part);
        if (!res.ok) throw new Error('chunk ' + res.status);
        upd('\u0646\u062d\u0641\u0638 \u0641\u064a\u062f\u064a\u0648\u0643\u2026 ' + Math.floor(100 * (i + 1) / n) + '%');
      }
      upd('\u0641\u064a\u062f\u064a\u0648\u0643 \u0645\u062d\u0641\u0648\u0638 \u0628\u0623\u0645\u0627\u0646 \u0645\u0639\u0646\u0627', true);
    } catch (e) { console.error(e); k.saved = false; const e2 = line(); if (e2) e2.hidden = true; }
  }
  function putChunk(set, i, n, blob) {
    return new Promise((res, rej) => {
      const x = new XMLHttpRequest(); x.open('PUT', 'api/chunk?set=' + encodeURIComponent(set) + '&i=' + i + '&n=' + n + '&id=' + encodeURIComponent(me.id) + '&key=' + encodeURIComponent(me.key));
      x.onload = () => res({ ok: x.status >= 200 && x.status < 300, status: x.status }); x.onerror = () => rej(new Error('network')); x.send(blob);
    });
  }
  function askForget() {
    show(`<h1>نحذف بياناتك؟</h1><p class="lead">تنحذف نتائجك وفيديوهاتك من عندنا.</p><div class="two"><button type="button" class="btn" id="yesDel">إي، احذفها</button><button type="button" class="btn soft" id="noDel">لا</button></div><p class="err" id="err" role="alert"></p>`);
    $('#noDel').onclick = () => film(); $('#yesDel').onclick = forget;
  }
  async function forget() {
    const b = $('#yesDel'); b.disabled = true;
    try { if (signing) await signing.catch(() => { }); if (me.id) await post('delete', { id: me.id, key: me.key }).catch(e => { if (e.status !== 401) throw e; }); me = {}; try { localStorage.removeItem(KEY); } catch { } film(); say('انحذفت بياناتك.'); }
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
  window.FactiveTry = { example(file, id) { take(file); choose(LIB.find(x => x.id === id)); } };
  film();
})();
