/* ================================================================ keyboard
   KEYMAP is the ONE list of shortcuts. onKey() dispatches the home and presenter keys from it, and the
   Keyboard shortcuts dialog (?) is generated from it, so the two can never drift apart.
   Row fields:
     keys   key values to match (single characters lower-cased: 'b' also matches B). Omit for a help-only row.
     view   'deck' (default), 'home' or 'both'
     mod    true = needs Ctrl or Cmd
     poke   true = also wakes the idle toolbar
     button false = ignored while a button has focus (Enter and Space keep their normal meaning there)
     when   (e, onButton) => false to leave the key alone
     run    (e, key) => …
     help   [group, keys, text]: one row of the shortcuts dialog. In keys, ‹X› renders as a key cap;
            text may hold <code>. Several rows can share one help line: put it on the first.
   Keys handled inside the All slides view and the editor live in those modules (their own onKey); their help
   rows are listed here as help-only rows so the dialog stays complete. */
const HELP_GROUPS = ['Navigate', 'Present', 'Presentation', 'All slides', 'Editor', 'Design mode'];
const KEYMAP = [
  /* ---- Navigate ---- */
  { keys: ['ArrowRight', 'ArrowDown', 'PageDown'], run: () => Player.go(1), help: ['Navigate', '‹→› ‹↓› ‹Space› ‹PgDn›', 'Next step, then next slide'] },
  { keys: ['Enter'], button: false, run: () => Player.go(1) },
  { keys: [' '], button: false, run: e => Player.go(e.shiftKey ? -1 : 1) },
  { keys: ['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'], run: () => Player.go(-1), help: ['Navigate', '‹←› ‹↑› ‹⇧ Space› ‹PgUp›', 'Previous'] },
  { keys: [']'], run: () => Player.skip(1), help: ['Navigate', '‹]› / ‹[›', 'Next / previous slide, skipping builds (everything shown)'] },
  { keys: ['['], run: () => Player.skip(-1) },
  { keys: ['Home'], run: () => Player.goTo(C.firstVisible(S.slides) ?? 0), help: ['Navigate', '‹Home› ‹End›', 'First / last slide'] },
  { keys: ['End'], run: () => Player.goTo(C.lastVisible(S.slides) ?? S.slides.length - 1) },
  { help: ['Navigate', 'digits, then ‹Enter›', 'Jump to slide number'] }, /* digits are handled in onKey */
  { keys: ['g'], poke: true, run: () => Overview.toggle(), help: ['Navigate', '‹G›', 'All slides'] },
  /* ---- Present ---- */
  { keys: ['b', 'w'], poke: true, run: (e, k) => toggleBlank(k === 'b' ? 'black' : 'white'), help: ['Present', '‹B› / ‹W›', 'Black / white screen'] },
  { keys: ['F11'], run: () => toggleFullscreen(), help: ['Present', '‹F11›', 'Full screen'] },
  { keys: ['h'], poke: true, run: () => toggleZen(), help: ['Present', '‹H›', 'Hide Toolbar'] },
  { keys: ['m'], poke: true, run: () => { settings.miniBar = !settings.miniBar; saveSettings(); syncMini(); toast(settings.miniBar ? 'Compact toolbar on' : 'Compact toolbar off: the full toolbar stays open'); },
    help: ['Present', '‹M›', 'Compact toolbar on or off (off keeps the full toolbar open)'] },
  { keys: ['l'], poke: true, run: () => toggleLaser(), help: ['Present', '‹L›', 'Laser pointer'] },
  { keys: ['t'], poke: true, run: e => (e.shiftKey ? resetTimer() : toggleTimer()), help: ['Present', '‹T› / ‹⇧ T›', 'Start or pause the timer (shows it) / reset and hide it'] },
  { keys: ['f'], poke: true, run: () => { S.showText = !S.showText; renderToolbarInfo(); }, help: ['Present', '‹F›', 'Footer text in the toolbar (before the timer │)'] },
  { keys: ['c'], poke: true, run: () => { S.cite = !S.cite; renderCite(); toast(S.cite ? 'Citations on' : 'Citations off'); }, help: ['Present', '‹C›', 'Citations from <code>data-ref</code>'] },
  { keys: ['n'], poke: true, run: () => toggleNotes(), help: ['Present', '‹N›', 'Notes'] },
  /* ---- Presentation ---- */
  { keys: ['Tab'], when: (e, onButton) => !(onButton && $('#nav').contains(e.target)), run: () => Overview.toggle(), help: ['Presentation', '‹Tab›', 'All slides'] },
  { keys: ['e'], poke: true, run: () => editCurrent(), help: ['Presentation', '‹E› / ‹A›', 'Edit this slide / new slide'] },
  { keys: ['a'], poke: true, run: () => addSlide() },
  { keys: ['s'], poke: true, run: () => openSettings(), help: ['Presentation', '‹S›', 'Settings'] },
  { keys: ['o'], poke: true, run: () => pickFolder(), help: ['Presentation', '‹O›', 'Open a folder'] },
  { keys: ['r'], view: 'home', run: () => { if (Recent.list.length) Recent.show(); else toast('No recent presentations yet'); }, help: ['Presentation', '‹R›', 'Recent presentations (home screen)'] },
  { help: ['Presentation', 'Open menu (home) · ⋯ menu', 'Recent presentations: reopen one of the last 5 folders or file sets opened from disk (‹Delete› removes one)'] },
  { keys: ['s'], mod: true, run: () => { if (S.source === 'memory') saveCombined(false); else toast('Folder presentations save as you edit. For one file, use ⋯ → Download as one file.'); },
    help: ['Presentation', '‹Ctrl› ‹S›', 'Save the in-memory presentation as combined.html'] },
  { keys: ['z'], mod: true, run: e => (e.shiftKey ? redo() : undo()), help: ['Presentation', '‹Ctrl› ‹Z› / ‹Ctrl› ‹⇧ Z›', 'Undo / redo order, duplicate, delete'] },
  { keys: ['y'], mod: true, run: () => redo() },
  { help: ['Presentation', '‹Esc›', 'Close the topmost panel'] }, /* Esc is handled in onKey */
  { keys: ['?'], view: 'both', run: () => toggleHelp(), help: ['Presentation', '‹?› · ‹F1›', 'Help for the view you are in'] },
  { keys: ['F1'], view: 'both', run: () => toggleHelp() },
  /* ---- home screen ---- */
  { keys: ['o'], view: 'home', run: () => homeMenu.open() },
  { keys: ['c'], view: 'home', run: () => Editor.open({ isNew: true, text: '' }) },
  { keys: ['1'], view: 'home', run: () => pickFolder() },
  { keys: ['2'], view: 'home', run: () => pickFiles() },
  { keys: ['s'], view: 'home', run: () => openSettings() },
  /* ---- help-only: handled in 17-overview.js ---- */
  { help: ['All slides', 'Arrows · ‹Home› ‹End› · ‹Enter›', 'Move focus · first / last · open the slide'] },
  { help: ['All slides', '‹Alt› + arrows, or drag', 'Reorder (‹Esc› cancels a drag)'] },
  { help: ['All slides', '‹A›', 'New slide after the focused one (All slides stays open)'] },
  { help: ['All slides', '‹D› · ‹Delete› · ‹E› · ‹H›', 'Duplicate · delete · edit · hide or show (D, Delete and H act on the whole selection)'] },
  { help: ['All slides', '‹Ctrl›-click · ‹⇧›-click', 'Add or remove a slide · select a range'] },
  { help: ['All slides', '‹⇧› + arrows · ‹Ctrl› ‹Space› · ‹Ctrl› ‹A›', 'Extend the selection · toggle the focused slide · select all'] },
  { help: ['All slides', '‹Esc›', 'Clear the selection, then close All slides'] },
  { help: ['All slides', '‹Ctrl› ‹+› / ‹Ctrl› ‹−› / ‹Ctrl› ‹0›', 'Larger / smaller thumbnails / default size'] },
  /* ---- help-only: handled in 19-codeview.js and 20-editor.js ---- */
  { help: ['Editor', '‹Ctrl› ‹S› · ‹Ctrl› ‹F›', 'Save · find (‹Enter› / ‹⇧ Enter›)'] },
  { help: ['Editor', '‹Alt› ‹N›', 'Save, then add a new slide at the end, named with the next number (▾ picks its layout). Rename to e.g. <code>slide1.5</code> to place it in between.'] },
  { help: ['Editor', '‹Ctrl› ‹/›', 'Toggle comment (HTML, CSS or JS, by where the cursor is)'] },
  { help: ['Editor', '‹Tab› / ‹⇧ Tab›', 'Indent / outdent'] },
  { help: ['Editor', '‹Ctrl› ‹M›', 'Let ‹Tab› move focus instead of indenting'] },
  { help: ['Editor', 'Inspect, then click', 'Jump to the element\'s source, its CSS rules and JS references'] },
  { help: ['Editor', 'Move the cursor in a tag', 'Highlight that element in the preview'] },
  /* ---- help-only: handled in the design shim (core/11-frame-shims.js) ---- */
  { help: ['Design mode', 'Click · drag · handles', 'Select · move (snaps to edges and centres; ‹⇧› locks axis, ‹Alt› no snapping) · resize'] },
  { help: ['Design mode', 'Double-click, ‹Enter›', 'Edit text in place (‹Esc› finishes)'] },
  { help: ['Design mode', '‹Del› · ‹Ctrl› ‹D› · ‹Ctrl› ‹C› ‹X› ‹V›', 'Delete · duplicate · copy, cut, paste'] },
  { help: ['Design mode', 'Arrows (‹⇧› ×10)', 'Nudge'] },
  { help: ['Design mode', '‹Esc›', 'Select container, then deselect'] },
  { help: ['Design mode', '‹Ctrl› ‹Z› / ‹Ctrl› ‹⇧ Z›', 'Undo / redo (shared with the code)'] },
];

