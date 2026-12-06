// Headless recorder: synthesises the narration with macOS `say`, drives slides.html in a headless Chromium
// over the DevTools protocol while screencasting, then muxes video + voice into an mp4 (encode.swift).
// usage: node record.mjs [--port 9333] [--voice Samantha] [--rate 172]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { connect, sleep } from './cdp.mjs';
import { clips } from './script.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const PORT = +arg('port', 9333), VOICE = arg('voice', 'Samantha'), RATE = arg('rate', '172');
const ENCODER = arg('encoder', path.join(here, 'out', 'encode'));
const APP = 'file://' + path.resolve(here, '..', 'slides.html');
const work = path.join(here, 'out', 'work'), framesDir = path.join(work, 'frames'), voiceDir = path.join(work, 'voice');
fs.rmSync(work, { recursive: true, force: true });
for (const d of [framesDir, voiceDir]) fs.mkdirSync(d, { recursive: true });

/* ---------- 1 · voice ---------- */
const SR = 44100;
function readWav(file) {
  const b = fs.readFileSync(file); let p = 12, fmt, data;
  while (p < b.length - 8) {
    const id = b.toString('ascii', p, p + 4), size = b.readUInt32LE(p + 4);
    if (id === 'fmt ') fmt = { ch: b.readUInt16LE(p + 10), sr: b.readUInt32LE(p + 12), bits: b.readUInt16LE(p + 22) };
    if (id === 'data') { data = b.subarray(p + 8, p + 8 + Math.min(size, b.length - p - 8)); break; }
    p += 8 + size + (size & 1);
  }
  if (!fmt || fmt.ch !== 1 || fmt.bits !== 16 || fmt.sr !== SR) throw new Error('unexpected wav format in ' + file + ' ' + JSON.stringify(fmt));
  return new Int16Array(data.buffer.slice(data.byteOffset, data.byteOffset + data.length - (data.length & 1)));
}
const pcm = clips.map((c, i) => {
  const f = path.join(voiceDir, String(i).padStart(2, '0') + '.wav');
  execFileSync('say', ['-v', VOICE, '-r', RATE, '-o', f, '--data-format=LEI16@' + SR, c.say]);
  return readWav(f);
});
const LEAD = 0.7, PAD = 0.3;
let t = LEAD; const starts = [], ends = [];
clips.forEach((c, i) => { starts.push(t); t += pcm[i].length / SR; ends.push(t); t += PAD + (c.gap || 0); });
const TOTAL = ends.at(-1) + (clips.at(-1).gap || 0) + 0.6;
const mix = new Float32Array(Math.ceil(TOTAL * SR));
pcm.forEach((s, i) => { const o = Math.round(starts[i] * SR); for (let k = 0; k < s.length; k++) mix[o + k] += s[k] / 32768; });
let peak = 0; for (const v of mix) peak = Math.max(peak, Math.abs(v));
const gain = 0.89 / (peak || 1), out16 = new Int16Array(mix.length);
for (let k = 0; k < mix.length; k++) out16[k] = Math.max(-32768, Math.min(32767, Math.round(mix[k] * gain * 32767)));
const hdr = Buffer.alloc(44); hdr.write('RIFF', 0); hdr.writeUInt32LE(36 + out16.length * 2, 4); hdr.write('WAVEfmt ', 8); hdr.writeUInt32LE(16, 16);
hdr.writeUInt16LE(1, 20); hdr.writeUInt16LE(1, 22); hdr.writeUInt32LE(SR, 24); hdr.writeUInt32LE(SR * 2, 28); hdr.writeUInt16LE(2, 32); hdr.writeUInt16LE(16, 34);
hdr.write('data', 36); hdr.writeUInt32LE(out16.length * 2, 40);
const wavPath = path.join(work, 'narration.wav');
fs.writeFileSync(wavPath, Buffer.concat([hdr, Buffer.from(out16.buffer)]));
console.log(`voice: ${clips.length} clips, ${TOTAL.toFixed(1)}s total, ${clips.map(c => c.say.split(/\s+/).length).reduce((a, b) => a + b)} words`);
if (process.argv.includes('--voice-only')) process.exit(0);

/* ---------- 2 · page ---------- */
const c = await connect(PORT);
await c.send('Page.enable'); await c.send('Runtime.enable');
await c.send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
await c.send('Page.navigate', { url: APP }); await sleep(1200);
await c.evalJS(`localStorage.clear(); for (const k of ['slides.v3.toured','slides.v3.tip.app','slides.v3.tip.overview','slides.v3.tip.editor']) localStorage.setItem(k, '1'); 0`);
await c.send('Page.navigate', { url: APP }); await sleep(1500);
await c.evalJS(fs.readFileSync(path.join(here, 'overlay.js'), 'utf8'));

