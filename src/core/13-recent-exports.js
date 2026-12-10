/* ---------- recent decks: entries are { kind: 'folder'|'files', name, label, handles: [FileSystemHandle], time }.
   Handles live in IndexedDB; these helpers only shape the list, so they stay testable without a browser. */
const RECENT_MAX = 5;
const recentLabel = names => (names[0] || 'Untitled') + (names.length > 1 ? ' +' + (names.length - 1) + ' more' : '');
function sanitizeRecent(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.filter(e => e && (e.kind === 'folder' || e.kind === 'files') && Array.isArray(e.handles) && e.handles.length && e.handles.every(x => x && typeof x === 'object')
    && typeof e.label === 'string' && Number.isFinite(e.time)).sort((a, b) => b.time - a.time).slice(0, RECENT_MAX);
}
/* same(a, b) -> Promise<bool>. A folder matches the same folder; a file set matches the same first file and count. */
const recentSame = async (a, b) => a.kind === b.kind && a.handles.length === b.handles.length && !!(await a.handles[0].isSameEntry(b.handles[0]).catch(() => false));
async function recentPut(list, entry, same = recentSame, cap = RECENT_MAX) {
  const keep = [];
  for (const e of list) if (!(await same(e, entry))) keep.push(e);
  return [entry].concat(keep).slice(0, cap);
}
function relTime(t, now = Date.now()) {
  const s = Math.max(0, (now - t) / 1000), f = (n, u) => n + ' ' + u + (n === 1 ? '' : 's') + ' ago';
  if (s < 60) return 'just now';
  if (s < 3600) return Math.floor(s / 60) + ' min ago';
  if (s < 86400) return Math.floor(s / 3600) + ' h ago';
  if (s < 172800) return 'yesterday';
  if (s < 86400 * 14) return f(Math.floor(s / 86400), 'day');
  if (s < 86400 * 60) return f(Math.floor(s / 604800), 'week');
  if (s < 86400 * 365) return f(Math.floor(s / 2592000), 'month');
  return f(Math.floor(s / 31536000), 'year');
}

root.SlidesCore = Object.freeze({
  RECENT_MAX, recentLabel, sanitizeRecent, recentSame, recentPut, relTime,
  DEBUG, ignore, esc, html, raw, clamp, debounce, safeJSON, hashStr, plural, LIMITS, SKIP_DIRS,
  isSlidePath, dirOf, baseName, stem, extOf, normPath, parseRef, acceptPath, replaceRefs, relPath,
  natCmp, orderSlides, moveItem, moveBlock, validateSlidePath, validateCountdown, parseJump, searchSlides,
  FORMAT_VERSION, migrate, sanitizeMeta, extractDeckJSON, parseDeckData, DECK_FORMAT, cleanText, fmtTime, timerView, nextSlideName, copyName,
  MIME, mimeOf, History, injectShim, SHIM_CSS, standaloneHTML,
  tagGetAttr, tagSetAttr, styleParse, styleSet, cssColorToHex, VOID_TAGS, COMMENT_OPEN,
  hlHTML, hlCSS, hlJS, scanHTML, instrument, escRe, SETTINGS_SCHEMA, sanitizeSettings,
  HIDE_PREFIX, isHiddenPath, toggleHiddenName, nextVisible, firstVisible, lastVisible, shellFrom
});
})(typeof window !== 'undefined' ? window : globalThis);
