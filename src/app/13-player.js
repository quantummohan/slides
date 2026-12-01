/* ================================================================ player: every slide is mounted when the deck opens and stays
   alive (scripts never replay); slides that are not on screen get "leave" so their audio and video pause */
const Player = (() => {
  const stage = $('#stage'), stateEl = $('#stage-state'), bar = $('#preload');
  const live = new Map(); let seq = 0, queue = [], running = 0, loaded = 0;
  const PARALLEL = 3;
  const api = { cur: null };
  function mount(path, step, active, extra) {
    const rec = makeFrame({ path, mode: 'present', step, active, extra, cls: 'slide-frame',
      onReady: r => {
        settle(r); if (r !== api.cur) { r.enter = null; return; }
        if (r.enter) { postTo(r, Object.assign({ deckCmd: 'enter' }, r.enter)); r.enter = null; } /* became current while still loading in the background */
        renderState(); announceSlide(); if (r.queued) { const q = r.queued; r.queued = 0; go(q); }
      },
      onFail: r => { settle(r); if (r === api.cur) renderState(); } });
    stage.append(rec.el); live.set(path, rec);
    return rec;
  }
  function settle(r) { if (r.counted) return; r.counted = true; if (r.preloading) { running--; r.preloading = false; } loaded++; progress(); pump(); }
  /* load the rest of the deck in the background, nearest slides first, a few at a time */
  function preload() {
    const n = S.slides.length, at = S.index;
    queue = S.slides.map((p, i) => [p, Math.abs(i - at) + (i < at ? 0.5 : 0)]).sort((a, b) => a[1] - b[1]).map(x => x[0]).filter(p => !live.has(p));
    loaded = Array.from(live.values()).filter(r => r.ready || r.failed).length;
    bar.setAttribute('aria-valuemax', String(n));
    progress(); pump();
  }
  function pump() {
    while (running < PARALLEL && queue.length) {
      const p = queue.shift();
      if (live.has(p) || !S.entries.has(p)) continue;
      running++; const r = mount(p, 0, false); r.preloading = true;
    }
  }
  function progress() {
    const n = S.slides.length, done = Math.min(loaded, n);
    bar.hidden = S.view !== 'deck' || !n;
    bar.style.width = (n ? done / n * 100 : 0) + '%';
    bar.setAttribute('aria-valuenow', String(done));
    bar.classList.toggle('done', done >= n);
  }
  function drop(path) { const r = live.get(path); if (r) { if (r.preloading) running--; dropFrame(r); } live.delete(path); }
  function show(i, o = {}) {
    const n = S.slides.length;
    if (!n) { if (api.cur) postTo(api.cur, { deckCmd: 'leave' }); api.cur = null; for (const r of live.values()) r.el.classList.remove('active'); renderState(); updateChrome(); return; }
    i = clamp(i, 0, n - 1);
    const path = S.slides[i], dir = o.dir || 0, prevIdx = S.index, prev = api.cur;
    setIndex(i);
    for (const r of live.values()) { r.queued = 0; r.pending = 0; r.enter = null; clearTimeout(r.timers.pend); clearTimeout(r.timers.queue); }
    let rec = live.get(path);
    if (rec && (rec.dead || rec.failed)) { drop(path); rec = null; }
    const enter = { dir: dir < 0 ? -1 : 1, all: !!o.all }; /* all: open with every reveal step shown (skip) */
    if (!rec) rec = mount(path, o.step != null ? o.step : dir < 0 || o.all ? 'end' : 0, true, o.all ? { all: true } : null);
    else if (!rec.ready) rec.enter = enter; /* preloading: sent once it reports ready */
    else if (rec !== prev || o.force) postTo(rec, Object.assign({ deckCmd: 'enter' }, enter));
    if (prev && prev !== rec && !prev.dead && prev.ready) postTo(prev, { deckCmd: 'leave' });
    const ae = document.activeElement;
    for (const r of live.values()) r.el.classList.toggle('active', r === rec);
    api.cur = rec;
    if (ae && ae !== rec.el && ae.classList && ae.classList.contains('slide-frame')) rec.el.focus({ preventScroll: true }); /* keys keep reaching the visible slide */
    renderState(); updateChrome();
    if (rec.ready && (prevIdx !== i || o.force)) announceSlide();
    if (Overview.isOpen) Overview.markCurrent();
  }
  function go(dir) {
    const rec = api.cur; if (!rec || S.view !== 'deck') return;
    if (rec.failed) return edge(rec, dir);
    if (!rec.ready) {
      rec.queued = dir; clearTimeout(rec.timers.queue);
      rec.timers.queue = setTimeout(() => { if (rec.queued) { rec.queued = 0; edge(rec, dir); } }, 1500);
      return;
    }
    const need = rec.hooks || (dir > 0 ? rec.step < rec.total : rec.step > 0);
    if (!need) return edge(rec, dir);
    const s = ++seq; rec.pending = s; clearTimeout(rec.timers.pend);
    rec.timers.pend = setTimeout(() => { if (rec.pending === s) { rec.pending = 0; edge(rec, dir); } }, 700); /* a frozen slide never blocks navigation */
    postTo(rec, { deckCmd: dir > 0 ? 'next' : 'prev', seq: s });
  }
  /* [ and ]: change slide now, skipping the reveal steps left on this one; the slide it lands on opens fully revealed
     in either direction, so → then moves on and ← steps back through its reveals */
  function skip(dir) {
    const rec = api.cur; if (!rec || S.view !== 'deck') return;
    rec.queued = 0; rec.pending = 0; clearTimeout(rec.timers.pend); clearTimeout(rec.timers.queue);
    edge(rec, dir, true);
  }
  function onAck(rec, d) {
    if (typeof d.seq === 'number' && d.seq === rec.pending) { rec.pending = 0; clearTimeout(rec.timers.pend); if (d.type === 'edge') edge(rec, d.dir > 0 ? 1 : -1); }
  }
  function edge(rec, dir, all) {
    if (rec !== api.cur) return;
    const t = C.nextVisible(S.slides, S.index, dir); /* hidden ("_" named) slides are skipped */
    if (t == null) { if (S.slides.length > 1) announce(dir < 0 ? 'First slide' : 'Last slide'); return; }
    show(t, { dir, all });
  }
  function renderState() {
    const rec = api.cur;
    stateEl.className = 'state'; stateEl.replaceChildren();
    if (S.view !== 'deck') { stateEl.hidden = true; return; }
    if (!S.slides.length) {
      stateEl.hidden = false;
      const card = h('div', { class: 'state-card' }, h('h2', { text: 'No slides yet' }),
        h('p', { text: 'A slide is any .html file in the presentation. ' + (writable() ? 'Make your first one to get started.' : 'This selection has none. Open a folder that holds .html files.') }));
      const acts = h('div', { class: 'acts' });
      if (writable()) acts.append(h('button', { type: 'button', class: 'btn pri', text: '+ New slide', onclick: () => addSlide() }));
      acts.append(h('button', { type: 'button', class: 'btn', text: 'Open another folder', onclick: () => pickFolder() }));
      card.append(acts); stateEl.append(card);
      return;
    }
    if (!rec) { stateEl.hidden = true; return; }
    if (rec.failed) {
      stateEl.hidden = false;
      const card = h('div', { class: 'state-card error', role: 'alert' }, h('h2', { text: 'This slide couldn’t load' }), h('p', { text: rec.failed }));
      const acts = h('div', { class: 'acts' },
        h('button', { type: 'button', class: 'btn pri', text: 'Try again', onclick: () => { drop(rec.path); show(S.index, { force: true }); } }),
        h('button', { type: 'button', class: 'btn', text: 'Edit slide', onclick: () => editCurrent() }));
      if (S.index < S.slides.length - 1) acts.append(h('button', { type: 'button', class: 'btn', text: 'Skip', onclick: () => show(S.index + 1, { dir: 1 }) }));
      card.append(acts); stateEl.append(card);
      return;
    }
    if (!rec.ready) { stateEl.hidden = false; stateEl.classList.add('loading'); stateEl.append(h('div', { class: 'spinner', 'aria-hidden': 'true' }), h('span', { class: 'sr-only', text: 'Loading slide' })); return; }
    stateEl.hidden = true;
  }
  function onScan(curPath, affects) {
    let reshow = null;
    for (const [p, r] of Array.from(live)) if (affects(r) || !S.entries.has(p) || !S.slides.includes(p)) { if (r === api.cur) reshow = r.step; drop(p); }
    if (S.view !== 'deck') return;
    let idx = S.slides.indexOf(curPath);
    if (idx < 0) { idx = Math.min(S.index, S.slides.length - 1); reshow = 0; }
    setIndex(idx);
    if (reshow != null || !api.cur || api.cur.dead) show(S.index, { step: reshow || 0 }); else updateChrome();
    preload();
  }
  function reset() { for (const r of live.values()) dropFrame(r); live.clear(); queue = []; running = 0; loaded = 0; api.cur = null; stateEl.hidden = true; bar.hidden = true; }
  Object.defineProperty(api, 'mounted', { get: () => live.size });
  return Object.assign(api, { show, go, skip, goTo: i => show(i), onAck, onScan, reset, renderState, drop, preload });
})();

function announceSlide() {
  const n = S.slides.length; if (!n || !Player.cur) return;
  announce('Slide ' + (S.index + 1) + ' of ' + n + (Player.cur.title ? ': ' + Player.cur.title : ''));
}

