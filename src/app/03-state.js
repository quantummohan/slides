/* ================================================================ state */
const STATE = {
  view: 'home',            // 'home' | 'deck'
  source: null,            // 'dir' (folder with write access) | 'memory' (everything else; saved by export)
  root: null, name: '', entries: new Map(), slides: [], index: 0,
  meta: { order: null, notes: {}, footer: '' }, metaKey: '',
  combined: null,          // { handle, name } when the deck came from a combined.html
  dirty: false, player: false, zen: false, showText: false, showTime: false, cite: true,
  token: 'dkasset' + Math.random().toString(36).slice(2, 10) + '_'
};
/* S.index, S.slides and S.dirty have rules attached (index stays inside the list, dirty retitles the tab), so they are
   written ONLY through the setters below; everything else in S is plain data. With ?debug a direct write is reported. */
const GUARDED = new Set(['index', 'slides', 'dirty']);
let viaSetter = 0;
const S = C.DEBUG ? new Proxy(STATE, { set(t, k, v) {
  if (GUARDED.has(k) && !viaSetter) console.warn('[slides] S.' + String(k) + ' written directly: use its setter (03-state.js)', new Error().stack);
  t[k] = v; return true;
} }) : STATE;
const asSetter = fn => { viaSetter++; try { return fn(); } finally { viaSetter--; } };
/* index of the current slide, kept inside the slide list (0 when the list is empty) */
const setIndex = i => asSetter(() => { S.index = clamp(Number.isFinite(i) ? Math.trunc(i) : 0, 0, Math.max(0, S.slides.length - 1)); });
/* the presenting order; the index is pulled back inside the new list */
const setSlides = list => asSetter(() => { S.slides = list; S.index = clamp(S.index, 0, Math.max(0, list.length - 1)); });
/* unsaved changes in an in-memory deck: shown as "• " in the tab title */
const setDirty = v => asSetter(() => { S.dirty = !!v; updateTitle(); });
/* bulk reset when a deck opens or closes */
const resetState = fields => asSetter(() => Object.assign(S, fields));
const hist = new C.History();
const writable = () => S.source === 'memory' || (S.source === 'dir' && !!S.root);

