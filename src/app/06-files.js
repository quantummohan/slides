/* ================================================================ file access */
async function walkDir(dir, onCount, prefix = '', depth = 0, acc = { map: new Map(), skipped: [] }) {
  for await (const [name, hdl] of dir.entries()) {
    const p = prefix + name;
    if (name.startsWith('.') || C.SKIP_DIRS.has(name)) continue;
    if (hdl.kind === 'directory') { if (depth < LIMITS.maxDepth) await walkDir(hdl, onCount, p + '/', depth + 1, acc); continue; }
    try {
      const f = await hdl.getFile();
      acc.map.set(p, { path: p, isSlide: isSlidePath(p), handle: hdl, file: f, mtime: f.lastModified, size: f.size, type: f.type });
      if (onCount && acc.map.size % 25 === 0) onCount(acc.map.size);
    } catch (e) { acc.skipped.push(p); }
  }
  return acc;
}
async function entryBlob(e) {
  if (e.blob) return e.blob;
  if (e.dataUri) { e.blob = dataUriToBlob(e.dataUri, e.type); return e.blob; }
  if (e.file) {
    if (!e.handle) return e.file;
    try { await e.file.slice(0, 1).arrayBuffer(); return e.file; } catch (err) { ignore(err, 'changed on disk since it was listed: re-read below'); }
  }
  if (e.handle) { e.file = await e.handle.getFile(); return e.file; }
  throw new Error('No data for ' + e.path);
}
async function readText(e) {
  if (!e) throw new Error('File not found');
  if (e.text == null) e.text = await (await entryBlob(e)).text();
  return e.text;
}
async function dirHandleFor(path, create) {
  let d = S.root; const segs = path.split('/'); segs.pop();
  for (const s of segs) d = await d.getDirectoryHandle(s, { create });
  return d;
}
async function writePath(path, data) {
  const d = await dirHandleFor(path, true);
  const fh = await d.getFileHandle(baseName(path), { create: true });
  const w = await fh.createWritable();
  try { await w.write(data); await w.close(); } catch (e) { try { await w.abort(); } catch (x) { ignore(x, 'already closed'); } throw e; }
  return fh;
}
async function removePath(path) { const d = await dirHandleFor(path, false); await d.removeEntry(baseName(path)); }

