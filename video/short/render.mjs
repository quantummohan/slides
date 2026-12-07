// Renders short.html frame by frame in a headless Chromium (DevTools protocol) into out/frames/*.jpg.
// usage: node render.mjs [port] [--fps 30] [--stills 1.5,8,20]   (--stills writes out/still-<t>.jpg only)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { connect } from '../cdp.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const PORT = +(process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 9334);
const FPS = +arg('fps', 30), STILLS = arg('stills', null);
const TL = (await import(path.join(here, 'timeline.js'))).default;

const c = await connect(PORT);
await c.send('Page.enable'); await c.send('Runtime.enable');
c.on('Page.javascriptDialogOpening', () => c.send('Page.handleJavaScriptDialog', { accept: true }));
await c.send('Emulation.setDeviceMetricsOverride', { width: 1080, height: 1920, deviceScaleFactor: 1, mobile: false });
await c.send('Page.navigate', { url: 'file://' + path.join(here, 'short.html') + '?still' });
await new Promise(r => setTimeout(r, 1200));
await c.evalJS('window.ready.then(() => 1)');
const grab = async (t, file) => {
  await c.evalJS(`render(${t}); 0`);
  const r = await c.send('Page.captureScreenshot', { format: 'jpeg', quality: 93 });
  fs.writeFileSync(file, Buffer.from(r.data, 'base64'));
};

if (STILLS) {
  for (const t of STILLS.split(',').map(Number)) await grab(t, path.join(here, 'out', `still-${t}.jpg`));
  console.log('stills done');
} else {
  const dir = path.join(here, 'out', 'frames'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const N = Math.round(TL.total * FPS), t0 = Date.now();
  for (let i = 0; i < N; i++) {
    await grab(i / FPS, path.join(dir, String(i).padStart(5, '0') + '.jpg'));
    if (i % 150 === 0) console.log(`frame ${i}/${N} · ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
  console.log(`rendered ${N} frames`);
}
c.close();
