/* ---------- combined.html (deck-data) ---------- */
const DECK_FORMAT = 'slides-deck';
function extractDeckJSON(html) {
  const m = /<script\b[^>]*\bid\s*=\s*["']deck-data["'][^>]*>([\s\S]*?)<\/script>/i.exec(String(html || ''));
  return m ? m[1].trim() : null;
}
/* Validates a combined deck. Returns {ok, data, warnings} or {ok:false, error}. `none` means "not a combined deck". */
function parseDeckData(json) {
  if (json == null || json === '' || json === 'null') return { ok: false, none: true };
  let d;
  try { d = typeof json === 'string' ? JSON.parse(json) : json; } catch (e) { return { ok: false, error: 'The embedded presentation data is not valid JSON.' }; }
  if (!d || typeof d !== 'object' || Array.isArray(d)) return { ok: false, error: 'The embedded presentation data is not an object.' };
  const mg = migrate('deck', d);
  if (!mg.ok) return { ok: false, error: 'The embedded presentation cannot be opened: ' + mg.error + '.' };
  d = mg.data;
  if (d.format != null && d.format !== DECK_FORMAT) return { ok: false, error: 'Unknown presentation format "' + String(d.format).slice(0, 40) + '".' };
  if (!Array.isArray(d.slides)) return { ok: false, error: 'The embedded presentation has no slide list.' };
  const warnings = [], seen = new Set(), slides = [];
  for (const s of d.slides) {
    if (!s || typeof s.path !== 'string' || typeof s.html !== 'string') { warnings.push('skipped a malformed slide'); continue; }
    const v = validateSlidePath(s.path);
    if (!v.ok || seen.has(v.path)) { warnings.push('skipped slide "' + String(s.path).slice(0, 80) + '"'); continue; }
    seen.add(v.path); slides.push({ path: v.path, html: s.html });
  }
  const assets = {};
  if (d.assets && typeof d.assets === 'object' && !Array.isArray(d.assets)) {
    for (const [p, a] of Object.entries(d.assets)) {
      if (!acceptPath(p) || seen.has(p) || !a || typeof a !== 'object') { warnings.push('skipped asset "' + p.slice(0, 80) + '"'); continue; }
      const type = typeof a.type === 'string' ? a.type.slice(0, 100) : mimeOf(p);
      if (a.external === true) assets[p] = { type, external: true, size: +a.size || 0 };
      else if (typeof a.data === 'string' && /^data:[^,]*,/.test(a.data)) assets[p] = { type, data: a.data };
      else warnings.push('skipped asset "' + p.slice(0, 80) + '"');
    }
  }
  const { meta, problems } = sanitizeMeta({ order: d.order, notes: d.notes, footer: d.footer });
  const title = typeof d.title === 'string' && d.title.trim() ? d.title.trim().slice(0, 120) : 'Presentation';
  return { ok: true, data: { title, slides, assets, meta }, warnings: warnings.concat(problems) };
}

