/* ================================================================ opening decks */
function resetDeck() {
  Watch.stop();
  if (Overview.isOpen) closeLayer('overview', { restoreFocus: false });
  Player.reset();
  resetState({ entries: new Map(), slides: [], index: 0, root: null, source: null, name: '', meta: { order: null, notes: {}, footer: '' }, metaKey: '', combined: null, dirty: false, player: false });
  Blobs.clear(); hist.clear(); missingWarned.clear(); Overview.histUI();
}
function enterDeck() {
  S.view = 'deck'; $('#home').hidden = true; $('#app').hidden = false;
  document.body.classList.toggle('zen', S.zen);
  Player.show(C.firstVisible(S.slides) ?? 0); Player.preload(); poke(); updateTitle();
}
function deckToast(skipped) {
  let s = 0, a = 0; for (const e of S.entries.values()) e.isSlide ? s++ : a++;
  toast('Opened “' + S.name + '”: ' + plural(s, 'slide') + ' · ' + plural(a, 'asset') + (S.source === 'memory' && S.root === null && !S.combined ? ' · edits stay in this tab until you download them' : ''));
  if (skipped && skipped.length) toast(plural(skipped.length, 'file') + ' couldn’t be read and were skipped: ' + skipped.slice(0, 3).join(', ') + (skipped.length > 3 ? '…' : ''), { type: 'error' });
}
async function confirmDiscard() {
  if (Editor.isOpen && !(await Editor.close())) return false;
  if (!S.dirty) return true;
  const r = await confirmDialog({ title: 'Save “' + S.name + '” first?', body: 'It has changes that only exist in this tab. Saving writes one combined.html you can reopen anywhere.', ok: 'Save presentation', alt: "Don't save" });
  if (r === 'alt') return true;
  return r === true && (await saveCombined(false)) === true;
}
async function openDirectory(handle) {
  if (!(await confirmDiscard())) return;
  busy('Reading “' + handle.name + '”…');
  try {
    let canWrite = false;
    try { canWrite = (await handle.queryPermission({ mode: 'readwrite' })) === 'granted' || (await handle.requestPermission({ mode: 'readwrite' })) === 'granted'; } catch (e) { canWrite = false; }
    const { map, skipped } = await walkDir(handle, n => busyText('Reading “' + handle.name + '”… ' + n + ' files'));
    resetDeck();
    Object.assign(S, { root: canWrite ? handle : null, name: handle.name, source: canWrite ? 'dir' : 'memory', entries: map });
    await loadMeta(canWrite ? handle : null);
    computeSlides(); enterDeck(); deckToast(skipped);
    if (!canWrite) toast('This folder is read-only, so edits stay in this tab. Use ⋯ → Download as one file to keep them.');
    Watch.start(); Recent.add('folder', [handle]);
  } catch (e) { toast('Couldn’t open the folder. Try Open → Files instead. (' + errMsg(e) + ')', { type: 'error' }); }
  finally { busy(false); }
}
async function openFileList(list, isDir) {
  if (!(await confirmDiscard())) return;
  const map = new Map(); let name = 'Files', skipped = 0;
  for (const f of list) {
    let p = (isDir && f.webkitRelativePath) || f.name;
    if (isDir) { const segs = p.split('/'); name = segs[0] || name; p = segs.slice(1).join('/'); }
    if (!C.acceptPath(p)) { skipped++; continue; }
    map.set(p, { path: p, isSlide: isSlidePath(p), file: f, mtime: f.lastModified, size: f.size, type: f.type });
  }
  resetDeck();
  Object.assign(S, { name, source: 'memory', entries: map });
  await loadMeta(null); computeSlides(); enterDeck(); deckToast();
  return true;
}
/* Picked files: a combined.html opens as that deck, otherwise every file becomes part of one in-memory deck. Resolves true once a deck opened. */
async function openFiles(files) {
  for (const f of files) {
    if (!isSlidePath(f.name) || f.size > LIMITS.deckFileMax) continue;
    let text;
    try { text = await f.text(); } catch (e) { toast('Couldn’t read ' + f.name + ': ' + errMsg(e), { type: 'error' }); return; }
    const json = C.extractDeckJSON(text); if (json == null) continue;
    const r = C.parseDeckData(json);
    if (r.none) continue;
    if (!r.ok) { toast(f.name + ' looks like a combined presentation but ' + r.error.charAt(0).toLowerCase() + r.error.slice(1), { type: 'error', action: 'Pick other files', onAction: pickFiles }); return; }
    if (!(await confirmDiscard())) return;
    openCombined(r.data, { handle: f.__handle || null, name: f.name });
    if (r.warnings.length) toast(f.name + ': ' + r.warnings.slice(0, 2).join('; ') + (r.warnings.length > 2 ? '…' : ''), { type: 'error' });
    return true;
  }
  return openFileList(files, false);
}
function openCombined(data, o = {}) {
  resetDeck();
  const map = new Map(), now = Date.now();
  for (const s of data.slides) map.set(s.path, { path: s.path, isSlide: true, text: s.html, blob: new Blob([s.html], { type: 'text/html' }), mtime: now, size: s.html.length, type: 'text/html' });
  for (const [p, a] of Object.entries(data.assets)) {
    map.set(p, a.external ? { path: p, isSlide: false, external: true, type: a.type, size: a.size, mtime: now }
      : { path: p, isSlide: false, dataUri: a.data, type: a.type, size: Math.round(a.data.length * 0.75), mtime: now });
  }
  Object.assign(S, { source: 'memory', name: data.title, entries: map, combined: { handle: o.handle || null, name: o.name || 'combined.html' }, player: !!o.player, meta: data.meta });
  computeSlides();
  enterDeck();
  if (!o.player) deckToast();
}
/* "Code input" from the home screen: the first save creates an in-memory deck around the new slide. */
function openScratch(path, text) {
  resetDeck();
  Object.assign(S, { source: 'memory', name: 'Untitled presentation', entries: new Map() });
  memPut(path, text, { quiet: true });
  computeSlides(); enterDeck();
}
async function closeDeck() {
  if (!(await confirmDiscard())) return;
  while (layers.length) closeLayer(topLayer().name, { restoreFocus: false });
  resetDeck(); S.view = 'home'; S.zen = false; document.body.classList.remove('zen');
  setBlank(''); toggleLaser(false);
  $('#app').hidden = true; $('#home').hidden = false; updateTitle(); renderToolbarInfo();
  focusFirst($('.choices'));
}
async function pickFolder() {
  if (window.showDirectoryPicker) {
    let hdl;
    try { hdl = await window.showDirectoryPicker({ mode: 'readwrite', id: 'slides-deck' }); }
    catch (e) { if (e.name === 'AbortError') return; toast('The folder picker failed (' + errMsg(e) + '). Trying the basic picker.', { type: 'error' }); $('#in-dir').click(); return; }
    return openDirectory(hdl);
  }
  $('#in-dir').click();
}
async function pickFiles() {
  if (window.showOpenFilePicker) {
    let hs;
    try { hs = await window.showOpenFilePicker({ multiple: true, id: 'slides-files' }); }
    catch (e) { if (e.name === 'AbortError') return; $('#in-files').click(); return; }
    const files = await Promise.all(hs.map(async hd => { const f = await hd.getFile(); f.__handle = hd; return f; }));
    if (await openFiles(files)) Recent.add('files', hs);
    return;
  }
  $('#in-files').click();
}
$('#in-dir').addEventListener('change', e => { const fs = Array.from(e.target.files); e.target.value = ''; if (fs.length) openFileList(fs, true); });
$('#in-files').addEventListener('change', e => { const fs = Array.from(e.target.files); e.target.value = ''; if (fs.length) openFiles(fs); });
let dragDepth = 0;
const hasFiles = e => !!e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');
addEventListener('dragenter', e => { if (!hasFiles(e) || modalOpen()) return; dragDepth++; document.body.classList.add('dropping'); });
addEventListener('dragleave', e => { if (!hasFiles(e)) return; dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) document.body.classList.remove('dropping'); });
addEventListener('dragover', e => { if (hasFiles(e)) e.preventDefault(); });
addEventListener('drop', async e => {
  if (!hasFiles(e)) return;
  e.preventDefault(); dragDepth = 0; document.body.classList.remove('dropping');
  if (modalOpen()) { toast('Close the open panel before dropping files.'); return; }
  const items = Array.from(e.dataTransfer.items || []).filter(it => it.kind === 'file');
  const plain = Array.from(e.dataTransfer.files);
  const handles = items.length && items[0].getAsFileSystemHandle ? await Promise.all(items.map(it => it.getAsFileSystemHandle().catch(() => null))) : [];
  const dir = handles.find(x => x && x.kind === 'directory');
  if (dir) return openDirectory(dir);
  if (plain.length) openFiles(plain);
});

