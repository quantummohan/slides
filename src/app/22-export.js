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

