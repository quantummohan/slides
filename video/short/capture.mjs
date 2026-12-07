// Captures real screens of ../../slides.html for the short (1920x1080 PNGs into out/shots/).
// Needs a headless Chromium with --remote-debugging-port (see render.sh).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { connect, sleep } from '../cdp.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const PORT = +(process.argv[2] || 9334);
const root = path.resolve(here, '..', '..');
const shots = path.join(here, 'out', 'shots'); fs.mkdirSync(shots, { recursive: true });
const deck = f => fs.readFileSync(path.join(here, 'deck', f), 'utf8');

// A combined deck (same format as the app's "Download as one file") so the presenter can be shown.
function combined(slides, name) {
  const data = { format: 'slides-deck', title: 'The Water Cycle', slides: slides.map((f, i) => ({ path: `${i + 1}-${f.replace(/^\d-|-edited/g, '')}`, html: deck(f) })) };
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  const html = fs.readFileSync(path.join(root, 'slides.html'), 'utf8')
    .replace(/(<script\b[^>]*id="deck-data"[^>]*>)[\s\S]*?(<\/script>)/, (_, a, b) => a + json + b);
  const f = path.join(here, 'out', name); fs.writeFileSync(f, html); return 'file://' + f;
}

const c = await connect(PORT);
await c.send('Page.enable'); await c.send('Runtime.enable');
c.on('Page.javascriptDialogOpening', () => c.send('Page.handleJavaScriptDialog', { accept: true }));
await c.send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
const shot = async n => { const r = await c.send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(shots, n + '.png'), Buffer.from(r.data, 'base64')); console.log('shot', n); };
const prep = async url => {
  await c.send('Page.navigate', { url }); await sleep(1000);
  await c.evalJS(`localStorage.clear(); for (const k of ['slides.v3.toured','slides.v3.tip.app','slides.v3.tip.overview','slides.v3.tip.editor']) localStorage.setItem(k, '1'); 0`);
  await c.send('Page.navigate', { url }); await sleep(1600);
};
const hideTips = () => c.evalJS(`document.querySelectorAll('.tip,[role=tooltip],#tip').forEach(e => e.style.visibility = 'hidden'); 0`);
const paste = async f => {
  await c.evalJS(`(() => { const t = document.querySelector('#ed-ta'); t.focus(); t.select(); })()`);
  await c.send('Input.insertText', { text: deck(f) }); await sleep(1500);
  await c.evalJS(`document.querySelector('#ed-ta').scrollTop = 0; document.querySelector('#ed-ta').dispatchEvent(new Event('scroll')); document.activeElement.blur(); 0`);
  await sleep(300); await hideTips();
};

const APP = 'file://' + path.join(root, 'slides.html');
await prep(APP);
await c.move(1500, 900); await shot('home');
await c.key('c'); await sleep(1200);
await c.evalJS(`document.querySelector('#ed-codebtn').click()`); await sleep(900);
await hideTips(); await shot('editor-empty');
await paste('1-title.html'); await shot('editor-1');
await paste('2-steps.html'); await shot('editor-2');
await paste('3-fact.html'); await shot('editor-3');
await paste('1-title-edited.html'); await shot('editor-1-edited');

for (const [name, files] of [['deck', ['1-title.html', '2-steps.html', '3-fact.html']], ['deck-edited', ['1-title-edited.html', '2-steps.html', '3-fact.html']]]) {
  await prep(combined(files, name + '.html'));
  await c.key('Escape'); await sleep(900); await c.move(960, 300); await sleep(600);
  await shot(name + '-1');
  if (name === 'deck') {
    await c.key('ArrowRight'); await sleep(900); await shot('deck-2');
    await c.key('ArrowRight'); await sleep(900); await shot('deck-3');
    await c.key('Tab'); await sleep(1300); await c.move(960, 1070); await sleep(300); await hideTips(); await shot('overview');
  }
}
c.close();
