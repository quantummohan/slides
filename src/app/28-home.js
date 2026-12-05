/* ================================================================ home: one calm screen (bar, start actions, getting-started
   cards). This file wires its buttons and scroll effects; the layout is in css/05-home.css. */
/* "Jump back in": the recent presentations, right on the first screen. One click reopens one; the x takes it off.
   The newest one is the large, highlighted row. Empty (or unsupported browser): a friendly note and a template button. */
const HomeRecent = (() => {
  const box = $('#home-recent'), empty = $('#home-recent-empty'), msg = $('#home-recent-msg');
  function render() {
    const items = Recent.list, now = Date.now();
    box.replaceChildren(...items.map((e, i) => h('li', { class: i ? null : 'hr-top' },
      h('button', { type: 'button', class: 'hr-open', 'data-i': i, title: new Date(e.time).toLocaleString(),
        'aria-label': 'Open ' + (e.kind === 'folder' ? 'folder ' : 'files ') + e.label + ', opened ' + C.relTime(e.time, now),
        html: '<span class="hr-ico">' + icon(e.kind === 'folder' ? 'i-folder' : 'i-file') + '</span>' },
        h('span', { class: 'hr-name', text: e.label }),
        h('time', { datetime: new Date(e.time).toISOString(), text: (i ? '' : 'Last opened ') + C.relTime(e.time, now) })),
      h('button', { type: 'button', class: 'ib hr-x', 'data-i': i, title: 'Take off the list',
        'aria-label': 'Take ' + e.label + ' off the recent list', html: icon('i-close') }))));
    box.hidden = !items.length; empty.hidden = !!items.length;
    if (Recent.ready && !Recent.ok) msg.textContent = 'In Chrome or Edge, the folders you open show up here so you can reopen them in one click.';
  }
  box.addEventListener('click', ev => {
    const b = ev.target.closest('button[data-i]'), i = b ? +b.dataset.i : -1, e = Recent.list[i]; if (!e) return;
    if (!b.classList.contains('hr-x')) { Recent.open(e); return; }
    Recent.forget(e); announce('Took ' + e.label + ' off the list');   /* forget() re-renders through onChange */
    const rows = $$('.hr-open', box), f = rows[Math.min(i, rows.length - 1)];
    (f || $('#home-open')).focus({ preventScroll: true });
  });
  Recent.onChange(render);
  render();
  return { render };
})();

/* "Try a sample": a three-slide example deck built in memory, so a first-time visitor sees something without owning a folder of slides. */
const SAMPLE = (() => {
  const page = (title, body, notes) => ['<!doctype html>', '<html lang="en">', '<head>', '<meta charset="utf-8">', '<title>' + title + '</title>', '<style>',
    '  html, body { margin: 0; height: 100%; }',
    '  body { display: grid; place-items: center; background: #0b0b10; color: #f4f4f7; font: 4.6vh/1.4 system-ui, sans-serif; }',
    '  main { max-width: 80vw; text-align: center; }',
    '  h1 { margin: 0 0 .4em; font-size: 2.2em; letter-spacing: -.02em; }',
    '  ul { margin: 0; padding: 0; list-style: none; text-align: left; display: inline-block; }',
    '  li { margin: .35em 0; }', '  .sub { color: #a3a3b0; font-size: .7em; }',
    '  kbd { font: inherit; font-size: .8em; padding: .05em .45em; border: 1px solid #55556a; border-radius: .3em; background: #1b1b26; }',
    '</style>', '</head>', '<body>', '  <main>', body, '  </main>', '  <aside class="notes">' + notes + '</aside>', '</body>', '</html>', ''].join('\n');
  return [
    ['01-welcome.html', page('Welcome', '    <h1>Welcome to Slides</h1>\n    <p class="sub">Every HTML file is a slide.</p>\n    <p class="sub fragment">Press <kbd>→</kbd> to reveal this line.</p>',
      'Speaker notes live in an aside with class notes. Press N to see them.')],
    ['02-present.html', page('Present', '    <h1>Presenting</h1>\n    <ul>\n      <li><kbd>→</kbd> / <kbd>←</kbd> next and back</li>\n      <li class="fragment"><kbd>Tab</kbd> all slides, drag to reorder</li>\n      <li class="fragment"><kbd>L</kbd> laser · <kbd>B</kbd> black screen · <kbd>T</kbd> timer</li>\n    </ul>',
      'Move the pointer to the bottom of the screen for the toolbar.')],
    ['03-edit.html', page('Edit and share', '    <h1>Edit and share</h1>\n    <ul>\n      <li><kbd>E</kbd> edits this slide, with a live preview</li>\n      <li class="fragment">Design mode: click, drag and type on the slide</li>\n      <li class="fragment">⋯ → Download as one file, to open anywhere</li>\n    </ul>',
      'Edits to a sample stay in this tab until you download the deck.')]
  ];
})();
function openSample() {
  const files = SAMPLE.map(([name, text]) => {
    const f = new File([text], name, { type: 'text/html', lastModified: Date.now() });
    Object.defineProperty(f, 'webkitRelativePath', { value: 'Sample deck/' + name });
    return f;
  });
  return openFileList(files, true);
}

const HomeCards = (() => {
  const go = { folder: pickFolder, sample: openSample,
    blank: () => Editor.open({ isNew: true, text: '' }), starter: () => Editor.open({ isNew: true, text: STARTER }) };
  $$('#home [data-go]').forEach(b => b.addEventListener('click', () => go[b.dataset.go]()));
  /* refresh "2 min ago" and friends when home comes back (a deck may have been open since) */
  const home = $('#home');
  const sync = () => HomeRecent.render();
  new MutationObserver(() => { if (!home.hidden) sync(); }).observe(home, { attributes: true, attributeFilter: ['hidden'] });
  ['pointerover', 'focusin'].forEach(t => home.addEventListener(t, debounce(sync, 300), { passive: true }));
  sync();
  return { sync };
})();

/* home scrolling (small windows): the bar takes a tonal fill */
const HomeScroll = (() => {
  const home = $('#home');
  function onScroll() {
    if (home.hidden) return;   /* nothing has a position yet; runs again when home is shown */
    const y = home.scrollTop;
    home.classList.toggle('scrolled', y > 8);
  }
  home.addEventListener('scroll', onScroll, { passive: true });
  new MutationObserver(onScroll).observe(home, { attributes: true, attributeFilter: ['hidden'] });
  onScroll();
  return { onScroll };
})();
