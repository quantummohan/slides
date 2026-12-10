/* ---------- slides-only export: a tiny player with no presenter or editor ----------
   standalonePlayer is copied as TEXT into the exported page (like the frame shims), so it may use only browser
   globals and its own locals. Each slide is already shim-injected; asset references in slides and CSS are
   "slides-asset:N" tokens, turned into blob: URLs here so an asset used by many slides is stored only once. */
function standalonePlayer(cfg) {
  var TOK = /slides-asset:(\d+)/g, made = {}, slides = cfg.slides || [], assets = cfg.assets || [];
  var stage = document.getElementById('stage'), count = document.getElementById('count');
  var live = {}, cur = -1, seq = 0, hideT = 0;
  function fill(text, chain) { return String(text).replace(TOK, function (m, n) { return url(+n, chain) || m; }); }
  function url(i, chain) {
    if (made[i] != null) return made[i];
    var a = assets[i]; if (!a || chain.indexOf(i) >= 0) return '';
    var b;
    if (a.external) return (made[i] = a.external); /* too big to embed: kept beside the file */
    if (a.text != null) b = new Blob([fill(a.text, chain.concat(i))], { type: a.type || 'text/css' });
    else {
      var k = a.data.indexOf(','), head = a.data.slice(5, k), body = a.data.slice(k + 1);
      if (/;base64/i.test(head)) { var bin = atob(body), u = new Uint8Array(bin.length); for (var j = 0; j < bin.length; j++) u[j] = bin.charCodeAt(j); b = new Blob([u], { type: a.type }); }
      else b = new Blob([decodeURIComponent(body)], { type: a.type });
    }
    return (made[i] = URL.createObjectURL(b));
  }
  function frame(i) {
    if (live[i]) return live[i];
    var el = document.createElement('iframe');
    el.allow = 'autoplay; fullscreen; clipboard-write; encrypted-media; picture-in-picture';
    el.title = 'Slide ' + (i + 1);
    var rec = live[i] = { el: el, i: i, ready: false, enter: null };
    el.srcdoc = fill(slides[i].html, []);
    stage.appendChild(el);
    return rec;
  }
  function post(rec, m) { if (rec && rec.el.contentWindow) rec.el.contentWindow.postMessage(m, '*'); }
  function show(i, dir) {
    i = Math.max(0, Math.min(slides.length - 1, i));
    if (i === cur || !slides.length) return;
    var prev = live[cur], rec = frame(i), enter = { deckCmd: 'enter', dir: dir || 0 };
    cur = i;
    if (rec.ready) post(rec, enter); else rec.enter = enter;
    rec.el.className = 'on';
    if (prev && prev !== rec) { prev.el.className = ''; post(prev, { deckCmd: 'leave' }); }
    for (var k in live) if (Math.abs(k - i) > 1) { live[k].el.remove(); delete live[k]; } /* keep the neighbours warm */
    if (i + 1 < slides.length) frame(i + 1);
    if (i > 0) frame(i - 1);
    try { history.replaceState(null, '', '#' + (i + 1)); } catch (e) { void e; /* file: pages may refuse */ }
    count.textContent = (i + 1) + ' / ' + slides.length; count.className = 'on';
    clearTimeout(hideT); hideT = setTimeout(function () { count.className = ''; }, 1500);
  }
  function step(d) {
    var rec = live[cur];
    if (rec && rec.ready) post(rec, { deckCmd: d > 0 ? 'next' : 'prev', seq: ++seq });
    else show(cur + d, d);
  }
  function key(k) {
    if (/^(ArrowRight|ArrowDown| |PageDown|Enter|n|N)$/.test(k)) step(1);
    else if (/^(ArrowLeft|ArrowUp|PageUp|Backspace|p|P)$/.test(k)) step(-1);
    else if (k === 'Home') show(0, 0);
    else if (k === 'End') show(slides.length - 1, 0);
    else if (k === 'f' || k === 'F') {
      if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(function () {});
    } else return false;
    return true;
  }
  addEventListener('keydown', function (e) { if (!e.metaKey && !e.ctrlKey && !e.altKey && key(e.key)) e.preventDefault(); });
  addEventListener('message', function (e) {
    var d = e.data, rec = null;
    if (!d || d.__deck !== 1) return;
    for (var k in live) if (live[k].el.contentWindow === e.source) rec = live[k];
    if (!rec) return; /* only our own frames */
    if (d.type === 'ready') { rec.ready = true; if (rec.enter) { post(rec, rec.enter); rec.enter = null; } }
    else if (d.type === 'edge' && rec.i === cur && d.seq === seq) show(cur + d.dir, d.dir);
    else if (d.type === 'key' && rec.i === cur && !d.metaKey && !d.ctrlKey && !d.altKey) key(String(d.key));
    else if (d.type === 'goto') { for (var j = 0; j < slides.length; j++) if (slides[j].path === d.path) show(j, j > cur ? 1 : -1); }
    else if (d.type === 'resolve') post(rec, { deckCmd: 'resolved', rid: d.rid, path: d.path, url: null });
  });
  var start = parseInt(String(location.hash).slice(1), 10);
  show(start > 0 ? start - 1 : 0, 0);
}
const PLAYER_CSS = 'html,body{margin:0;height:100%;overflow:hidden;background:#000}' +
  '#stage iframe{position:absolute;inset:0;width:100%;height:100%;border:0;background:#fff;visibility:hidden}#stage iframe.on{visibility:visible}' +
  '#count{position:fixed;right:16px;bottom:14px;z-index:2;padding:4px 10px;border-radius:999px;background:rgba(0,0,0,.6);color:#fff;font:600 13px system-ui,sans-serif;' +
  'opacity:0;transition:opacity .3s;pointer-events:none}#count.on{opacity:1}';
/* deck = { title, slides:[{path, html}], assets:[{type, data} | {type, text} | {external}] }; slide html is already shim-injected */
const REQUIRED_NOTICE = 'Required Notice: Copyright (c) 2026 Mohan P (https://github.com/quantummohan)';
function standaloneHTML(deck, notice = REQUIRED_NOTICE) {
  return '<!doctype html>\n<!-- Made with Slides. ' + String(notice).replace(/--/g, '- -') + ' -->\n' +
    '<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>' + esc(deck.title || 'Presentation') + '</title><style>' + PLAYER_CSS + '</style></head>' +
    '<body><div id="stage"></div><div id="count" aria-live="polite"></div>' +
    '<script type="application/json" id="deck">' + safeJSON(deck) + '</' + 'script>' +
    '<script>(' + standalonePlayer.toString() + ')(JSON.parse(document.getElementById("deck").textContent));</' + 'script>' +
    '</body></html>\n';
}
