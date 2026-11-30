/* ================================================================ asset URLs: one blob: URL per deck file, shared by every frame */
/* CSS files are rewritten so their own url()/@import references point at blob URLs too. A changed file gets a
   new URL; the old one (and any stylesheet that embeds it) is revoked once the frames using it are rebuilt. */
const Blobs = (() => {
  const recs = new Map(), pending = new Map(); /* path -> { url, deps:Set<path> } */
  async function urlFor(path, chain = []) {
    const e = S.entries.get(path);
    if (!e || e.isSlide || chain.includes(path)) return null;
    if (e.external) return path; /* kept beside an exported deck: resolves against the page itself */
    const r = recs.get(path); if (r) return r.url;
    if (pending.has(path)) return pending.get(path);
    const p = (async () => {
      const deps = new Set([path]);
      let blob;
      if (C.extOf(path) === 'css') {
        const out = await rewrite(await readText(e), dirOf(path), true, chain.concat(path), deps, new Set());
        blob = new Blob([out], { type: 'text/css' });
      } else blob = await entryBlob(e);
      if (S.entries.get(path) !== e) return null; /* the file changed while it was being read */
      const url = URL.createObjectURL(blob.type ? blob : new Blob([blob], { type: C.mimeOf(path, e.type) }));
      recs.set(path, { url, deps });
      return url;
    })();
    pending.set(path, p);
    try { return await p; } finally { pending.delete(path); }
  }
  /* rewrite deck-relative references in HTML or CSS text to blob URLs; collects deps and missing paths */
  async function rewrite(text, baseDir, isCss, chain, deps, missing) {
    const raws = new Set(); C.replaceRefs(text, isCss, r => { raws.add(r); return null; });
    const rep = new Map();
    for (const raw of raws) {
      const c = C.parseRef(raw); if (!c) continue;
      const abs = C.normPath(baseDir, c.path); if (!abs) continue;
      const e = S.entries.get(abs);
      if (!e) { missing.add(abs); continue; }
      if (e.isSlide) continue;
      try {
        const u = await urlFor(abs, chain);
        if (!u) continue;
        deps.add(abs); const sub = recs.get(abs); if (sub) sub.deps.forEach(d => deps.add(d));
        rep.set(raw, u + c.hash);
      } catch (err) { missing.add(abs); }
    }
    return rep.size ? C.replaceRefs(text, isCss, r => (rep.has(r) ? rep.get(r) : null)) : text;
  }
  function invalidate(changed) {
    if (!changed.size) return;
    for (const [p, r] of Array.from(recs)) if (Array.from(r.deps).some(d => changed.has(d))) { URL.revokeObjectURL(r.url); recs.delete(p); }
  }
  function clear() { for (const r of recs.values()) URL.revokeObjectURL(r.url); recs.clear(); pending.clear(); }
  return { urlFor, rewrite, invalidate, clear, urls: () => { const o = {}; for (const [p, r] of recs) o[p] = r.url; return o; } };
})();
const missingWarned = new Set();
async function buildSlide(html, path) {
  const deps = new Set([path]), missing = new Set();
  const out = await Blobs.rewrite(html, dirOf(path), false, [], deps, missing);
  if (missing.size && !missingWarned.has(path)) {
    missingWarned.add(path);
    console.warn('[slides] ' + path + ' references files that are not in the presentation: ' + Array.from(missing).join(', '));
  }
  return { html: out, deps, missing };
}

