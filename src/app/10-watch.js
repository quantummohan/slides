/* ================================================================ watching the folder */
const Watch = (() => {
  let obs = null, poll = 0, scanning = false, again = false;
  const soon = debounce(() => rescan(), 150);
  function start() {
    stop();
    if (!(S.source === 'dir' && S.root && settings.autoReload)) return;
    if ('FileSystemObserver' in window) {
      try {
        const o = new window.FileSystemObserver(() => soon());
        o.observe(S.root, { recursive: true }).then(() => { obs = o; }, () => { poll = setInterval(tick, 1500); });
        return;
      } catch (e) { ignore(e, 'fall back to polling'); }
    }
    poll = setInterval(tick, 1500);
  }
  function stop() { if (obs) { try { obs.disconnect(); } catch (e) { ignore(e, 'already gone'); } obs = null; } clearInterval(poll); poll = 0; soon.cancel(); }
  function tick() { if (!document.hidden) rescan(); }
  async function rescan() {
    if (S.source !== 'dir' || !S.root) return;
    if (scanning) { again = true; return; }
    scanning = true;
    try { do { again = false; const root = S.root; const { map } = await walkDir(root); if (root === S.root) applyScan(map); } while (again); }
    catch (e) { if (e.name === 'NotFoundError') { stop(); toast('The presentation folder is no longer available.', { type: 'error' }); } }
    finally { scanning = false; }
  }
  return { start, stop, rescan };
})();

/* Merge a new file listing into the deck, reloading only the frames whose files changed. */
function applyScan(map) {
  const old = S.entries; let structural = false; const changed = new Set(), added = new Set();
  for (const [p, e] of map) {
    const o = old.get(p);
    if (!o) { structural = true; added.add(p); continue; }
    if (o === e) continue;
    if (o.mtime !== e.mtime || o.size !== e.size) changed.add(p);
    else { if (e.text == null) e.text = o.text; e.info = o.info; if (!e.blob && o.blob) e.blob = o.blob; }
  }
  for (const p of old.keys()) if (!map.has(p)) { structural = true; changed.add(p); }
  if (!structural && !changed.size) return false;
  const curPath = S.slides[S.index];
  S.entries = map;
  if (structural) computeSlides();
  Blobs.invalidate(changed);
  const affects = r => Array.from(r.deps).some(d => changed.has(d)) || Array.from(r.missing).some(m => added.has(m));
  Player.onScan(curPath, affects);
  Overview.onScan(structural, affects);
  Editor.onScan(changed, affects);
  return true;
}
function memPut(path, text, o = {}) {
  const m = new Map(S.entries);
  m.set(path, { path, isSlide: isSlidePath(path), blob: new Blob([text], { type: 'text/html' }), text, type: 'text/html', size: text.length, mtime: Date.now() + Math.random() });
  applyScan(m); if (!o.quiet) markDirty(); else if (S.source === 'memory') setDirty(true);
}

