/* ---------- hidden slides: a file name starting with "_" is skipped while presenting ----------
   The flag lives in the name itself, so it survives reopening from files, other browsers and combined.html. */
const HIDE_PREFIX = '_';
const isHiddenPath = p => baseName(String(p)).startsWith(HIDE_PREFIX);
/* the same slide with the prefix added or removed (folder part untouched) */
function toggleHiddenName(p) {
  const d = dirOf(p), b = baseName(p);
  return d + (b.startsWith(HIDE_PREFIX) ? b.slice(HIDE_PREFIX.length) : HIDE_PREFIX + b);
}
/* next index from `from` in `dir` whose slide is not hidden; null when there is none (never loops) */
function nextVisible(slides, from, dir) {
  for (let i = from + dir; i >= 0 && i < slides.length; i += dir) if (!isHiddenPath(slides[i])) return i;
  return null;
}
const firstVisible = slides => nextVisible(slides, -1, 1);
/* the same page with an empty body: keeps <head> (styles, links, fonts) and the <body ...> tag with its attributes */
function shellFrom(html) {
  const src = String(html || ''), b = /<body\b[^>]*>/i.exec(src);
  let head;
  if (b) head = src.slice(0, b.index + b[0].length);
  else { const he = /<\/head\s*>/i.exec(src); if (!he) return ''; head = src.slice(0, he.index + he[0].length) + '\n<body>'; }
  return head.replace(/<title\b[^>]*>[\s\S]*?<\/title\s*>/i, '<title>New slide</title>') + '\n  \n</body>\n</html>\n';
}
const lastVisible = slides => nextVisible(slides, slides.length, -1);

const escRe = v => String(v).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/* every saved preference in one place: [default, validator]; anything invalid or unknown falls back to the default */
const isBool = v => typeof v === 'boolean';
const isKeyList = v => Array.isArray(v) && v.length <= 40 && v.every(k => typeof k === 'string' && /^[\w-]{1,24}$/.test(k));
const inRange = (lo, hi, int) => v => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi && (!int || Number.isInteger(v));
const SETTINGS_SCHEMA = Object.freeze({
  theme: ['auto', v => v === 'auto' || v === 'light' || v === 'dark'],
  accent: ['graphite', v => typeof v === 'string' && (typeof SlidesAccent === 'undefined' || SlidesAccent.valid(v))], /* preset id or #rrggbb */
  fade: [true, isBool],
  countdown: [0, inRange(0, LIMITS.countdownMax, true)],
  autoReload: [true, isBool],
  edMode: ['design', v => v === 'design' || v === 'pick' || v === 'off'],
  edCode: [false, isBool], /* code pane; off by default so a new user starts on the slide itself (Design mode) */
  edLeft: [300, inRange(240, 560)],
  edTop: [null, v => v === null || inRange(15, 88)(v)],
  dsOrder: [[], v => isKeyList(v)], /* Format pane: box order, top to bottom (data-sec keys); boxes not listed keep their place at the end */
  dsClosed: [['fill', 'align', 'pos', 'adv'], v => isKeyList(v)], /* Format pane: boxes shown collapsed */
  nextKind: ['blank', v => v === 'blank' || v === 'style' || v === 'starter' || v === 'copy'],
  ovSize: [320, inRange(180, 520, true)], /* overview thumbnail width, px */
  navLabels: [true, isBool], /* toolbar buttons show their names beside the icons; off = icons only */
  miniBar: [true, isBool], /* toolbar folds to a page-number chip (bottom right) when the pointer is away (M) */
  progColor: ['blue', v => ['blue', 'cyan', 'teal', 'green', 'amber', 'orange', 'red', 'pink', 'violet', 'accent'].includes(v)] /* deck progress line */
});
function sanitizeSettings(raw) {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}, out = {};
  for (const [k, [def, ok]] of Object.entries(SETTINGS_SCHEMA)) out[k] = ok(src[k]) ? src[k] : def;
  return out;
}

