/* ================================================================ recent decks: the last few folders and file sets opened from disk.
   Their handles live in IndexedDB so they can be reopened after a restart (localStorage cannot hold handles).
   In-memory decks (code input, the basic <input> pickers, browsers without the File System Access API) are never remembered.
   Without IndexedDB or the pickers the feature is simply absent. */
const Recent = (() => {
  let db = null, list = [], chain = Promise.resolve(), ready = null;
  const watchers = []; /* called whenever the list changes (the home page shows it) */
  const dlg = scrimDialog('dlg-recent'), box = $('#rc-list');
  const req = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const kv = mode => db.transaction('kv', mode).objectStore('kv');
  const queue = fn => (chain = chain.then(fn, fn)); /* list updates run one at a time */
  const rows = () => $$('.rc-open', box);
  const init = () => ready || (ready = (async () => {
    try {
      if (!window.indexedDB || !(window.showDirectoryPicker || window.showOpenFilePicker)) return false;
      const o = indexedDB.open('slides.v3', 1);
      o.onupgradeneeded = () => o.result.createObjectStore('kv');
      db = await req(o); db.onversionchange = () => { db.close(); db = null; }; /* never block another tab's upgrade or delete */
      list = C.sanitizeRecent(await req(kv('readonly').get('recent')));
    } catch (e) { db = null; list = []; }
    sync(); return !!db;
  })());
  async function save() {
    try { await req(kv('readwrite').put(list, 'recent')); } catch (e) { ignore(e, 'storage full or blocked: the list still works in this tab'); }
    sync();
  }
  function sync() {
    if (!list.length && dlg.isOpen) dlg.close();
    watchers.forEach(fn => { try { fn(list); } catch (e) { ignore(e, 'a recent-list watcher failed'); } });
  }
  const add = (kind, handles) => (db && handles && handles.length ? queue(async () => {
    const names = Array.from(handles, x => x.name);
    list = await C.recentPut(list, { kind, name: names[0], label: kind === 'folder' ? names[0] : C.recentLabel(names), handles: Array.from(handles), time: Date.now() });
    await save();
  }) : Promise.resolve());
  /* the row goes at once; the write follows in the queue */
  const forget = e => { list = list.filter(x => x !== e); sync(); return db ? queue(save) : Promise.resolve(); };
  function render() {
    const now = Date.now();
    box.replaceChildren(...list.map((e, i) => {
      const when = C.relTime(e.time, now);
      return h('li', null,
        h('button', { type: 'button', class: 'rc-open', 'data-i': i, title: new Date(e.time).toLocaleString(),
          'aria-label': (e.kind === 'folder' ? 'Folder ' : 'Files ') + e.label + ', opened ' + when,
          html: icon(e.kind === 'folder' ? 'i-folder' : 'i-file').replace('<svg ', '<svg class="ico" ') },
          h('span', { text: e.label }), h('time', { datetime: new Date(e.time).toISOString(), text: when })),
        h('button', { type: 'button', class: 'ib rc-x', tabindex: '-1', 'data-i': i, title: 'Take off the list (Delete)', 'aria-label': 'Take ' + e.label + ' off the recent list', html: icon('i-close') }));
    }));
  }
  function show() {
    if (!list.length) return;
    render();
    const a = document.activeElement;
    dlg.open({ onKey, restore: a && a !== document.body ? a : S.view === 'home' ? $('.choice') : null, focus: () => { const b = rows()[0]; if (b) b.focus({ preventScroll: true }); } });
  }
  function drop(i) {
    const e = list[i]; if (!e) return;
    forget(e);
    if (!list.length) { if (S.view === 'home') focusFirst($('.choices')); announce('No recent presentations left'); return; }
    render(); const b = rows()[Math.min(i, list.length - 1)]; if (b) b.focus({ preventScroll: true });
    announce('Took ' + e.label + ' off the list');
  }
  async function open(e) {
    dlg.close();
    try {
      /* a stored handle usually starts a new visit at 'prompt'; this click or Enter is the user gesture requestPermission needs */
      for (const hd of e.handles) {
        if ((await hd.queryPermission({ mode: 'readwrite' })) === 'granted') continue;
        if ((await hd.requestPermission({ mode: 'readwrite' })) !== 'granted') throw new DOMException('permission denied', 'NotAllowedError');
      }
      if (e.kind === 'folder') {
        await e.handles[0].entries().next(); /* NotFoundError when the folder was moved or deleted */
        await openDirectory(e.handles[0]); /* puts it back on top */
      } else {
        const files = await Promise.all(e.handles.map(async hd => { const f = await hd.getFile(); f.__handle = hd; return f; }));
        if (await openFiles(files)) add('files', e.handles);
      }
    } catch (err) {
      const n = err && err.name;
      toast(n === 'NotAllowedError' || n === 'SecurityError' ? 'No permission to open “' + e.label + '”.'
        : n === 'NotFoundError' ? '“' + e.label + '” is no longer there: it was moved, renamed or deleted.'
        : 'Couldn’t open “' + e.label + '”: ' + errMsg(err), { type: 'error', action: 'Take off the list', onAction: () => forget(e) });
    }
  }
  function onKey(e) {
    const bs = rows(), li = document.activeElement && document.activeElement.closest('#rc-list li'), i = li ? $$('li', box).indexOf(li) : -1;
    const to = { ArrowDown: i + 1, ArrowUp: i < 0 ? bs.length - 1 : i - 1, Home: 0, End: bs.length - 1 }[e.key];
    if (to != null && bs.length) { e.preventDefault(); bs[(to + bs.length) % bs.length].focus({ preventScroll: true }); return true; }
    if (i < 0) return false;
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); drop(i); return true; }
    if (e.key === 'Enter') { e.preventDefault(); if (document.activeElement.classList.contains('rc-x')) drop(i); else open(list[i]); return true; }
    return false;
  }
  box.addEventListener('click', ev => {
    const b = ev.target.closest('button[data-i]'), i = b ? +b.dataset.i : -1; if (!list[i]) return;
    if (b.classList.contains('rc-x')) drop(i); else open(list[i]);
  });
  return { init, add, show, open, forget, onChange: fn => { watchers.push(fn); }, get ready() { return ready; }, get ok() { return !!db; }, get list() { return list; } };
})();

