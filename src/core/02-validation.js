/* ---------- validation ---------- */
const BAD_CHARS = /[<>:"|?*\u0000-\u001f\\]/;
const RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i;
function validateSlidePath(input) {
  let p = String(input == null ? '' : input).trim().replace(/\\/g, '/').replace(/\/{2,}/g, '/');
  const fail = error => ({ ok: false, error });
  if (!p) return fail('Enter a file name.');
  if (p.startsWith('/')) return fail('Use a path inside the presentation folder, without a leading /.');
  if (p.endsWith('/')) return fail('Add a file name after the folder.');
  if (!/\.[^./]+$/.test(baseName(p))) p += '.html';
  if (p.length > LIMITS.pathLen) return fail('Keep the path under ' + LIMITS.pathLen + ' characters.');
  const segs = p.split('/');
  if (segs.length - 1 > LIMITS.maxDepth) return fail('Folders can nest at most ' + LIMITS.maxDepth + ' deep.');
  for (const s of segs) {
    if (s === '.' || s === '..') return fail('The path cannot contain . or .. folders.');
    if (s.startsWith('.')) return fail('Names cannot start with a dot; hidden files are not read.');
    if (BAD_CHARS.test(s)) return fail('Remove these characters: < > : " | ? * \\');
    if (RESERVED.test(s)) return fail('"' + s + '" is a reserved name on Windows.');
    if (/[. ]$/.test(s)) return fail('Names cannot end with a dot or a space.');
    if (SKIP_DIRS.has(s)) return fail('"' + s + '" folders are skipped when reading a presentation.');
  }
  if (!isSlidePath(p)) return fail('Slides must be .html or .htm files.');
  return { ok: true, path: p };
}
function validateCountdown(v) {
  const s = String(v == null ? '' : v).trim();
  if (s === '') return { ok: true, value: 0 };
  if (!/^\d+$/.test(s)) return { ok: false, error: 'Use whole minutes, 0 to ' + LIMITS.countdownMax + '.' };
  const n = parseInt(s, 10);
  if (n > LIMITS.countdownMax) return { ok: false, error: 'The countdown can be at most ' + LIMITS.countdownMax + ' minutes.' };
  return { ok: true, value: n };
}
/* Slide number (1-based), file name, path, or a unique part of a name or title. */
function parseJump(input, slides, titles) {
  const q = String(input == null ? '' : input).trim();
  if (!slides.length) return { error: 'This presentation has no slides.' };
  if (!q) return { error: 'Type a slide number or name.' };
  if (/^\d+$/.test(q)) {
    const n = parseInt(q, 10);
    return n >= 1 && n <= slides.length ? { index: n - 1 } : { error: 'Pick a number from 1 to ' + slides.length + '.' };
  }
  const lq = q.toLowerCase(), t = titles || [];
  const exact = slides.findIndex((p, i) => stem(p).toLowerCase() === lq || p.toLowerCase() === lq || (t[i] || '').toLowerCase() === lq);
  if (exact >= 0) return { index: exact };
  const hits = searchSlides(q, slides, titles);
  if (hits.length === 1) return { index: hits[0] };
  if (hits.length > 1) return { error: '"' + q + '" matches ' + hits.length + ' slides. Pick one below or type more.' };
  return { error: 'No slide matches "' + q + '".' };
}
function searchSlides(q, slides, titles) {
  const lq = String(q || '').trim().toLowerCase(), t = titles || [];
  if (!lq) return slides.map((p, i) => i);
  if (/^\d+$/.test(lq)) { const n = parseInt(lq, 10) - 1; return n >= 0 && n < slides.length ? [n] : []; }
  const pre = [], sub = [];
  slides.forEach((p, i) => {
    const s = stem(p).toLowerCase(), title = (t[i] || '').toLowerCase();
    if (s.startsWith(lq) || title.startsWith(lq)) pre.push(i);
    else if (p.toLowerCase().includes(lq) || title.includes(lq)) sub.push(i);
  });
  return pre.concat(sub);
}

