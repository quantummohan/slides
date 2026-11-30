/* ================================================================ layers: one stack for every panel, Esc closes the top.
   Modal layers make everything else inert, which also keeps keyboard focus inside them. */
const layers = [];
const ROOTS = ['#home', '#app', '#overview', '#editor', '#dlg-settings', '#dlg-help', '#dlg-summary', '#dlg-confirm', '#dlg-assets', '#dlg-prompt', '#dlg-recent'];
const topLayer = () => layers[layers.length - 1];
const modalOpen = () => layers.some(l => l.modal);
function syncInert() {
  const top = layers.slice().reverse().find(l => l.modal);
  for (const sel of ROOTS) { const r = $(sel); if (r) r.inert = !!top && r !== top.el; }
}
function focusFirst(el) {
  const f = el.querySelector('[autofocus],input:not([type=hidden]):not([disabled]),textarea,select,button:not([disabled]),[tabindex="0"]');
  (f || el).focus({ preventScroll: true });
}
function openLayer(L) {
  const i = layers.findIndex(l => l.name === L.name);
  if (i >= 0) layers.splice(i, 1);
  L.restore = L.restore || document.activeElement;
  L.el.hidden = false; layers.push(L); syncInert();
  if (L.focus !== false) requestAnimationFrame(() => { if (!L.el.hidden) (typeof L.focus === 'function' ? L.focus() : focusFirst(L.el)); });
}
function closeLayer(name, o = {}) {
  const i = layers.findIndex(l => l.name === name); if (i < 0) return;
  const [L] = layers.splice(i, 1);
  L.el.hidden = true; syncInert();
  if (L.onClose) L.onClose();
  const r = L.restore;
  if (o.restoreFocus === false) return;
  if (r && r.isConnected && !r.closest('[inert],[hidden]') && typeof r.focus === 'function') { r.focus({ preventScroll: true }); return; }
  /* the opener is gone (e.g. its slide frame was rebuilt): never leave focus on a hidden control */
  const a = document.activeElement;
  if (a && L.el.contains(a)) {
    const top = topLayer();
    if (top) focusFirst(top.el);
    else if (S.view === 'deck' && Player.cur && !Player.cur.dead) Player.cur.el.focus({ preventScroll: true });
    else a.blur();
  }
}
function scrimDialog(id, extra = {}) {
  const el = $('#' + id);
  const api = {
    open(o = {}) { openLayer(Object.assign({ name: id, el, modal: true, close: () => api.close() }, extra, o)); },
    close() { closeLayer(id); },
    get isOpen() { return !el.hidden; }
  };
  el.addEventListener('pointerdown', e => { if (e.target === el) api.close(); });
  $$('[data-close]', el).forEach(b => b.addEventListener('click', () => api.close()));
  return api;
}
/* Promise-based confirmation; resolves true (OK), 'alt' (the optional middle choice), or false on Cancel, Esc or a click outside. */
const confirmDlg = scrimDialog('dlg-confirm');
function confirmDialog({ title, body, ok = 'OK', alt = '', danger = false }) {
  return new Promise(resolve => {
    let done = false;
    const finish = v => { if (done) return; done = true; resolve(v); };
    $('#cf-title').textContent = title; $('#cf-body').textContent = body || '';
    const okBtn = $('#cf-ok'); okBtn.textContent = ok; okBtn.className = 'btn ' + (danger ? 'danger' : 'pri');
    okBtn.onclick = () => { finish(true); confirmDlg.close(); };
    $('#cf-cancel').onclick = () => { finish(false); confirmDlg.close(); };
    const altBtn = $('#cf-alt'); altBtn.hidden = !alt; altBtn.textContent = alt; altBtn.onclick = () => { finish('alt'); confirmDlg.close(); };
    confirmDlg.open({ onClose: () => finish(false), focus: () => (danger ? $('#cf-cancel') : okBtn).focus() });
  });
}

