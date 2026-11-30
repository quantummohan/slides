  /* ---------- slide footer: one <footer class="slide-footer"> per slide, small text pinned to the bottom ---------- */
  const FOOT_CLASS_RE = /(^|\s)slide-footer(\s|$)/, FOOT_SIZE = 16; /* px: well under slide body text (28px and up) */
  const footRange = () => (E.ranges || []).find(r => r.name === 'footer' && FOOT_CLASS_RE.test(C.tagGetAttr(ta.value.slice(r.start, r.openEnd), 'class') || '')) || null;
  const htmlToText = html => { const t = document.createElement('template'); t.innerHTML = html; return t.content.textContent.replace(/\s+/g, ' ').trim(); }; /* template content is inert: nothing runs or loads */
  function footRender() {
    const box = $('[data-sec="footer"]', dsPanel); if (!box) return;
    const r = footRange(), tag = r ? ta.value.slice(r.start, r.openEnd) : '', st = r ? Object.fromEntries(C.styleParse(C.tagGetAttr(tag, 'style') || '')) : {};
    const t = $('#ds-foot'), z = $('#ds-foot-size'), al = st['text-align'] || 'left';
    if (t !== document.activeElement) t.value = r ? htmlToText(ta.value.slice(r.openEnd, closeStart(r))) : '';
    if (z !== document.activeElement) { const n = parseFloat(st['font-size']); z.value = r && Number.isFinite(n) ? String(Math.round(n * 100) / 100) : ''; }
    z.disabled = !r; $('#ds-foot-del').disabled = !r;
    $$('[data-foot-al]', box).forEach(b => { b.disabled = !r; b.setAttribute('aria-pressed', String(!!r && b.dataset.footAl === al)); });
  }
  function footSet(text) {
    text = String(text || '').replace(/\s+/g, ' ').trim();
    const r = footRange();
    if (!text) { if (r) dsDelete(r.start); return; }
    if (r) { if (htmlToText(ta.value.slice(r.openEnd, closeStart(r))) !== text) dsText(r.start, esc(text)); return; }
    if (!ta.value.trim()) insert(STARTER, 0, 0);
    const style = 'position: absolute; left: 4%; right: 4%; bottom: 3%; margin: 0; font-size: ' + FOOT_SIZE + 'px; line-height: 1.3; opacity: 0.7; text-align: left';
    const prev = ds.stage; ds.stage = null; /* always the slide's <body>, not the container being designed in */
    try { dsInsertInto('<footer class="slide-footer" style="' + style + '">' + esc(text) + '</footer>', false); } finally { ds.stage = prev; }
  }
  {
    const box = $('[data-sec="footer"]', dsPanel);
    if (box) {
      box.addEventListener('change', e => {
        if (e.target.id === 'ds-foot') { const v = e.target.value; dsRun(() => footSet(v)); }
        else if (e.target.id === 'ds-foot-size') {
          const r = footRange(), n = Number(e.target.value);
          if (!r || e.target.value === '' || !Number.isFinite(n) || n <= 0) { footRender(); return; }
          dsRun(() => dsStyle(r.start, { 'font-size': Math.min(200, n) + 'px' }));
        }
      });
      box.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b || b.disabled) return;
        const r = footRange(); if (!r) return;
        if (b.dataset.footAl) dsRun(() => dsStyle(r.start, { 'text-align': b.dataset.footAl }));
        else if (b.id === 'ds-foot-del') dsRun(() => dsDelete(r.start));
      });
    }
  }

