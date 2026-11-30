  /* ---------- open / close ---------- */
  async function open({ path = null, isNew = false, text = null, after = null } = {}) {
    if (E.open && api.dirty && !(await askSave())) return;
    const reuse = E.open; /* switching slides inside an open editor keeps the panel, mode and sizes */
    const existing = !isNew && !!path && S.entries.has(path);
    let t = text;
    if (t == null) {
      if (existing) { try { t = await readText(S.entries.get(path)); } catch (e) { toast('Could not read ' + path + ': ' + errMsg(e), { type: 'error' }); return; } }
      else t = '';
    }
    const p = path || C.nextSlideName(null, [], q => S.entries.has(q));
    Object.assign(E, { open: true, path: p, isNew: !existing, after: existing ? null : after, orig: t, origName: p, diskWarned: false, log: [], selPos: null, refsPos: null, frame: null, pendingPick: null });
    Object.assign(ds, { sel: null, info: null, editing: false, pending: [], stage: null, insN: 0 });
    nameIn.value = p; setNameErr(''); ta.value = t; ta.scrollTop = ta.scrollLeft = 0;
    const b = t.search(/<body[^>]*>/i), pos = b >= 0 ? t.indexOf('>', b) + 1 : 0; ta.setSelectionRange(pos, pos);
    refsEl.hidden = hbox.hidden = hov.hidden = true; CodeView.reset(); dirtyUI();
    status.textContent = existing ? '' : S.view === 'deck' ? 'New slide' : 'New slide · saving starts a new presentation';
    const focusMain = () => (settings.edCode ? ta : $('#ed-design')).focus({ preventScroll: true });
    if (reuse) { for (const r of Array.from(frames)) if (r.mode === 'edit') dropFrame(r); focusMain(); }
    else openLayer({ name: 'editor', el, modal: true, close, onKey, focus: focusMain, onClose: teardown });
    setCode(settings.edCode); setMode(settings.edMode); applyLayout();
    changed(true);
  }
  /* Save / Don't save / Cancel. Resolves true when it is fine to move on. */
  async function askSave() {
    const r = await confirmDialog({ title: 'Save changes to ' + baseName(nameIn.value.trim() || E.path) + '?', body: 'Your edits have not been saved yet.', ok: 'Save', alt: "Don't save" });
    if (r === 'alt') return true;
    return r === true ? save() : false;
  }
  async function close() {
    if (!E.open) return true;
    if (api.dirty && !(await askSave())) return false;
    closeLayer('editor');
    return true;
  }
