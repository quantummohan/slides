  /* ---------- save ---------- */
  /* resolves true once the slide is safely stored (or downloaded, for read-only decks) */
  async function save() {
    if (E.saving || !E.open) return false;
    if (ds.editing) { dsPost({ deckCmd: 'dfinish' }); await new Promise(r => setTimeout(r, 60)); }
    const v = C.validateSlidePath(nameIn.value);
    if (!v.ok) { setNameErr(v.error); nameIn.focus(); return false; }
    const path = v.path, text = ta.value;
    nameIn.value = path; setNameErr('');
    if (S.view === 'deck' && !writable()) { download(baseName(path), text, 'text/html'); markSaved(path, text); toast('This presentation is read-only, so ' + baseName(path) + ' was downloaded.'); return true; }
    if (S.view === 'deck' && S.entries.has(path) && (E.isNew || path !== E.origName)) {
      const ok = await confirmDialog({ title: 'Replace ' + baseName(path) + '?', body: 'A file with this name is already in the presentation. Saving replaces its contents.', ok: 'Replace', danger: true });
      if (!ok) return false;
    }
    E.saving = true; saveBtn.setAttribute('aria-busy', 'true'); status.textContent = 'Saving…';
    try {
      if (S.view !== 'deck') openScratch(path, text);
      else await vWrite(path, text); /* a new slide joins at the end (a custom order appends unknown slides last) */
      const after = E.isNew && E.after; E.after = null;
      if (after && S.slides.includes(after) && S.slides.indexOf(path) !== S.slides.indexOf(after) + 1) { /* added from the overview: right after the focused card */
        const o = S.slides.filter(q => q !== path); o.splice(o.indexOf(after) + 1, 0, path); setOrder(o);
      }
      markSaved(path, text);
      status.textContent = S.source === 'dir' ? 'Saved' : 'Saved in this tab · export to keep it';
      announce('Saved ' + baseName(path));
      const i = S.slides.indexOf(path); if (i >= 0 && i !== S.index) Player.goTo(i);
      if (Overview.isOpen) Overview.focusPath(path);
      return true;
    } catch (err) {
      status.textContent = '';
      toast('Could not save ' + baseName(path) + ': ' + errMsg(err), { type: 'error', action: 'Download instead', onAction: () => download(baseName(path), text, 'text/html') });
      return false;
    } finally { E.saving = false; saveBtn.removeAttribute('aria-busy'); }
  }
  function markSaved(path, text) { Object.assign(E, { path, origName: path, orig: text, isNew: false }); dirtyUI(); }
  saveBtn.onclick = save;
  $('#ed-close').onclick = () => close();
  function onScan(changedPaths, affects) {
    if (!E.open || E.saving) return;
    if (!E.isNew && changedPaths.has(E.origName) && S.entries.has(E.origName)) {
      if (!api.dirty) readText(S.entries.get(E.origName)).then(t => {
        if (!E.open || api.dirty || t === ta.value) return;
        const s = ta.selectionStart; ta.value = t; E.orig = t; ta.setSelectionRange(Math.min(s, t.length), Math.min(s, t.length));
        E.log.push({ ver: E.ver + 1, bad: true }); dirtyUI(); changed(true); status.textContent = 'Reloaded: the file changed on disk';
      }).catch(() => {});
      else if (!E.diskWarned) { E.diskWarned = true; toast(E.origName + ' changed on disk. Your edits are kept; saving overwrites the file.'); }
    }
    if (E.frame && affects(E.frame)) preview();
  }
  return Object.assign(api, { open, close, onScan, onFrameMessage, setMode, setCode });
})();

