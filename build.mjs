// Builds slides.html from src/. Every "@@include path" line in src/slides.template.html is replaced by that file.
// Usage: node build.mjs          (writes slides.html)
//        node build.mjs --check  (exits 1 if slides.html is out of date with src/)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const root = new URL('./', import.meta.url), read = p => readFileSync(new URL(p, root), 'utf8');
const out = read('src/slides.template.html').replace(/^@@include (\S+)\n/gm, (_, p) => {
  const f = 'src/' + p;
  if (!existsSync(new URL(f, root))) throw new Error('build: missing ' + f);
  const t = read(f); return t.endsWith('\n') ? t : t + '\n';
});
if (out.includes('@@include')) throw new Error('build: an @@include was not resolved');
const target = new URL('slides.html', root);
if (process.argv.includes('--check')) {
  const same = existsSync(target) && readFileSync(target, 'utf8') === out;
  console.log(same ? 'slides.html is up to date' : 'slides.html is OUT OF DATE: run node build.mjs');
  process.exit(same ? 0 : 1);
}
writeFileSync(target, out);
console.log('built slides.html (' + out.length + ' bytes)');