/* the Help dialog: a plain how-to for the current view, then the shortcuts built from KEYMAP (that view's groups first).
   Help text is static and written here, so only <code> and <b> are allowed in it. */
const HELP_VIEWS = {
  home: { groups: ['Presentation', 'Navigate', 'Present'], intro: 'Choose <b>Open</b> to pick a folder of .html files, or <b>New slide</b> to make one. Scroll down the home page for a four-step guide.' },
  deck: { groups: ['Navigate', 'Present', 'Presentation'], intro: 'Press <b>→</b> or <b>Space</b> for the next step and <b>←</b> to go back. Move the pointer to the bottom of the screen to show the toolbar. <b>Tab</b> shows all slides.' },
  overview: { groups: ['All slides'], intro: 'Click a slide to select it and press <b>Enter</b> to open it. Drag slides to change the order. Every change here can be undone with <b>Undo</b>.' },
  editor: { groups: ['Design mode', 'Editor'], intro: 'Click anything on the slide to select it, drag to move it, and double-click text to type. <b>Show code</b> opens the HTML beside the slide. <b>Save</b> keeps your changes.' }
};
function renderHelp(view = 'home') {
  const v = HELP_VIEWS[view] || HELP_VIEWS.home, groups = [...v.groups, ...HELP_GROUPS.filter(g => !v.groups.includes(g))];
  $('#hp-intro').innerHTML = esc(v.intro).replace(/&lt;(\/?)b&gt;/g, '<$1b>');
  const caps = t => esc(t).replace(/‹(.+?)›/g, '<kbd>$1</kbd>');
  const text = t => caps(t).replace(/&lt;(\/?)code&gt;/g, '<$1code>');
  $('#help-keys').innerHTML = html`${groups.map(g => html`<tr><td colspan="2"><h3>${g}</h3></td></tr>${
    KEYMAP.filter(x => x.help && x.help[0] === g).map(x => html`<tr><td>${raw(caps(x.help[1]))}</td><td>${raw(text(x.help[2]))}</td></tr>`)}`)}`;
}
renderHelp();