const rect = sel => c.evalJS(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; })()`);
const ov = (fn, ...a) => c.evalJS(`window.__ov.${fn}(${a.map(x => JSON.stringify(x)).join(',')})`);
let mouse = { x: 960, y: 540 };
const ctx = {
  ov,
  async ring(sel, pad = 10) { if (!sel) return ov('ring', null); const r = await rect(sel); if (r) await ov('ring', r, pad); },
  async ringNav() { await ctx.ring('#nav', 10); },
  async ringText(sel, re) {
    const r = await c.evalJS(`(() => { const e = [...document.querySelectorAll(${JSON.stringify(sel)})].find(e => ${re}.test(e.textContent)); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; })()`);
    if (r) await ov('ring', r, 4); else console.warn('missing menu item');
  },
  chip: (html, ms) => ov('chip', html, ms),
  async moveTo(x, y) { mouse = { x, y }; await ov('cursor', x, y); await c.move(x, y); },
  async clickAt(x, y) { await ctx.moveTo(x, y); await sleep(850); await ov('ripple', x, y); await c.click(x, y); },
  async click(sel, travel = 850) {
    const r = await rect(sel); if (!r) { console.warn('missing', sel); return; }
    const x = Math.round(r.x + r.w / 2), y = Math.round(r.y + r.h / 2);
    await ctx.moveTo(x, y); await sleep(travel); await ov('ripple', x, y); await c.click(x, y);
  },
  async dragBy(x, y, dx, dy) {
    await c.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    await c.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 });
    for (let i = 1; i <= 24; i++) { await c.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x + dx * i / 24, y: y + dy * i / 24, button: 'left', buttons: 1 }); await ov('cursor', x + dx * i / 24, y + dy * i / 24); await sleep(22); }
    await c.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x + dx, y: y + dy, button: 'left', clickCount: 1 });
  },
  async key(k, mods = 0) { await c.key(k, mods); },
  async closeEditor() {
    await ctx.click('#ed-close', 700); await sleep(700);
    await c.evalJS(`(() => { const b = [...document.querySelectorAll('button')].find(b => b.offsetParent && /discard|don.t save|close without/i.test(b.textContent)); if (b) b.click(); })()`);
  }
};

/* ---------- 3 · record ---------- */
const frames = []; let n = 0, first = null, T0 = null;
c.on('Page.screencastFrame', async p => {
  const ts = p.metadata.timestamp; if (first === null) { first = ts; T0 = performance.now(); }
  const f = path.join(framesDir, String(n++).padStart(6, '0') + '.jpg');
  fs.writeFileSync(f, Buffer.from(p.data, 'base64')); frames.push({ t: ts - first, f });
  c.send('Page.screencastFrameAck', { sessionId: p.sessionId });
});
await c.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
while (T0 === null) await sleep(20);
const errors = [];
clips.forEach((cl, i) => {
  for (const [d, fn] of cl.acts || []) {
    const ms = typeof d === 'string' ? parseFloat(d) / 100 * (ends[i] - starts[i]) * 1000 : d;
    setTimeout(() => fn(ctx).catch(e => errors.push(`clip ${i}: ${e.message}`)), starts[i] * 1000 + ms - (performance.now() - T0));
  }
});
await sleep(TOTAL * 1000 - (performance.now() - T0) + 300);
await c.send('Page.stopScreencast');
if (errors.length) console.warn('action errors:\n' + errors.join('\n'));
fs.writeFileSync(path.join(work, 'frames.json'), JSON.stringify(frames));
console.log(`recorded ${frames.length} frames`);
c.close();

/* ---------- 4 · captions, script, mux ---------- */
const ts = s => { const ms = Math.round(s * 1000), p = (v, w = 2) => String(v).padStart(w, '0'); return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`; };
fs.writeFileSync(path.join(here, 'out', 'captions.srt'), clips.map((cl, i) => `${i + 1}\n${ts(starts[i])} --> ${ts(ends[i] + 0.1)}\n${cl.cap}\n`).join('\n'));
fs.writeFileSync(path.join(here, 'out', 'timings.json'), JSON.stringify(clips.map((cl, i) => ({ start: +starts[i].toFixed(2), end: +ends[i].toFixed(2), text: cl.cap })), null, 1));
const outMp4 = path.join(here, 'out', 'slides-intro.mp4');
console.log(execFileSync(ENCODER, [path.join(work, 'frames.json'), wavPath, outMp4, TOTAL.toFixed(2)]).toString().trim());
