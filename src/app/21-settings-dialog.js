/* ================================================================ settings, help, summary */
const help = scrimDialog('dlg-help');
/* Help opens on the view you are in: a short how-to for it, then its shortcuts first */
const helpView = () => (!$('#editor').hidden ? 'editor' : !$('#overview').hidden ? 'overview' : S.view === 'deck' ? 'deck' : 'home');
const toggleHelp = () => { if (help.isOpen) { help.close(); return; } renderHelp(helpView()); help.open(); };
const settingsDlg = scrimDialog('dlg-settings');
function setCountErr(m) { $('#st-count-err').textContent = m; $('#st-count').setAttribute('aria-invalid', m ? 'true' : 'false'); }
function openSettings() {
  const inDeck = S.view === 'deck';
  $('#st-footer').closest('.sec').hidden = !inDeck;
  $('#st-footer').value = S.meta.footer;
  $('#st-store').textContent = S.source === 'dir' ? '.slides.json in “' + S.name + '”' : S.combined ? 'Inside ' + S.combined.name + ' when you press Ctrl+S' : 'This tab only: export to keep slides and order';
  $('#st-order').textContent = S.meta.order ? 'Custom' : 'By file name';
  $('#st-reset').disabled = !S.meta.order;
  Theme.apply(); Accent.apply(); $('#st-fade').checked = settings.fade; $('#st-labels').checked = settings.navLabels;
  $('#st-count').value = settings.countdown; setCountErr('');
  $('#st-auto').checked = settings.autoReload; $('#st-auto').closest('.row').hidden = S.source !== 'dir';
  settingsDlg.open();
}
$('#st-footer').addEventListener('input', e => { S.meta.footer = e.target.value.slice(0, LIMITS.footer); renderToolbarInfo(); saveMeta(); });
$('#st-theme').addEventListener('change', e => Theme.set(e.target.value));
$('#st-labels').addEventListener('change', e => { settings.navLabels = e.target.checked; saveSettings(); renderToolbarInfo(); });
$('#st-fade').addEventListener('change', e => { settings.fade = e.target.checked; saveSettings(); renderToolbarInfo(); });
$('#st-count').addEventListener('input', e => {
  const r = C.validateCountdown(e.target.value);
  if (!r.ok) { setCountErr(r.error); return; }
  setCountErr(''); settings.countdown = r.value; saveSettings(); renderTimer();
});
$('#st-count').addEventListener('blur', e => { if (!C.validateCountdown(e.target.value).ok) { e.target.value = settings.countdown; setCountErr(''); } });
$('#st-auto').addEventListener('change', e => { settings.autoReload = e.target.checked; saveSettings(); Watch.start(); });
$('#st-reset').addEventListener('click', () => { resetOrder(); $('#st-order').textContent = 'By file name'; $('#st-reset').disabled = true; });
const summaryDlg = scrimDialog('dlg-summary');
function showSummary(sum, where) {
  const mb = b => (b / 1048576).toFixed(b > 1048576 ? 1 : 2) + ' MB';
  const body = $('#sum-body');
  body.replaceChildren(h('p', { text: where }), h('p', { html: '<b>' + sum.slides + '</b> ' + (sum.slides === 1 ? 'slide' : 'slides') + ' · <b>' + sum.embedded + '</b> embedded ' + (sum.embedded === 1 ? 'asset' : 'assets') + ' (' + mb(sum.bytes) + ')' }));
  if (sum.external.length) {
    body.append(h('p', { class: 'warn-text', text: plural(sum.external.length, 'file') + ' over ' + Math.round(LIMITS.exportEmbedMax / 1048576) + ' MB kept as relative paths. Keep them next to the exported file:' }),
      h('ul', {}, ...sum.external.map(([p, s]) => h('li', {}, h('code', { text: p }), document.createTextNode(' · ' + mb(s))))));
  } else body.append(h('p', { class: 'muted', text: 'Everything is inside one file.' }));
  if (sum.leftOut) body.append(h('p', { class: 'muted', text: plural(sum.leftOut, 'hidden slide') + ' left out.' }));
  if (sum.missing.size) body.append(h('p', { class: 'bad-text', text: plural(sum.missing.size, 'file') + ' couldn’t be read and were left out: ' + Array.from(sum.missing).slice(0, 5).join(', ') }));
  body.append(h('p', { class: 'muted', text: 'Open the file in a browser to present. Press H for the toolbar, ? for every key.' }));
  summaryDlg.open();
}

