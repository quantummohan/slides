/* ================================================================ home cards: quick actions and live settings.
   Cards open sideways on hover / focus-within (CSS); this only wires the controls inside them. */
/* ================================================================ home background: an interactive dot matrix */
const HomeDots = (() => {
  const cv = $('#home-dots'), g = cv.getContext('2d'), home = $('#home'), G = 22, R = 150, PUSH = 26;
  const probe = h('i', { hidden: '' }); home.append(probe);
  const resolve = v => { probe.style.color = 'var(' + v + ')'; return getComputedStyle(probe).color; };
  let w, hgt, cols, rows, disp, fg, acc, mx = -1e4, my = -1e4, raf = 0, frames = 0;
  const t0 = performance.now();
  function size() {
    const dpr = Math.min(devicePixelRatio || 1, 2); w = innerWidth; hgt = innerHeight;
    cv.width = w * dpr; cv.height = hgt * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    cols = Math.ceil(w / G) + 2; rows = Math.ceil(hgt / G) + 2; disp = new Float32Array(cols * rows * 2);
  }
  function frame(now) {
    if (home.hidden) { raf = 0; return; }
    raf = requestAnimationFrame(frame);
    if (frames++ % 30 === 0) { fg = resolve('--on-surface'); acc = resolve('--primary'); }  /* follow theme and accent changes */
    const t = reducedMotion() ? 0 : (now - t0) / 1000, travel = t * G / 4, n = Math.floor(travel / G), off = travel % G;
    const band = -0.3 * w + ((t % 9) / 9) * (w * 1.6 + hgt * .5);          /* the sweeping lit band */
    g.clearRect(0, 0, w, hgt);
    const lit = [];
    g.globalAlpha = .24; g.fillStyle = fg; g.beginPath();
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const k = (((j - n) % rows + rows) % rows * cols + ((i - n) % cols + cols) % cols) * 2; /* a dot keeps its slot while the grid scrolls */
      const bx = (i - 1) * G + off, by = (j - 1) * G + off, dx = bx - mx, dy = by - my, d = Math.hypot(dx, dy) || 1;
      const near = d < R ? 1 - d / R : 0, f = near * near * PUSH;
      disp[k] += (dx / d * f - disp[k]) * .14; disp[k + 1] += (dy / d * f - disp[k + 1]) * .14;  /* ease toward the pushed spot, and back */
      const x = bx + disp[k], y = by + disp[k + 1];
      const glow = Math.max(near, reducedMotion() ? 0 : Math.max(0, 1 - Math.abs(bx + by * .47 - band) / 160) * .8);
      const r = 1.4 + glow * 1.8;
      g.moveTo(x + r, y); g.arc(x, y, r, 0, 6.2832);
      if (glow > .03) lit.push(x, y, r, glow);
    }
    g.fill(); g.fillStyle = acc;
    for (let q = 0; q < lit.length; q += 4) { g.globalAlpha = lit[q + 3] * .9; g.beginPath(); g.arc(lit[q], lit[q + 1], lit[q + 2], 0, 6.2832); g.fill(); }
    g.globalAlpha = 1;
  }
  const start = () => { if (!home.hidden && !raf) raf = requestAnimationFrame(frame); };
  addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; }, { passive: true });
  document.addEventListener('pointerleave', () => { mx = my = -1e4; });
  addEventListener('resize', size);
  new MutationObserver(start).observe(home, { attributes: true, attributeFilter: ['hidden'] });
  size(); start();
})();

const HomeCards = (() => {
  const pop = el => { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); };   /* restart the spring pop */
  const go = { folder: pickFolder, files: pickFiles, recent: () => Recent.show(),
    blank: () => Editor.open({ isNew: true, text: '' }), starter: () => Editor.open({ isNew: true, text: STARTER }) };
  $$('.hc-act').forEach(b => b.addEventListener('click', () => go[b.dataset.go]()));
  /* editor start mode */
  $('#home-edmode').addEventListener('change', e => { settings.edMode = e.target.value; saveSettings(); pop(e.target.closest('label')); });
  /* theme: Theme.apply keeps these radios in step with Settings */
  $('#home-theme').addEventListener('change', e => { Theme.set(e.target.value); pop(e.target.closest('label')); });
  $('#home-accent').addEventListener('change', e => pop(e.target.closest('label')));
  /* pull the current values in whenever a card is about to open (Settings may have changed them) */
  function sync() {
    $$('#home-edmode input').forEach(r => { r.checked = r.value === settings.edMode; });
    const n = Recent.list.length, badge = $('#home-recent-n');
    badge.textContent = n; badge.hidden = !n; badge.closest('button').disabled = !n;
    Theme.apply(); Accent.apply();
  }
  $$('.hcard').forEach(c => { c.addEventListener('pointerenter', sync); c.addEventListener('focusin', sync); });
  sync();
  return { sync };
})();

addEventListener('resize', debounce(() => { if (laser.on) sizeLaser(); }, 100));
if (!window.showDirectoryPicker) {
  const note = $('#home-note');
  note.textContent = 'This browser cannot save into folders, so opened presentations stay in this tab. Use Export to keep your changes.';
  note.hidden = false;
}
renderToolbarInfo();

/* Small automation surface, used by the tests and handy from the console. */
window.SlidesApp = Object.freeze({
  openFiles: files => openFiles(Array.from(files)),
  openFolderFiles: files => openFileList(Array.from(files), true), /* Files carrying webkitRelativePath, as from a folder <input> */
  goTo: i => Player.goTo(i), next: () => Player.go(1), prev: () => Player.go(-1), skip: dir => Player.skip(dir),
  buildCombined: (o = {}) => buildCombined(null, o),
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
  if (!boot.none) toast('This file holds a presentation that could not be opened: ' + boot.error, { type: 'error' });
}
Recent.init(); /* recent decks show up in the home Open menu */
/* first visit: a short welcome tour over the plain home screen */
if (boot.none && !Tour.seen) requestAnimationFrame(() => { if (S.view === 'home' && !layers.length && !busyDepth) Tour.show(); });
})();
