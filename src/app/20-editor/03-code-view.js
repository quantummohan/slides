  /* ---------- code view: highlighting, gutter, current line ---------- */
  function changed(now) {
    E.ver++;
    const r = C.instrument(ta.value); E.ranges = r.ranges; E.raws = r.raws; E.inst = r.html; CodeView.setRaws(r.raws);
    render(); footRender();
    if (now) preview(); else previewSoon();
  }
  const { lineAt, insert, sync, render } = CodeView;
  const cursorSoon = debounce(() => cursorHL(), 60);
  ta.addEventListener('input', () => {
    dirtyUI(); changed(ds.now);
    if (!ds.applying) { E.log.push({ ver: E.ver, bad: true }); if (E.log.length > 80) E.log.shift(); }
  });
  document.addEventListener('selectionchange', () => { if (E.open && document.activeElement === ta && !ds.applying) { sync(); cursorSoon(); } });
  ta.addEventListener('keyup', () => { sync(); cursorSoon(); });
  ta.addEventListener('mouseup', () => { sync(); cursorSoon(); });
  nameIn.addEventListener('input', () => { const v = C.validateSlidePath(nameIn.value); setNameErr(v.ok ? '' : v.error); dirtyUI(); });
  nameIn.addEventListener('change', () => previewSoon());
  nameIn.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); (settings.edCode ? ta : nameIn).focus(); } });
  function jump(pos, len = 0) { if (!settings.edCode) setCode(true); CodeView.jump(pos, len); }
  function findOpen() { if (!settings.edCode) setCode(true); CodeView.findOpen(); }

