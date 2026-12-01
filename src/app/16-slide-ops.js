/* ================================================================ history + slide file operations */
function setOrder(order) {
  const cur = S.slides[S.index];
  S.meta.order = order ? order.slice() : null;
  computeSlides();
  setIndex(S.slides.indexOf(cur));
  saveMeta(); updateChrome();
  if (Overview.isOpen) Overview.applyOrder();
}
function commitOrder(order, label) {
  const before = S.meta.order ? S.meta.order.slice() : null;
  if (order && order.join('\n') === S.slides.join('\n') && before) return false;
  hist.push({ label, undo: () => setOrder(before), redo: () => setOrder(order) });
  setOrder(order); Overview.histUI();
  return true;
}
function resetOrder() {
  if (!S.meta.order) { toast('Already in file-name order'); return; }
  commitOrder(null, 'reset order'); toast('Order reset to file names', { action: 'Undo', onAction: undo });
}
async function undo() {
  try { const e = await hist.undo(); toast(e ? 'Undid ' + e.label : 'Nothing to undo', e ? { action: 'Redo', onAction: redo } : {}); }
  catch (e) { toast('Couldn’t undo: ' + errMsg(e), { type: 'error' }); }
  Overview.histUI();
}
async function redo() {
  try { const e = await hist.redo(); toast(e ? 'Redid ' + e.label : 'Nothing to redo', e ? { action: 'Undo', onAction: undo } : {}); }
  catch (e) { toast('Couldn’t redo: ' + errMsg(e), { type: 'error' }); }
  Overview.histUI();
}
function needWrite() { if (writable()) return true; toast('This presentation is read-only.'); return false; }
async function vWrite(path, text) {
  if (S.source === 'memory') { memPut(path, text); return; }
  await writePath(path, text); await Watch.rescan();
}
/* Deleting moves the file into .trash in the folder (or keeps it in memory), so undo can bring it back. */
async function vTrash(path) {
  if (S.source === 'memory') { const e = S.entries.get(path), m = new Map(S.entries); m.delete(path); applyScan(m); markDirty(); return { e }; }
  const name = Date.now() + '__' + path.replace(/\//g, '__');
  const file = await (await (await dirHandleFor(path, false)).getFileHandle(baseName(path))).getFile();
  const trash = await S.root.getDirectoryHandle('.trash', { create: true });
  const w = await (await trash.getFileHandle(name, { create: true })).createWritable(); await w.write(file); await w.close();
  await removePath(path); await Watch.rescan();
  return { name };
}
async function vRestore(path, tok) {
  if (S.source === 'memory') { const m = new Map(S.entries); m.set(path, Object.assign({}, tok.e, { mtime: Date.now() + Math.random(), info: null })); applyScan(m); markDirty(); return; }
  const trash = await S.root.getDirectoryHandle('.trash');
  const file = await (await trash.getFileHandle(tok.name)).getFile();
  await writePath(path, file); await trash.removeEntry(tok.name); await Watch.rescan();
}
/* Rename a slide, carrying its notes and its place in a custom order with it. On failure nothing changes. */
async function renameSlide(from, to) {
  const e = S.entries.get(from);
  if (!e) throw new Error('“' + baseName(from) + '” is no longer in the presentation');
  if (S.entries.has(to)) throw new Error('“' + baseName(to) + '” already exists, so the names would clash');
  const swap = (a, b) => {
    if (S.meta.order) S.meta.order = S.meta.order.map(p => (p === a ? b : p));
    if (S.meta.notes[a] != null) { S.meta.notes[b] = S.meta.notes[a]; delete S.meta.notes[a]; }
  };
  swap(from, to); /* before the deck re-reads, so the slide keeps its place */
  try {
    if (S.source === 'memory') {
      const m = new Map();
      for (const [k, v] of S.entries) m.set(k === from ? to : k, k === from ? Object.assign({}, v, { path: to, info: null, mtime: Date.now() + Math.random() }) : v);
      applyScan(m); markDirty();
    } else {
      await writePath(to, await entryBlob(e)); /* write the new name first, then remove the old one */
      try { await removePath(from); } catch (err) { await removePath(to).catch(() => {}); throw err; }
      await Watch.rescan();
    }
  } catch (err) { swap(to, from); throw err; }
  saveMeta();
}
/* Hide = give the file a "_" prefix (skipped while presenting); show = remove it. Undoable. */
async function toggleHidden(path) {
  if (!path || !needWrite()) return;
  const to = C.toggleHiddenName(path), hide = !C.isHiddenPath(path), name = stem(hide ? path : to);
  try {
    await renameSlide(path, to);
    hist.push({ label: (hide ? 'hide ' : 'show ') + name, undo: () => renameSlide(to, path), redo: () => renameSlide(path, to) });
    Overview.histUI();
    const keep = S.source === 'memory' ? ' Ctrl+S keeps it.' : '';
    toast(hide ? 'Hidden “' + name + '”: skipped while presenting.' + keep : 'Showing “' + name + '” again.' + keep, { action: 'Undo', onAction: undo });
  } catch (err) { toast('Couldn’t ' + (hide ? 'hide' : 'show') + ' “' + name + '”: ' + errMsg(err), { type: 'error' }); }
}
async function duplicateSlide(path) {
  if (!needWrite()) return;
  const e = S.entries.get(path); if (!e) return;
  const name = C.copyName(path, p => S.entries.has(p));
  const before = S.meta.order ? S.meta.order.slice() : null;
  const place = () => { const o = S.slides.filter(p => p !== name); o.splice(o.indexOf(path) + 1, 0, name); setOrder(o); };
  try {
    await vWrite(name, await readText(e)); place();
    let tok = null;
    hist.push({ label: 'duplicate ' + stem(path), undo: async () => { tok = await vTrash(name); setOrder(before); }, redo: async () => { await vRestore(name, tok); place(); } });
    Overview.histUI(); toast('Duplicated as ' + baseName(name), { action: 'Undo', onAction: undo });
  } catch (err) { toast('Couldn’t duplicate ' + baseName(path) + ': ' + errMsg(err), { type: 'error' }); }
}
async function deleteSlide(path) {
  if (!needWrite() || !S.entries.has(path)) return;
  try {
    const tok = await vTrash(path);
    hist.push({ label: 'delete ' + stem(path), undo: () => vRestore(path, tok), redo: async () => { const t = await vTrash(path); tok.name = t.name; tok.e = t.e; } });
    Overview.histUI();
    toast((S.source === 'memory' ? 'Deleted ' : 'Moved to .trash: ') + baseName(path), { action: 'Undo', onAction: undo });
  } catch (err) { toast('Couldn’t delete ' + baseName(path) + ': ' + errMsg(err), { type: 'error' }); }
}
/* ---- bulk versions for an overview multi-selection: every slide is one step, so one Undo puts them all back ---- */
const bulkName = (paths, what) => (paths.length === 1 ? stem(paths[0]) : paths.length + ' ' + what);
async function bulkRun(paths, fn) { const done = []; for (const p of paths) { try { done.push(await fn(p)); } catch (err) { return { done, err, at: p }; } } return { done }; }
async function deleteSlides(paths) {
  paths = paths.filter(p => S.entries.has(p));
  if (!paths.length || !needWrite()) return;
  if (paths.length === 1) return deleteSlide(paths[0]);
  const r = await bulkRun(paths, async p => ({ p, tok: await vTrash(p) })), done = r.done;
  if (done.length) {
    hist.push({ label: 'delete ' + bulkName(done.map(d => d.p), 'slides'),
      undo: async () => { for (const d of done.slice().reverse()) await vRestore(d.p, d.tok); },
      redo: async () => { for (const d of done) { const t = await vTrash(d.p); d.tok.name = t.name; d.tok.e = t.e; } } });
    Overview.histUI();
    toast((S.source === 'memory' ? 'Deleted ' : 'Moved to .trash: ') + plural(done.length, 'slide'), { action: 'Undo', onAction: undo });
  }
  if (r.err) toast('Couldn’t delete ' + baseName(r.at) + ': ' + errMsg(r.err), { type: 'error' });
}
/* hides them all, or shows them all when every one is already hidden; returns the new names */
async function toggleHiddenMany(paths) {
  paths = paths.filter(p => S.entries.has(p));
  if (!paths.length || !needWrite()) return paths;
  const hide = paths.some(p => !C.isHiddenPath(p)), todo = paths.filter(p => C.isHiddenPath(p) !== hide);
  const r = await bulkRun(todo, async p => { const to = C.toggleHiddenName(p); await renameSlide(p, to); return [p, to]; }), done = r.done;
  if (done.length) {
    hist.push({ label: (hide ? 'hide ' : 'show ') + bulkName(done.map(d => d[0]), 'slides'),
      undo: async () => { for (const [a, b] of done.slice().reverse()) await renameSlide(b, a); },
      redo: async () => { for (const [a, b] of done) await renameSlide(a, b); } });
    Overview.histUI();
    const keep = S.source === 'memory' ? ' Ctrl+S keeps them.' : '';
    toast((hide ? 'Hidden ' : 'Showing ') + plural(done.length, 'slide') + (hide ? ': skipped while presenting.' : ' again.') + keep, { action: 'Undo', onAction: undo });
  }
  if (r.err) toast('Couldn’t ' + (hide ? 'hide' : 'show') + ' “' + stem(r.at) + '”: ' + errMsg(r.err), { type: 'error' });
  const ren = new Map(done);
  return paths.map(p => ren.get(p) || p);
}
/* each copy lands right after its original; returns the new names */
async function duplicateSlides(paths) {
  paths = paths.filter(p => S.entries.has(p));
  if (!paths.length || !needWrite()) return [];
  if (paths.length === 1) { await duplicateSlide(paths[0]); return []; }
  const before = S.meta.order ? S.meta.order.slice() : null, taken = new Set();
  const r = await bulkRun(paths, async p => {
    const name = C.copyName(p, q => S.entries.has(q) || taken.has(q)); taken.add(name);
    await vWrite(name, await readText(S.entries.get(p))); return [p, name];
  }), done = r.done;
  const place = () => { const names = new Set(done.map(d => d[1])), o = S.slides.filter(p => !names.has(p)); for (const [p, n] of done) o.splice(o.indexOf(p) + 1, 0, n); setOrder(o); };
  if (done.length) {
    place(); const toks = [];
    hist.push({ label: 'duplicate ' + bulkName(done.map(d => d[0]), 'slides'),
      undo: async () => { toks.length = 0; for (const d of done.slice().reverse()) toks.unshift(await vTrash(d[1])); setOrder(before); },
      redo: async () => { for (let i = 0; i < done.length; i++) await vRestore(done[i][1], toks[i]); place(); } });
    Overview.histUI(); toast('Duplicated ' + plural(done.length, 'slide'), { action: 'Undo', onAction: undo });
  }
  if (r.err) toast('Couldn’t duplicate ' + baseName(r.at) + ': ' + errMsg(r.err), { type: 'error' });
  return done.map(d => d[1]);
}
/* o.after: put the new slide right after that one once it is saved (the overview's + Add slide / A) */
function addSlide(o = {}) {
  if (S.view === 'deck' && !needWrite()) return;
  Editor.open({ path: C.nextSlideName(o.after || S.slides[S.index], S.slides, p => S.entries.has(p)), isNew: true, text: '', after: o.after || null });
}
function editCurrent() { const p = S.slides[S.index]; if (p) Editor.open({ path: p }); else addSlide(); }

