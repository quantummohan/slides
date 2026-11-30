/* ---------- code that runs inside slide frames ----------
   Slides are same-origin srcdoc iframes (like V2): slide scripts get localStorage and window.parent, and the
   deck's assets load through blob: URLs the app creates. Every function below is serialized with toString(),
   so each must stay self-contained and receive everything through its `cfg` argument. */
function deckShim(cfg) {
  function ign(e, where) { if (cfg.debug) console.debug('[slides frame] ignored (' + where + '):', e); } /* expected failures; logged with ?debug */
  if (window.__deck) return;
  var P = parent, steps = [], step = 0, total = 0, urls = cfg.urls || {};
  var active = cfg.mode === 'present' ? !!cfg.active : cfg.mode !== 'thumb', held = [];
  function post(m) { m.__deck = 1; try { P.postMessage(m, '*'); } catch (e) { ign(e, 'parent gone'); } }
  function hooks() { return typeof window.revealNext === 'function' || typeof window.revealPrev === 'function'; }
  function collect() {
    var els = document.querySelectorAll('.fragment,[data-reveal]'), idx = {}, loose = [];
    for (var k = 0; k < els.length; k++) {
      var el = els[k], v = el.getAttribute('data-fragment-index');
      if (v == null) v = el.getAttribute('data-index');
      var n = v == null || v === '' ? NaN : Number(v);
      if (isNaN(n)) loose.push([el]); else (idx[n] = idx[n] || []).push(el);
    }
    var keys = Object.keys(idx).map(Number).sort(function (a, b) { return a - b; });
    steps = keys.map(function (x) { return idx[x]; }).concat(loose);
    total = steps.length; if (step > total) step = total;
  }
  function apply() {
    for (var i = 0; i < steps.length; i++) for (var j = 0; j < steps[i].length; j++) {
      var el = steps[i][j], on = i < step;
      el.classList.toggle('visible', on); el.classList.toggle('current-fragment', on && i === step - 1);
    }
  }
  function snap() {
    var s = document.createElement('style'); s.textContent = '.fragment,[data-reveal]{transition:none!important}';
    (document.head || document.documentElement).appendChild(s); apply();
    if (document.body) void document.body.offsetWidth;
    setTimeout(function () { s.remove(); }, 60);
  }
  function restartAnimations() {
    try {
      (document.getAnimations ? document.getAnimations() : []).forEach(function (a) {
        if (typeof CSSTransition !== 'undefined' && a instanceof CSSTransition) return;
        if (a.playState === 'idle') return;
        try { var fin = a.playState === 'finished'; a.currentTime = 0; if (fin) a.play(); } catch (e) { ign(e, 'read-only timeline'); }
      });
    } catch (e) { ign(e, 'older engine'); }
  }
  /* media on slides that are not on screen is paused, and resumes when the slide comes back */
  function hold(m) { if (!m.paused) { try { m.pause(); } catch (e) { ign(e, 'detached'); } } if (held.indexOf(m) < 0) held.push(m); }
  function holdAll() { var ms = document.querySelectorAll('video,audio'); for (var i = 0; i < ms.length; i++) if (!ms[i].paused || ms[i].autoplay) hold(ms[i]); }
  function resume() { var h = held; held = []; h.forEach(function (m) { if (!m.isConnected) return; try { var p = m.play(); if (p && p.catch) p.catch(function () {}); } catch (e) { ign(e, 'blocked'); } }); }
  document.addEventListener('play', function (e) { if (!active && e.target && typeof e.target.pause === 'function') hold(e.target); }, true);
  if (cfg.mode === 'thumb') document.addEventListener('loadedmetadata', function (e) { if (e.target) e.target.muted = true; }, true);
  function call(n) { try { return typeof window[n] === 'function' && window[n]() === true; } catch (e) { console.error(e); return false; } }
  function next() { if (call('revealNext')) return true; collect(); if (step < total) { step++; apply(); return true; } return false; }
  function prev() { if (call('revealPrev')) return true; collect(); if (step > 0) { step--; apply(); return true; } return false; }
  function state() { return { type: 'state', step: step, total: total, hooks: hooks() }; }
  /* skip ([ / ]) lands with everything shown: run revealNext hooks to their end (capped), then every fragment */
  function revealAll() { for (var k = 0; k < 200 && call('revealNext'); k++); collect(); step = total; }
  window.__deck = { next: next, prev: prev };
  function resolve(raw) {
    var t = String(raw || '').trim();
    if (!t || /^(?:[a-z][a-z0-9+.\-]*:|\/\/|#)/i.test(t)) return null;
    var h = t.indexOf('#'), q = t.indexOf('?'), cut = Math.min(h < 0 ? t.length : h, q < 0 ? t.length : q), p = t.slice(0, cut);
    try { p = decodeURI(p); } catch (e) { ign(e, 'keep raw'); }
    var parts = p.charAt(0) === '/' ? [] : String(cfg.dir || '').split('/').filter(Boolean), segs = p.split('/');
    for (var i = 0; i < segs.length; i++) { var s = segs[i]; if (!s || s === '.') continue; if (s === '..') { if (!parts.length) return null; parts.pop(); } else parts.push(s); }
    return parts.length ? { path: parts.join('/'), hash: h >= 0 ? t.slice(h) : '' } : null;
  }
  var waiting = {}, rid = 0;
  if (window.fetch) {
    var realFetch = window.fetch;
    window.fetch = function (input, init) {
      var s = typeof input === 'string' ? input : (input instanceof URL ? input.href : null), r = s && resolve(s);
      if (!r) return realFetch.call(window, input, init);
      if (urls[r.path]) return realFetch.call(window, urls[r.path], init);
      return new Promise(function (ok) { var id = ++rid; waiting[id] = ok; post({ type: 'resolve', rid: id, path: r.path }); })
        .then(function (u) { return realFetch.call(window, u || input, init); });
    };
  }
  if (cfg.mode === 'present') document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a || e.defaultPrevented) return;
    var href = a.getAttribute('href'), r = resolve(href);
    if (r && /\.html?$/i.test(r.path)) { e.preventDefault(); post({ type: 'goto', path: r.path }); return; }
    if (/^https?:/i.test(href)) { a.target = '_blank'; a.rel = 'noopener noreferrer'; return; }
    if (r) e.preventDefault();
  }, true);
  addEventListener('message', function (e) {
    if (e.source !== P) return;
    var d = e.data; if (!d) return;
    if (d.deckCmd === 'resolved') { var ok = waiting[d.rid]; delete waiting[d.rid]; if (ok) { if (d.url && d.path) urls[d.path] = d.url; ok(d.url || null); } return; }
    if (d.deckCmd === 'enter') { active = true; collect(); step = d.dir < 0 || d.all ? total : 0; if (d.all) revealAll(); snap(); restartAnimations(); resume(); post(state()); try { dispatchEvent(new CustomEvent('slideenter', { detail: { dir: d.dir, all: !!d.all } })); } catch (err) { ign(err, 'old engine'); } return; }
    if (d.deckCmd === 'leave') { active = false; holdAll(); try { dispatchEvent(new CustomEvent('slideleave')); } catch (err) { ign(err, 'old engine'); } return; }
    if (d.deckCmd === 'next' || d.deckCmd === 'prev') {
      var moved = d.deckCmd === 'next' ? next() : prev();
      if (moved) post(state());
      post({ type: moved ? 'ack' : 'edge', dir: d.deckCmd === 'next' ? 1 : -1, seq: d.seq });
    }
  });
  function init() {
    collect(); step = cfg.step === 'end' ? total : Math.min(total, cfg.step | 0); if (cfg.all) revealAll(); snap();
    if (!active) holdAll();
    var t = document.querySelector('title'), h = document.querySelector('h1,h2,h3');
    post({ type: 'ready', step: step, total: total, hooks: hooks(), title: ((t && t.textContent) || (h && h.textContent) || '').trim().replace(/\s+/g, ' ').slice(0, 90) });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

  if (cfg.mode === 'edit') {
    /* editor preview: Esc and Ctrl+S reach the editor; "Pick" maps a click to the smallest source-mapped element under it */
    addEventListener('keydown', function (e) {
      if (window.__dsgnOn && window.__dsgnOn()) return;
      if (e.altKey && e.code === 'KeyN') { e.preventDefault(); post({ type: 'key', key: 'N', altKey: true }); return; }
      if (e.key === 'Escape' || ((e.ctrlKey || e.metaKey) && /^[sS]$/.test(e.key))) { e.preventDefault(); post({ type: 'key', key: e.key, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey }); }
    });
    var pickOn = !!cfg.pick, selPos = null, hovPos = null, raf = 0, mx = 0, my = 0, NOPICK = /^(HTML|HEAD|SCRIPT|STYLE|META|LINK|TITLE|BASE|NOSCRIPT|TEMPLATE)$/;
    var hit = function (x, y) {
      var all = document.querySelectorAll('[data-srcpos]'), best = null, ba = Infinity;
      for (var i = 0; i < all.length; i++) {
        var el = all[i];
        if (NOPICK.test(el.tagName.toUpperCase()) || el === document.body || el.closest('deck-ui')) continue;
        var r = el.getBoundingClientRect();
        if (!r.width || !r.height || x < r.left || x > r.right || y < r.top || y > r.bottom) continue;
        if (getComputedStyle(el).visibility === 'hidden') continue;
        var a = r.width * r.height; if (a <= ba) { ba = a; best = el; }
      }
      return best || (document.body && document.body.hasAttribute('data-srcpos') ? document.body : null);
    };
    var info = function (el) {
      if (!el) return null;
      var r = el.getBoundingClientRect(), c = el.getAttribute('class') || '';
      return { pos: +el.getAttribute('data-srcpos'), rect: [r.left, r.top, r.width, r.height], tag: el.tagName.toLowerCase(), id: el.id || '',
        cls: c.split(/\s+/).filter(function (k) { return k && k !== 'visible' && k !== 'current-fragment'; }) };
    };
    var byPos = function (p) { return p == null ? null : document.querySelector('[data-srcpos="' + p + '"]'); };
    var block = function (e) { if (pickOn) { e.preventDefault(); e.stopImmediatePropagation(); } };
    ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'dblclick', 'auxclick'].forEach(function (t) { addEventListener(t, block, true); });
    addEventListener('click', function (e) {
      if (!pickOn) return; block(e);
      var el = hit(e.clientX, e.clientY); if (!el) return;
      selPos = +el.getAttribute('data-srcpos'); post({ type: 'pick', el: info(el), at: [e.clientX, e.clientY] });
    }, true);
    addEventListener('mousemove', function (e) {
      if (!pickOn) return; mx = e.clientX; my = e.clientY;
      if (!raf) raf = requestAnimationFrame(function () {
        raf = 0; var el = hit(mx, my), p = el ? +el.getAttribute('data-srcpos') : null;
        if (p !== hovPos) { hovPos = p; post({ type: 'hover', el: info(el) }); }
      });
    }, true);
    document.addEventListener('mouseleave', function () { hovPos = null; post({ type: 'hover', el: null }); });
    var resel = function () { if (selPos != null) post({ type: 'sel', el: info(byPos(selPos)) }); if (hovPos != null) { hovPos = null; post({ type: 'hover', el: null }); } };
    addEventListener('scroll', function () { resel(); post({ type: 'scrollpos', x: scrollX, y: scrollY }); }, true);
    addEventListener('resize', resel);
    addEventListener('message', function (e) {
      if (e.source !== P) return; var d = e.data || {};
      if (d.deckCmd === 'pick') { pickOn = !!d.on; hovPos = null; post({ type: 'hover', el: null }); }
      else if (d.deckCmd === 'pickAt') { /* replayed click: hit-test only once stylesheets and images have laid the page out */
        var at = function () { var pe = hit(d.x, d.y); if (pe) { selPos = +pe.getAttribute('data-srcpos'); post({ type: 'pick', el: info(pe) }); } };
        if (document.readyState === 'complete') at(); else addEventListener('load', at, { once: true });
      }
      else if (d.deckCmd === 'locate') {
        var el = byPos(d.pos); selPos = el ? d.pos : null;
        if (el && d.scroll) { var r = el.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) el.scrollIntoView({ block: 'center', inline: 'nearest' }); }
        post({ type: 'sel', el: info(el), refs: !!d.refs });
      } else if (d.deckCmd === 'scroll') { try { scrollTo(d.x, d.y); } catch (err) { ign(err, 'ignore'); } }
    });
    return;
  }
  if (cfg.mode !== 'present') return;
  addEventListener('keydown', function (e) {
    var t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) && e.key !== 'Escape') return;
    if (e.defaultPrevented) return;
    post({ type: 'key', key: e.key, shiftKey: e.shiftKey, ctrlKey: e.ctrlKey, altKey: e.altKey, metaKey: e.metaKey });
    if (/^(ArrowLeft|ArrowRight|ArrowUp|ArrowDown| |PageUp|PageDown|Home|End|Tab|Backspace|F11)$/.test(e.key)) e.preventDefault();
  });
  var last = 0;
  addEventListener('mousemove', function (e) { var n = Date.now(); if (n - last > 100) { last = n; post({ type: 'activity', y: e.clientY / innerHeight }); } }, { passive: true }); /* y lets the parent reveal its toolbar near the bottom */
}

/* Design mode: select, drag, resize and type directly on the slide. Every change is reported to the editor,
   which rewrites the source text; the preview is then rebuilt from source, so the file stays the single truth. */
