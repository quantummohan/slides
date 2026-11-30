/* ================================================================ DOM + small helpers */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const isTyping = el => !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
const errMsg = e => (e && (e.message || e.name)) || String(e);
const str = (v, max = 500) => (typeof v === 'string' ? v : '').slice(0, max);
const num = v => (Number.isFinite(v) ? v : 0);
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v; else if (k === 'text') el.textContent = v; else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids) if (k != null) el.append(k);
  return el;
}
const icon = id => '<svg aria-hidden="true"><use href="#' + id + '"/></svg>'; /* symbols live in the sprite at the top of <body> */
const store = {
  get(k) { try { const v = localStorage.getItem(k); return v == null ? null : JSON.parse(v); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
};
function download(name, data, type) {
  const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type: type || 'application/octet-stream' }));
  const a = h('a', { href: url, download: name, hidden: true });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
function dataUriToBlob(uri, type) {
  const i = uri.indexOf(','), head = uri.slice(5, i), body = uri.slice(i + 1), mime = head.split(';')[0] || type || 'application/octet-stream';
  if (/;base64/i.test(head)) { const bin = atob(body), u = new Uint8Array(bin.length); for (let k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k); return new Blob([u], { type: mime }); }
  return new Blob([decodeURIComponent(body)], { type: mime });
}
const blobToDataURL = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error || new Error('read failed')); r.readAsDataURL(b); });

