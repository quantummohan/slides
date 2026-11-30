/* ---------- saved-data versions ----------
   Everything the app writes to disk carries `version`: .slides.json ('meta') and the deck-data inside an exported
   combined.html ('deck'). Readers call migrate() first. It upgrades older versions one step at a time and refuses a
   version newer than this build understands, instead of misreading it.
   To change a format: bump its number in FORMAT_VERSION and add MIGRATIONS[kind][newNumber] = data => upgraded data. */
const FORMAT_VERSION = Object.freeze({ meta: 1, deck: 1 });
const MIGRATIONS = { meta: {}, deck: {} };
function migrate(kind, d, versions = FORMAT_VERSION, steps = MIGRATIONS) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return { ok: true, data: d };
  const want = versions[kind]; let v = d.version == null ? 1 : d.version, data = d; /* files from before versioning count as 1 */
  if (!Number.isInteger(v) || v < 1) return { ok: false, error: 'it has an unknown format version (' + String(v).slice(0, 20) + ')' };
  if (v > want) return { ok: false, error: 'it was saved by a newer Slides (format ' + v + '; this one reads up to ' + want + ')' };
  while (v < want) {
    const step = steps[kind][v + 1];
    if (!step) return { ok: false, error: 'there is no upgrade from format ' + v };
    data = step(data); v++;
  }
  return { ok: true, data };
}

/* ---------- deck metadata (.slides.json) ---------- */
function sanitizeMeta(m) {
  const meta = { order: null, notes: {}, footer: '' }, problems = [];
  if (m == null) return { meta, problems };
  if (typeof m !== 'object' || Array.isArray(m)) return { meta, problems: ['the file is not a JSON object'] };
  const mg = migrate('meta', m);
  if (!mg.ok) return { meta, problems: [mg.error] };
  m = mg.data;
  if (m.order != null) {
    if (Array.isArray(m.order) && m.order.every(x => typeof x === 'string')) meta.order = Array.from(new Set(m.order));
    else problems.push('"order" is not a list of file names');
  }
  if (m.notes != null) {
    if (typeof m.notes === 'object' && !Array.isArray(m.notes)) {
      for (const [k, v] of Object.entries(m.notes)) {
        if (typeof v === 'string' && v && k) meta.notes[k] = v.slice(0, LIMITS.note);
        else if (v != null && typeof v !== 'string') problems.push('a note for "' + k + '" is not text');
      }
    } else problems.push('"notes" is not an object');
  }
  if (m.footer != null) {
    if (typeof m.footer === 'string') meta.footer = m.footer.slice(0, LIMITS.footer);
    else problems.push('"footer" is not text');
  }
  return { meta, problems };
}

