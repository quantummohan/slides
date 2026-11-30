/* ================================================================ live region, toasts, busy */
let liveT = 0;
function announce(msg) { const el = $('#live'); clearTimeout(liveT); el.textContent = ''; liveT = setTimeout(() => { el.textContent = msg; }, 60); }
function toast(msg, o = {}) {
  const box = $('#toasts'), err = o.type === 'error';
  const t = h('div', { class: 'toast' + (err ? ' error' : ''), role: err ? 'alert' : 'status' }, h('span', { text: msg }));
  let timer = 0, ms = o.ms || (err ? 7000 : o.action ? 7000 : 3200);
  const kill = () => { clearTimeout(timer); t.remove(); };
  const arm = () => { clearTimeout(timer); timer = setTimeout(kill, ms); };
  if (o.action) t.append(h('button', { type: 'button', text: o.action, onclick: () => { kill(); o.onAction(); } }));
  if (err || o.action) t.append(h('button', { type: 'button', class: 'tx', 'aria-label': 'Dismiss', text: '✕', onclick: kill }));
  t.addEventListener('pointerenter', () => clearTimeout(timer)); t.addEventListener('pointerleave', arm);
  t.addEventListener('focusin', () => clearTimeout(timer)); t.addEventListener('focusout', arm);
  box.append(t);
  while (box.children.length > 4) box.firstChild.remove();
  arm();
  if (err) console.warn('[slides] ' + msg);
}
let busyDepth = 0;
function busy(text) {
  if (text === false) { busyDepth = Math.max(0, busyDepth - 1); if (!busyDepth) $('#busy').hidden = true; return; }
  busyDepth++; $('#busy-text').textContent = text; $('#busy').hidden = false;
}
const busyText = t => { if (busyDepth) $('#busy-text').textContent = t; };

