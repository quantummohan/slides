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

const HomeCards = (() => {
  const go = { folder: pickFolder,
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
