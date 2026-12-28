/* A ready example of the result, and a way on for visitors to whom this preview may not serve the tracking file. */
(function () {
  var $ = function (id) { return document.getElementById(id); }, st = window.FormApp.state;
  $('demoGo').addEventListener('click', async function () {
    var b = this; b.disabled = true;
    try {
      var j = await (await fetch('demo.json')).json(), dt = j.meta.dt, old = null; try { old = localStorage.getItem('factive-form-exercise'); } catch (e) { }
      st.url = 'demo.mp4'; st.fileName = 'demo.mp4'; st.elapsed = j.elapsed; st.method = 'seek'; st.coverage = 1; st.meta = j.meta;
      st.frames = j.frames.map(function (f, i) { return { t: (i + .5) * dt, lm: f && f.map(function (p) { return { x: p[0], y: p[1], v: p[2] }; }) }; });
      $('ex').value = 'lateral_raise'; $('ex').dispatchEvent(new Event('change')); window.FormUI.step('result');
      try { if (old) localStorage.setItem('factive-form-exercise', old); else localStorage.removeItem('factive-form-exercise'); } catch (e) { }
    } catch (e) { $('error').textContent = 'تعذّر تحميل المثال.'; $('error').hidden = false; }
    b.disabled = false;
  });
  // On a public preview link the tracking file is not served to visitors: say so before they pick a video, and open the site instead.
  var SITE = 'https://vermillion-florentine-89cedd.netlify.app/', stop = new AbortController();
  if (document.body.classList.contains('embed')) fetch(window.FORM_ASSETS.models.full, { signal: stop.signal }).then(function (r) { if (!r.ok) throw 0; stop.abort(); }).catch(function (e) {
    if (e && e.name === 'AbortError') return;
    var a = document.createElement('a'); a.className = 'add'; a.href = SITE; a.target = '_blank'; a.rel = 'noopener'; a.style.textDecoration = 'none';
    a.innerHTML = '<span class="plus" aria-hidden="true"></span><b>أضف فيديو</b><small>يفتح موقع فاكتف</small>'; $('drop').hidden = true; $('drop').parentNode.insertBefore(a, $('drop'));
  });
})();
