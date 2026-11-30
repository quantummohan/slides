  /* ---------- Format pane boxes: drag a grip (or press up/down on it) to reorder; order and open/closed state persist ---------- */
  const boxesEl = $('#ds-boxes'), boxKey = b => b.dataset.sec, boxList = () => $$(':scope > .ds-box', boxesEl);
  const nextShown = el => { let n = el.nextElementSibling; while (n && n.hidden) n = n.nextElementSibling; return n; };
  function boxesApply() {
    const rank = k => { const i = settings.dsOrder.indexOf(k); return i < 0 ? Infinity : i; };
    boxList().map((b, i) => [b, i]).sort((x, y) => (rank(boxKey(x[0])) - rank(boxKey(y[0]))) || x[1] - y[1]).forEach(([b]) => boxesEl.append(b));
    for (const d of $$(':scope > details.ds-box', boxesEl)) d.open = !settings.dsClosed.includes(boxKey(d));
  }
  function boxesSave() { settings.dsOrder = boxList().map(boxKey); saveSettings(); }
  boxesEl.addEventListener('toggle', e => {
    const d = e.target; if (!(d instanceof HTMLDetailsElement) || !d.classList.contains('ds-box')) return;
    const k = boxKey(d), closed = settings.dsClosed.filter(x => x !== k);
    if (!d.open) closed.push(k);
    if (closed.join() !== settings.dsClosed.join()) { settings.dsClosed = closed; saveSettings(); }
  }, true); /* toggle does not bubble */
  boxesEl.addEventListener('click', e => { if (e.target.closest('.ds-grip')) e.preventDefault(); }); /* the grip sits in a summary: it moves the box, it does not fold it */
  boxesEl.addEventListener('keydown', e => {
    const g = e.target.closest && e.target.closest('.ds-grip'); if (!g) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); return; }
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault(); e.stopPropagation();
    const b = g.closest('.ds-box'), shown = boxList().filter(x => !x.hidden), t = shown[shown.indexOf(b) + (e.key === 'ArrowUp' ? -1 : 1)];
    if (!t) return;
    if (e.key === 'ArrowUp') t.before(b); else t.after(b);
    g.focus(); boxesSave();
  });
  let boxDrag = null;
  boxesEl.addEventListener('pointerdown', e => {
    const g = e.target.closest('.ds-grip'); if (!g || e.button !== 0) return;
    e.preventDefault(); g.focus({ preventScroll: true });
    boxDrag = { b: g.closest('.ds-box'), id: e.pointerId, y0: e.clientY, moved: false };
    g.setPointerCapture(e.pointerId);
  });
  boxesEl.addEventListener('pointermove', e => {
    const d = boxDrag; if (!d || e.pointerId !== d.id) return;
    if (!d.moved) { if (Math.abs(e.clientY - d.y0) < 4) return; d.moved = true; d.b.classList.add('dragging'); document.body.classList.add('ds-dragging'); }
    const y = e.clientY, others = boxList().filter(x => x !== d.b && !x.hidden);
    const t = others.find(x => { const r = x.getBoundingClientRect(); return y < r.top + r.height / 2; });
    if (t) { if (nextShown(d.b) !== t) t.before(d.b); }
    else if (others.length && nextShown(d.b)) others[others.length - 1].after(d.b);
    const pr = dsPanel.getBoundingClientRect();
    if (y < pr.top + 32) dsPanel.scrollTop -= 14; else if (y > pr.bottom - 32) dsPanel.scrollTop += 14;
  });
  const boxDragEnd = e => {
    const d = boxDrag; if (!d || e.pointerId !== d.id) return;
    boxDrag = null; d.b.classList.remove('dragging'); document.body.classList.remove('ds-dragging');
    if (d.moved) boxesSave();
  };
  boxesEl.addEventListener('pointerup', boxDragEnd); boxesEl.addEventListener('pointercancel', boxDragEnd);
  boxesApply();

  /* element info from a preview built from older source: map its position onto the current text, or drop it */
  function fresh(rec, x) {
    if (!x || typeof x !== 'object') return null;
    const pos = mapPos(x.pos, rec.ver); if (pos == null || !rangeAt(pos)) return null;
    return Object.assign({}, x, { pos });
  }
  /* messages from the preview frame; returns true when handled here */
  function onFrameMessage(rec, d) {
    const cur = rec === E.frame;
    switch (d.type) {
      case 'pick':
        if (cur && E.mode === 'pick') {
          const x = fresh(rec, d.el);
          if (x) onPick(x);
          else if (Array.isArray(d.at)) { E.pendingPick = [num(d.at[0]), num(d.at[1])]; preview(); } /* replayed on the up-to-date preview */
        }
        return true;
      case 'hover': if (cur) drawBox(hov, fresh(rec, d.el), false); return true;
      case 'sel': if (cur) onSel(fresh(rec, d.el), d.refs); return true;
      case 'scrollpos': rec.scroll = [num(d.x), num(d.y)]; return true;
      case 'dsel': if (cur) { const x = d.el; if (x) { x.pos = mapPos(x.pos, rec.ver); if (x.pos == null) return true; } dsOnSel(x); } return true;
      case 'dstage': if (cur) ds.stage = mapPos(d.pos, rec.ver); return true;
      case 'dedit': if (cur) { ds.editing = !!d.on; if (!d.on) dsFlush(); dsRender(); } return true;
      case 'dfinished': if (cur) dsFlush(); return true;
      case 'dtext': if (cur && typeof d.html === 'string') { const p = mapPos(d.pos, rec.ver); if (p != null) dsText(p, d.html); } return true;
      case 'dcommit': if (cur && d.props && typeof d.props === 'object') { const p = mapPos(d.pos, rec.ver); if (p != null) dsRun(() => dsStyle(p, d.props)); } return true;
      case 'dact': if (cur && typeof d.act === 'string') { const p = mapPos(d.pos, rec.ver); if (d.pos == null || p != null || /^(undo|redo|paste)$/.test(d.act)) dsAct(d.act, p); } return true;
      case 'key':
        if (!cur || topLayer() !== layers.find(l => l.name === 'editor')) return true;
        if (d.altKey && d.key === 'N') nextSlide(); else if (d.key === 'Escape') close(); else if (/^s$/i.test(d.key)) save();
        return true;
    }
    return false;
  }

