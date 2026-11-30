/* ---------- text helpers ---------- */
function cleanText(t) {
  const lines = String(t || '').replace(/\r/g, '').split('\n');
  while (lines.length && !lines[0].trim()) lines.shift();
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  const ind = Math.min.apply(null, lines.filter(l => l.trim()).map(l => /^\s*/.exec(l)[0].length).concat([1e9]));
  return lines.map(l => l.slice(Math.min(ind, l.length))).join('\n').trim();
}
const pad2 = n => String(n).padStart(2, '0');
function fmtTime(ms) {
  const s = Math.floor(Math.max(0, ms) / 1000), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60;
  return (h ? h + ':' + pad2(m) : pad2(m)) + ':' + pad2(x);
}
/* Count-up, or countdown with "behind" (slower than the slide pace) and "over" (past zero). */
function timerView(elapsedMs, countdownMin, index, total) {
  const tgt = (+countdownMin || 0) * 60000;
  if (!tgt) return { text: fmtTime(elapsedMs), cls: '' };
  const rem = tgt - elapsedMs;
  if (rem < 0) return { text: '+' + fmtTime(-rem), cls: 'over' };
  const done = total ? (index + 1) / total : 1;
  return { text: fmtTime(rem), cls: elapsedMs / tgt > done ? 'behind' : '' };
}
/* A name that sorts right after `cur` (slide2 -> slide2.5), else "<name>-new.html". */
/* Name for a new slide, which is always added at the end: the next whole number after the highest one in use
   (slide1..slide4 -> slide5, 01-intro..10-last -> 11, zero padding kept). To place a slide in between, rename it
   (e.g. slide1.5); the natural sort understands decimals. A name without a number continues as name-2, name-3. */
function nextSlideName(cur, slides, exists) {
  const plain = p => (isHiddenPath(p) ? toggleHiddenName(p) : p);
  const free = n => !exists(n) && !exists(toggleHiddenName(n));
  if (!cur) { let k = 1; while (!free('slide-' + k + '.html')) k++; return 'slide-' + k + '.html'; }
  const base = plain(cur), dir = dirOf(base), s = stem(base), m = /(\d+)(?:\.\d+)?(?!.*\d)/.exec(s);
  const pre = m ? s.slice(0, m.index) : s + '-', width = m ? m[1].length : 1, re = new RegExp('^' + escRe(pre) + '(\\d+)');
  let max = m ? 0 : 1;
  for (const p of slides) { if (dirOf(p) !== dir) continue; const x = re.exec(stem(plain(p))); if (x) max = Math.max(max, parseInt(x[1], 10)); }
  let n = max + 1, name;
  while (!free(name = dir + pre + String(n).padStart(width, '0') + '.html')) n++;
  return name;
}
function copyName(path, exists) {
  const dir = dirOf(path), ext = extOf(path) || 'html';
  let n = dir + stem(path) + '-copy.' + ext, k = 2;
  while (exists(n)) n = dir + stem(path) + '-copy-' + (k++) + '.' + ext;
  return n;
}

