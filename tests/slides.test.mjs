// Tests for slide.html. Run from the repo root:  node --test tests/
// They read the BUILT slide.html (run `node build.mjs` first) plus the sources in src/.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const ROOT = new URL('../', import.meta.url);
const read = p => readFileSync(new URL(p, ROOT), 'utf8');
const html = read('slide.html');
const block = id => { const m = new RegExp('<script id="' + id + '">([\\s\\S]*?)</script>').exec(html); assert.ok(m, 'script block ' + id); return m[1]; };
const srcFiles = dir => readdirSync(new URL('src/' + dir + '/', ROOT), { recursive: true }).sort()
  .filter(f => /\.(js|css|html)$/.test(f)).map(f => ({ f: dir + '/' + f, t: read('src/' + dir + '/' + f) }));

/* the core block runs on its own in Node */
const sandbox = {};
new Function('window', block('slides-core'))(sandbox);
const C = sandbox.SlidesCore;

test('build: slide.html is up to date with src/', () => {
  execFileSync(process.execPath, [new URL('build.mjs', ROOT).pathname, '--check'], { stdio: 'pipe' });
});

test('esc, html and raw: values are escaped unless raw', () => {
  assert.equal(C.esc(`<a href="x">'&`), '&lt;a href=&quot;x&quot;&gt;&#39;&amp;');
  const evil = '<img src=x onerror=alert(1)>';
  assert.equal(String(C.html`<h2>${evil}</h2>`), '<h2>&lt;img src=x onerror=alert(1)&gt;</h2>');
  assert.equal(String(C.html`<p>${C.raw('<b>ok</b>')}</p>`), '<p><b>ok</b></p>');
  assert.equal(String(C.html`<ul>${['<', 'b'].map(x => C.html`<li>${x}</li>`)}</ul>`), '<ul><li>&lt;</li><li>b</li></ul>', 'arrays join and templates nest');
  assert.equal(String(C.html`${null}|${undefined}`), '|');
});

test('migrate: current and older versions pass, newer and broken ones are refused', () => {
  assert.deepEqual(C.migrate('meta', { version: 1, footer: 'x' }), { ok: true, data: { version: 1, footer: 'x' } });
  assert.equal(C.migrate('meta', { footer: 'x' }).ok, true, 'no version = 1');
  assert.match(C.migrate('meta', { version: 99 }).error, /newer Slides/);
  assert.match(C.migrate('deck', { version: 'two' }).error, /unknown format version/);
  /* an upgrade chain runs step by step */
  const r = C.migrate('meta', { version: 1, a: 1 }, { meta: 3 }, { meta: { 2: d => ({ ...d, version: 2, b: 2 }), 3: d => ({ ...d, version: 3, c: 3 }) } });
  assert.deepEqual(r, { ok: true, data: { version: 3, a: 1, b: 2, c: 3 } });
  assert.match(C.migrate('meta', { version: 1 }, { meta: 2 }, { meta: {} }).error, /no upgrade from format 1/);
});

test('sanitizeMeta and parseDeckData go through migrate', () => {
  assert.deepEqual(C.sanitizeMeta({ version: 1, footer: 'Hi', order: ['b.html', 'a.html'] }).meta, { order: ['b.html', 'a.html'], notes: {}, footer: 'Hi' });
  const tooNew = C.sanitizeMeta({ version: 5, footer: 'Hi' });
  assert.equal(tooNew.meta.footer, '', 'a newer file is not half-read'); assert.match(tooNew.problems[0], /newer Slides/);
  assert.equal(C.parseDeckData({ format: C.DECK_FORMAT, version: 1, slides: [{ path: 'a.html', html: '<p>' }] }).ok, true);
  assert.match(C.parseDeckData({ format: C.DECK_FORMAT, version: 7, slides: [] }).error, /newer Slides/);
});

test('sanitizeSettings: defaults come from the schema, bad values fall back per key, unknown keys are dropped', () => {
  const d = C.sanitizeSettings(null);
  for (const [k, [def]] of Object.entries(C.SETTINGS_SCHEMA)) assert.deepEqual(d[k], def, 'default ' + k);
  const s = C.sanitizeSettings({ theme: 'light', countdown: 2.5, edLeft: 999, retired: true, remotePort: 8787 });
  assert.equal(s.theme, 'light'); assert.equal(s.countdown, 0); assert.equal(s.edLeft, 300);
  assert.equal('retired' in s, false); assert.equal('remotePort' in s, false, 'the removed remote setting is dropped');
});

test('paths and ordering basics', () => {
  assert.equal(C.normPath('a/b/', '../c.png'), 'a/c.png');
  assert.equal(C.normPath('', '../x'), null, 'cannot escape the deck');
  assert.deepEqual(C.orderSlides(['slide10.html', 'slide2.html', 'slide1.html'], null), ['slide1.html', 'slide2.html', 'slide10.html']);
  assert.equal(C.validateSlidePath('ok/one.html').ok, true);
  assert.equal(C.validateSlidePath('../up.html').ok, false);
});

