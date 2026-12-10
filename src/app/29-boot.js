/* ================================================================ boot: the browser-support note, the automation surface
   (window.SlidesApp), then open the embedded deck or show home. Ends the app IIFE opened in 00-intro.js. */
addEventListener('resize', debounce(() => { if (laser.on) sizeLaser(); }, 100));
if (!window.showDirectoryPicker) {
  const note = $('#home-note');
  note.textContent = 'This browser can’t save back into folders, so changes stay in this tab. Use ⋯ → Download as one file to keep them.';
  note.hidden = false;
}
renderToolbarInfo();

/* Small automation surface, used by the tests and handy from the console. */
window.SlidesApp = Object.freeze({
  openFiles: files => openFiles(Array.from(files)),
  openFolderFiles: files => openFileList(Array.from(files), true), /* Files carrying webkitRelativePath, as from a folder <input> */
  goTo: i => Player.goTo(i), next: () => Player.go(1), prev: () => Player.go(-1), skip: dir => Player.skip(dir),
  buildCombined: (o = {}) => buildCombined(null, o),
  buildStandalone: () => buildStandalone(null),
  /* recent decks; add() takes real FileSystemHandles (tests use the origin-private file system) */
  recent: Object.freeze({ add: (kind, handles) => Recent.add(kind, handles), show: () => Recent.show(),
    get ready() { return Recent.ready; }, get ok() { return Recent.ok; }, get list() { return Recent.list.map(e => ({ kind: e.kind, label: e.label, time: e.time })); } }),
  get editor() { return { open: Editor.isOpen, mode: Editor.mode, dirty: Editor.dirty, selection: Editor.selection, frame: Editor.frame && Editor.frame.el, upToDate: Editor.upToDate }; },
  get mounted() { return Player.mounted; },
  get state() { return { view: S.view, source: S.source, name: S.name, slides: S.slides.slice(), index: S.index, dirty: S.dirty, step: Player.cur ? Player.cur.step : 0, total: Player.cur ? Player.cur.total : 0, ready: !!(Player.cur && Player.cur.ready), layers: layers.map(l => l.name) }; }
});

const boot = C.parseDeckData($('#deck-data').textContent);
if (boot.ok) {
  let name = 'combined.html';
  try { name = decodeURIComponent(location.pathname.split('/').pop()) || name; } catch (e) { ignore(e, 'keep the default'); }
  openCombined(boot.data, { player: true, name });
  /* first time this exported deck is opened in this browser: a short tour */
  if (!Tour.deckSeen(boot.data.title)) setTimeout(() => { if (S.view === 'deck' && !layers.length && !busyDepth) Tour.showDeck(boot.data.title); }, 700);
  if (boot.warnings.length) console.warn('[slides] ' + boot.warnings.join('; '));
} else {
  $('#home').hidden = false;
  if (!boot.none) toast('This file holds a presentation that couldn’t be opened: ' + boot.error, { type: 'error', action: 'Open other files', onAction: pickFiles });
}
Recent.init(); /* recent decks show up in the home Open menu */
/* first visit: a short welcome tour over the plain home screen */
if (boot.none && !Tour.seen) requestAnimationFrame(() => { if (S.view === 'home' && !layers.length && !busyDepth) Tour.show(); });
})();
