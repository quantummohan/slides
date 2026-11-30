(function (root) {
'use strict';

/* ---------- expected failures ----------
   Things that may legitimately fail (a frame already gone, storage blocked, a file changed on disk) go through
   ignore() instead of an empty catch, so nothing is hidden: add ?debug to the URL, or run
   localStorage.setItem('slides.debug', '1'), and each one is logged to the console with where it happened. */
const DEBUG = (() => { try { return /[?&]debug\b/.test(location.search) || localStorage.getItem('slides.debug') === '1'; } catch (e) { return false; } })();
const ignore = (e, where) => { if (DEBUG) console.debug('[slides] ignored (' + where + '):', e); };

/* ---------- small utilities ---------- */
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* Safe HTML building: html`<h2>${title}</h2>${raw(trustedMarkup)}` escapes every ${…} value unless it is wrapped
   in raw(), so text from a file or a slide can never turn into markup. Arrays are joined. The result is raw(),
   so templates nest; use String(result) (or assign it to innerHTML, which calls toString) to get the text. */
class Raw { constructor(s) { this.s = String(s); } toString() { return this.s; } }
const raw = s => (s instanceof Raw ? s : new Raw(s == null ? '' : s));
const htmlPart = v => (v instanceof Raw ? v.s : Array.isArray(v) ? v.map(htmlPart).join('') : esc(v));
const html = (strings, ...vals) => new Raw(strings.reduce((o, s, i) => o + s + (i < vals.length ? htmlPart(vals[i]) : ''), ''));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/* debounced call that can also be cancelled, flushed now (e.g. when the tab closes) and asked whether it is still waiting */
function debounce(fn, ms) {
  let t = 0, args = null;
  const d = (...a) => { clearTimeout(t); args = a; t = setTimeout(() => { const x = args; args = null; fn(...x); }, ms); };
  d.cancel = () => { clearTimeout(t); args = null; };
  d.flush = () => { if (!args) return undefined; clearTimeout(t); const x = args; args = null; return fn(...x); };
  Object.defineProperty(d, 'pending', { get: () => !!args });
  return d;
}
const safeJSON = v => JSON.stringify(v).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
function hashStr(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');

/* ---------- paths ---------- */
const LIMITS = Object.freeze({ maxDepth: 4, pathLen: 200, footer: 120, note: 20000, countdownMax: 600, exportEmbedMax: 8 * 1048576, deckFileMax: 256 * 1048576, history: 100 });
const SKIP_DIRS = new Set(['node_modules', '.git', '.trash']);
const isSlidePath = p => /\.html?$/i.test(p);
const dirOf = p => p.slice(0, p.lastIndexOf('/') + 1);
const baseName = p => p.slice(p.lastIndexOf('/') + 1);
const stem = p => baseName(p).replace(/\.[^.]+$/, '');
const extOf = p => { const m = /\.([^./]+)$/.exec(p); return m ? m[1].toLowerCase() : ''; };

/* Resolves `ref` against `baseDir` inside the deck. Returns null when it escapes the deck root or is empty. */
function normPath(baseDir, ref) {
  let r = String(ref == null ? '' : ref).replace(/\\/g, '/');
  try { r = decodeURI(r); } catch (e) { ignore(e, 'keep the raw text when it is not valid percent-encoding'); }
  const parts = r.startsWith('/') ? [] : String(baseDir || '').split('/').filter(Boolean);
  for (const seg of r.split('/')) {
    if (!seg || seg === '.') continue;
    if (seg === '..') { if (!parts.length) return null; parts.pop(); } else parts.push(seg);
  }
  return parts.length ? parts.join('/') : null;
}
/* A reference a slide might make to a deck file; null for absolute URLs, anchors, data:, template syntax. */
function parseRef(raw) {
  const t = String(raw == null ? '' : raw).trim();
  if (!t || /^(?:[a-z][a-z0-9+.\-]*:|\/\/|#|\{\{|\$\{|<|%)/i.test(t)) return null;
  const h = t.indexOf('#'), q = t.indexOf('?');
  const cut = Math.min(h < 0 ? t.length : h, q < 0 ? t.length : q);
  const path = t.slice(0, cut);
  return path ? { path, hash: h >= 0 ? t.slice(h) : '' } : null;
}
/* Whether a file found while reading a folder belongs to the deck (hidden files and tool folders are skipped). */
function acceptPath(p) {
  const segs = String(p || '').split('/');
  if (!p || segs.length - 1 > LIMITS.maxDepth) return false;
  return segs.every((s, i) => s && !s.startsWith('.') && !(i < segs.length - 1 && SKIP_DIRS.has(s)));
}

/* Calls fn(rawRef) for every URL-bearing spot in HTML or CSS text; a non-null return replaces it. */
function replaceRefs(text, isCss, fn) {
  const css = t => t
    .replace(/url\(\s*(['"]?)([^'")]*?)\1\s*\)/gi, (m, q, u) => { const r = fn(u); return r == null ? m : 'url(' + q + r + q + ')'; })
    .replace(/@import\s+(['"])([^'"]+)\1/gi, (m, q, u) => { const r = fn(u); return r == null ? m : '@import ' + q + r + q; });
  if (isCss) return css(text);
  text = text.replace(/(\s(?:src|href|poster|data|xlink:href|background)\s*=\s*)(?:(["'])([\s\S]*?)\2|([^\s"'=<>`]+))/gi, (m, pre, q, v1, v2) => {
    const r = fn(q ? v1 : v2); if (r == null) return m; return pre + (q || '"') + r + (q || '"');
  });
  text = text.replace(/(\s(?:srcset|imagesrcset)\s*=\s*)(["'])([\s\S]*?)\2/gi, (m, pre, q, v) => {
    if (/data:/i.test(v)) return m;
    let changed = false;
    const out = v.split(',').map(part => {
      const mm = /^(\s*)(\S+)([\s\S]*)$/.exec(part); if (!mm) return part;
      const r = fn(mm[2]); if (r == null) return part; changed = true; return mm[1] + r + mm[3];
    }).join(',');
    return changed ? pre + q + out + q : m;
  });
  return css(text);
}

