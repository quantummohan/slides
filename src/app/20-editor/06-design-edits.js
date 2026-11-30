  /* ---------- design: every visual edit is a source rewrite through insert(), sharing the code view's undo ---------- */
  const rangeAt = pos => (pos == null ? null : E.ranges.find(r => r.start === pos) || null);
  const escRe = C.escRe;
  function closeStart(r) { const s = ta.value.slice(r.openEnd, r.end), m = new RegExp('</' + escRe(r.name) + '\\s*>$', 'i').exec(s); return m ? r.openEnd + m.index : r.end; }
  function parentRange(r) { let best = null; for (const x of E.ranges) { if (x.start >= r.start) break; if (x.openEnd <= r.start && x.end >= r.end) best = x; } return best; }
  function siblings(r) {
    const p = parentRange(r), lo = p ? p.openEnd : 0, hi = p ? closeStart(p) : ta.value.length, kids = []; let last = -1;
    for (const x of E.ranges) {
      if (x.start < lo) continue; if (x.start >= hi) break; if (x.start < last) continue;
      last = x.end; if (!/^(script|style|template|meta|link|title|base)$/.test(x.name)) kids.push(x);
    }
    return kids;
  }
  const lineOf = (src, s, e) => { const ls = src.lastIndexOf('\n', s - 1) + 1; let le = src.indexOf('\n', e); if (le < 0) le = src.length; return { ls, le, alone: !src.slice(ls, s).trim() && !src.slice(e, le).trim(), indent: /^[ \t]*/.exec(src.slice(ls, s))[0] }; };
  /* map a position reported by an older preview onto the current source (edits made here are logged; any other edit invalidates) */
  function mapPos(pos, ver) {
    if (pos == null || !Number.isFinite(pos)) return null;
    for (const l of E.log) {
      if (l.ver <= ver) continue;
      if (l.bad) return null;
      if (l.s === l.e ? pos >= l.s : pos >= l.e) pos += l.n - (l.e - l.s);
      else if (pos > l.s || (pos === l.s && !l.n)) return null;
    }
    return pos;
  }
  function dsApply(s, e, text, selPos, o = {}) {
    ds.sel = selPos; E.wantEdit = !!o.edit; E.refocus = true; ds.applying = true; ds.now = true;
    try {
      const want = ta.value.slice(0, s) + text + ta.value.slice(e);
      ta.focus({ preventScroll: true }); ta.setSelectionRange(s, e);
      let ok = false; try { ok = document.activeElement === ta && document.execCommand(text ? 'insertText' : 'delete', false, text); } catch (err) { ok = false; }
      if (!ok || ta.value !== want) { ta.value = want; ta.setSelectionRange(s + text.length, s + text.length); ta.dispatchEvent(new Event('input')); }
    } finally { ds.applying = false; ds.now = false; }
    E.log.push({ ver: E.ver, s, e, n: text.length }); if (E.log.length > 80) E.log.shift();
    if (selPos != null) reveal(selPos);
    if (E.frame) try { E.frame.el.contentWindow.focus(); } catch (err) { ignore(err, 'frame gone'); }
  }
  function reveal(pos) { if (pos != null && settings.edCode) CodeView.reveal(pos); }
  /* source edits while text is being typed in the preview wait for that text to be committed first */
  function dsRun(fn) { if (ds.editing && E.frame) { ds.pending.push(fn); dsPost({ deckCmd: 'dfinish' }); } else fn(); }
  function dsFlush() { ds.editing = false; const q = ds.pending; ds.pending = []; q.forEach(fn => fn()); }
  function dsTag(pos) { const r = rangeAt(pos); return r ? { r, tag: ta.value.slice(r.start, r.openEnd) } : null; }
  function dsStyle(pos, props) {
    const t = dsTag(pos); if (!t) return;
    const st = C.styleSet(C.tagGetAttr(t.tag, 'style') || '', props), nt = C.tagSetAttr(t.tag, 'style', st || null);
    if (nt !== t.tag) dsApply(t.r.start, t.r.openEnd, nt, pos);
  }
  function dsAttr(pos, name, val) {
    const t = dsTag(pos); if (!t) return;
    const nt = C.tagSetAttr(t.tag, name, val == null || val === '' ? (name === 'alt' || name === 'src' ? val : null) : val);
    if (nt !== t.tag) dsApply(t.r.start, t.r.openEnd, nt, pos);
  }
  function dsText(pos, html) {
    const r = rangeAt(pos); if (!r || C.VOID_TAGS.has(r.name)) return;
    const s = r.openEnd, e = closeStart(r);
    if (ta.value.slice(s, e) !== html) dsApply(s, e, html, pos);
  }
  function dsDelete(pos) {
    const r = rangeAt(pos); if (!r) return;
    if (/^(html|head|body)$/.test(r.name)) { toast('The <' + r.name + '> element cannot be deleted.'); return; }
    const src = ta.value, L = lineOf(src, r.start, r.end);
    const [s, e] = L.alone ? [L.ls, Math.min(src.length, L.le + 1)] : [r.start, r.end];
    dsApply(s, e, '', null);
    toast('Deleted <' + r.name + '>', { action: 'Undo', onAction: () => dsAct('undo') });
  }
  function bumpCopy(html) { /* pasted / duplicated free-positioned elements land a little down-right of the original */
    const m = /^<[^>]*>/.exec(html); if (!m) return html;
    const tag = m[0], st = C.tagGetAttr(tag, 'style'); if (!st) return html;
    const map = Object.fromEntries(C.styleParse(st));
    if (!/absolute|fixed/.test(map.position || '')) return html;
    const nudge = v => { const x = /^(-?[\d.]+)(%|px)$/.exec((v || '').trim()); return x ? (Math.round((+x[1] + (x[2] === '%' ? 2 : 20)) * 100) / 100) + x[2] : v; };
    const props = {}; if (map.left) props.left = nudge(map.left); if (map.top) props.top = nudge(map.top);
    return C.tagSetAttr(tag, 'style', C.styleSet(st, props)) + html.slice(tag.length);
  }
  function dsInsertAfter(r, html, o) {
    const src = ta.value, L = lineOf(src, r.start, r.end);
    if (L.alone) { const at = L.le; dsApply(at, at, '\n' + L.indent + html, at + 1 + L.indent.length, o); }
    else dsApply(r.end, r.end, html, r.end, o);
  }
  function dsDuplicate(pos) { const r = rangeAt(pos); if (!r || /^(html|head|body)$/.test(r.name)) return; dsInsertAfter(r, bumpCopy(ta.value.slice(r.start, r.end))); }
  function dsCopy(pos, quiet) {
    const r = rangeAt(pos); if (!r || /^(html|head|body)$/.test(r.name)) return false;
    ds.clip = ta.value.slice(r.start, r.end);
    try { navigator.clipboard.writeText(ds.clip).catch(() => {}); } catch (e) { ignore(e, 'clipboard blocked'); }
    if (!quiet) toast('Copied <' + r.name + '>');
    return true;
  }
  function dsPaste(pos) {
    if (!ds.clip) { toast('Nothing copied yet. Select an element and press Ctrl+C.'); return; }
    const r = rangeAt(pos);
    if (r && !/^(html|head|body)$/.test(r.name)) dsInsertAfter(r, bumpCopy(ds.clip));
    else dsInsertInto(bumpCopy(ds.clip), false);
  }
  function dsMove(pos, dir) {
    const r = rangeAt(pos); if (!r) return;
    const kids = siblings(r), i = kids.findIndex(x => x.start === r.start), j = i + dir;
    if (i < 0 || j < 0 || j >= kids.length) { toast(dir < 0 ? 'Already first in its container' : 'Already last in its container'); return; }
    const a = kids[Math.min(i, j)], b = kids[Math.max(i, j)], src = ta.value;
    const text = src.slice(b.start, b.end) + src.slice(a.end, b.start) + src.slice(a.start, a.end);
    dsApply(a.start, b.end, text, dir < 0 ? a.start : a.start + (b.end - b.start) + (b.start - a.end));
  }
  function dsZ(pos, d) {
    const i = ds.info; if (!i) return;
    const z = (parseInt(i.cs['z-index'], 10) || 0) + d, p = { 'z-index': String(z) };
    if (i.cs.position === 'static') p.position = 'relative';
    dsStyle(pos, p);
  }
  function dsInsertInto(html, edit) {
    const src = ta.value;
    let c = rangeAt(ds.stage); if (!c || C.VOID_TAGS.has(c.name)) c = E.ranges.find(x => x.name === 'body') || null;
    if (!c) { const at = src.length, pre = src && !src.endsWith('\n') ? '\n' : ''; dsApply(at, at, pre + html + '\n', at + pre.length, { edit }); return; }
    const at = closeStart(c), L = lineOf(src, at, at), ind = lineOf(src, c.start, c.start).indent + '  ';
    if (!src.slice(L.ls, at).trim()) dsApply(L.ls, L.ls, ind + html + '\n', L.ls + ind.length, { edit });
    else dsApply(at, at, '\n' + ind + html + '\n', at + 1 + ind.length, { edit });
  }
  const DS_NEW = {
    text: p => ['div', p + '; width: 30%; font-size: 28px; line-height: 1.3', 'Double-click to edit text', true],
    heading: p => ['h2', p + '; margin: 0; font-size: 56px; line-height: 1.1', 'Heading', true],
    list: p => ['ul', p + '; width: 34%; margin: 0; padding-left: 1.2em; font-size: 26px; line-height: 1.5', '<li>First point</li><li>Second point</li><li>Third point</li>', true],
    rect: p => ['div', p + '; width: 22%; height: 20%; background: #8ea2ff; border-radius: 12px', '', false],
    ellipse: p => ['div', p + '; width: 14%; height: 24%; background: #b490ff; border-radius: 50%', '', false],
    line: p => ['div', p + '; width: 30%; height: 4px; background: currentColor; border-radius: 2px', '', false],
    button: p => ['a', p + '; display: inline-block; padding: 14px 28px; border-radius: 999px; background: #8ea2ff; color: #05060a; font: 600 22px/1 system-ui, sans-serif; text-decoration: none', 'Button', true, ' href="#"'],
    image: (p, src) => ['img', p + '; width: 30%; height: auto', null, false, ' src="' + esc(src) + '" alt=""']
  };
  function dsInsert(kind, extra) {
    if (!ta.value.trim()) { insert(STARTER, 0, 0); toast('Started from the template so there is a page to design on.'); }
    if (kind === 'image' && extra == null) { Assets.open({ from: dirOf(edPath()), onPick: v => dsInsert('image', v) }); return; }
    dsRun(() => {
      const off = (ds.insN++ % 6) * 3, p = 'position: absolute; left: ' + (34 + off) + '%; top: ' + (36 + off) + '%';
      const [tag, style, body, edit, attrs] = DS_NEW[kind](p, extra);
      dsInsertInto('<' + tag + (attrs || '') + ' style="' + style + '">' + (body == null ? '' : body + '</' + tag + '>'), edit);
    });
  }
  function dsAct(act, pos) {
    if (act === 'undo' || act === 'redo') {
      if (ds.editing) { dsPost({ deckCmd: 'dexec', cmd: act }); return; }
      ta.focus(); ds.now = true; E.refocus = true;
      try { document.execCommand(act); } finally { ds.now = false; }
      if (E.frame) try { E.frame.el.contentWindow.focus(); } catch (e) { ignore(e, 'frame gone'); }
      return;
    }
    dsRun(() => {
      switch (act) {
        case 'delete': dsDelete(pos); break;
        case 'duplicate': dsDuplicate(pos); break;
        case 'copy': dsCopy(pos); break;
        case 'cut': if (dsCopy(pos, true)) dsDelete(pos); break;
        case 'paste': dsPaste(pos); break;
        case 'earlier': dsMove(pos, -1); break;
        case 'later': dsMove(pos, 1); break;
        case 'front': dsZ(pos, 1); break;
        case 'back': dsZ(pos, -1); break;
        case 'clearstyle': dsAttr(pos, 'style', null); break;
      }
    });
  }

