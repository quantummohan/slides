  /* ---------- preview: double-buffered, so a rebuild never flashes ---------- */
  const previewSoon = debounce(() => preview(), 280);
  function setPv(kind, msg) {
    pvState.replaceChildren(); pvState.className = 'state'; pvState.hidden = !kind; pvState.style.pointerEvents = '';
    if (kind === 'loading') { pvState.classList.add('loading'); pvState.append(h('div', { class: 'spinner', 'aria-hidden': 'true' })); }
    else if (kind === 'error') pvState.append(h('div', { class: 'state-card error', role: 'alert' }, h('h2', { text: 'Preview failed' }), h('p', { text: msg })));
    else if (kind === 'empty') {
      pvState.style.pointerEvents = 'auto';
      pvState.append(h('div', { class: 'state-card' }, h('h2', { text: 'Empty slide' }), h('p', { text: 'Type HTML below, or start from a small template and design it visually.' }),
        h('div', { class: 'acts' }, h('button', { type: 'button', class: 'btn pri', text: 'Insert starter template', onclick: () => { insert(STARTER, 0, ta.value.length); } }))));
    }
  }
  function preview() {
    if (!E.open) return;
    previewSoon.cancel();
    if (!ta.value.trim()) {
      for (const r of Array.from(frames)) if (r.mode === 'edit') dropFrame(r);
      E.frame = null; hbox.hidden = hov.hidden = true; setPv('empty'); dsOnSel(null); return;
    }
    const ver = E.ver;
    const rec = makeFrame({ path: edPath(), mode: 'edit', step: 'end', text: E.inst, cls: 'pending',
      extra: { pick: E.mode === 'pick', design: E.mode === 'design', zoom: E.zoom, dsel: E.mode === 'design' ? ds.sel : null, dedit: E.wantEdit },
      onReady: r => activate(r),
      onFail: (r, msg) => { dropFrame(r); if (r.ver === E.ver) setPv('error', msg); } });
    rec.ver = ver; rec.build = ++E.builds; E.wantEdit = false;
    if (!E.frame) setPv('loading');
    canvas.append(rec.el);
  }
  function activate(r) {
    if (!E.open || r.dead) return;
    /* builds finish out of order: only ever move forward, and drop anything older than what is shown */
    if (E.frame && !E.frame.dead && E.frame.build > r.build) { dropFrame(r); return; }
    const old = E.frame;
    for (const x of Array.from(frames)) if (x.mode === 'edit' && x !== r && x.build < r.build) dropFrame(x);
    r.el.classList.remove('pending');
    postTo(r, { deckCmd: 'pick', on: E.mode === 'pick' }); postTo(r, { deckCmd: 'design', on: E.mode === 'design' }); /* the mode may have changed while it loaded */
    if (old && old.scroll) { r.scroll = old.scroll; postTo(r, { deckCmd: 'scroll', x: old.scroll[0], y: old.scroll[1] }); }
    E.frame = r; E.pver = r.ver; E.selPos = null; hov.hidden = true; setPv('');
    if (E.mode === 'pick' && E.pendingPick) { const [x, y] = E.pendingPick; E.pendingPick = null; postTo(r, { deckCmd: 'pickAt', x, y }); return; }
    if (E.mode === 'design') {
      ds.editing = false;
      if (ds.sel == null || !rangeAt(ds.sel)) dsOnSel(null);
      if (E.refocus) { E.refocus = false; try { r.el.contentWindow.focus(); } catch (e) { ignore(e, 'frame gone'); } }
      return;
    }
    cursorHL();
  }
  function dsPost(m) { if (E.frame && !E.frame.dead) postTo(E.frame, m); }