function onKey(e) {
  if (busyDepth) { if (!e.synthetic) e.preventDefault(); return; }
  const k = e.key, key = k && k.length === 1 ? k.toLowerCase() : k, mod = e.ctrlKey || e.metaKey, top = topLayer();
  if (top && top.onKey && top.onKey(e)) return;
  if (k === 'Escape') {
    if (top) { e.preventDefault(); top.close(); return; }
    if (digitBuf) { clearDigits(); return; }
    if (blankMode) { setBlank(''); return; }
    if (laser.on) { toggleLaser(false); return; }
    return;
  }
  if (!e.synthetic && isTyping(e.target)) return;
  if (top && top.modal) return;
  const view = S.view;
  if (view !== 'home' && view !== 'deck') return;
  if (!mod && e.altKey) return;
  if (view === 'home' && mod) return;
  if (view === 'deck' && !mod) {
    if (/^[0-9]$/.test(k)) { e.preventDefault(); addDigit(k); return; }
    if (k === 'Enter' && digitBuf) { e.preventDefault(); commitDigits(); return; }
  }
  /* keys pressed while a toolbar button has focus keep their normal meaning */
  const onButton = !e.synthetic && !!(e.target && e.target.closest && e.target.closest('button'));
  const hit = KEYMAP.find(x => x.keys && x.keys.includes(key) && !!x.mod === mod && ((x.view || 'deck') === view || x.view === 'both'));
  if (!hit) return;
  if (hit.button === false && onButton) return;
  if (hit.when && !hit.when(e, onButton)) return;
  e.preventDefault(); if (hit.poke) poke(); hit.run(e, key);
}
addEventListener('keydown', onKey);
