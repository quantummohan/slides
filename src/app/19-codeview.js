/* ================================================================ editor: highlighted code + live preview, with Pick and Design modes */
const STARTER = ['<!doctype html>', '<html lang="en">', '<head>', '<meta charset="utf-8">', '<title>New slide</title>', '<style>',
  '  html, body { margin: 0; height: 100%; }',
  '  body { display: grid; place-items: center; background: #0b0b10; color: #f4f4f7; font: 5vh/1.3 system-ui, sans-serif; }',
  '  main { text-align: center; padding: 0 8vw; }',
  '  h1 { margin: 0 0 .4em; font-size: 2.2em; letter-spacing: -.02em; }',
  '  .sub { color: #a3a3b0; font-size: .7em; }', '</style>', '</head>', '<body>', '  <main>', '    <h1>New slide</h1>',
  '    <p class="sub fragment">Builds in on the next click</p>', '  </main>', '  <aside class="notes">Speaker notes go here.</aside>', '</body>', '</html>', ''].join('\n');
/* ================================================================ code view: highlighted source with gutter, find and smart editing keys */
const CodeView = (() => {
  const ta = $('#ed-ta'), hlEl = $('#ed-hl'), marksEl = $('#ed-marks'), gutter = $('#ed-lines'), curl = $('#ed-curline'), fq = $('#ed-fq'), findBox = $('#ed-find');
  const LH = 20, PAD = 12;
  const st = { lines: 0, tabMoves: false, raws: [], find: { open: false, hits: [], i: -1, len: 0 } };
  function render() {
    const v = ta.value;
    hlEl.innerHTML = C.hlHTML(v) + '\n ';
    let n = 1; for (let i = v.indexOf('\n'); i >= 0; i = v.indexOf('\n', i + 1)) n++;
    if (n !== st.lines) { st.lines = n; let s = ''; for (let k = 1; k <= n; k++) s += k + '\n'; gutter.textContent = s; }
    if (st.find.open) findRun(false);
    sync();
  }
  function sync() {
    const x = ta.scrollLeft, y = ta.scrollTop;
    hlEl.style.transform = marksEl.style.transform = 'translate(' + (-x) + 'px,' + (-y) + 'px)';
    gutter.style.transform = 'translateY(' + (-y) + 'px)';
    curl.style.top = (PAD + (lineAt(ta.selectionStart) - 1) * LH - y) + 'px';
  }
  function lineAt(pos) { const v = ta.value; let n = 1; for (let i = v.indexOf('\n'); i >= 0 && i < pos; i = v.indexOf('\n', i + 1)) n++; return n; }
  ta.addEventListener('scroll', sync, { passive: true });
  /* edits go through execCommand so the browser's own undo stack keeps working; setRangeText is the fallback */
  function insert(text, s, e) {
    ta.focus();
    if (s != null) ta.setSelectionRange(s, e);
    let ok = false; try { ok = document.execCommand('insertText', false, text); } catch (err) { ok = false; }
    if (!ok) { ta.setRangeText(text, ta.selectionStart, ta.selectionEnd, 'end'); ta.dispatchEvent(new Event('input')); }
  }
  function lineSpan() {
    const v = ta.value, s = ta.selectionStart, e = ta.selectionEnd, ls = v.lastIndexOf('\n', s - 1) + 1;
    let le = v.indexOf('\n', e > s && v[e - 1] === '\n' ? e - 1 : e); if (le < 0) le = v.length;
    return { ls, le, text: v.slice(ls, le) };
  }
  function indent(out) {
    const s = ta.selectionStart, e = ta.selectionEnd;
    if (!out && (s === e || !ta.value.slice(s, e).includes('\n'))) { insert('  '); return; }
    const { ls, le, text } = lineSpan();
    const nt = text.split('\n').map(l => (out ? l.replace(/^( {1,2}|\t)/, '') : l ? '  ' + l : l)).join('\n');
    if (nt === text) return;
    insert(nt, ls, le);
    if (s === e) { const c = Math.max(ls, s - (text.length - nt.length)); ta.setSelectionRange(c, c); } else ta.setSelectionRange(ls, ls + nt.length);
  }
  function newline() {
    const v = ta.value, s = ta.selectionStart, e = ta.selectionEnd;
    const ls = v.lastIndexOf('\n', s - 1) + 1, ind = /^[ \t]*/.exec(v.slice(ls))[0], before = v.slice(ls, s);
    let le = v.indexOf('\n', e); if (le < 0) le = v.length;
    const after = v.slice(e, le), lastTag = before.slice(before.lastIndexOf('<'));
    const tm = /^<([a-zA-Z][\w-]*)\b[^<>]*>\s*$/.exec(lastTag);
    const opens = /[{[(]\s*$/.test(before) || (tm && !C.VOID_TAGS.has(tm[1].toLowerCase()) && !/\/>\s*$/.test(lastTag));
    const closesNext = /^\s*([}\])]|<\/)/.test(after);
    if (opens && closesNext) { insert('\n' + ind + '  \n' + ind); const p = s + 1 + ind.length + 2; ta.setSelectionRange(p, p); }
    else insert('\n' + ind + (opens ? '  ' : ''));
  }
  function ctxAt(pos) { for (const r of st.raws) if (pos >= r.start && pos <= r.end) return r.kind; return 'html'; }
  function toggleComment() {
    const { ls, le, text } = lineSpan(), kind = ctxAt(ta.selectionStart);
    const [o, c] = kind === 'style' ? ['/* ', ' */'] : kind === 'script' ? ['// ', ''] : [C.COMMENT_OPEN + ' ', ' -->'];
    const lines = text.split('\n'), ne = lines.filter(l => l.trim());
    const isC = l => { const t = l.trim(); return t.startsWith(o.trim()) && (!c || t.endsWith(c.trim())); };
    const all = ne.length && ne.every(isC);
    const out = lines.map(l => {
      if (!l.trim()) return l;
      const ind = /^\s*/.exec(l)[0]; let t = l.slice(ind.length);
      if (all) { t = t.slice(o.trim().length).replace(/^ /, ''); if (c) t = t.slice(0, t.length - c.trim().length).replace(/ $/, ''); return ind + t; }
      return ind + o + t + c;
    }).join('\n');
    insert(out, ls, le); ta.setSelectionRange(ls, ls + out.length);
  }
  ta.addEventListener('keydown', e => {
    const mod = e.ctrlKey || e.metaKey, k = e.key;
    if (mod && (k === '/' || e.code === 'Slash')) { e.preventDefault(); toggleComment(); return; }
    if (k === 'Tab' && !st.tabMoves && !mod && !e.altKey) { e.preventDefault(); indent(e.shiftKey); return; }
    if (k === 'Enter' && !mod && !e.shiftKey && !e.altKey && !e.isComposing) { e.preventDefault(); newline(); }
  });
  function jump(pos, len = 0) {
    ta.focus({ preventScroll: true });
    ta.setSelectionRange(pos, pos + len);
    const y = PAD + (lineAt(pos) - 1) * LH;
    if (y < ta.scrollTop + LH || y > ta.scrollTop + ta.clientHeight - 2 * LH) ta.scrollTop = Math.max(0, y - ta.clientHeight / 3);
    const x = (pos - (ta.value.lastIndexOf('\n', pos - 1) + 1)) * 7.8;
    if (x < ta.scrollLeft || x > ta.scrollLeft + ta.clientWidth - 80) ta.scrollLeft = Math.max(0, x - 80);
    sync();
  }

  /* ---------- find ---------- */
  function findOpen() {
    st.find.open = true; findBox.hidden = false;
    const sel = ta.value.slice(ta.selectionStart, ta.selectionEnd);
    if (sel && !sel.includes('\n')) fq.value = sel;
    fq.focus(); fq.select(); findRun(true);
  }
  function findClose(silent) {
    if (!st.find.open && !silent) return;
    st.find.open = false; findBox.hidden = true; marksEl.innerHTML = '';
    if (!silent) { const hit = st.find.hits[st.find.i]; ta.focus(); if (hit != null) ta.setSelectionRange(hit, hit + st.find.len); }
  }
  function findRun(jumpTo) {
    const q = fq.value, v = ta.value, hits = [];
    if (q) { const lv = v.toLowerCase(), lq = q.toLowerCase(); for (let i = lv.indexOf(lq); i >= 0 && hits.length < 5000; i = lv.indexOf(lq, i + lq.length)) hits.push(i); }
    st.find.hits = hits; st.find.len = q.length;
    if (jumpTo) { const p = ta.selectionStart, k = hits.findIndex(x => x >= p); st.find.i = hits.length ? (k < 0 ? 0 : k) : -1; }
    else st.find.i = Math.min(st.find.i, hits.length - 1);
    marks();
    if (jumpTo && st.find.i >= 0) findShow();
  }
  function marks() {
    const { hits, i, len } = st.find, v = ta.value;
    $('#ed-fn').textContent = hits.length ? (i + 1) + '/' + hits.length : (fq.value ? 'none' : '0/0');
    if (!st.find.open || !hits.length) { marksEl.innerHTML = ''; return; }
    let out = '', last = 0;
    hits.forEach((x, k) => { out += esc(v.slice(last, x)) + '<mark' + (k === i ? ' class="cur"' : '') + '>' + esc(v.slice(x, x + len)) + '</mark>'; last = x + len; });
    marksEl.innerHTML = out + esc(v.slice(last)) + '\n ';
  }
  function findShow() {
    const x = st.find.hits[st.find.i]; if (x == null) return;
    ta.setSelectionRange(x, x + st.find.len);
    const y = PAD + (lineAt(x) - 1) * LH;
    if (y < ta.scrollTop || y > ta.scrollTop + ta.clientHeight - 2 * LH) ta.scrollTop = Math.max(0, y - ta.clientHeight / 3);
    sync(); marks();
  }
  function findStep(d) { const n = st.find.hits.length; if (!n) return; st.find.i = (st.find.i + d + n) % n; findShow(); }
  fq.addEventListener('input', () => findRun(true));
  fq.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); findStep(e.shiftKey ? -1 : 1); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); findClose(); }
  });
  findBox.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const d = +b.dataset.f; if (d) findStep(d); else findClose(); });
  /* move the caret to pos without stealing focus, scrolling only when it is off screen */
  function reveal(pos) {
    ta.setSelectionRange(pos, pos);
    const y = PAD + (lineAt(pos) - 1) * LH;
    if (y < ta.scrollTop + LH || y > ta.scrollTop + ta.clientHeight - 2 * LH) ta.scrollTop = Math.max(0, y - ta.clientHeight / 3);
    sync();
  }
  function hint() { $('#ed-hint').textContent = st.tabMoves ? 'Tab moves focus · Ctrl+M to indent with Tab' : 'Tab indents · Ctrl+/ comments · Ctrl+M lets Tab move focus'; }
  function toggleTabMoves() { st.tabMoves = !st.tabMoves; hint(); return st.tabMoves; }
  function reset() { st.tabMoves = false; hint(); findClose(true); }
  return { ta, render, sync, lineAt, insert, jump, reveal, findOpen, findClose, toggleTabMoves, reset, setRaws: r => { st.raws = r; }, get findIsOpen() { return st.find.open; } };
})();

