  /* ---------- next slide: save this one, then start the next right after it ---------- */
  const NEXT = { blank: 'Blank', style: 'Same style as this slide', starter: 'Template', copy: 'Duplicate this slide' };
  const nextBtn = $('#ed-next');
  function nextTitle() { nextBtn.title = 'Save this slide and add a new one at the end: ' + NEXT[settings.nextKind].toLowerCase() + ' (Alt+N)'; }
  async function nextSlide(kind = settings.nextKind) {
    if (!E.open || E.saving) return;
    if (S.view === 'deck' && !writable()) { toast('This presentation is read-only, so slides cannot be added.'); return; }
    if (E.isNew && !ta.value.trim()) { toast('This slide is still empty. Add something before starting the next one.'); return; }
    if ((api.dirty || E.isNew) && !(await save())) return; /* never leave unsaved work behind */
    const cur = E.path, text = ta.value, path = C.nextSlideName(cur, S.slides, p => S.entries.has(p));
    const body = kind === 'style' ? (C.shellFrom(text) || STARTER) : kind === 'starter' ? STARTER : kind === 'copy' ? text : '';
    await open({ path, isNew: true, text: body });
    status.textContent = 'New slide ' + baseName(path) + ', added at the end · ' + NEXT[kind].toLowerCase();
    announce('New slide ' + baseName(path) + ', added at the end');
  }
  nextBtn.onclick = () => nextSlide();
  makeMenu({ name: 'nextmenu', btn: $('#ed-next-more'), box: $('#ed-next-menu'),
    place: (box, b) => { const r = b.getBoundingClientRect(); box.style.top = (r.bottom + 6) + 'px'; box.style.right = Math.max(8, innerWidth - r.right) + 'px'; },
    items: () => Object.entries(NEXT).map(([id, label]) => ({ id, label, radio: true, checked: settings.nextKind === id,
      run: () => { settings.nextKind = id; saveSettings(); nextTitle(); nextSlide(id); } })) });
  nextTitle();
  function teardown() {
    E.open = false; previewSoon.cancel();
    for (const r of Array.from(frames)) if (r.mode === 'edit') dropFrame(r);
    E.frame = null; pvState.hidden = true; refsEl.hidden = hbox.hidden = hov.hidden = true;
  }
  function onKey(e) {
    const mod = e.ctrlKey || e.metaKey, l = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (mod && l === 's') { e.preventDefault(); save(); return true; }
    if (e.altKey && !mod && e.code === 'KeyN') { e.preventDefault(); nextSlide(); return true; }
    if (mod && l === 'f') { e.preventDefault(); findOpen(); return true; }
    if (e.key === 'F1') { e.preventDefault(); toggleHelp(); return true; }
    if (mod && l === 'm') { e.preventDefault(); announce(CodeView.toggleTabMoves() ? 'Tab now moves focus' : 'Tab now indents'); return true; }
    if (e.key === 'Escape') {
      e.preventDefault();
      if (CodeView.findIsOpen) { CodeView.findClose(); return true; }
      if (!refsEl.hidden) { refsEl.hidden = true; return true; }
      close(); return true;
    }
    return false;
  }
  function setNameErr(m) { nameErr.textContent = m; nameIn.setAttribute('aria-invalid', m ? 'true' : 'false'); }
  function dirtyUI() { $('#ed-dirty').hidden = !api.dirty; }

