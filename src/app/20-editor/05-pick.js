  /* ---------- Pick: click an element -> its source, CSS rules and JS references ---------- */
  const descr = x => x.tag + (x.id ? '#' + x.id : '') + (x.cls && x.cls.length ? '.' + x.cls.join('.') : '');
  function drawBox(b, x, label) {
    if (!x || !E.frame || !Array.isArray(x.rect) || !(x.rect[2] || x.rect[3])) { b.hidden = true; return; }
    const fr = E.frame.el.getBoundingClientRect(), pr = pv.getBoundingClientRect(), k = fr.width / (E.frame.el.offsetWidth || fr.width), [rx, ry, w, hh] = x.rect.map(Number);
    Object.assign(b.style, { left: (rx * k + fr.left - pr.left) + 'px', top: (ry * k + fr.top - pr.top) + 'px', width: w * k + 'px', height: hh * k + 'px' });
    if (label) b.dataset.label = descr(x);
    b.hidden = false;
  }
  function onPick(x) {
    if (!x || !Number.isFinite(x.pos)) return;
    E.selPos = x.pos; E.refsPos = x.pos;
    drawBox(hbox, x, true); jump(x.pos + 1, String(x.tag).length); refs(x, x.pos);
  }
  function onSel(x, wantRefs) {
    if (!x || !Number.isFinite(x.pos)) { hbox.hidden = true; return; }
    drawBox(hbox, x, true);
    if (wantRefs && x.pos !== E.refsPos) { E.refsPos = x.pos; refs(x, x.pos); }
  }
  function cursorHL() {
    if (!E.open || !E.frame || E.pver !== E.ver) return;
    const pos = ta.selectionStart; let best = null;
    for (const r of E.ranges) { if (r.start > pos) break; if (pos >= r.start && pos < r.end) best = r; }
    if (E.mode === 'design') {
      if (document.activeElement !== ta || ds.applying) return;
      const p = best ? best.start : null; if (p === ds.sel) return;
      ds.sel = p; dsPost({ deckCmd: 'dsel', pos: p, scroll: true }); return;
    }
    if (E.mode !== 'pick') { hbox.hidden = true; return; }
    if (!best) { hbox.hidden = true; E.selPos = null; return; }
    if (best.start === E.selPos && !hbox.hidden) return;
    E.selPos = best.start;
    dsPost({ deckCmd: 'locate', pos: best.start, scroll: true, refs: true });
  }
  function refs(x, pos) {
    const src = ta.value, names = [];
    if (x.id) names.push(['#', String(x.id)]); (x.cls || []).forEach(c => names.push(['.', String(c)]));
    const css = [], js = [], escRe = C.escRe;
    for (const raw of E.raws) {
      const body = src.slice(raw.start, raw.end);
      if (raw.kind === 'style' && names.length) {
        const re = /([^{};]+)\{/g; let m;
        while ((m = re.exec(body))) {
          const sel = m[1].replace(/\/\*[\s\S]*?\*\//g, '').trim();
          if (!sel || (sel.startsWith('@') && !/[#.]/.test(sel))) continue;
          if (names.some(([t, nm]) => new RegExp('\\' + t + escRe(nm) + '(?![\\w-])').test(sel))) css.push({ pos: raw.start + m.index + (m[1].length - m[1].trimStart().length), label: sel + ' {' });
        }
      } else if (raw.kind === 'script') {
        const seen = new Set();
        for (const [, nm] of names) {
          const re = new RegExp('(^|[^\\w-])' + escRe(nm) + '(?![\\w-])', 'g'); let m;
          while ((m = re.exec(body)) && js.length < 40) {
            const at = raw.start + m.index + m[1].length, ln = lineAt(at);
            if (seen.has(ln)) continue; seen.add(ln);
            const ls = src.lastIndexOf('\n', at - 1) + 1, lineEnd = src.indexOf('\n', at);
            js.push({ pos: at, len: nm.length, label: src.slice(ls, lineEnd < 0 ? src.length : lineEnd).trim().slice(0, 110) });
          }
        }
      }
    }
    const link = r => h('button', { type: 'button', class: 'ref', 'data-pos': r.pos, 'data-len': r.len || 0 }, h('i', { text: 'L' + lineAt(r.pos) }), h('span', { text: r.label }));
    const sec = (title, list) => h('div', { class: 'refs-sec' }, h('h4', { text: title + ' (' + list.length + ')' }), ...(list.length ? list.map(link) : [h('div', { class: 'muted', text: 'None in this file' })]));
    refsEl.replaceChildren(h('div', { class: 'refs-head' }, h('b', { text: '<' + descr(x) + '>' }), h('span', { class: 'muted', text: 'line ' + lineAt(pos) }), h('span', { class: 'grow' }),
      h('button', { type: 'button', class: 'ib', 'data-x': '1', 'aria-label': 'Close references', text: '✕' })));
    if (names.length) refsEl.append(sec('CSS rules', css), sec('JS references', js));
    else refsEl.append(h('div', { class: 'muted', text: 'No id or class, so there is nothing to cross-reference.' }));
    refsEl.hidden = false;
  }
  refsEl.addEventListener('click', e => {
    if (e.target.closest('[data-x]')) { refsEl.hidden = true; return; }
    const b = e.target.closest('.ref'); if (b) jump(+b.dataset.pos, +b.dataset.len);
  });

