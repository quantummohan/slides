/* ================================================================ home: one scrolling page (sticky bar, start actions, guide,
   features, shortcuts, appearance). This file wires its buttons and scroll effects; the layout is in css/05-home.css. */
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
    if (home.hidden || home.classList.contains('far')) { raf = 0; return; }   /* hidden, or scrolled past the first screen */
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
  new MutationObserver(start).observe(home, { attributes: true, attributeFilter: ['hidden', 'class'] });
  size(); start();
})();

const HomeCards = (() => {
  const pop = el => { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); };   /* restart the spring pop */
  const go = { folder: pickFolder, help: () => toggleHelp(),
    recent: () => { if (Recent.list.length) Recent.show(); else toast('No recent presentations yet'); },
    blank: () => Editor.open({ isNew: true, text: '' }), starter: () => Editor.open({ isNew: true, text: STARTER }) };
  $$('#home [data-go]').forEach(b => b.addEventListener('click', () => go[b.dataset.go]()));
  /* editor start mode */
  $('#home-edmode').addEventListener('change', e => { settings.edMode = e.target.value; saveSettings(); pop(e.target.closest('label')); });
  /* theme: Theme.apply keeps these radios in step with Settings */
  $('#home-theme').addEventListener('change', e => { Theme.set(e.target.value); pop(e.target.closest('label')); });
  $('#home-accent').addEventListener('change', e => pop(e.target.closest('label')));
  /* pull the current values in (Settings, or a deck that was open, may have changed them) */
  const home = $('#home');
  function sync() {
    $$('#home-edmode input').forEach(r => { r.checked = r.value === settings.edMode; });
    const n = Recent.list.length, badge = $('#home-recent-n');
    badge.textContent = n; badge.hidden = !n;
    Theme.apply(); Accent.apply();
  }
  new MutationObserver(() => { if (!home.hidden) sync(); }).observe(home, { attributes: true, attributeFilter: ['hidden'] });
  ['pointerover', 'focusin'].forEach(t => home.addEventListener(t, debounce(sync, 300), { passive: true }));
  sync();
  return { sync };
})();

/* home scrolling: section links scroll smoothly, the bar frosts over, the dots stop once out of sight,
   the link of the section in view is marked, and each section rises in the first time it is seen */
const HomeScroll = (() => {
  const home = $('#home'), secs = $$('#home .hsec'), links = $$('.home-nav a');
  $$('#home [data-jump]').forEach(a => a.addEventListener('click', e => {
    const to = document.querySelector(a.getAttribute('href')); if (!to) return;
    e.preventDefault(); to.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
  }));
  function onScroll() {
    if (home.hidden) return;   /* nothing has a position yet; runs again when home is shown */
    const y = home.scrollTop;
    home.classList.toggle('scrolled', y > 8);
    home.classList.toggle('far', y > innerHeight * .8);
    let cur = null;
    for (const s of secs) if (s.getBoundingClientRect().top < innerHeight * .4) cur = s.id;
    if (y + home.clientHeight >= home.scrollHeight - 4 && secs.length) cur = secs[secs.length - 1].id;   /* at the bottom: the last section */
    links.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + cur));
  }
  home.addEventListener('scroll', onScroll, { passive: true });
  new MutationObserver(onScroll).observe(home, { attributes: true, attributeFilter: ['hidden'] });
  if (window.IntersectionObserver) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }),
      { root: home, threshold: .12 });
    secs.forEach(s => { s.classList.add('reveal'); io.observe(s); });
  }
  onScroll();
  return { onScroll };
})();

addEventListener('resize', debounce(() => { if (laser.on) sizeLaser(); }, 100));
if (!window.showDirectoryPicker) {
  const note = $('#home-note');
  note.textContent = 'This browser cannot save into folders, so opened presentations stay in this tab. Use ⋯ → Download as one file to keep your changes.';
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
  if (!boot.none) toast('This file holds a presentation that couldn’t be opened: ' + boot.error, { type: 'error' });
}
Recent.init(); /* recent decks show up in the home Open menu */
/* first visit: a short welcome tour over the plain home screen */
if (boot.none && !Tour.seen) requestAnimationFrame(() => { if (S.view === 'home' && !layers.length && !busyDepth) Tour.show(); });
})();
