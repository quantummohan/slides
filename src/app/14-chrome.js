/* ================================================================ chrome: counter, badges, citations, notes */
function updateChrome() {
  const n = S.slides.length, label = n ? (S.index + 1) + ' / ' + n : '0 / 0';
  const cnt = $('#nv-count'), hid = n > 0 && C.isHiddenPath(S.slides[S.index]); $('#nv-num').textContent = label; $('#nv-chip-num').textContent = label;
  $('#nv-chip').title = n ? 'Slide ' + (S.index + 1) + ' of ' + n + ' · show toolbar' : 'Show toolbar';
  $('#app').style.setProperty('--prog', n ? ((S.index + 1) / n * 100) + '%' : '0%');
  cnt.classList.toggle('is-hidden', hid);
  cnt.setAttribute('aria-label', n ? 'Slide ' + (S.index + 1) + ' of ' + n + (hid ? ', hidden' : '') + '. All slides' : 'All slides');
  $('#nv-edit').disabled = !n && !writable();
  renderToolbarInfo(); renderCite();
  if (!$('#notes').hidden) renderNotes();
  updateTitle();
}
/* edits that only live in this tab: say so on screen, not just in the tab title */
function renderSavePill() { $('#save-pill').classList.toggle('on', S.view === 'deck' && S.dirty); }
function renderToolbarInfo() {
  /* footer text and timer: their own pills at the bottom left, shown only when on. F toggles the text, T shows the timer, ⇧T hides it */
  const inDeck = S.view === 'deck', txt = inDeck && S.showText, tm = inDeck && S.showTime;
  $('#f-text').classList.toggle('on', txt); $('#b-timer').classList.toggle('on', tm);
  $('#f-text').textContent = S.meta.footer || S.name || '';
  document.body.classList.toggle('fade', settings.fade);
  renderTimer();
}
/* Notes, citations and title read from the source with DOMParser, which never runs scripts. */
async function slideInfo(path) {
  const e = S.entries.get(path); if (!e) return { notes: '', refs: [], title: '' };
  if (e.info) return e.info;
  let html = '';
  try { html = await readText(e); } catch (err) { html = ''; }
  const d = new DOMParser().parseFromString(html, 'text/html');
  const notes = $$('aside.notes', d).map(n => C.cleanText(n.textContent)).filter(Boolean).join('\n\n');
  const refs = Array.from(new Set($$('[data-ref]', d).map(n => n.getAttribute('data-ref').trim()).filter(Boolean)));
  const t = (d.querySelector('title') && d.querySelector('title').textContent) || (d.querySelector('h1,h2,h3') && d.querySelector('h1,h2,h3').textContent) || '';
  e.info = { notes, refs, title: t.trim().replace(/\s+/g, ' ').slice(0, 90) };
  return e.info;
}
async function renderCite() {
  const el = $('#cite'), path = S.slides[S.index];
  if (!path || !S.cite || S.view !== 'deck') { el.hidden = true; return; }
  const info = await slideInfo(path);
  if (path !== S.slides[S.index]) return;
  el.textContent = info.refs.join(' · ');
  el.hidden = !info.refs.length || !S.cite;
}
function openNotes() {
  $('#nv-notes').setAttribute('aria-pressed', 'true');
  openLayer({ name: 'notes', el: $('#notes'), modal: false, focus: false, close: closeNotes, onClose: () => $('#nv-notes').setAttribute('aria-pressed', 'false') });
  renderNotes();
}
const closeNotes = () => closeLayer('notes');
const toggleNotes = () => ($('#notes').hidden ? openNotes() : closeNotes());
async function renderNotes() {
  const path = S.slides[S.index], ta = $('#nt-user');
  $('#nt-where').textContent = S.source === 'dir' ? 'Saved to .slides.json in the presentation folder.' : S.combined ? 'Saved into the presentation when you press Ctrl+S.' : 'Saved in this browser and in exports.';
  if (!path) { $('#nt-title').textContent = 'Notes'; $('#nt-embedded').textContent = 'No slide selected.'; ta.value = ''; ta.disabled = true; $('#nt-next').textContent = ''; return; }
  ta.disabled = false;
  const info = await slideInfo(path);
  if (path !== S.slides[S.index]) return;
  $('#nt-title').textContent = (S.index + 1) + '. ' + (info.title || stem(path));
  const em = $('#nt-embedded');
  em.textContent = info.notes || 'This slide has no <aside class="notes">.';
  em.classList.toggle('empty', !info.notes);
  if (ta.dataset.path !== path || document.activeElement !== ta) { ta.value = S.meta.notes[path] || ''; ta.dataset.path = path; }
  const np = S.slides[S.index + 1];
  $('#nt-next').textContent = np ? 'Next: ' + ((await slideInfo(np)).title || stem(np)) : 'This is the last slide.';
}
$('#nt-user').addEventListener('input', e => {
  const p = e.target.dataset.path; if (!p || !S.entries.has(p)) return;
  const v = e.target.value.slice(0, LIMITS.note);
  if (v.trim()) S.meta.notes[p] = v; else delete S.meta.notes[p];
  saveMeta();
});
$('#nt-close').onclick = closeNotes;

