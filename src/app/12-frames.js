/* ================================================================ slide frames (same-origin srcdoc iframes) */
const frames = new Set();
function makeFrame({ path, mode, step = 0, text = null, cls = '', active = false, extra = null, onReady, onFail }) {
  const el = h('iframe', { class: cls, allow: 'autoplay; fullscreen; clipboard-write; encrypted-media; picture-in-picture', title: 'Slide ' + stem(path) });
  if (mode === 'thumb') { el.tabIndex = -1; el.setAttribute('aria-hidden', 'true'); }
  const rec = { el, path, mode, step: 0, total: 0, hooks: false, ready: false, dead: false, failed: '', title: '',
    deps: new Set([path]), missing: new Set(), pending: 0, queued: 0, timers: {}, onReady, onFail };
  frames.add(rec);
  rec.timers.watchdog = setTimeout(() => { if (!rec.ready && !rec.dead) failFrame(rec, 'It did not finish loading within 15 seconds. A script on the slide may be stuck.'); }, 15000);
  prepareFrame(rec, text, Object.assign({ mode, step, active, dir: dirOf(path) }, extra || {}));
  return rec;
}
async function prepareFrame(rec, text, cfg) {
  let html;
  try { html = text != null ? text : await readText(S.entries.get(rec.path)); }
  catch (e) { return failFrame(rec, 'Could not read ' + rec.path + ' (' + errMsg(e) + ').'); }
  try {
    const b = await buildSlide(html.trim() ? html : '<!doctype html><html><head></head><body></body></html>', rec.path);
    if (rec.dead) return;
    b.deps.forEach(d => rec.deps.add(d)); rec.missing = b.missing;
    cfg.urls = Blobs.urls();
    rec.el.srcdoc = C.injectShim(b.html, cfg);
  } catch (e) { failFrame(rec, 'Could not prepare ' + rec.path + ' (' + errMsg(e) + ').'); }
}
function failFrame(rec, msg) {
  if (rec.dead || rec.failed) return;
  rec.failed = msg; clearTimeout(rec.timers.watchdog);
  if (rec.onFail) rec.onFail(rec, msg);
}
function dropFrame(rec) {
  if (!rec || rec.dead) return;
  rec.dead = true; for (const t of Object.values(rec.timers)) clearTimeout(t);
  frames.delete(rec); rec.el.remove();
}
const postTo = (rec, m) => { if (!rec.dead && rec.el.contentWindow) rec.el.contentWindow.postMessage(m, '*'); };
addEventListener('message', async ev => {
  const d = ev.data; if (!d || d.__deck !== 1 || typeof d.type !== 'string') return;
  let rec = null; for (const r of frames) if (r.el.contentWindow === ev.source) { rec = r; break; }
  if (!rec || rec.dead) return; /* only our own frames are listened to */
  if (rec.mode === 'edit' && Editor.onFrameMessage(rec, d)) return;
  switch (d.type) {
    case 'ready':
      if (rec.failed) break;
      rec.ready = true; clearTimeout(rec.timers.watchdog);
      rec.step = num(d.step); rec.total = num(d.total); rec.hooks = d.hooks === true; rec.title = str(d.title, 90);
      if (rec.onReady) rec.onReady(rec);
      break;
    case 'state': rec.step = num(d.step); rec.total = num(d.total); rec.hooks = d.hooks === true; break;
    case 'ack': case 'edge': Player.onAck(rec, d); break;
    case 'key': if (rec.mode === 'present') onKey({ key: str(d.key, 30), shiftKey: !!d.shiftKey, ctrlKey: !!d.ctrlKey, altKey: !!d.altKey, metaKey: !!d.metaKey, synthetic: true, target: null, preventDefault() {} }); break;
    case 'activity': if (rec.mode === 'present') {
      if (typeof d.y === 'number' && isFinite(d.y)) { const r = rec.el.getBoundingClientRect(); $('#nav').classList.toggle('near', r.top + d.y * r.height > innerHeight - 110); }
      poke();
    } break;
    case 'goto': {
      if (rec.mode !== 'present' || rec !== Player.cur) break;
      const lp = str(d.path, LIMITS.pathLen), li = S.slides.indexOf(lp), i = li >= 0 ? li : S.slides.indexOf(C.toggleHiddenName(lp)); /* links survive hiding / showing */
      if (i >= 0) Player.goTo(i); else toast('That link points to ' + str(d.path, 80) + ', which is not a slide in this presentation.');
      break;
    }
    case 'resolve': {
      const p = str(d.path, 1000), e = S.entries.get(p);
      let url = null;
      if (e && !e.isSlide) { try { url = await Blobs.urlFor(p); if (url) rec.deps.add(p); } catch (err) { url = null; } }
      else if (!e) rec.missing.add(p);
      postTo(rec, { deckCmd: 'resolved', rid: num(d.rid), path: p, url });
      break;
    }
  }
});

