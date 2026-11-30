function designShim(cfg) {
  function ign(e, where) { if (cfg.debug) console.debug('[slides frame] ignored (' + where + '):', e); } /* expected failures; logged with ?debug */
  if (window.__dsgn) return; window.__dsgn = 1;
  var P = window.parent, D = document, on = !!cfg.design, sel = null, hovEl = null, editEl = null, editOrig = '', editPrevSel = null, op = null, nudge = null, nudgeT = 0, raf = 0, z = cfg.zoom || 1;
  window.__dsgnOn = function () { return on; };
  var SKIP = /^(html|head|script|style|meta|link|title|base|noscript|template)$/i;
  var MEDIA = /^(img|video|audio|canvas|iframe|svg|input|select|textarea|hr|object|embed|picture|html|body|script|style|template)$/i;
  var REPLACED = /^(img|video|audio|canvas|iframe|svg|input|select|textarea|object|embed|picture)$/i;
  function post(m) { m.__deck = 1; try { P.postMessage(m, '*'); } catch (e) { ign(e, 'detached'); } }
  function mapped(el) { return !!el && el.nodeType === 1 && el.hasAttribute('data-srcpos'); }
  function posOf(el) { return el ? +el.getAttribute('data-srcpos') : null; }
  function byPos(p) { return p == null ? null : D.querySelector('[data-srcpos="' + p + '"]'); }
  function up(el) { var p = el && el.parentElement; while (p && !mapped(p)) p = p.parentElement; return p; }
  function block(e) { e.preventDefault(); e.stopImmediatePropagation(); }
  function inEdit(e) { return !!editEl && e.target && e.target.nodeType === 1 && editEl.contains(e.target); }
  function visible(el) { var s = getComputedStyle(el); return s.visibility !== 'hidden' && s.display !== 'none'; }

  /* ---------- picking ---------- */
  function hit(x, y) {
    var all = D.querySelectorAll('[data-srcpos]'), best = null, ba = Infinity;
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (SKIP.test(el.tagName) || el === D.body || el.ownerSVGElement) continue;
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height || x < r.left || x > r.right || y < r.top || y > r.bottom) continue;
      if (!visible(el)) continue;
      var a = r.width * r.height; if (a <= ba) { ba = a; best = el; }
    }
    while (best && !REPLACED.test(best.tagName) && getComputedStyle(best).display === 'inline') { var p = up(best); if (!p || p === D.body) break; best = p; }
    return best || (mapped(D.body) ? D.body : null);
  }
  function canEdit(el) {
    if (!el || MEDIA.test(el.tagName) || el.ownerSVGElement) return false;
    var d = el.querySelectorAll('*');
    for (var i = 0; i < d.length; i++) if (!mapped(d[i]) || (MEDIA.test(d[i].tagName) && !/^(img)$/i.test(d[i].tagName))) return false;
    return true;
  }

  /* ---------- geometry ---------- */
  function scaleOf(el) { var r = el.getBoundingClientRect(), w = el.offsetWidth || el.clientWidth; return w && r.width ? r.width / w : 1; }
  function cbOf(el, cs) {
    if (cs.position === 'fixed') return null;
    for (var p = el.parentElement; p && p !== D.documentElement; p = p.parentElement) {
      var s = getComputedStyle(p);
      if (s.position !== 'static' || s.transform !== 'none' || s.filter !== 'none' || s.perspective !== 'none' || /transform|perspective/.test(s.willChange) || /paint|layout|strict|content/.test(s.contain)) return p;
    }
    return null;
  }
  function cbSize(el, cs) { var c = cbOf(el, cs); return c ? [c.clientWidth || 1, c.clientHeight || 1, c] : [D.documentElement.clientWidth || innerWidth, D.documentElement.clientHeight || innerHeight, null]; }
  var r2 = function (v) { return Math.round(v * 100) / 100; };
  function pct(v, b) { return r2(v / b * 100) + '%'; }
  function px(v) { return Math.round(v) + 'px'; }
  function measure(el) {
    var cs = getComputedStyle(el), abs = /^(absolute|fixed)$/.test(cs.position), cb = cbSize(el, cs), k = scaleOf(el), br = el.getBoundingClientRect();
    var w = parseFloat(cs.width), h = parseFloat(cs.height);
    if (isNaN(w)) w = br.width / k; if (isNaN(h)) h = br.height / k;
    var t = cs.translate && cs.translate !== 'none' ? cs.translate.split(/\s+/) : ['0px', '0px'];
    var tv = function (s, base) { var n = parseFloat(s) || 0; return /%$/.test(s || '') ? n / 100 * base : n; };
    return { cs: cs, abs: abs, cb: cb, k: k, w: w, h: h, l: parseFloat(cs.left) || 0, t: parseFloat(cs.top) || 0, tx: tv(t[0], w), ty: tv(t[1] || '0px', h), inline: cs.display === 'inline' };
  }
  function layout(el) {
    if (!el || el === D.body) return null;
    var m = measure(el);
    return m.abs ? { abs: true, x: r2(m.l / m.cb[0] * 100), y: r2(m.t / m.cb[1] * 100), w: r2(m.w / m.cb[0] * 100), h: r2(m.h / m.cb[1] * 100) }
      : { abs: false, x: Math.round(m.tx), y: Math.round(m.ty), w: Math.round(m.w), h: Math.round(m.h) };
  }
  function setPos(o, p, dx, dy) {
    if (o.abs) { p.left = pct(o.l + dx, o.cb[0]); p.top = pct(o.t + dy, o.cb[1]); }
    else p.translate = px(o.tx + dx) + ' ' + px(o.ty + dy);
  }
  function apply(el, p) { for (var k in p) { if (p[k] == null || p[k] === '') el.style.removeProperty(k); else el.style.setProperty(k, p[k]); } }

  /* ---------- reporting ---------- */
  function descr(el) { var c = (el.getAttribute('class') || '').split(/\s+/).filter(function (k) { return k && k !== 'visible' && k !== 'current-fragment'; }); return el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (c.length ? '.' + c.join('.') : ''); }
  function trail(el) { var out = [], p = up(el); while (p && out.length < 6) { out.unshift({ pos: posOf(p), label: descr(p) }); if (p === D.body) break; p = up(p); } return out; }
  function palette() { /* colors already used on the slide, most used first: one-click swatches in the inspector */
    var count = {}, all = D.querySelectorAll('[data-srcpos]');
    for (var i = 0; i < all.length && i < 400; i++) {
      var s = getComputedStyle(all[i]);
      [s.color, s.backgroundColor, s.borderTopColor].forEach(function (c) { if (c && !/rgba\([^)]*,\s*0\)$|transparent/.test(c)) count[c] = (count[c] || 0) + 1; });
    }
    return Object.keys(count).sort(function (a, b) { return count[b] - count[a]; }).slice(0, 10);
  }
  function info(el) {
    if (!el) return null;
    var cs = getComputedStyle(el), r = el.getBoundingClientRect(), p = up(el);
    return { pos: posOf(el), tag: el.tagName.toLowerCase(), label: descr(el), rect: [r.left, r.top, r.width, r.height], body: el === D.body,
      parent: p ? posOf(p) : null, trail: trail(el), editable: canEdit(el), editing: el === editEl, text: !MEDIA.test(el.tagName) || el === D.body, lay: layout(el), vw: innerWidth, palette: palette(),
      cs: { 'color': cs.color, 'background': cs.backgroundColor, 'background-image': cs.backgroundImage, 'font-family': cs.fontFamily, 'font-size': cs.fontSize, 'font-weight': cs.fontWeight,
        'font-style': cs.fontStyle, 'text-decoration': cs.textDecorationLine, 'text-align': cs.textAlign, 'line-height': cs.lineHeight, 'letter-spacing': cs.letterSpacing,
        'border-radius': cs.borderTopLeftRadius, 'border-width': cs.borderTopWidth, 'border-style': cs.borderTopStyle, 'border-color': cs.borderTopColor, 'padding': cs.paddingTop,
        'box-shadow': cs.boxShadow, 'opacity': cs.opacity, 'rotate': cs.rotate, 'z-index': cs.zIndex, 'position': cs.position, 'object-fit': cs.objectFit, 'display': cs.display } };
  }
  function stagePos() {
    var all = D.querySelectorAll('[data-srcpos]'), va = innerWidth * innerHeight, best = null, ba = 0;
    for (var i = 0; i < all.length; i++) {
      var el = all[i]; if (SKIP.test(el.tagName) || el === D.body || el.ownerSVGElement || MEDIA.test(el.tagName)) continue;
      var s = getComputedStyle(el); if (s.position === 'static' && s.transform === 'none') continue;
      var r = el.getBoundingClientRect(), a = Math.min(r.width, innerWidth) * Math.min(r.height, innerHeight);
      if (a >= va * 0.45 && a >= ba) { ba = a; best = el; }
    }
    return posOf(best || (mapped(D.body) ? D.body : null));
  }

  /* ---------- overlay (shadow DOM outside <body>, never part of the source) ---------- */
  var host = D.createElement('deck-ui'), BASE = 'all:initial!important;position:fixed!important;inset:0!important;pointer-events:none!important;z-index:2147483647!important;display:block!important;';
  function hostStyle() { host.setAttribute('style', BASE + '--z:' + z + '!important;' + (on ? '' : 'display:none!important')); }
  hostStyle();
  var root = host.attachShadow({ mode: 'open' }), H = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
  root.innerHTML = '<style>' +
    '.hov,.box,.g{position:fixed;display:none;pointer-events:none;box-sizing:border-box}' +
    '.hov{outline:calc(1px / var(--z,1)) dashed #b490ff;background:rgba(180,144,255,.06)}' +
    '.box{outline:calc(2px / var(--z,1)) solid #a48ef0}.box.edit{outline-color:#5ee0a0}' +
    '.lab{position:absolute;left:-2px;bottom:100%;margin-bottom:5px;padding:1px 7px;border-radius:5px;background:#d0bcff;color:#381e72;font:600 11px/1.6 ui-monospace,Menlo,monospace;white-space:nowrap;transform:scale(calc(1 / var(--z,1)));transform-origin:0 100%}' +
    '.box.edit .lab{background:#5ee0a0}.box.flip .lab{bottom:auto;top:100%;margin:5px 0 0;transform-origin:0 0}.box.live .lab{background:#ff4fd8;color:#fff}' +
    '.h{position:absolute;width:10px;height:10px;margin:-5px 0 0 -5px;background:#fff;border:1.5px solid #6750a4;border-radius:3px;pointer-events:auto;box-sizing:border-box;transform:scale(calc(1 / var(--z,1)))}' +
    '.box.bare .h,.box.edit .h{display:none}' +
    '.h[data-d=nw]{left:0;top:0;cursor:nwse-resize}.h[data-d=n]{left:50%;top:0;cursor:ns-resize}.h[data-d=ne]{left:100%;top:0;cursor:nesw-resize}.h[data-d=e]{left:100%;top:50%;cursor:ew-resize}' +
    '.h[data-d=se]{left:100%;top:100%;cursor:nwse-resize}.h[data-d=s]{left:50%;top:100%;cursor:ns-resize}.h[data-d=sw]{left:0;top:100%;cursor:nesw-resize}.h[data-d=w]{left:0;top:50%;cursor:ew-resize}' +
    '.g{background:#ff4fd8}.gx{top:0;bottom:0;width:calc(1px / var(--z,1))}.gy{left:0;right:0;height:calc(1px / var(--z,1))}' +
    '</style><div class="hov"></div><div class="box"><span class="lab"></span>' + H.map(function (d) { return '<i class="h" data-d="' + d + '"></i>'; }).join('') + '</div><div class="g gx"></div><div class="g gy"></div>';
  var hovN = root.querySelector('.hov'), boxN = root.querySelector('.box'), labN = root.querySelector('.lab'), gxN = root.querySelector('.gx'), gyN = root.querySelector('.gy');
  function place(n, el) {
    if (!el || !el.isConnected) { n.style.display = 'none'; return null; }
    var r = el.getBoundingClientRect();
    n.style.display = 'block'; n.style.left = r.left + 'px'; n.style.top = r.top + 'px'; n.style.width = r.width + 'px'; n.style.height = r.height + 'px';
    return r;
  }
  function loop() {
    raf = 0;
    var r = place(boxN, on ? sel : null); if (r) boxN.classList.toggle('flip', r.top < 24);
    place(hovN, on && hovEl && hovEl !== sel && !op ? hovEl : null);
    if (on && (sel || hovEl)) raf = requestAnimationFrame(loop);
  }
  function kick() { if (!raf) raf = requestAnimationFrame(loop); }
  function guides(x, y) {
    gxN.style.display = x == null ? 'none' : 'block'; if (x != null) gxN.style.left = x + 'px';
    gyN.style.display = y == null ? 'none' : 'block'; if (y != null) gyN.style.top = y + 'px';
  }
  function readout(o) { /* live size / position while dragging */
    var r = o.el.getBoundingClientRect(), k = o.k || 1;
    labN.textContent = o.mode === 'resize' ? Math.round(r.width / k) + ' × ' + Math.round(r.height / k) : Math.round(r.left / z) + ', ' + Math.round(r.top / z);
    boxN.classList.add('live');
  }

  /* ---------- selection & text editing ---------- */
  function select(el, quiet) {
    if (editEl && el !== editEl) finish();
    sel = el || null;
    if (sel) { labN.textContent = descr(sel); boxN.classList.toggle('bare', sel === D.body); }
    if (!quiet) post({ type: 'dsel', el: info(sel) });
    kick();
  }
  function clean(el) {
    var c = el.cloneNode(true), all = c.querySelectorAll('*');
    for (var i = 0; i < all.length; i++) {
      var x = all[i]; x.removeAttribute('data-srcpos'); x.removeAttribute('contenteditable');
      if (x.matches('.fragment,[data-reveal]')) { x.classList.remove('visible'); x.classList.remove('current-fragment'); if (!x.getAttribute('class')) x.removeAttribute('class'); }
    }
    return c.innerHTML;
  }
  function startEdit(el, all, x, y) {
    if (!canEdit(el)) return false;
    if (editEl && editEl !== el) finish();
    if (sel !== el) select(el, true);
    if (editEl === el) return true;
    editEl = el; editOrig = clean(el); editPrevSel = el.style.getPropertyValue('user-select');
    el.setAttribute('contenteditable', 'true'); el.style.setProperty('user-select', 'text'); el.style.setProperty('-webkit-user-select', 'text');
    boxN.classList.add('edit');
    try { window.focus(); el.focus({ preventScroll: true }); } catch (e) { ign(e, 'ignore'); }
    var s = getSelection(), rg = null;
    if (x != null && D.caretRangeFromPoint) rg = D.caretRangeFromPoint(x, y);
    if (!rg || !el.contains(rg.startContainer)) { rg = D.createRange(); rg.selectNodeContents(el); if (!all) rg.collapse(false); }
    s.removeAllRanges(); s.addRange(rg);
    post({ type: 'dedit', on: true, el: info(el) });
    return true;
  }
  function finish() {
    if (!editEl) return;
    var el = editEl; editEl = null;
    el.removeAttribute('contenteditable'); el.style.removeProperty('-webkit-user-select');
    if (editPrevSel) el.style.setProperty('user-select', editPrevSel); else el.style.removeProperty('user-select');
    if (!el.getAttribute('style')) el.removeAttribute('style');
    boxN.classList.remove('edit');
    var html = clean(el);
    if (html !== editOrig) post({ type: 'dtext', pos: posOf(el), html: html });
    try { getSelection().removeAllRanges(); } catch (e) { ign(e, 'ignore'); }
    post({ type: 'dedit', on: false });
  }

  /* ---------- snapping: edges and centres of the view, the container and nearby elements ---------- */
  function snapTargets(el, cbr) {
    var vw = D.documentElement.clientWidth, vh = D.documentElement.clientHeight, xs = [0, vw / 2, vw], ys = [0, vh / 2, vh];
    if (cbr) { xs.push(cbr.left, cbr.left + cbr.width / 2, cbr.right); ys.push(cbr.top, cbr.top + cbr.height / 2, cbr.bottom); }
    var all = D.querySelectorAll('[data-srcpos]'), n = 0;
    for (var i = 0; i < all.length && n < 150; i++) {
      var o = all[i];
      if (o === el || o === D.body || o.contains(el) || el.contains(o) || SKIP.test(o.tagName) || o.ownerSVGElement || !visible(o)) continue;
      var r = o.getBoundingClientRect(); if (!r.width || !r.height) continue;
      xs.push(r.left, r.left + r.width / 2, r.right); ys.push(r.top, r.top + r.height / 2, r.bottom); n++;
    }
    return { xs: xs, ys: ys };
  }
  function snap1(vals, targets) { /* best (smallest) correction that lines any of vals up with any target */
    var tol = 6 / z, best = null;
    for (var i = 0; i < vals.length; i++) for (var j = 0; j < targets.length; j++) {
      var d = targets[j] - vals[i];
      if (Math.abs(d) <= tol && (best == null || Math.abs(d) < Math.abs(best.d))) best = { d: d, at: targets[j] };
    }
    return best;
  }

  /* ---------- drag: move & resize ---------- */
  function begin(mode, el, x, y, d) {
    var m = measure(el);
    m.mode = mode; m.el = el; m.d = d || ''; m.sx = x; m.sy = y; m.started = mode === 'resize'; m.props = null; m.prev = el.getAttribute('style');
    m.r0 = el.getBoundingClientRect(); m.keep = /^(img|video|svg|canvas|picture)$/i.test(el.tagName); m.ratio = m.w / (m.h || 1);
    m.cbr = m.cb[2] ? m.cb[2].getBoundingClientRect() : null;
    m.snap = snapTargets(el, m.cbr);
    return m;
  }
  function drive(o, e) {
    var dx = e.clientX - o.sx, dy = e.clientY - o.sy, gx = null, gy = null;
    if (!o.started) { if (dx * dx + dy * dy < 16 / (z * z)) return; o.started = true; hovEl = null; }
    var p = {}, r0 = o.r0;
    if (o.mode === 'move') {
      if (e.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
      if (!e.altKey) {
        var sx = snap1([r0.left + dx, r0.left + r0.width / 2 + dx, r0.right + dx], o.snap.xs), sy = snap1([r0.top + dy, r0.top + r0.height / 2 + dy, r0.bottom + dy], o.snap.ys);
        if (sx && !(e.shiftKey && !dx)) { dx += sx.d; gx = sx.at; }
        if (sy && !(e.shiftKey && !dy)) { dy += sy.d; gy = sy.at; }
      }
      setPos(o, p, dx / o.k, dy / o.k);
    } else {
      var d = o.d;
      if (!e.altKey) {
        var ex = /e/.test(d) ? snap1([r0.right + dx], o.snap.xs) : /w/.test(d) ? snap1([r0.left + dx], o.snap.xs) : null;
        var ey = /s/.test(d) ? snap1([r0.bottom + dy], o.snap.ys) : /n/.test(d) ? snap1([r0.top + dy], o.snap.ys) : null;
        if (ex) { dx += ex.d; gx = ex.at; } if (ey) { dy += ey.d; gy = ey.at; }
      }
      var w = o.w, h = o.h, kx = dx / o.k, ky = dy / o.k;
      if (/e/.test(d)) w = o.w + kx; if (/w/.test(d)) w = o.w - kx;
      if (/s/.test(d)) h = o.h + ky; if (/n/.test(d)) h = o.h - ky;
      var corner = d.length === 2;
      if ((o.keep && corner) !== e.shiftKey && corner) h = w / o.ratio; /* images keep their ratio; Shift flips the rule */
      w = Math.max(6, w); h = Math.max(6, h);
      if (/[ew]/.test(d) || corner) p.width = o.abs ? pct(w, o.cb[0]) : px(w);
      if (/[ns]/.test(d) || corner) p.height = o.abs ? pct(h, o.cb[1]) : px(h);
      if (/[wn]/.test(d)) setPos(o, p, /w/.test(d) ? o.w - w : 0, /n/.test(d) ? o.h - h : 0);
      if (o.inline) p.display = 'inline-block';
    }
    apply(o.el, p); o.props = p; guides(gx, gy); readout(o);
  }
  function endOp(o, cancel) {
    guides(null, null); boxN.classList.remove('live'); if (sel) labN.textContent = descr(sel);
    if (!o.started) return;
    if (cancel || !o.props) { if (o.prev == null) o.el.removeAttribute('style'); else o.el.setAttribute('style', o.prev); return; }
    post({ type: 'dcommit', pos: posOf(o.el), props: o.props });
  }
  function nudgeBy(dx, dy) {
    if (!sel || sel === D.body) return;
    if (!nudge || nudge.el !== sel) { flushNudge(); nudge = begin('move', sel, 0, 0); nudge.dx = 0; nudge.dy = 0; }
    nudge.dx += dx; nudge.dy += dy;
    var p = {}; setPos(nudge, p, nudge.dx, nudge.dy); apply(sel, p); nudge.props = p;
    clearTimeout(nudgeT); nudgeT = setTimeout(flushNudge, 450);
  }
  function flushNudge() { clearTimeout(nudgeT); if (!nudge) return; var n = nudge; nudge = null; if (n.props) post({ type: 'dcommit', pos: posOf(n.el), props: n.props }); }
  function containerBox(el) {
    var c = null;
    for (var p = el.parentElement; p && p !== D.documentElement; p = p.parentElement) { var s = getComputedStyle(p); if (s.position !== 'static' || s.transform !== 'none') { c = p; break; } }
    if (c) { var cr = c.getBoundingClientRect(), ck = scaleOf(c); return { w: c.clientWidth, h: c.clientHeight, ox: cr.left + c.clientLeft * ck, oy: cr.top + c.clientTop * ck }; }
    return { w: D.documentElement.clientWidth, h: D.documentElement.clientHeight, ox: -scrollX, oy: -scrollY };
  }
  function freeProps(el) { /* flow element -> absolutely positioned at the same place */
    var cs = getComputedStyle(el), k = scaleOf(el), r = el.getBoundingClientRect(), c = containerBox(el);
    return { position: 'absolute', left: pct((r.left - c.ox) / k, c.w), top: pct((r.top - c.oy) / k, c.h), width: pct(r.width / k, c.w), margin: '0', translate: null, 'box-sizing': cs.boxSizing === 'border-box' ? null : 'border-box' };
  }
  function alignProps(el, how) { /* free-position (if needed) and line the element up with an edge or the middle of its container */
    var p = freeProps(el), k = scaleOf(el), r = el.getBoundingClientRect(), c = containerBox(el), w = r.width / k, h = r.height / k;
    if (how === 'left') p.left = '0%'; else if (how === 'center') p.left = pct((c.w - w) / 2, c.w); else if (how === 'right') p.left = pct(c.w - w, c.w);
    else if (how === 'top') p.top = '0%'; else if (how === 'middle') p.top = pct((c.h - h) / 2, c.h); else if (how === 'bottom') p.top = pct(c.h - h, c.h);
    return p;
  }

  /* ---------- events (capture, ahead of any slide script) ---------- */
  function handleOf(e) { var p = e.composedPath ? e.composedPath() : []; for (var i = 0; i < p.length; i++) if (p[i].dataset && p[i].dataset.d) return p[i].dataset.d; return null; }
  addEventListener('pointerdown', function (e) {
    if (!on) return;
    if (inEdit(e)) { e.stopImmediatePropagation(); return; }
    block(e);
    try { window.focus(); } catch (err) { ign(err, 'ignore'); }
    if (e.button !== 0) return;
    flushNudge();
    var d = e.target === host ? handleOf(e) : null;
    if (d && sel) { op = begin('resize', sel, e.clientX, e.clientY, d); }
    else {
      var el = hit(e.clientX, e.clientY);
      if (editEl) finish();
      if (el !== sel) select(el);
      if (el && el !== D.body) op = begin('move', el, e.clientX, e.clientY);
    }
    if (op) try { D.documentElement.setPointerCapture(e.pointerId); } catch (err) { ign(err, 'ignore'); }
  }, true);
  addEventListener('pointermove', function (e) {
    if (!on) return;
    if (op) { e.preventDefault(); e.stopImmediatePropagation(); drive(op, e); return; }
    if (editEl || e.buttons) return;
    var el = hit(e.clientX, e.clientY); if (el === D.body) el = null;
    if (el !== hovEl) { hovEl = el; kick(); }
  }, true);
  addEventListener('pointerup', function (e) { if (!op) return; block(e); var o = op; op = null; endOp(o, false); }, true);
  addEventListener('pointercancel', function () { if (!op) return; var o = op; op = null; endOp(o, true); }, true);
  ['mousedown', 'mouseup', 'click', 'auxclick', 'contextmenu', 'touchstart', 'touchend', 'dragstart'].forEach(function (t) {
    addEventListener(t, function (e) { if (!on) return; if (inEdit(e)) { e.stopImmediatePropagation(); return; } if (e.cancelable) e.preventDefault(); e.stopImmediatePropagation(); }, { capture: true, passive: false });
  });
  addEventListener('dblclick', function (e) {
    if (!on) return;
    if (inEdit(e)) { e.stopImmediatePropagation(); return; }
    block(e);
    var el = hit(e.clientX, e.clientY);
    if (el && el !== D.body) startEdit(el, false, e.clientX, e.clientY);
  }, true);
  D.addEventListener('mouseleave', function () { if (hovEl) { hovEl = null; kick(); } });
  D.addEventListener('paste', function (e) { /* plain text only, so foreign markup never lands in the source */
    if (!on || !editEl || !editEl.contains(e.target)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    D.execCommand('insertText', false, (e.clipboardData || window.clipboardData).getData('text/plain'));
  }, true);
  D.addEventListener('drop', function (e) { if (on) block(e); }, true);
  addEventListener('keydown', function (e) {
    if (!on) return;
    var k = e.key, mod = e.ctrlKey || e.metaKey, l = k && k.length === 1 ? k.toLowerCase() : k;
    if (e.altKey && e.code === 'KeyN') { block(e); flushNudge(); finish(); post({ type: 'key', key: 'N', altKey: true }); return; } /* next slide: commit typed text first */
    if (editEl) {
      if (k === 'Escape') { block(e); var el = editEl; finish(); select(el); return; }
      if (mod && l === 's') { block(e); finish(); post({ type: 'key', key: 's', ctrlKey: true }); return; }
      e.stopImmediatePropagation(); return;
    }
    if (op) { if (k === 'Escape') { block(e); var o = op; op = null; endOp(o, true); } return; }
    if (mod && l === 's') { block(e); flushNudge(); post({ type: 'key', key: 's', ctrlKey: true }); return; }
    if (k === 'Escape') {
      flushNudge();
      if (sel && sel !== D.body && up(sel)) { block(e); select(up(sel)); return; }
      if (sel) { block(e); select(null); return; }
      block(e); post({ type: 'key', key: 'Escape' }); return;
    }
    var act = null;
    if (mod && !e.altKey) act = l === 'z' ? (e.shiftKey ? 'redo' : 'undo') : l === 'y' ? 'redo' : l === 'd' ? 'duplicate' : l === 'c' ? 'copy' : l === 'x' ? 'cut' : l === 'v' ? 'paste' : null;
    else if ((k === 'Delete' || k === 'Backspace') && sel && sel !== D.body) act = 'delete';
    else if ((k === 'Enter' || k === 'F2') && sel) { block(e); startEdit(sel, true); return; }
    else if (/^Arrow/.test(k) && sel && sel !== D.body) {
      block(e); var st = e.shiftKey ? 10 : 1;
      nudgeBy(k === 'ArrowLeft' ? -st : k === 'ArrowRight' ? st : 0, k === 'ArrowUp' ? -st : k === 'ArrowDown' ? st : 0); return;
    }
    if (act) { block(e); flushNudge(); post({ type: 'dact', act: act, pos: sel ? posOf(sel) : null }); return; }
    e.stopImmediatePropagation(); /* slide scripts never see editor keys */
  }, true);
  addEventListener('resize', kick);
  addEventListener('scroll', kick, true);

  /* ---------- commands from the editor ---------- */
  addEventListener('message', function (e) {
    if (e.source !== P) return; var d = e.data || {}, el;
    switch (d.deckCmd) {
      case 'design':
        on = !!d.on; hostStyle();
        if (!on) { flushNudge(); finish(); if (op) { var o = op; op = null; endOp(o, true); } hovEl = null; }
        kick(); break;
      case 'dsel':
        el = byPos(d.pos);
        if (el && d.scroll) { var r = el.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) el.scrollIntoView({ block: 'center', inline: 'nearest' }); }
        select(el); if (el && d.edit) startEdit(el, true); break;
      case 'dstyle': el = byPos(d.pos); if (el) { apply(el, d.props || {}); post({ type: 'dsel', el: info(sel), live: true }); } break;
      case 'dedit': if (sel) startEdit(sel, true); break;
      case 'dparent': if (sel && up(sel)) select(up(sel)); break;
      case 'dfinish': flushNudge(); finish(); post({ type: 'dfinished' }); break;
      case 'dexec': if (editEl) { try { editEl.focus({ preventScroll: true }); D.execCommand(d.cmd, false, d.val == null ? null : d.val); } catch (err) { ign(err, 'ignore'); } } break;
      case 'dzoom': z = d.z || 1; hostStyle(); break;
      case 'dfree': el = byPos(d.pos); if (el && el !== D.body) post({ type: 'dcommit', pos: d.pos, props: freeProps(el) }); break;
      case 'dalign': el = byPos(d.pos); if (el && el !== D.body) post({ type: 'dcommit', pos: d.pos, props: alignProps(el, d.how) }); break;
    }
  });
  function init() {
    D.documentElement.appendChild(host);
    post({ type: 'dstage', pos: stagePos() });
    var el = byPos(cfg.dsel);
    if (el) { select(el); if (cfg.dedit) startEdit(el, true); }
    else if (cfg.dsel != null) post({ type: 'dsel', el: null });
  }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', init); else init();
}

