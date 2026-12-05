/* ================================================================ order + metadata (.slides.json) */
function computeSlides() {
  const all = Array.from(S.entries.values()).filter(e => e.isSlide).map(e => e.path);
  setSlides(C.orderSlides(all, S.meta.order));
}
async function loadMeta(rootHandle) {
  const paths = Array.from(S.entries.values()).filter(e => e.isSlide).map(e => e.path).sort();
  S.metaKey = 'slides.v3.meta:' + S.name + ':' + C.hashStr(paths.join('|'));
  let raw = null, from = '';
  if (rootHandle) {
    try { const fh = await rootHandle.getFileHandle('.slides.json'); raw = JSON.parse(await (await fh.getFile()).text()); from = '.slides.json'; }
    catch (e) { if (e.name === 'SyntaxError') toast('.slides.json is not valid JSON, so it was ignored. It is rewritten on the next change.', { type: 'error' }); raw = null; }
  }
  if (raw == null) { raw = store.get(S.metaKey); from = 'saved settings'; }
  const { meta, problems } = C.sanitizeMeta(raw);
  S.meta = meta;
  if (problems.length) toast('Ignored parts of ' + from + ': ' + problems.join('; '), { type: 'error' });
}
const writeMetaSoon = debounce(async () => {
  const data = { version: C.FORMAT_VERSION.meta, order: S.meta.order, notes: S.meta.notes, footer: S.meta.footer };
  if (S.source === 'dir' && S.root) {
    try { await writePath('.slides.json', JSON.stringify(data, null, 2) + '\n'); return; }
    catch (e) { toast('Couldn’t write .slides.json (' + errMsg(e) + '). Order and notes are kept in this browser instead.', { type: 'error' }); }
  }
  if (S.metaKey) store.set(S.metaKey, data);
}, 300);
function saveMeta() { if (S.source === 'memory') markDirty(); writeMetaSoon(); }
function markDirty() { if (S.source !== 'memory' || S.dirty) return; setDirty(true); }
function updateTitle() { renderSavePill(); document.title = (S.dirty ? '• ' : '') + (S.view === 'deck' ? (S.name || 'Presentation') + ' · Slides' : 'Slides'); }
/* Closing or reloading the tab: browsers only allow their own "Leave site?" prompt here, so ask whenever anything is unsaved
   or still being written, and push out pending order / notes writes straight away. */
const unsavedWork = () => S.dirty || Editor.dirty || busyDepth > 0 || writeMetaSoon.pending;
addEventListener('beforeunload', e => {
  const ask = unsavedWork();
  if (writeMetaSoon.pending) writeMetaSoon.flush();
  if (!ask) return undefined;
  /* all three signals: preventDefault (current browsers), a non-empty returnValue and a returned string (Safari, older Chromium,
     embedded browsers). Browsers show their own wording; this text is never displayed. */
  const msg = 'You have unsaved changes.';
  e.preventDefault(); e.returnValue = msg; return msg;
});
addEventListener('pagehide', () => { if (writeMetaSoon.pending) writeMetaSoon.flush(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && writeMetaSoon.pending) writeMetaSoon.flush(); });

