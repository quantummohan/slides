/* ================================================================ text prompt (used for link URLs) */
const promptDlg = scrimDialog('dlg-prompt');
function promptDialog({ title, label, value = '', ok = 'OK', validate }) {
  return new Promise(resolve => {
    let done = false;
    const finish = v => { if (done) return; done = true; resolve(v); };
    const inp = $('#pr-in'), err = $('#pr-err');
    $('#pr-title').textContent = title; $('#pr-label').textContent = label || title; $('#pr-ok').textContent = ok;
    inp.value = value; err.textContent = ''; inp.setAttribute('aria-invalid', 'false');
    $('#pr-form').onsubmit = e => {
      e.preventDefault();
      const v = inp.value.trim(), msg = validate ? validate(v) : '';
      if (msg) { err.textContent = msg; inp.setAttribute('aria-invalid', 'true'); inp.focus(); return; }
      finish(v); promptDlg.close();
    };
    $('#pr-cancel').onclick = () => { finish(null); promptDlg.close(); };
    promptDlg.open({ onClose: () => finish(null), focus: () => { inp.focus(); inp.select(); } });
  });
}
const validLink = v => (!v ? 'Enter a link.' : /^(https?:\/\/[^\s]+|mailto:[^\s@]+@[^\s@]+|#[\w-]*|[\w./%-][^\s]*)$/i.test(v) && !/^javascript:/i.test(v) ? '' : 'Use a web address (https://…), mailto:, #anchor or a file path.');

/* ================================================================ asset picker */
const Assets = (() => {
  const dlg = scrimDialog('dlg-assets', { onClose: () => { cb = null; } });
  const grid = $('#as-grid'), q = $('#as-q'), urlIn = $('#as-url'), urlErr = $('#as-url-err');
  let cb = null, fromDir = '';
  const isImage = p => /^(png|jpe?g|gif|webp|avif|svg|ico|bmp)$/.test(C.extOf(p));
  /* onPick receives a path relative to `from` (the edited file's folder), a URL, or a data: URI */
  function open({ from = '', onPick } = {}) {
    cb = onPick; fromDir = from;
    const list = Array.from(S.entries.values()).filter(e => !e.isSlide).sort((a, b) => C.natCmp(a.path, b.path));
    $('#as-info').textContent = list.length ? plural(list.length, 'file') + ' · paths are inserted relative to ' + (from || 'the presentation root') : 'No media in this presentation yet. Upload a picture or paste a URL.';
    q.value = ''; urlIn.value = ''; urlErr.textContent = '';
    grid.replaceChildren(...list.map(e => h('button', { type: 'button', class: 'as', role: 'listitem', 'data-p': e.path, title: e.path },
      h('div', { class: 'pic', text: isImage(e.path) && !e.external ? '' : (C.extOf(e.path) || 'file') }), h('span', { text: e.path }))));
    dlg.open({ focus: () => q.focus() });
    $$('.as', grid).forEach(async b => {
      const p = b.dataset.p; if (!isImage(p)) return;
      const u = await Blobs.urlFor(p).catch(() => null);
      if (!u || !dlg.isOpen) return;
      b.querySelector('.pic').append(h('img', { src: u, alt: '', loading: 'lazy' }));
    });
  }
  function choose(v) { const f = cb; dlg.close(); if (f) f(v); }
  q.addEventListener('input', () => { const t = q.value.toLowerCase(); $$('.as', grid).forEach(b => { b.hidden = !b.dataset.p.toLowerCase().includes(t); }); });
  grid.addEventListener('click', e => { const b = e.target.closest('.as'); if (b) choose(C.relPath(fromDir, b.dataset.p)); });
  $('#as-urlform').addEventListener('submit', e => {
    e.preventDefault();
    const v = urlIn.value.trim();
    if (!/^https?:\/\/[^\s]+\.[^\s]+/i.test(v)) { urlErr.textContent = 'Enter a full web address starting with https://'; urlIn.setAttribute('aria-invalid', 'true'); return; }
    urlIn.setAttribute('aria-invalid', 'false'); choose(v);
  });
  $('#as-upload').onclick = () => $('#in-img').click();
  $('#in-img').addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    if (!/^image\//.test(f.type)) { toast(f.name + ' is not an image.', { type: 'error' }); return; }
    if (f.size > 50 * 1048576) { toast(f.name + ' is larger than 50 MB.', { type: 'error' }); return; }
    const v = await store(f); if (v) choose(v);
  });
  /* uploads go into assets/ in the deck (folder or in-memory); with no deck open they are embedded */
  async function store(file) {
    if (S.view === 'deck' && writable()) {
      const clean = file.name.replace(/[^\w.\-]+/g, '-').replace(/^[-.]+/, '') || 'image.png', ext = C.extOf(clean), st = clean.slice(0, clean.length - (ext ? ext.length + 1 : 0));
      let p = 'assets/' + clean, n = 1; while (S.entries.has(p)) p = 'assets/' + st + '-' + (++n) + (ext ? '.' + ext : '');
      try {
        if (S.source === 'memory') memPutFile(p, file); else { await writePath(p, file); await Watch.rescan(); }
        toast('Added ' + p); return C.relPath(fromDir, p);
      } catch (err) { toast('Could not store ' + p + ' (' + errMsg(err) + '). It was embedded in the slide instead.', { type: 'error' }); }
    }
    if (file.size > 3e6) toast('Large image embedded in the slide. Open a presentation to store it as a file instead.');
    return blobToDataURL(file);
  }
  return { open, get isOpen() { return dlg.isOpen; } };
})();
function memPutFile(path, file) {
  const m = new Map(S.entries);
  m.set(path, { path, isSlide: false, blob: file, type: file.type, size: file.size, mtime: Date.now() + Math.random() });
  applyScan(m); markDirty();
}

