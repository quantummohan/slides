/* ================================================================ popup menus: one implementation for the toolbar ⋯ and the editor's next-slide ▾.
   items() returns [{ id, label, icon?, key?, checked?, radio?, disabled?, stay?, run }] or '-' for a separator. */
function makeMenu({ name, btn, box, items, place }) {
  let list = [];
  const buttons = () => $$('button:not(:disabled)', box);
  function render() {
    list = items();
    box.replaceChildren(...list.map(it => (it === '-' ? h('hr', { role: 'separator' })
      : h('button', { type: 'button', tabindex: '-1', 'data-id': it.id, disabled: !!it.disabled,
        role: it.radio ? 'menuitemradio' : it.checked == null ? 'menuitem' : 'menuitemcheckbox', 'aria-checked': it.checked == null ? null : String(it.checked),
        html: it.icon ? icon(it.icon).replace('<svg ', '<svg class="ico" ') : '' }, h('span', { text: it.label }), it.key ? h('kbd', { text: it.key }) : null))));
  }
  function open() {
    render(); place(box, btn);
    btn.setAttribute('aria-expanded', 'true');
    openLayer({ name, el: box, modal: false, close, onKey,
      focus: () => { const b = box.querySelector('[role=menuitemradio][aria-checked=true]:not(:disabled)') || buttons()[0]; if (b) b.focus(); },
      onClose: () => btn.setAttribute('aria-expanded', 'false') });
  }
  function close() { closeLayer(name); }
  function onKey(e) {
    const bs = buttons(), i = bs.indexOf(document.activeElement);
    const to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: bs.length - 1 }[e.key];
    if (to != null && bs.length) { e.preventDefault(); bs[(to + bs.length) % bs.length].focus(); return true; }
    if (e.key === 'Tab') close();
    return false;
  }
  box.addEventListener('click', e => {
    const b = e.target.closest('button[data-id]'); if (!b || b.disabled) return;
    const it = list.find(x => x.id === b.dataset.id); if (!it) return;
    if (it.stay) { it.run(); render(); const nb = $('[data-id="' + it.id + '"]', box); if (nb) nb.focus(); return; }
    close(); it.run();
  });
  btn.addEventListener('click', () => (box.hidden ? open() : close()));
  document.addEventListener('pointerdown', e => { if (!box.hidden && !box.contains(e.target) && !btn.contains(e.target)) close(); });
  return { open, close };
}

/* toolbar ⋯ menu */
makeMenu({ name: 'navmenu', btn: $('#nv-more'), box: $('#nav-menu'),
  place: box => { const r = $('#nav').getBoundingClientRect(); box.style.right = Math.max(8, innerWidth - r.right) + 'px'; },
  items: () => {
    const cur = S.slides[S.index] || '', hid = C.isHiddenPath(cur);
    return [
      { id: 'theme', icon: 'i-theme', label: 'Theme: ' + Theme.label(), run: () => Theme.cycle(), stay: true },
      '-',
      { id: 'hide', icon: hid ? 'i-eye' : 'i-eye-off', label: hid ? 'Show this slide' : 'Hide this slide', disabled: !S.slides.length || !writable(), run: () => toggleHidden(cur) },
      { id: 'help', icon: 'i-help', label: 'Help', key: '?', run: toggleHelp },
      '-',
      Recent.ok && { id: 'recent', icon: 'i-recent', label: 'Open recent…', disabled: !Recent.list.length, run: () => Recent.show() },
      { id: 'export', icon: 'i-export', label: 'Download as one file', key: 'combined.html', disabled: !S.slides.length, run: () => exportDeck() },
      { id: 'export-slides', icon: 'i-export', label: 'Download slides only', key: 'no viewer', disabled: !S.slides.length, run: () => exportSlidesOnly() },
      { id: 'exit', icon: 'i-exit', label: 'End show', run: () => closeDeck() }
    ].filter(Boolean);
  } });
/* home "Open" menu: folder, files, then the last few decks opened from disk */
const homeMenu = makeMenu({ name: 'homemenu', btn: $('#home-open'), box: $('#home-menu'),
  place: box => {
    const r = $('#home-open').getBoundingClientRect(), home = $('#home');
    box.hidden = false; const w = box.offsetWidth; /* openLayer shows it right after */
    box.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px';
    box.style.top = (r.bottom + 10 + home.scrollTop) + 'px';
  },
  items: () => {
    const now = Date.now(), rec = Recent.list.slice(0, 5), live = !!window.showDirectoryPicker;
    const folder = { id: 'folder', icon: 'i-folder', label: 'Folder', key: live ? 'live reload' : 'no live reload here', run: pickFolder };
    const files = { id: 'files', icon: 'i-file', label: 'Files', key: 'slides · combined.html', run: pickFiles };
    return [
      ...(live ? [folder, files] : [files, folder]),
      ...(rec.length ? ['-'] : []),
      ...rec.map((e, i) => ({ id: 'rc' + i, icon: e.kind === 'folder' ? 'i-folder' : 'i-file', label: e.label, key: C.relTime(e.time, now), run: () => Recent.open(e) })),
      ...(Recent.list.length > 5 ? [{ id: 'rcall', icon: 'i-recent', label: 'All recent…', run: () => Recent.show() }] : [])
    ];
  } });

