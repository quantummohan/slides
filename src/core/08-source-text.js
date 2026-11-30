/* ---------- source text helpers (attributes, inline style, colors, relative paths) ---------- */
const ATTR_RE = () => /([^\s"'<>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+?)(?=\s|\/?>|$)))?/g;
function tagGetAttr(tag, name) {
  const re = ATTR_RE(); re.lastIndex = (tag.match(/^<\s*[^\s>\/]*/) || [''])[0].length;
  for (let m; (m = re.exec(tag));)
    if (m[1].toLowerCase() === name.toLowerCase()) {
      const v = m[2] != null ? m[2] : m[3] != null ? m[3] : m[4] != null ? m[4] : '';
      return v.replace(/&(quot|#39|amp|lt|gt);/g, (_, e) => ({ quot: '"', '#39': "'", amp: '&', lt: '<', gt: '>' })[e]);
    }
  return null;
}
/* Sets (or with null removes) one attribute in an opening-tag string, leaving everything else byte-for-byte. */
function tagSetAttr(tag, name, value) {
  const re = ATTR_RE(); re.lastIndex = (tag.match(/^<\s*[^\s>\/]*/) || [''])[0].length;
  const enc = v => String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  for (let m; (m = re.exec(tag));)
    if (m[1].toLowerCase() === name.toLowerCase()) {
      if (value == null) return tag.slice(0, m.index).replace(/\s+$/, '') + tag.slice(m.index + m[0].length);
      return tag.slice(0, m.index) + m[1] + '="' + enc(value) + '"' + tag.slice(m.index + m[0].length);
    }
  if (value == null) return tag;
  const i = tag.search(/\s*\/?>$/), at = i < 0 ? tag.length : i;
  return tag.slice(0, at) + ' ' + name + '="' + enc(value) + '"' + tag.slice(at);
}
function styleParse(str) {
  const out = []; let cur = '', q = '', d = 0, c = -1;
  const flush = () => {
    if (c >= 0) { const p = cur.slice(0, c).trim(), v = cur.slice(c + 1).trim(); if (p && v) out.push([p.startsWith('--') ? p : p.toLowerCase(), v]); }
    cur = ''; c = -1;
  };
  str = String(str == null ? '' : str);
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === '\\' && i + 1 < str.length) { cur += ch + str[++i]; continue; }
    if (q) { if (ch === q) q = ''; }
    else if (ch === '"' || ch === "'") q = ch;
    else if (ch === '(') d++;
    else if (ch === ')') d = Math.max(0, d - 1);
    else if (!d && ch === ';') { flush(); continue; }
    else if (!d && ch === ':' && c < 0) c = cur.length;
    cur += ch;
  }
  flush();
  return out;
}
function styleSet(str, props) {
  let list = styleParse(str);
  for (const [k0, v] of Object.entries(props)) {
    const k = k0.startsWith('--') ? k0 : k0.toLowerCase().trim(), i = list.findIndex(e => e[0] === k);
    if (v == null || v === '') list = list.filter(e => e[0] !== k);
    else if (i >= 0) list[i][1] = String(v).trim();
    else list.push([k, String(v).trim()]);
  }
  return list.map(([p, v]) => p + ': ' + v).join('; ');
}
function cssColorToHex(str) {
  const s = String(str == null ? '' : str).trim().toLowerCase(); let r, g, b, a = 1, m;
  if ((m = s.match(/^#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/))) {
    let x = m[1]; if (x.length < 5) x = x.split('').map(c => c + c).join('');
    [r, g, b] = [0, 2, 4].map(i => parseInt(x.substr(i, 2), 16));
    if (x.length === 8) a = parseInt(x.substr(6, 2), 16) / 255;
  } else if ((m = s.match(/^rgba?\(([^)]*)\)$/))) {
    const p = m[1].split(/[\s,\/]+/).filter(Boolean);
    if (p.length < 3 || p.length > 4) return null;
    const n = (x, k) => (x.endsWith('%') ? parseFloat(x) * k / 100 : Number(x));
    [r, g, b] = p.slice(0, 3).map(x => n(x, 255));
    if (p[3] != null) a = n(p[3], 1);
  } else return null;
  if ([r, g, b, a].some(Number.isNaN) || a <= 0) return null;
  return '#' + [r, g, b].map(x => Math.round(Math.min(255, Math.max(0, x))).toString(16).padStart(2, '0')).join('');
}
/* Path of `to` as written from a file in folder `fromDir` (both deck-relative). */
function relPath(fromDir, to) {
  const a = String(fromDir || '').split('/').filter(Boolean), b = String(to).split('/');
  let k = 0; while (k < a.length && k < b.length - 1 && a[k] === b[k]) k++;
  return '../'.repeat(a.length - k) + b.slice(k).join('/');
}

