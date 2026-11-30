/* ---------- ordering ---------- */
function natChunks(p) { return String(p).toLowerCase().replace(/\.html?$/, '').replace(/[\s_\-]+/g, '').match(/\d+(?:\.\d+)?|\D+/g) || []; }
function natCmp(a, b) {
  const A = natChunks(a), B = natChunks(b);
  for (let i = 0; i < Math.min(A.length, B.length); i++) {
    const x = A[i], y = B[i], nx = /^\d/.test(x), ny = /^\d/.test(y);
    if (nx && ny) { const d = parseFloat(x) - parseFloat(y); if (d) return d < 0 ? -1 : 1; }
    else if (x !== y) return x < y ? -1 : 1;
  }
  return A.length - B.length || (a < b ? -1 : a > b ? 1 : 0);
}
/* Saved order first (skipping unknown and duplicate paths), then any new slides in natural order. */
function orderSlides(allPaths, saved) {
  const auto = allPaths.slice().sort(natCmp);
  if (!Array.isArray(saved) || !saved.length) return auto;
  const set = new Set(allPaths), seen = new Set();
  const ordered = saved.filter(p => set.has(p) && !seen.has(p) && seen.add(p));
  return ordered.concat(auto.filter(p => !seen.has(p)));
}
function moveItem(arr, from, to) {
  const a = arr.slice();
  if (from < 0 || from >= a.length) return a;
  const [x] = a.splice(from, 1);
  a.splice(clamp(to, 0, a.length), 0, x);
  return a;
}
/* Move several items as one block (kept in their current order) to index `to` of the list without them. */
function moveBlock(arr, items, to) {
  const set = new Set(items), block = arr.filter(x => set.has(x)), rest = arr.filter(x => !set.has(x));
  rest.splice(clamp(to, 0, rest.length), 0, ...block);
  return rest;
}

