/* ---------- source map: element ranges + a copy tagged with data-srcpos (click-to-source, design mode) ---------- */
function scanHTML(src, onOpen, onClose, onRaw) {
  let i = 0; const n = src.length;
  while (i < n) {
    const lt = src.indexOf('<', i); if (lt < 0) break; i = lt;
    if (src.startsWith(COMMENT_OPEN, i)) { const e = src.indexOf('-->', i + 4); i = e < 0 ? n : e + 3; continue; }
    if (src[i + 1] === '!' || src[i + 1] === '?') { const e = src.indexOf('>', i); i = e < 0 ? n : e + 1; continue; }
    const m = /^<(\/?)([a-zA-Z][\w:.-]*)/.exec(src.slice(i, i + 80));
    if (!m) { i++; continue; }
    const nameEnd = i + m[0].length, tagEnd = findTagEnd(src, nameEnd), name = m[2].toLowerCase();
    if (m[1]) { onClose(name, i, tagEnd); i = tagEnd; continue; }
    onOpen(name, i, nameEnd, tagEnd, src[tagEnd - 2] === '/');
    i = tagEnd;
    if (RAW_TAGS.has(name)) { const e = rawEnd(src, name, i); onRaw(name, i, e); i = e; }
  }
}
/* ranges: [{name, start, openEnd, end}] in source order; raws: script/style bodies; html: the copy with data-srcpos. */
function instrument(src) {
  const parts = [], ranges = [], stack = [], raws = []; let last = 0;
  scanHTML(src, (name, start, nameEnd, tagEnd, self) => {
    parts.push(src.slice(last, nameEnd), ' data-srcpos="' + start + '"'); last = nameEnd;
    const r = { name, start, openEnd: tagEnd, end: tagEnd }; ranges.push(r);
    if (!VOID_TAGS.has(name) && !self) stack.push(r);
  }, (name, start, tagEnd) => {
    for (let k = stack.length - 1; k >= 0; k--) if (stack[k].name === name) {
      for (let j = stack.length - 1; j >= k; j--) stack[j].end = j === k ? tagEnd : start;
      stack.length = k; break;
    }
  }, (kind, s, e) => raws.push({ kind, start: s, end: e }));
  stack.forEach(r => { r.end = src.length; });
  parts.push(src.slice(last));
  return { html: parts.join(''), ranges, raws };
}

