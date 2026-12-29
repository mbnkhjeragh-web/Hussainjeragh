/* Puts the try-out inside any page. Where it should appear:
   <script src="https://THE-WORKER/embed.js"></script>            */
(function () {
  var me = document.currentScript, home = new URL('.', me.src), box = document.createElement('div');
  box.style.scrollMarginTop = '76px';   // clears a fixed header
  me.parentNode.insertBefore(box, me);
  var from = new URLSearchParams(location.search), f = document.createElement('iframe');
  f.src = home.href + '?from=' + encodeURIComponent(me.getAttribute('data-from') || from.get('from') || from.get('utm_source') || location.hostname);
  f.title = 'حلّل تمرينك بالفيديو'; f.setAttribute('scrolling', 'no');
  f.style.cssText = 'display:block;width:100%;max-width:492px;height:620px;margin:0 auto;border:0;background:transparent';
  box.appendChild(f);
  addEventListener('message', function (e) {
    if (e.source !== f.contentWindow || e.origin !== home.origin || !e.data || !e.data.factiveTry) return;
    if (e.data.height > 100) f.style.height = Math.min(6000, e.data.height) + 'px';
    if (e.data.top && f.getBoundingClientRect().top < 0) box.scrollIntoView({ block: 'start' });
  });
})();
