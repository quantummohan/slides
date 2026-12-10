/* ================================================================ export: one self-contained combined.html */
async function buildCombined(onProgress, o = {}) {
  const assets = {}, seen = new Set(), sum = { slides: 0, embedded: 0, bytes: 0, external: [], missing: new Set() };
  async function visit(text, baseDir, isCss) {
    const raws = new Set(); C.replaceRefs(text, isCss, r => { raws.add(r); return null; });
    if (!isCss) { const re = /["'`]([^"'`\s<>(){}]{1,300})["'`]/g; let m; while ((m = re.exec(text))) raws.add(m[1]); } /* fetch('data.json') and friends */
    for (const raw of raws) {
      const c = C.parseRef(raw); if (!c) continue;
      const abs = C.normPath(baseDir, c.path); if (!abs || seen.has(abs)) continue;
      const e = S.entries.get(abs); if (!e || e.isSlide) continue;
      seen.add(abs); await addAsset(abs, e);
    }
  }
  async function addAsset(p, e) {
    const type = C.mimeOf(p, e.type);
    if (e.external) { assets[p] = { type, external: true, size: e.size || 0 }; sum.external.push([p, e.size || 0]); return; }
    let b; try { b = await entryBlob(e); } catch (err) { sum.missing.add(p); return; }
    if (b.size > LIMITS.exportEmbedMax) { assets[p] = { type, external: true, size: b.size }; sum.external.push([p, b.size]); return; }
    assets[p] = { type, data: await blobToDataURL(new Blob([b], { type })) };
    sum.embedded++; sum.bytes += b.size;
    if (C.extOf(p) === 'css') await visit(await b.text(), dirOf(p), true);
  }
  const slides = [], list = o.skipHidden ? S.slides.filter(p => !C.isHiddenPath(p)) : S.slides, keep = new Set(list);
  for (const p of list) {
    const html = await readText(S.entries.get(p));
    slides.push({ path: p, html }); await visit(html, dirOf(p), false);
    if (onProgress) onProgress(slides.length, list.length);
  }
  sum.slides = slides.length; sum.leftOut = S.slides.length - list.length;
  const notes = {}; for (const [k, v] of Object.entries(S.meta.notes)) if (v && keep.has(k)) notes[k] = v;
  const order = S.meta.order ? S.meta.order.filter(p => keep.has(p)) : null;
  const data = { format: C.DECK_FORMAT, version: C.FORMAT_VERSION.deck, title: S.name || 'Slides', exported: new Date().toISOString(), slides, order, notes, footer: S.meta.footer || '', assets };
  const doc = PRISTINE.cloneNode(true);
  doc.querySelector('#deck-data').textContent = C.safeJSON(data);
  doc.querySelector('title').textContent = data.title;
  return { html: '<!doctype html>\n' + doc.outerHTML + '\n', sum };
}
const exportProgress = (i, n) => busyText('Building the presentation… ' + i + ' / ' + n + ' slides');
async function exportDeck() {
  if (S.view !== 'deck' || !S.slides.length) { toast('Add a slide before downloading.'); return; }
  const nHidden = S.slides.filter(C.isHiddenPath).length;
  let skipHidden = false;
  if (nHidden) {
    const r = await confirmDialog({ title: 'Include hidden slides?', ok: 'Leave them out', alt: 'Include them',
      body: plural(nHidden, 'slide') + (nHidden === 1 ? ' is' : ' are') + ' hidden. Included, they stay hidden but anyone can open them from All slides. Left out, they are not in the file at all.' });
    if (!r) return;
    skipHidden = r === true;
    if (skipHidden && nHidden === S.slides.length) { toast('Every slide is hidden, so there’s nothing to download. Show a slide in All slides first.'); return; }
  }
  busy('Building the presentation…');
  try {
    const { html, sum } = await buildCombined(exportProgress, { skipHidden });
    download('combined.html', html, 'text/html');
    if (S.source === 'memory' && !skipHidden) { setDirty(false); } /* an export without hidden slides is not the whole deck */
    showSummary(sum, 'Downloaded combined.html.');
  } catch (e) { toast('Couldn’t make the file. Try again. (' + errMsg(e) + ')', { type: 'error' }); }
  finally { busy(false); }
}
/* ================================================================ export: slides only (no presenter, no editor) */
/* Same packing as combined.html, but the page is a tiny player (C.standaloneHTML). Every asset is stored once
   and referenced as a "slides-asset:N" token; hidden slides are always left out, since nothing could reach them. */
async function buildStandalone(onProgress) {
  const sum = { slides: 0, embedded: 0, bytes: 0, external: [], missing: new Set() }, assets = [], tok = new Map();
  async function token(p, chain) {
    if (tok.has(p)) return tok.get(p);
    const e = S.entries.get(p); if (!e || e.isSlide || chain.includes(p)) return null;
    const type = C.mimeOf(p, e.type);
    let a;
    if (e.external) { a = { external: p }; sum.external.push([p, e.size || 0]); }
    else {
      let b; try { b = await entryBlob(e); } catch (err) { ignore(err, 'unreadable asset'); sum.missing.add(p); return null; }
      if (b.size > LIMITS.exportEmbedMax) { a = { external: p }; sum.external.push([p, b.size]); }
      else {
        a = C.extOf(p) === 'css' ? { type: 'text/css', text: await rewrite(await b.text(), dirOf(p), true, chain.concat(p)) }
          : { type, data: await blobToDataURL(new Blob([b], { type })) };
        sum.embedded++; sum.bytes += b.size;
      }
    }
    const t = 'slides-asset:' + assets.length; assets.push(a); tok.set(p, t);
    return t;
  }
  async function rewrite(text, baseDir, isCss, chain, urls) {
    const raws = new Set(); C.replaceRefs(text, isCss, r => { raws.add(r); return null; });
    const rep = new Map();
    for (const raw of raws) {
      const c = C.parseRef(raw); if (!c) continue;
      const abs = C.normPath(baseDir, c.path); if (!abs) continue;
      const t = await token(abs, chain); if (t) rep.set(raw, t + c.hash);
    }
    if (urls) { /* fetch('data.json') and friends: handed to the deck shim as its urls map */
      const re = /["'`]([^"'`\s<>(){}]{1,300})["'`]/g; let m;
      while ((m = re.exec(text))) {
        const c = C.parseRef(m[1]), abs = c && C.normPath(baseDir, c.path);
        if (abs && !urls[abs]) { const t = await token(abs, chain); if (t) urls[abs] = t; }
      }
    }
    return rep.size ? C.replaceRefs(text, isCss, r => (rep.has(r) ? rep.get(r) : null)) : text;
  }
  const list = S.slides.filter(p => !C.isHiddenPath(p)), slides = [];
  for (const p of list) {
    const src = await readText(S.entries.get(p)), urls = {};
    const html = await rewrite(src.trim() ? src : '<!doctype html><html><head></head><body></body></html>', dirOf(p), false, [], urls);
    slides.push({ path: p, html: C.injectShim(html, { mode: 'present', active: false, step: 0, dir: dirOf(p), urls, debug: false }) });
    if (onProgress) onProgress(slides.length, list.length);
  }
  sum.slides = slides.length; sum.leftOut = S.slides.length - list.length;
  return { html: C.standaloneHTML({ title: S.name || 'Presentation', slides, assets }), sum };
}
async function exportSlidesOnly() {
  if (S.view !== 'deck' || !S.slides.length) { toast('Add a slide before downloading.'); return; }
  if (S.slides.every(C.isHiddenPath)) { toast('Every slide is hidden, so there’s nothing to download. Show a slide in All slides first.'); return; }
  busy('Building the slides…');
  try {
    const { html, sum } = await buildStandalone(exportProgress);
    const name = (S.name || 'presentation').replace(/[\\/:*?"<>|]+/g, '-').trim().slice(0, 80) || 'presentation';
    download(name + '.html', html, 'text/html');
    showSummary(sum, 'Downloaded ' + name + '.html (slides only, no viewer).',
      'Open it in a browser. → or Space for next, ← for back, F for full screen.');
  } catch (e) { toast('Couldn’t make the file. Try again. (' + errMsg(e) + ')', { type: 'error' }); }
  finally { busy(false); }
}
/* In-memory decks: write back to the opened combined.html when the browser allows it, otherwise download. */
async function saveCombined(showSum) {
  if (S.view !== 'deck' || !S.slides.length) { toast('Add a slide before saving.'); return false; }
  let hd = S.combined && S.combined.handle;
  const name = (S.combined && S.combined.name) || 'combined.html';
  if (!hd && window.showSaveFilePicker) {
    try { hd = await window.showSaveFilePicker({ suggestedName: name, types: [{ description: 'HTML presentation', accept: { 'text/html': ['.html', '.htm'] } }] }); }
    catch (e) { if (e.name === 'AbortError') return false; hd = null; }
  }
  busy('Saving…');
  try {
    const built = await buildCombined(exportProgress);
    if (hd) {
      try {
        if (hd.requestPermission && (await hd.requestPermission({ mode: 'readwrite' })) !== 'granted') throw new Error('permission denied');
        const w = await hd.createWritable(); await w.write(built.html); await w.close();
        S.combined = { handle: hd, name: hd.name }; setDirty(false);
        if (showSum) showSummary(built.sum, 'Saved ' + hd.name + '.'); else toast('Saved ' + hd.name);
        return true;
      } catch (e) { toast('Couldn’t save in place (' + errMsg(e) + '), so it was downloaded instead.', { type: 'error' }); }
    }
    download(name, built.html, 'text/html');
    S.combined = { handle: null, name }; setDirty(false);
    if (showSum) showSummary(built.sum, 'Downloaded ' + name + '.'); else toast('Downloaded ' + name);
    return true;
  } catch (e) { toast('Couldn’t save. Try again, or use ⋯ → Download as one file. (' + errMsg(e) + ')', { type: 'error' }); return false; }
  finally { busy(false); }
}

