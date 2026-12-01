/* ================================================================ overview */
const Overview = (() => {
  const el = $('#overview'), grid = $('#ov-grid'), sizeIn = $('#ov-size'), selbar = $('#ov-selbar');
  const TW = 1280, SIZE_DEF = C.SETTINGS_SCHEMA.ovSize[0], SIZE_MIN = 180, SIZE_MAX = 520, SIZE_STEP = 40, HOLD = 400;
  let cards = new Map(), focus = 0, io = null, ro = null, drag = null, press = null, suppressClick = 0;
  let sel = new Set(), anchor = null; /* multi-selection (paths) and the end that Shift extends from */
  const nowTag = h('span', { class: 'tag-now', 'aria-hidden': 'true', text: 'Now playing' });
  const api = { get isOpen() { return !el.hidden; }, get selection() { return selPaths(); } };
  function open() {
    if (S.view !== 'deck') return;
    openLayer({ name: 'overview', el, modal: true, close, onKey, focus: () => grid.focus({ preventScroll: true }), onClose: teardown });
    focus = S.index; sel.clear(); anchor = null; suppressClick = 0; build();
  }
  function close() { if (drag) cancelDrag(); closeLayer('overview'); }
  function teardown() { if (io) io.disconnect(); if (ro) ro.disconnect(); io = ro = null; for (const c of cards.values()) unmount(c); cards.clear(); grid.replaceChildren(); sel.clear(); anchor = null; selbar.hidden = true; grid.classList.remove('kb'); }
  function aspect() { return clamp(innerWidth / Math.max(1, innerHeight), 0.5, 2.6); }
  /* thumbnail size: one CSS variable drives the grid columns; the thumbnails rescale on the next frame */
  const saveSizeSoon = debounce(saveSettings, 300);
  function setSize(px, save = true) {
    const v = clamp(Math.round(px / 20) * 20, SIZE_MIN, SIZE_MAX);
    el.style.setProperty('--ov-size', v + 'px'); sizeIn.value = String(v);
    if (save && settings.ovSize !== v) { settings.ovSize = v; saveSizeSoon(); }
    if (api.isOpen) requestAnimationFrame(scaleThumbs);
    return v;
  }
  setSize(settings.ovSize, false);
  sizeIn.addEventListener('input', () => setSize(+sizeIn.value));
  function build() {
    if (drag) endDrag();
    if (io) io.disconnect(); for (const c of cards.values()) unmount(c); cards.clear(); grid.replaceChildren();
    grid.style.setProperty('--ar', aspect().toFixed(4));
    $('#ov-add').hidden = !writable(); $('#ov-undo').hidden = $('#ov-redo').hidden = !writable();
    $('#ov-reset').hidden = !S.meta.order;
    const nHidden = S.slides.filter(C.isHiddenPath).length;
    $('#ov-count').textContent = plural(S.slides.length, 'slide') + (nHidden ? ' · ' + nHidden + ' hidden' : '') + (S.source === 'dir' ? '' : S.source === 'memory' && S.dirty ? ' · unsaved' : '');
    for (const p of Array.from(sel)) if (!S.slides.includes(p)) sel.delete(p);
    if (!S.slides.length) {
      grid.removeAttribute('aria-activedescendant'); paintSel();
      const es = h('div', { class: 'empty-state' }, h('b', { text: 'No slides yet' }), h('span', { text: writable() ? 'Make your first slide, or put .html files into the folder.' : 'This presentation has no .html files.' }));
      if (writable()) es.append(h('button', { type: 'button', class: 'btn pri', text: '+ New slide', onclick: () => addSlide() }));
      grid.append(es); histUI(); return;
    }
    io = new IntersectionObserver(ents => ents.forEach(en => { const c = en.target.__card; if (!c) return; if (en.isIntersecting) mount(c); else unmount(c); }), { root: grid, rootMargin: '400px 0px' });
    S.slides.forEach((p, i) => {
      const c = { path: p, el: null, thumb: null, rec: null, anim: null };
      const hid = C.isHiddenPath(p);
      c.el = h('div', { class: 'card' + (hid ? ' is-hidden' : ''), role: 'option', id: 'ov-c-' + i, 'data-path': p, 'aria-selected': 'false' });
      c.thumb = h('div', { class: 'thumb skel' });
      const cap = h('div', { class: 'cap' }, h('b', { class: 'num' }), h('span', { text: stem(p), title: p }),
        hid ? h('span', { class: 'tag-hidden', title: 'Skipped while presenting (file name starts with _)', html: icon('i-eye-off').replace('<svg ', '<svg class="ico" ') + 'Hidden' }) : null);
      c.el.append(c.thumb, cap);
      if (writable()) c.el.append(h('div', { class: 'card-acts' },
        h('button', { type: 'button', class: 'ib', tabindex: '-1', 'aria-label': (hid ? 'Show ' : 'Hide ') + stem(p), title: hid ? 'Show while presenting (H)' : 'Hide while presenting (H)', html: icon(hid ? 'i-eye' : 'i-eye-off'), 'data-a': 'hide' }),
        h('button', { type: 'button', class: 'ib', tabindex: '-1', 'aria-label': 'Edit ' + stem(p), title: 'Edit (E)', html: icon('i-edit'), 'data-a': 'edit' }),
        h('button', { type: 'button', class: 'ib', tabindex: '-1', 'aria-label': 'Duplicate ' + stem(p), title: 'Duplicate (D)', html: icon('i-duplicate'), 'data-a': 'dup' }),
        h('button', { type: 'button', class: 'ib bad', tabindex: '-1', 'aria-label': 'Delete ' + stem(p), title: 'Delete (Del)', html: icon('i-delete'), 'data-a': 'del' })));
      c.el.__card = c; cards.set(p, c); grid.append(c.el); io.observe(c.el);
    });
    applyOrder(); paintSel();
    if (!ro) { ro = new ResizeObserver(scaleThumbs); ro.observe(grid); }
    focus = clamp(focus, 0, S.slides.length - 1); setFocus(focus);
    histUI();
  }
  function frameSize() { const ar = aspect(); return [TW, Math.round(TW / ar)]; }
  function mount(c) {
    if (c.rec) return;
    const [w, hh] = frameSize();
    c.thumb.classList.add('skel'); c.thumb.querySelector('.terr')?.remove();
    c.rec = makeFrame({ path: c.path, mode: 'thumb', step: 'end',
      onReady: () => c.thumb.classList.remove('skel'),
      onFail: (r, msg) => { c.thumb.classList.remove('skel'); c.thumb.append(h('div', { class: 'terr', text: 'Couldn’t load', title: msg })); } });
    c.rec.el.style.width = w + 'px'; c.rec.el.style.height = hh + 'px';
    c.thumb.append(c.rec.el); scaleOne(c);
  }
  function unmount(c) { if (c.rec) { dropFrame(c.rec); c.rec = null; } }
  function scaleOne(c) { if (c.rec) c.rec.el.style.transform = 'scale(' + (c.thumb.clientWidth / TW).toFixed(5) + ')'; }
  /* every grid column is the same width: read it once, then only write */
  function scaleThumbs() {
    let k = 0;
    for (const c of cards.values()) if (!c.el.classList.contains('dragging') && !c.el.classList.contains('carried')) { k = c.thumb.clientWidth / TW; break; }
    const t = 'scale(' + k.toFixed(5) + ')';
    for (const c of cards.values()) if (c.rec) c.rec.el.style.transform = t;
  }
  function ordered() { return S.slides.map(p => cards.get(p)).filter(Boolean); }
  const label = (p, i) => (i + 1) + '. ' + stem(p) + (p === S.slides[S.index] ? ', now playing' : '');
  function applyOrder() {
    if (S.slides.some(p => !cards.has(p)) || cards.size !== S.slides.length) { build(); return; }
    S.slides.forEach((p, i) => { const c = cards.get(p); c.el.style.order = i; c.el.querySelector('.num').textContent = i + 1; c.el.id = 'ov-c-' + i; c.el.setAttribute('aria-label', label(p, i)); });
    $('#ov-reset').hidden = !S.meta.order;
    markCurrent(); setFocus(clamp(focus, 0, S.slides.length - 1), false);
  }
  /* the slide on screen gets a "Now playing" badge; focus (keyboard ring) and selection (tint) are separate */
  function markCurrent() {
    const cur = S.slides[S.index];
    for (const c of cards.values()) { const on = c.path === cur; if (c.el.classList.contains('current') === on) continue; c.el.classList.toggle('current', on); c.el.toggleAttribute('aria-current', on); c.el.setAttribute('aria-label', label(c.path, S.slides.indexOf(c.path))); }
    const cc = cards.get(cur); if (cc) cc.el.append(nowTag); else nowTag.remove();
  }
  function setFocus(i, scroll = true) {
    const list = ordered(); if (!list.length) return;
    focus = clamp(i, 0, list.length - 1);
    list.forEach((c, k) => c.el.classList.toggle('focus', k === focus));
    grid.setAttribute('aria-activedescendant', list[focus].el.id);
    if (scroll) list[focus].el.scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' });
  }
  function focusPath(p) { const i = S.slides.indexOf(p); if (i >= 0 && api.isOpen && cards.has(p)) setFocus(i); }
  function cols() { const list = ordered(); if (list.length < 2) return 1; const t = list[0].el.offsetTop; let n = 0; for (const c of list) { if (c.el.offsetTop !== t) break; n++; } return Math.max(1, n); }
  function histUI() { $('#ov-undo').disabled = !hist.canUndo; $('#ov-redo').disabled = !hist.canRedo; }

  /* --- multi-select: Ctrl/Cmd-click toggles, Shift-click and Shift+arrows select a range, Ctrl+A all, Esc clears --- */
  const selPaths = () => S.slides.filter(p => sel.has(p)); /* in deck order */
  function paintSel() {
    for (const c of cards.values()) { const on = sel.has(c.path); if (c.el.classList.contains('sel') !== on) { c.el.classList.toggle('sel', on); c.el.setAttribute('aria-selected', String(on)); } }
    selbar.hidden = !sel.size;
    if (!sel.size) return;
    $('#ov-selcount').textContent = sel.size + ' selected';
    $('#ov-sel-hide').textContent = selPaths().some(p => !C.isHiddenPath(p)) ? 'Hide' : 'Show';
    for (const id of ['#ov-sel-hide', '#ov-sel-dup', '#ov-sel-del']) $(id).hidden = !writable();
  }
  function setSel(paths, say = true) {
    sel = new Set(paths); if (!sel.size) anchor = null;
    paintSel();
    if (say) announce(sel.size ? plural(sel.size, 'slide') + ' selected' : 'Selection cleared');
  }
  function toggleSel(i) {
    const p = S.slides[i]; if (!p) return;
    if (sel.has(p)) sel.delete(p); else sel.add(p);
    anchor = p; setSel(sel, false);
    announce(stem(p) + (sel.has(p) ? ' selected, ' : ' not selected, ') + sel.size + ' in all');
  }
  function rangeTo(i) {
    if (anchor == null || !S.slides.includes(anchor)) anchor = S.slides[focus];
    const a = S.slides.indexOf(anchor), lo = Math.min(a, i), hi = Math.max(a, i);
    setSel(S.slides.slice(lo, hi + 1));
  }
  function extendTo(i) { const a = anchor != null && S.slides.includes(anchor) ? anchor : S.slides[focus]; anchor = a; setFocus(i); rangeTo(focus); }
  const targets = () => (sel.size ? selPaths() : [S.slides[focus]]);
  async function selHide() { if (sel.size) setSel(await toggleHiddenMany(selPaths()), false); }
  async function selDelete() { const t = targets(); await deleteSlides(t); setSel(selPaths().filter(p => !t.includes(p)), false); }

  function moveBy(delta) {
    if (!needWrite()) return;
    const to = clamp(focus + delta, 0, S.slides.length - 1); if (to === focus) return;
    const p = S.slides[focus];
    if (commitOrder(C.moveItem(S.slides, focus, to), 'move ' + stem(p))) { focus = to; setFocus(to); announce('Moved ' + stem(p) + ' to position ' + (to + 1) + ' of ' + S.slides.length); }
  }
  function openAt(i) { close(); Player.goTo(i); }
  function onKey(e) {
    if (drag) { if (e.key === 'Escape') { e.preventDefault(); cancelDrag(); } return true; }
    const mod = e.ctrlKey || e.metaKey, k = e.key, l = k.length === 1 ? k.toLowerCase() : k;
    if (mod && !e.altKey && (k === '+' || k === '=' || k === '-' || k === '_' || k === '0')) {
      e.preventDefault(); /* instead of browser zoom */
      announce('Thumbnails ' + setSize(k === '0' ? SIZE_DEF : settings.ovSize + (k === '-' || k === '_' ? -SIZE_STEP : SIZE_STEP)) + ' pixels wide');
      return true;
    }
    if (k === 'Escape' && sel.size) { e.preventDefault(); setSel([]); return true; } /* first Esc clears the selection, the next one closes */
    if (isTyping(e.target)) return false;
    if ((k === '?' || k === 'F1') && !mod) { e.preventDefault(); toggleHelp(); return true; }
    if (mod && l === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return true; }
    if (mod && l === 'y') { e.preventDefault(); redo(); return true; }
    if (k === 'Tab' && !e.shiftKey && e.target === grid) { e.preventDefault(); close(); return true; }
    if (e.target !== grid) return false;
    const n = S.slides.length; if (!n) return false;
    if (mod && l === 'a') { e.preventDefault(); anchor = S.slides[focus]; setSel(S.slides); return true; }
    if (mod && k === ' ') { e.preventDefault(); toggleSel(focus); return true; }
    const c = cols(), path = S.slides[focus];
    const delta = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: c, ArrowUp: -c }[k];
    if (delta != null) { e.preventDefault(); if (e.altKey) moveBy(delta); else if (e.shiftKey) extendTo(focus + delta); else setFocus(focus + delta); return true; }
    if (k === 'Home' || k === 'End') { e.preventDefault(); const t = k === 'Home' ? 0 : n - 1; if (e.shiftKey) extendTo(t); else setFocus(t); return true; }
    if (k === 'Enter' || k === ' ') { e.preventDefault(); openAt(focus); return true; }
    if (mod || e.altKey) return false;
    if (l === 'd') { e.preventDefault(); duplicateSlides(targets()); return true; }
    if (l === 'h') { e.preventDefault(); if (sel.size) selHide(); else toggleHidden(path); return true; }
    if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); selDelete(); return true; }
    if (l === 'e') { e.preventDefault(); Editor.open({ path }); return true; }
    if (l === 'a') { e.preventDefault(); addSlide({ after: path }); return true; }
    return false;
  }
  grid.addEventListener('keydown', () => grid.classList.add('kb'));
  grid.addEventListener('click', e => {
    if (Date.now() < suppressClick) return;
    const card = e.target.closest('.card'); if (!card || card.classList.contains('ghost')) return;
    const p = card.dataset.path, i = S.slides.indexOf(p); if (i < 0) return;
    const a = e.target.closest('[data-a]');
    if (a) { e.stopPropagation(); setFocus(i, false); if (a.dataset.a === 'hide') toggleHidden(p); else if (a.dataset.a === 'edit') Editor.open({ path: p }); else if (a.dataset.a === 'dup') duplicateSlide(p); else deleteSlide(p); return; }
    if (e.ctrlKey || e.metaKey) { setFocus(i, false); toggleSel(i); return; }
    if (e.shiftKey) { if (anchor == null) anchor = S.slides[focus]; setFocus(i, false); rangeTo(i); return; }
    openAt(i);
  });

  /* --- drag to reorder: a mouse press that moves 6px starts it; on touch a 400ms hold does (moving sooner scrolls).
     Per pointermove only the pointer is stored; one rAF loop moves the card with a transform and hit-tests against
     slot boxes measured once per reorder, so dragging never forces a layout until the drop position changes. --- */
  grid.addEventListener('pointerdown', e => {
    grid.classList.remove('kb');
    if (e.button !== 0 || !writable() || drag) return;
    const card = e.target.closest('.card'); if (!card || !card.__card || e.target.closest('[data-a]')) return;
    const p = press = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, card, id: e.pointerId, touch: e.pointerType !== 'mouse', t: 0 };
    if (p.touch) p.t = setTimeout(() => { if (press === p) begin(p, p.lx, p.ly); }, HOLD);
  });
  grid.addEventListener('pointermove', e => {
    if (drag) { if (e.pointerId === drag.id) { drag.x = e.clientX; drag.y = e.clientY; drag.dirty = true; } return; }
    if (!press || e.pointerId !== press.id) return;
    const far = Math.hypot(e.clientX - press.x, e.clientY - press.y);
    if (press.touch) { if (far > 8) { clearTimeout(press.t); press = null; } else { press.lx = e.clientX; press.ly = e.clientY; } }
    else if (far > 6) begin(press, e.clientX, e.clientY);
  });
  /* the browser decides whether a touch scrolls when it starts, so once a held card is dragging, stop the scroll here */
  grid.addEventListener('touchmove', e => { if (drag && drag.touch && e.cancelable) e.preventDefault(); }, { passive: false });
  const endPress = e => {
    if (press && e.pointerId === press.id) { clearTimeout(press.t); press = null; }
    if (drag && e.pointerId === drag.id) { if (e.type === 'pointercancel') cancelDrag(); else { drag.x = e.clientX; drag.y = e.clientY; update(); drop(); } } /* settle on the release point even if no frame ran since the last move */
  };
  grid.addEventListener('pointerup', endPress); grid.addEventListener('pointercancel', endPress);
  grid.addEventListener('contextmenu', e => { if (drag || press) e.preventDefault(); });
  function begin(p, x, y) {
    clearTimeout(p.t); press = null;
    const card = p.card, c = card.__card, block = sel.has(c.path) && sel.size > 1 ? selPaths() : [c.path], inBlock = new Set(block);
    const others = ordered().filter(o => !inBlock.has(o.path)), to = S.slides.indexOf(block[0]);
    const r = card.getBoundingClientRect(), g = grid.getBoundingClientRect();
    const ghost = h('div', { class: 'card ghost', 'aria-hidden': 'true' }, h('div', { class: 'thumb' }), block.length > 1 ? h('span', { text: plural(block.length, 'slide') }) : null);
    grid.append(ghost);
    try { grid.setPointerCapture(p.id); } catch (e) { ignore(e, 'pointer already released'); }
    drag = { id: p.id, c, block, others, ghost, touch: p.touch, ox: x - r.left, oy: y - r.top, sx: r.left, sy: r.top, x, y, g, to: -1, slots: [], dirty: true, raf: 0 };
    Object.assign(card.style, { width: r.width + 'px', left: r.left + 'px', top: r.top + 'px' });
    card.classList.add('dragging');
    if (block.length > 1) card.append(h('b', { class: 'drag-n', 'aria-hidden': 'true', text: String(block.length) }));
    for (const q of block) if (q !== c.path) cards.get(q).el.classList.add('carried');
    setFocus(S.slides.indexOf(c.path), false);
    reflow(to, false);
    if (p.touch) navigator.vibrate?.(10);
    announce('Dragging ' + (block.length > 1 ? plural(block.length, 'slide') : stem(c.path)) + '. Position ' + (to + 1) + ' of ' + S.slides.length);
    tick();
  }
  function measure() { const d = drag; d.slots = d.others.map(o => [o.el.offsetLeft, o.el.offsetTop, o.el.offsetWidth, o.el.offsetHeight]); }
  function tick() {
    const d = drag; if (!d) return;
    const edge = 70, v = d.y < d.g.top + edge ? -(d.g.top + edge - d.y) : d.y > d.g.bottom - edge ? d.y - (d.g.bottom - edge) : 0;
    if (v) { grid.scrollTop += v * 0.35; d.dirty = true; }
    if (d.dirty) { d.dirty = false; update(); }
    d.raf = requestAnimationFrame(tick);
  }
  function update() {
    const d = drag;
    d.c.el.style.transform = 'translate3d(' + (d.x - d.ox - d.sx) + 'px,' + (d.y - d.oy - d.sy) + 'px,0) scale(1.04) rotate(-1deg)';
    const px = d.x - d.g.left + grid.scrollLeft, py = d.y - d.g.top + grid.scrollTop; /* slots are in grid content coordinates */
    let to = d.slots.length;
    for (let i = 0; i < d.slots.length; i++) {
      const s = d.slots[i];
      if (py < s[1]) { to = i; break; }
      if (py <= s[1] + s[3] && px < s[0] + s[2] / 2) { to = i; break; }
    }
    if (to !== d.to) reflow(to, true);
  }
  /* move the dashed slot to `to`; neighbours glide to their new places (FLIP on the compositor) */
  function reflow(to, say) {
    const d = drag, old = d.slots; d.to = to;
    d.others.forEach((o, i) => { o.el.style.order = i < to ? i : i + 1; });
    d.ghost.style.order = to;
    measure(); /* the one forced layout per position change */
    if (old.length && !reducedMotion()) d.others.forEach((o, i) => {
      const dx = old[i][0] - d.slots[i][0], dy = old[i][1] - d.slots[i][1]; if (!dx && !dy) return;
      if (o.anim) o.anim.cancel();
      o.anim = o.el.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }], { duration: 180, easing: 'cubic-bezier(.2,.7,.2,1)' });
    });
    if (say) announce('Position ' + (to + 1) + ' of ' + S.slides.length);
  }
  function endDrag() {
    const d = drag; drag = null; if (!d) return null;
    cancelAnimationFrame(d.raf); d.ghost.remove();
    d.c.el.classList.remove('dragging'); d.c.el.querySelector('.drag-n')?.remove();
    Object.assign(d.c.el.style, { width: '', left: '', top: '', transform: '' });
    for (const q of d.block) cards.get(q)?.el.classList.remove('carried');
    suppressClick = Date.now() + 300;
    return d;
  }
  function drop() {
    const d = drag; if (!d) return;
    const vis = d.c.el.getBoundingClientRect(); endDrag();
    const order = C.moveBlock(S.slides, d.block, d.to), what = d.block.length > 1 ? plural(d.block.length, 'slide') : stem(d.c.path);
    if (order.join('\n') === S.slides.join('\n') || !commitOrder(order, 'move ' + what)) applyOrder(); /* dropped where it started */
    else {
      focus = S.slides.indexOf(d.c.path); setFocus(focus, false);
      announce('Moved ' + what + ' to position ' + (d.to + 1) + ' of ' + S.slides.length);
      if (d.block.length > 1) toast('Moved ' + what, { action: 'Undo', onAction: undo });
    }
    if (!reducedMotion()) { const nr = d.c.el.getBoundingClientRect(); d.c.el.animate([{ transform: 'translate(' + (vis.left - nr.left) + 'px,' + (vis.top - nr.top) + 'px)' }, { transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.2,.7,.2,1)' }); }
  }
  function cancelDrag() { if (endDrag()) { applyOrder(); toast('Move cancelled'); } }
  function onScan(structural, affects) {
    if (!api.isOpen) return;
    if (structural) { build(); return; }
    for (const c of cards.values()) if (c.rec && affects(c.rec)) { unmount(c); mount(c); }
  }
  addEventListener('resize', debounce(() => { if (api.isOpen) build(); }, 250));
  $('#ov-close').onclick = close;
  $('#ov-add').onclick = () => addSlide({ after: S.slides[focus] }); /* the overview stays open under the editor */
  $('#ov-undo').onclick = undo; $('#ov-redo').onclick = redo;
  $('#ov-reset').onclick = resetOrder;
  $('#ov-sel-hide').onclick = selHide;
  $('#ov-sel-dup').onclick = () => duplicateSlides(selPaths());
  $('#ov-sel-del').onclick = selDelete;
  $('#ov-sel-clear').onclick = () => { setSel([]); grid.focus({ preventScroll: true }); };
  return Object.assign(api, { open, close, toggle: () => (api.isOpen ? close() : open()), applyOrder, markCurrent, histUI, onScan, onKey, focusPath });
})();

