/* ---------- syntax highlighting (HTML with embedded CSS and JS) ---------- */
const VOID_TAGS = new Set('area base br col embed hr img input link meta param source track wbr'.split(' '));
const RAW_TAGS = new Set(['script', 'style', 'textarea', 'title']);
const JS_KW = new Set('async await break case catch class const continue debugger default delete do else export extends finally for from function get if import in instanceof let new of return set static super switch throw try typeof var void while with yield'.split(' '));
const JS_LIT = new Set('true false null undefined this NaN Infinity'.split(' '));
const COMMENT_OPEN = '\x3C!--';
const sp = (cls, s) => (s ? '<span class="t-' + cls + '">' + esc(s) + '</span>' : '');
function findTagEnd(src, i) { let q = null; for (; i < src.length; i++) { const c = src[i]; if (q) { if (c === q) q = null; } else if (c === '"' || c === "'") q = c; else if (c === '>') return i + 1; } return src.length; }
function rawEnd(src, name, from) { const re = new RegExp('</' + name + '\\s*>', 'ig'); re.lastIndex = from; const m = re.exec(src); return m ? m.index : src.length; }
function hlHTML(src) {
  let out = '', i = 0; const n = src.length;
  while (i < n) {
    const lt = src.indexOf('<', i);
    if (lt < 0) { out += esc(src.slice(i)); break; }
    out += esc(src.slice(i, lt)); i = lt;
    if (src.startsWith(COMMENT_OPEN, i)) { const e = src.indexOf('-->', i + 4), end = e < 0 ? n : e + 3; out += sp('com', src.slice(i, end)); i = end; continue; }
    if (src[i + 1] === '!' || src[i + 1] === '?') { const e = src.indexOf('>', i), end = e < 0 ? n : e + 1; out += sp('doc', src.slice(i, end)); i = end; continue; }
    const m = /^<(\/?)([a-zA-Z][\w:.-]*)/.exec(src.slice(i, i + 80));
    if (!m) { out += '&lt;'; i++; continue; }
    const name = m[2].toLowerCase(), start = i;
    out += sp('pun', '<' + m[1]) + sp('tag', m[2]); i += m[0].length;
    let afterEq = false;
    while (i < n) {
      const c = src[i];
      if (c === '>') { out += sp('pun', '>'); i++; break; }
      if (c === '/' && src[i + 1] === '>') { out += sp('pun', '/>'); i += 2; break; }
      if (/\s/.test(c)) { let j = i; while (j < n && /\s/.test(src[j])) j++; out += esc(src.slice(i, j)); i = j; continue; }
      if (c === '"' || c === "'") { const e = src.indexOf(c, i + 1), end = e < 0 ? n : e + 1; out += sp('str', src.slice(i, end)); i = end; afterEq = false; continue; }
      if (c === '=') { out += sp('pun', '='); i++; afterEq = true; continue; }
      if (c === '<') break;
      let j = i; while (j < n && !/[\s=>"'<]/.test(src[j]) && !(src[j] === '/' && src[j + 1] === '>')) j++;
      if (j === i) j = i + 1;
      out += sp(afterEq ? 'str' : 'attr', src.slice(i, j)); afterEq = false; i = j;
    }
    if (!m[1] && RAW_TAGS.has(name)) {
      const e = rawEnd(src, name, i), body = src.slice(i, e), tag = src.slice(start, i);
      if (name === 'style') out += hlCSS(body);
      else if (name === 'script' && !/type\s*=\s*["']?(?!(?:text\/javascript|module|application\/javascript|application\/json|importmap)["'\s>])[^"'\s>]/i.test(tag)) out += hlJS(body);
      else out += esc(body);
      i = e;
    }
  }
  return out;
}
function hlCSS(s) {
  let out = '', i = 0, depth = 0, declStart = false; const n = s.length;
  const re = /\/\*[\s\S]*?(?:\*\/|$)|"(?:\\.|[^"\\])*"?|'(?:\\.|[^'\\])*'?|@[\w-]+|#[\da-fA-F]{3,8}\b|-?\d*\.?\d+(?:[a-z%]+)?|[\w-]+|\s+|[\s\S]/y;
  while (i < n) {
    re.lastIndex = i; const t = re.exec(s)[0]; i += t.length;
    const c = t[0];
    if (t.startsWith('/*')) out += sp('com', t);
    else if (c === '"' || c === "'") out += sp('str', t);
    else if (c === '@') { out += sp('at', t); declStart = false; }
    else if (c === '{') { depth++; declStart = true; out += sp('pun', t); }
    else if (c === '}') { depth = Math.max(0, depth - 1); declStart = depth > 0; out += sp('pun', t); }
    else if (c === ';') { declStart = depth > 0; out += sp('pun', t); }
    else if (/\s/.test(c)) out += t;
    else if (depth === 0) out += sp('sel', t);
    else if (declStart && /^[\w-]+$/.test(t) && /^\s*:/.test(s.slice(i, i + 40)) && !/^\s*:[^;{}]*\{/.test(s.slice(i, i + 200))) { out += sp('prop', t); declStart = false; }
    else if (declStart && /^[\w.#:\[\]*>~+-]/.test(t) && /^[^;{}]*\{/.test(s.slice(i - t.length, i + 200))) out += sp('sel', t);
    else if (/^(#[\da-fA-F]{3,8}|-?\d*\.?\d+[a-z%]*)$/.test(t)) { out += sp('num', t); declStart = false; }
    else if (t === '!' && s.startsWith('important', i)) { out += sp('kw', '!important'); i += 9; }
    else if (/^[\w-]+$/.test(t) && s[i] === '(') out += sp('fn', t);
    else if (/^[\w-]+$/.test(t)) { out += esc(t); declStart = false; }
    else out += sp('pun', t);
  }
  return out;
}
function hlJS(s) {
  let out = '', i = 0; const n = s.length;
  const re = /\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$)|"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?|`(?:\\[\s\S]|[^`\\])*`?|0[xX][\da-fA-F]+|\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?|[A-Za-z_$][\w$]*|\s+|[\s\S]/y;
  while (i < n) {
    re.lastIndex = i; const t = re.exec(s)[0]; i += t.length;
    const c = t[0];
    if (t.startsWith('//') || t.startsWith('/*')) out += sp('com', t);
    else if (c === '"' || c === "'" || c === '`') out += sp('str', t);
    else if (/\d/.test(c)) out += sp('num', t);
    else if (/[A-Za-z_$]/.test(c)) out += JS_KW.has(t) ? sp('kw', t) : JS_LIT.has(t) ? sp('lit', t) : /^\s*\(/.test(s.slice(i, i + 20)) ? sp('fn', t) : esc(t);
    else if (/\s/.test(c)) out += t;
    else out += sp('pun', t);
  }
  return out;
}

