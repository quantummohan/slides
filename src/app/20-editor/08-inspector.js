  /* ---------- inspector ---------- */
  const DS_NUM = v => { const n = parseFloat(v); return isNaN(n) ? '' : String(Math.round(n * 100) / 100); };
  function dsInline(pos) { const t = dsTag(pos); return t ? { tag: t.tag, style: Object.fromEntries(C.styleParse(C.tagGetAttr(t.tag, 'style') || '')) } : { tag: '', style: {} }; }
  function dsOnSel(x) {
    ds.info = x; ds.sel = x ? x.pos : null;
    if (x && !ds.editing && document.activeElement !== ta) reveal(x.pos);
    dsRender();
  }
  function dsRender() {
    const i = ds.info, has = !!(i && rangeAt(i.pos));
    footRender();
    $('#ds-none').hidden = has; $$('.ds-sel', dsPanel).forEach(b => { b.hidden = !has; });
    $('#ds-rt').hidden = !ds.editing;
    if (!has) return;
    const { tag, style } = dsInline(i.pos), cs = i.cs || {};
    $('#ds-name').textContent = '<' + i.label + '>';
    const trail = $('#ds-trail'); trail.replaceChildren();
    (Array.isArray(i.trail) ? i.trail : []).forEach((t, k) => {
      if (k) trail.append(h('span', { text: '›', 'aria-hidden': 'true' }));
      trail.append(h('button', { type: 'button', 'data-sel': t.pos, text: String(t.label).slice(0, 40), title: 'Select ' + t.label }));
    });
    $$('[data-g]', dsPanel).forEach(g => { const k = g.dataset.g; g.hidden = k === 'text' ? !i.text : k === 'img' ? i.tag !== 'img' : k === 'link' ? i.tag !== 'a' : k === 'lay' ? i.body : false; });
    $$('[data-do="edit"]', dsPanel).forEach(b => { b.disabled = !i.editable; });
    $$('[data-do="delete"],[data-do="duplicate"],[data-do="earlier"],[data-do="later"],[data-do="free"],[data-align]', dsPanel).forEach(b => { b.disabled = i.body; });
    $('[data-do="free"]', dsPanel).hidden = !!(i.lay && i.lay.abs);
    for (const f of $$('[data-css]', dsPanel)) {
      if (f === document.activeElement) continue;
      const prop = f.dataset.css, iv = style[prop], cv = cs[prop], v = iv != null ? iv : cv;
      if (f.type === 'color') f.value = C.cssColorToHex(iv != null ? iv : cv) || (prop === 'color' ? '#ffffff' : '#000000');
      else if (f.type === 'range') f.value = Math.round(parseFloat(v == null ? 1 : v) * 100);
      else if (f.type === 'number') {
        if (prop === 'line-height' && iv == null) { const fs = parseFloat(cs['font-size']), lh = parseFloat(cv); f.value = lh && fs ? DS_NUM(lh / fs) : ''; }
        else if (prop === 'z-index') f.value = v === 'auto' ? '' : DS_NUM(v);
        else f.value = v === 'normal' || v === 'none' ? '' : DS_NUM(v);
      } else if (f.tagName === 'SELECT') {
        const opts = Array.from(f.options).map(o => o.value);
        f.value = iv != null && opts.includes(iv) ? iv : prop === 'font-weight' && opts.includes(String(cv)) ? String(cv) : prop === 'border-style' && opts.includes(cv) ? cv : prop === 'object-fit' && opts.includes(cv) ? cv : '';
      } else f.value = iv != null ? iv : prop === 'background' ? (cs['background-image'] && cs['background-image'] !== 'none' ? cs['background-image'] : C.cssColorToHex(cv) ? cv : '') : cv || '';
    }
    $('#ds-op').textContent = Math.round(parseFloat(cs.opacity) * 100) + '%';
    const tog = { 'font-weight': +cs['font-weight'] >= 600, 'font-style': cs['font-style'] === 'italic', 'text-decoration': /underline/.test(cs['text-decoration'] || '') };
    $$('[data-tog]', dsPanel).forEach(b => b.setAttribute('aria-pressed', String(!!tog[b.dataset.tog])));
    const al = cs['text-align'] === 'start' ? 'left' : cs['text-align'] === 'end' ? 'right' : cs['text-align'];
    $$('[data-set]', dsPanel).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === al)));
    const pal = (Array.isArray(i.palette) ? i.palette : []).filter(c => C.cssColorToHex(c));
    $$('[data-sw]', dsPanel).forEach(box => box.replaceChildren(...pal.map(c => (b => (b.style.setProperty('--sw', c), b))(h('button', { type: 'button', 'data-color': c, title: c, 'aria-label': 'Use ' + c })))));
    const L = i.lay;
    if (L) {
      $$('[data-lay]', dsPanel).forEach(f => { if (f !== document.activeElement) f.value = L[f.dataset.lay] == null ? '' : L[f.dataset.lay]; });
      $('#ds-units').textContent = L.abs ? 'Free-positioned: X / Y / W / H in % of its container' : 'In the page flow: X / Y offset and W / H in px';
    }
    $$('[data-attr]', dsPanel).forEach(f => { if (f !== document.activeElement) f.value = C.tagGetAttr(tag, f.dataset.attr) || ''; });
    $('#ds-frag').checked = /(^|\s)fragment(\s|$)/.test(C.tagGetAttr(tag, 'class') || ''); $('#ds-frag').disabled = i.body;
  }
  function fieldVal(f) {
    if (f.type === 'color') return f.value;
    if (f.type === 'range') return String(f.value * (+f.dataset.scale || 1));
    if (f.type === 'number') { if (f.value === '') return null; const n = Number(f.value); return Number.isFinite(n) ? n + (f.dataset.unit || '') : undefined; }
    return f.value.trim() || null;
  }
  function layProps(key, v) {
    const L = ds.info && ds.info.lay; if (!L) return null;
    const n = v === '' ? null : Number(v); if (n != null && !Number.isFinite(n)) return null;
    const u = L.abs ? '%' : 'px';
    if (L.abs) return { x: { left: n == null ? null : n + u }, y: { top: n == null ? null : n + u }, w: { width: n == null ? null : n + u }, h: { height: n == null ? null : n + u } }[key];
    const x = key === 'x' ? (n || 0) : L.x, y = key === 'y' ? (n || 0) : L.y;
    if (key === 'x' || key === 'y') return { translate: x || y ? x + 'px ' + y + 'px' : null };
    return key === 'w' ? { width: n == null ? null : n + u } : { height: n == null ? null : n + u };
  }
  dsPanel.addEventListener('input', e => {
    const f = e.target, pos = ds.sel; if (pos == null || !ds.info) return;
    if (f.dataset.css) { const v = fieldVal(f); if (v === undefined) return; if (f.type === 'range') $('#ds-op').textContent = f.value + '%'; dsPost({ deckCmd: 'dstyle', pos, props: { [f.dataset.css]: v } }); }
    else if (f.dataset.lay) { const p = layProps(f.dataset.lay, f.value); if (p) dsPost({ deckCmd: 'dstyle', pos, props: p }); }
  });
  dsPanel.addEventListener('change', e => {
    const f = e.target, pos = ds.sel; if (pos == null) return;
    if (f.dataset.css) {
      const prop = f.dataset.css, v = fieldVal(f);
      if (v === undefined) { toast('Enter a number.', { type: 'error' }); dsRender(); return; }
      dsRun(() => dsStyle(pos, prop === 'background' ? { background: v, 'background-color': null } : { [prop]: v }));
    } else if (f.dataset.lay) { const p = layProps(f.dataset.lay, f.value); if (p) dsRun(() => dsStyle(pos, p)); else dsRender(); }
    else if (f.dataset.attr) {
      const name = f.dataset.attr, v = f.value.trim();
      if (name === 'id' && v && !/^[A-Za-z][\w-]*$/.test(v)) { toast('An id starts with a letter and has only letters, digits, - and _.', { type: 'error' }); dsRender(); return; }
      if (name === 'href' && v && validLink(v)) { toast(validLink(v), { type: 'error' }); dsRender(); return; }
      dsRun(() => dsAttr(pos, name, v));
    } else if (f.id === 'ds-frag') {
      const on = f.checked;
      dsRun(() => { const t = dsTag(pos); if (!t) return; const c = (C.tagGetAttr(t.tag, 'class') || '').split(/\s+/).filter(k => k && k !== 'fragment'); if (on) c.push('fragment'); dsAttr(pos, 'class', c.join(' ') || null); });
    }
  });
  dsPanel.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); e.target.blur(); }
    else if (e.key === 'Escape' && e.target.matches('input,select')) { e.stopPropagation(); e.target.blur(); }
  });
  dsPanel.addEventListener('pointerdown', e => { if (e.target.closest('[data-x]')) e.preventDefault(); }); /* keep the text selection inside the preview */
  dsPanel.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    const pos = ds.sel;
    if (b.dataset.ins) { dsInsert(b.dataset.ins); return; }
    if (b.dataset.x) {
      let val = null;
      if (b.dataset.x === 'createLink') { val = await promptDialog({ title: 'Link the selected text', label: 'Link URL', value: 'https://', ok: 'Link', validate: validLink }); if (!val) return; }
      dsPost({ deckCmd: 'dexec', cmd: b.dataset.x, val }); return;
    }
    if (b.dataset.sel != null) { dsPost({ deckCmd: 'dsel', pos: +b.dataset.sel }); return; }
    if (pos == null) return;
    if (b.dataset.color) { const sw = b.closest('[data-sw]').dataset.sw, c = b.dataset.color; dsRun(() => dsStyle(pos, sw === 'background' ? { background: c, 'background-color': null } : { color: c })); return; }
    if (b.dataset.fs) { const cur = parseFloat((ds.info.cs || {})['font-size']) || 16; dsRun(() => dsStyle(pos, { 'font-size': Math.max(1, Math.round(cur + 2 * b.dataset.fs)) + 'px' })); return; }
    if (b.dataset.align) { const how = b.dataset.align; dsRun(() => dsPost({ deckCmd: 'dalign', pos, how })); return; }
    if (b.dataset.tog) {
      const on = b.getAttribute('aria-pressed') === 'true', prop = b.dataset.tog;
      const val = { 'font-weight': on ? '400' : '700', 'font-style': on ? 'normal' : 'italic', 'text-decoration': on ? 'none' : 'underline' }[prop];
      dsRun(() => dsStyle(pos, { [prop]: val })); return;
    }
    if (b.dataset.set) { const prop = b.dataset.set, v = b.dataset.v; dsRun(() => dsStyle(pos, { [prop]: v })); return; }
    if (b.dataset.clear) { const prop = b.dataset.clear; dsRun(() => dsStyle(pos, prop === 'background' ? { background: null, 'background-color': null } : { [prop]: null })); return; }
    switch (b.dataset.do) {
      case 'parent': dsPost({ deckCmd: 'dparent' }); break;
      case 'edit': dsPost({ deckCmd: 'dedit' }); break;
      case 'done': dsPost({ deckCmd: 'dfinish' }); break;
      case 'free': dsRun(() => dsPost({ deckCmd: 'dfree', pos })); break;
      case 'replace': Assets.open({ from: dirOf(edPath()), onPick: v => dsRun(() => dsAttr(pos, 'src', v)) }); break;
      default: if (b.dataset.do) dsAct(b.dataset.do, pos);
    }
  });
  pv.addEventListener('pointerdown', e => { if (E.mode === 'design' && (e.target === pv || e.target === canvas)) dsPost({ deckCmd: 'dsel', pos: null }); });

