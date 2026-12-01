  /* ---------- modes and layout ---------- */
  function setMode(m) {
    if (!/^(design|pick|off)$/.test(m)) m = 'off';
    E.mode = m; settings.edMode = m; saveSettings();
    $('#ed-design').setAttribute('aria-pressed', String(m === 'design')); $('#ed-pick').setAttribute('aria-pressed', String(m === 'pick'));
    dsPanel.hidden = m !== 'design'; $('#ed-split').hidden = m !== 'design';
    const hintEl = $('#ed-pickhint'); hintEl.hidden = m === 'off';
    hintEl.textContent = m === 'design' ? 'Click to select · drag to move · double-click text to edit' : 'Click an element to find its source';
    if (m !== 'pick') { hov.hidden = hbox.hidden = true; refsEl.hidden = true; }
    if (m !== 'design') { ds.editing = false; dsFlush(); }
    dsPost({ deckCmd: 'pick', on: m === 'pick' }); dsPost({ deckCmd: 'design', on: m === 'design' });
    if (E.open && E.pver !== E.ver) preview(); else if (m === 'pick') cursorHL();
    dsRender(); applyLayout();
  }
  function setCode(on) {
    settings.edCode = !!on; saveSettings();
    $('#ed-codebtn').setAttribute('aria-pressed', String(!!on));
    $('#ed-codebtn').textContent = on ? 'Hide code' : 'Show code';
    codeEl.classList.toggle('collapsed', !on); /* collapsed, not display:none, so the textarea keeps the undo history */
    right.classList.toggle('no-code', !on);
    if (!on && E.mode !== 'design') setMode('design');
    if (on) { ta.scrollLeft = 0; if (ds.sel != null) reveal(ds.sel); else sync(); }
    applyLayout();
  }
  function fitStage() {
    const bw = pv.clientWidth, bh = pv.clientHeight, W = bw - CANVAS_PAD * 2, H = bh - CANVAS_PAD * 2;
    if (W <= 0 || H <= 0) return;
    const k = Math.min(W / STAGE_W, H / STAGE_H);
    canvas.style.transform = 'translate(' + Math.round((bw - STAGE_W * k) / 2) + 'px,' + Math.round((bh - STAGE_H * k) / 2) + 'px) scale(' + k + ')';
    if (k !== E.zoom) { E.zoom = k; dsPost({ deckCmd: 'dzoom', z: k }); }
    if (E.mode === 'pick' && E.frame && E.selPos != null) dsPost({ deckCmd: 'locate', pos: E.selPos });
    hov.hidden = true;
  }
  function applyLayout() {
    if (!E.open) return;
    dsPanel.style.setProperty('--edl', settings.edLeft + 'px');
    if (!settings.edCode) pv.style.height = '';
    else if (settings.edTop == null) pv.style.height = Math.round(Math.min(right.clientHeight * 0.8, (right.clientWidth - CANVAS_PAD * 2) * STAGE_H / STAGE_W + CANVAS_PAD * 2)) + 'px';
    else pv.style.height = settings.edTop + '%';
    fitStage();
  }
  const fitSoon = (() => { let r = 0; return () => { if (!r) r = requestAnimationFrame(() => { r = 0; if (E.open) fitStage(); }); }; })();
  new ResizeObserver(fitSoon).observe(pv);
  addEventListener('resize', () => { if (E.open) applyLayout(); });
  function dragSplit(sep, cls, onMove, onReset, onKey) {
    sep.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      e.preventDefault(); sep.setPointerCapture(e.pointerId); document.body.classList.add('ed-resizing', cls);
      const mv = ev => { onMove(ev); applyLayout(); };
      sep.addEventListener('pointermove', mv);
      sep.addEventListener('pointerup', () => { sep.removeEventListener('pointermove', mv); document.body.classList.remove('ed-resizing', cls); saveSettings(); }, { once: true });
    });
    sep.addEventListener('dblclick', () => { onReset(); saveSettings(); applyLayout(); });
    sep.addEventListener('keydown', e => { const d = onKey(e.key); if (d == null) return; e.preventDefault(); applyLayout(); saveSettings(); });
  }
  dragSplit($('#ed-split'), 'col', ev => { const r = $('.ed-main').getBoundingClientRect(); settings.edLeft = Math.round(clamp(ev.clientX - r.left, 240, Math.min(560, r.width - 320))); }, () => { settings.edLeft = 300; },
    k => { const d = k === 'ArrowLeft' ? -16 : k === 'ArrowRight' ? 16 : null; if (d != null) settings.edLeft = clamp(settings.edLeft + d, 240, 560); return d; });
  dragSplit($('#ed-hsplit'), 'row', ev => { const r = right.getBoundingClientRect(); settings.edTop = Math.round(clamp((ev.clientY - r.top) / r.height * 100, 15, 88) * 10) / 10; }, () => { settings.edTop = null; },
    k => { const d = k === 'ArrowUp' ? -3 : k === 'ArrowDown' ? 3 : null; if (d != null) { const cur = settings.edTop == null ? pv.clientHeight / right.clientHeight * 100 : settings.edTop; settings.edTop = clamp(Math.round((cur + d) * 10) / 10, 15, 88); } return d; });
  $('#ed-design').onclick = () => setMode(E.mode === 'design' ? 'off' : 'design');
  $('#ed-pick').onclick = () => setMode(E.mode === 'pick' ? 'off' : 'pick');
  $('#ed-codebtn').onclick = () => setCode(!settings.edCode);
  $('#ed-findbtn').onclick = findOpen;
  $('#ed-assets').onclick = () => {
    const s = ta.selectionStart, en = ta.selectionEnd;
    Assets.open({ from: dirOf(edPath()), onPick: v => { insert(v, s, en); toast('Inserted ' + (v.length > 60 ? v.slice(0, 40) + '…' : v)); } });
  };