/* ---- code injected into slide frames is copied as TEXT (fn.toString()), so it cannot use any core or app helper ---- */
test('frame shims use no helper from the surrounding core or app code', () => {
  const core = block('slides-core'), app = block('slides-app');
  const topNames = src => new Set([...src.matchAll(/^(?:  )?(?:const|let|var|function|class|async function)\s+([A-Za-z_$][\w$]*)/gm)].map(m => m[1])
    .concat([...src.matchAll(/^const \{([^}]+)\}/gm)].flatMap(m => m[1].split(',').map(s => s.trim()))));
  const outer = new Set([...topNames(core), ...topNames(app), '$', 'C', 'S']);
  const strip = s => s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, ' ')
    .replace(/'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`/g, '""')
    .replace(/(^|[=(,:!&|?{};[]\s*|\breturn\s+|\btypeof\s+)\/(?![*/])(?:\\.|\[(?:\\.|[^\]\\])*\]|[^/\\\n])+\/[gimsuy]*/g, '$1""');
  for (const name of ['deckShim', 'designShim']) {
    const m = new RegExp('function ' + name + '\\(cfg\\) \\{[\\s\\S]*?\\n\\}\\n').exec(core); assert.ok(m, name);
    const body = strip(m[0]);
    const local = new Set(['cfg', name, ...[...body.matchAll(/\b(?:var|let|const|function)\s+([A-Za-z_$][\w$]*)/g)].map(x => x[1]),
      ...[...body.matchAll(/\bvar\s+[^;]*/g)].flatMap(x => [...x[0].matchAll(/(?:^var\s+|,\s*)([A-Za-z_$][\w$]*)\s*(?==|,|;|$)/g)].map(y => y[1])),
      ...[...body.matchAll(/function\s*[\w$]*\s*\(([^)]*)\)/g)].flatMap(x => x[1].split(',').map(s => s.trim()).filter(Boolean)),
      ...[...body.matchAll(/catch\s*\(\s*([\w$]+)/g)].map(x => x[1])]);
    const used = [...body.matchAll(/(?<![.\w$])([A-Za-z_$][\w$]*)(?![\w$])(?!\s*:)/g)].map(x => x[1]); /* skip property names and object keys */
    const leaks = [...new Set(used.filter(n => outer.has(n) && !local.has(n)))];
    assert.deepEqual(leaks, [], name + ' uses outer helpers: ' + leaks.join(', '));
  }
});

/* ---- keyboard: one table drives keys and the help dialog ---- */
test('KEYMAP: no key is bound twice, every row is well formed', () => {
  const src = read('src/app/23-keyboard.js');
  const groups = new Function('return ' + /const HELP_GROUPS = (\[[^\]]*\]);/.exec(src)[1])();
  const map = new Function('return ' + /const KEYMAP = (\[[\s\S]*?\n\]);/.exec(src)[1])();
  const seen = new Set();
  for (const x of map) {
    assert.ok(x.keys || x.help, 'a row needs keys or help');
    if (x.help) { assert.equal(x.help.length, 3); assert.ok(groups.includes(x.help[0]), 'unknown help group ' + x.help[0]); }
    if (!x.keys) continue;
    assert.equal(typeof x.run, 'function', 'keys without run: ' + x.keys);
    for (const k of x.keys) {
      assert.equal(k, k.length === 1 ? k.toLowerCase() : k, 'single-character keys are written lower-case: ' + k);
      for (const v of x.view === 'both' ? ['home', 'deck'] : [x.view || 'deck']) {
        const id = v + '|' + !!x.mod + '|' + k; assert.ok(!seen.has(id), 'bound twice: ' + id); seen.add(id);
      }
    }
  }
  for (const g of groups) assert.ok(map.some(x => x.help && x.help[0] === g), 'empty help group ' + g);
});

/* ---- markup and script agree on element ids ---- */
test('every #id the app looks up exists in the markup', () => {
  const app = block('slides-app'), body = html.slice(html.indexOf('<body>'));
  const ids = new Set([...body.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));
  const missing = [...new Set([...app.matchAll(/\$\('#([\w-]+)'\)/g)].map(m => m[1]))].filter(id => !ids.has(id));
  assert.deepEqual(missing, []);
});

/* ---- CSS: tokens and the one-transition-per-component rule ---- */
const css = srcFiles('css');
const allCss = css.map(x => x.t).join('\n');
test('CSS: every var(--token) used is defined, and every token defined is used', () => {
  const defined = new Set([...allCss.matchAll(/(--[\w-]+)\s*:/g)].map(m => m[1]));
  const js = [...srcFiles('app'), ...srcFiles('core'), { t: read('src/boot/theme-boot.js') }].map(x => x.t).join('\n');
  for (const m of js.matchAll(/setProperty\('(--[\w-]+)'/g)) defined.add(m[1]); /* tokens set from script */
  const used = new Set([...allCss.matchAll(/var\((--[\w-]+)/g)].map(m => m[1]));
  const undef = [...used].filter(t => !defined.has(t) && !/^--(prog|ar|sw|tip-o|c|on|prog-c|sw-c|ov-size|edl|ez|dur|mL|mR|dxL|dxR|h|h3)$/.test(t));
  assert.deepEqual(undef, [], 'used but never defined');
  const tokens = /:root\{([\s\S]*?)\n\}/.exec(read('src/css/01-tokens.css'))[1];
  const unused = [...new Set([...tokens.matchAll(/(--[\w-]+)\s*:/g)].map(m => m[1]))].filter(t => !allCss.includes('var(' + t) && !js.includes("'" + t + "'"));
  assert.deepEqual(unused, [], 'defined in :root but never used');
});
test('CSS: transitions live in component files, never in the motion or shape-morph files', () => {
  for (const f of ['14-motion.css', '15-shape-morph.css']) assert.ok(!/transition\s*:/.test(read('src/css/' + f)), f);
});
test('CSS: literal colours only in 01-tokens.css', () => {
  for (const { f, t } of css) {
    if (f.endsWith('01-tokens.css')) continue;
    const hex = t.replace(/mask-image:[^;}]*/g, '').match(/#[0-9a-fA-F]{3,8}\b/g) || []; /* a mask's #000 is an alpha mask, not a colour */
    assert.deepEqual(hex, [], f);
  }
});
