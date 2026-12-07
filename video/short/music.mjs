// Composes the short's soundtrack from scratch (no samples, so no copyright claims): a warm lo-fi pop groove at
// 100 BPM with electric piano, pad, bell arpeggio, bass and drums, plus whooshes / clicks / pops on the cuts in
// timeline.js. Writes out/music.wav (48 kHz stereo, 16-bit).   usage: node music.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const TL = (await import(path.join(here, 'timeline.js'))).default;
const SR = 48000, BEAT = 60 / TL.bpm, BAR = BEAT * 4, TOTAL = TL.total, N = Math.ceil(TOTAL * SR);
const TAU = Math.PI * 2;
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

// buses: sc = ducked by the kick, dry = not ducked, rev = reverb send (also ducked)
const bus = () => [new Float32Array(N), new Float32Array(N)];
const sc = bus(), dry = bus(), rev = bus(), fx = bus();
function add(b, t0, dur, fn, pan = 0, gain = 1, send = null, sendAmt = 0) {
  const s0 = Math.max(0, Math.round(t0 * SR)), n = Math.min(N - s0, Math.round(dur * SR));
  const gl = Math.cos((pan + 1) * Math.PI / 4) * gain, gr = Math.sin((pan + 1) * Math.PI / 4) * gain;
  for (let i = 0; i < n; i++) {
    const v = fn(i / SR); b[0][s0 + i] += v * gl; b[1][s0 + i] += v * gr;
    if (send) { send[0][s0 + i] += v * gl * sendAmt; send[1][s0 + i] += v * gr * sendAmt; }
  }
}

/* ---------- harmony ---------- */
const CHORDS = [
  { root: 41, notes: [53, 57, 60, 64, 67] },  // Fmaj9
  { root: 43, notes: [55, 59, 62, 64] },      // G6
  { root: 40, notes: [52, 55, 59, 62] },      // Em7
  { root: 45, notes: [57, 60, 64, 67, 71] },  // Am9
];
const bars = Math.ceil(TOTAL / BAR);
const END = TL.scenes.end[0];               // impact + last chord
const drumsOff = TOTAL - 1.2;

/* ---------- instruments ---------- */
const epiano = (f, len) => t => {
  const env = Math.min(1, t / .004) * Math.exp(-t / .9) * (t > len ? Math.exp(-(t - len) / .08) : 1);
  return env * (Math.sin(TAU * f * t + .6 * Math.exp(-t / .25) * Math.sin(TAU * f * t)) + .22 * Math.exp(-t / .3) * Math.sin(TAU * 2 * f * t)
    + .06 * Math.exp(-t / .12) * Math.sin(TAU * 4.01 * f * t)) * (1 + .08 * Math.sin(TAU * 4.5 * t));
};
const pad = (f, len, det) => t => {
  const env = Math.min(1, t / .5) * (t > len ? Math.max(0, 1 - (t - len) / .7) : 1);
  let v = 0; for (const d of [-det, 0, det]) { const ph = (f * (1 + d) * t) % 1; v += (ph < .5 ? 4 * ph - 1 : 3 - 4 * ph); }
  return env * v / 3;
};
const bell = f => t => Math.exp(-t / .45) * Math.min(1, t / .002) * Math.sin(TAU * f * t + 1.2 * Math.exp(-t / .15) * Math.sin(TAU * 3.5 * f * t));
const bass = (f, len) => t => {
  const env = Math.min(1, t / .01) * (t > len ? Math.max(0, 1 - (t - len) / .05) : 1) * (.75 + .25 * Math.exp(-t / .2));
  return Math.tanh(1.6 * env * (Math.sin(TAU * f * t) + .3 * Math.sin(TAU * 2 * f * t)));
};
const kick = (big = 1) => t => { const ph = TAU * (45 * t + 110 * .045 * (1 - Math.exp(-t / .045)) * big); return Math.exp(-t / (.26 * big)) * Math.sin(ph) * (1 + .3 * Math.exp(-t / .004)); };
function noiseBuf(len, hp, lp) {            // filtered noise, one-pole high-pass then low-pass
  const n = Math.round(len * SR), out = new Float32Array(n);
  const ah = Math.exp(-TAU * hp / SR), al = 1 - Math.exp(-TAU * lp / SR);
  let lpH = 0, y = 0;
  for (let i = 0; i < n; i++) { const x = rnd() * 2 - 1; lpH = lpH * ah + x * (1 - ah); y += (x - lpH - y) * al; out[i] = y; }
  return out;
}
const fromBuf = (buf, env) => t => { const i = Math.round(t * SR); return i < buf.length ? buf[i] * env(t) : 0; };
const HAT = noiseBuf(.3, 7000, 16000), SNR = noiseBuf(.4, 1200, 7000), CRASH = noiseBuf(3, 4000, 15000);

/* ---------- arrangement ---------- */
const kicks = [];
for (let b = 0; b < bars; b++) {
  const t0 = b * BAR, ch = CHORDS[b % 4], intro = b === 0, last = t0 >= END - .01;
  // e-piano: two syncopated stabs per bar, slightly strummed
  for (const [beat, len, vel] of [[0, 1.4, 1], [2.5, 1.3, .8]]) {
    const ts = t0 + beat * BEAT; if (ts >= TOTAL) continue;
    ch.notes.forEach((m, i) => add(sc, ts + i * .012, len * BEAT + 1.2, epiano(mtof(m), len * BEAT), (i / (ch.notes.length - 1)) * .6 - .3, .085 * vel, rev, .35));
  }
  // pad under everything
  ch.notes.slice(0, 4).forEach((m, i) => add(sc, t0, BAR + .8, pad(mtof(m + 12), BAR, .004), i % 2 ? .5 : -.5, .022, rev, .5));
  // bell arpeggio (from the first step on)
  if (!intro) {
    const pat = [0, 1, 2, 3, 2, 1, 3, 2], tones = ch.notes.slice(1, 5);
    pat.forEach((k, i) => { const ts = t0 + i * BEAT / 2 + (i % 2 ? .035 : 0); if (ts < TOTAL - .5) add(sc, ts, 2.6, bell(mtof(tones[k % tones.length] + 12)), i % 2 ? .45 : -.45, .05 * (i % 2 ? .75 : 1), rev, .55); });
  }
  // bass
  for (const [beat, len] of [[0, .9], [1.5, .4], [2, .9], [3.5, .4]]) {
    const ts = t0 + beat * BEAT; if (ts < TOTAL - .3) add(sc, ts, len * BEAT + .06, bass(mtof(ch.root), len * BEAT), 0, .25);
  }
  // drums
  const kb = intro ? [0, 2] : (b % 2 ? [0, 2, 2.5] : [0, 1.75, 2]);
  for (const k of kb) { const ts = t0 + k * BEAT; if (ts < drumsOff) { add(dry, ts, .6, kick(), 0, .55); kicks.push(ts); } }
  if (!intro) for (const s of [1, 3]) { const ts = t0 + s * BEAT; if (ts < drumsOff) {
    add(dry, ts, .4, fromBuf(SNR, t => Math.exp(-t / .11)), .05, .2, rev, .4);
    add(dry, ts, .2, t => Math.exp(-t / .05) * Math.sin(TAU * 185 * t), 0, .12);
  } }
  for (let i = 0; i < 8; i++) {
    const ts = t0 + i * BEAT / 2 + (i % 2 ? .04 : 0); if (ts >= drumsOff) continue;
    const open = i === 7 && b % 2 === 1;
    add(dry, ts, open ? .3 : .08, fromBuf(HAT, t => Math.exp(-t / (open ? .1 : .025))), .25, (i % 2 ? .07 : .1) * (intro ? .7 : 1));
  }
}
// end-card impact: big kick, crash and a ringing final chord
add(dry, END, 1.2, kick(1.6), 0, .7); kicks.push(END);
add(dry, END, 3, fromBuf(CRASH, t => Math.exp(-t / .9)), 0, .09, rev, .3);
CHORDS[0].notes.forEach((m, i) => add(sc, TOTAL - 2.4 + i * .02, 2.4, epiano(mtof(m), 2), i * .15 - .3, .07, rev, .5));

// light vinyl texture
for (let i = 0; i < N; i += Math.round(SR * (.05 + rnd() * .4))) {
  const amp = .01 + rnd() * .02; for (let k = 0; k < 40 && i + k < N; k++) { const v = (rnd() * 2 - 1) * amp * Math.exp(-k / 6); dry[0][i + k] += v; dry[1][i + k] += v; }
}

/* ---------- sound effects ---------- */
const SFX = {
  whoosh: t0 => { const len = .6, nb = noiseBuf(len, 300, 9000); let y = 0;
    add(fx, t0 - .35, len, t => { const p = t / len, fc = 300 + 5000 * Math.sin(Math.PI * p) ** 2, a = 1 - Math.exp(-TAU * fc / SR);
      y += (nb[Math.min(nb.length - 1, Math.round(t * SR))] - y) * a; return y * Math.sin(Math.PI * p) ** 2 * 2.4; }, 0, .22); },
  tick: t0 => add(fx, t0, .05, t => Math.exp(-t / .008) * Math.sin(TAU * 2400 * t), .2, .12),
  click: t0 => { for (const [d, f] of [[0, 1500], [.09, 1900]]) add(fx, t0 + d, .03, t => Math.exp(-t / .004) * (Math.sin(TAU * f * t) + (rnd() - .5)), .1, .25); },
  pop: t0 => add(fx, t0, .25, t => Math.exp(-t / .07) * Math.sin(TAU * (500 * t + 900 * t * t * 4)), 0, .28),
  sweep: t0 => [84, 88, 91, 96, 100].forEach((m, i) => add(fx, t0 + i * .06, 2.6, bell(mtof(m)), i % 2 ? .4 : -.4, .09, rev, .6)),
};
for (const [t, k] of TL.sfx) SFX[k](t);

/* ---------- mix: sidechain, reverb, intro filter, master ---------- */
const duck = new Float32Array(N); kicks.sort((a, b) => a - b);
for (const k of kicks) { const s = Math.round(k * SR); for (let i = 0; i < SR * .5 && s + i < N; i++) duck[s + i] = Math.max(duck[s + i], .5 * Math.exp(-i / SR / .13)); }
function reverb([L, R]) {                   // small Freeverb-style: 4 damped combs + 2 allpasses per side
  const outs = [];
  for (const [x, spread] of [[L, 0], [R, 23]]) {
    const y = new Float32Array(N);
    for (const d0 of [1557, 1617, 1491, 1422]) {
      const d = Math.round((d0 + spread) * SR / 44100), buf = new Float32Array(d); let p = 0, lp = 0;
      for (let i = 0; i < N; i++) { const o = buf[p]; lp = o * .7 + lp * .3; buf[p] = x[i] + lp * .8; p = (p + 1) % d; y[i] += o * .25; }
    }
    for (const d0 of [556, 441]) {
      const d = Math.round((d0 + spread) * SR / 44100), buf = new Float32Array(d); let p = 0;
      for (let i = 0; i < N; i++) { const b = buf[p], o = -y[i] + b; buf[p] = y[i] + b * .5; p = (p + 1) % d; y[i] = o; }
    }
    outs.push(y);
  }
  return outs;
}
const [rl, rr] = reverb(rev);
const L = new Float32Array(N), R = new Float32Array(N);
let fl = 0, fr = 0;
for (let i = 0; i < N; i++) {
  const t = i / SR, g = 1 - duck[i];
  let l = (sc[0][i] + rl[i] * .9) * g + dry[0][i], r = (sc[1][i] + rr[i] * .9) * g + dry[1][i];
  if (t < BAR) { const fc = 350 * Math.pow(18000 / 350, Math.pow(t / BAR, 1.6)), a = 1 - Math.exp(-TAU * fc / SR); fl += (l - fl) * a; fr += (r - fr) * a; l = fl; r = fr; }
  else { fl = l; fr = r; }
  const fade = Math.min(1, t / .03) * Math.min(1, (TOTAL - t) / 1.6);
  L[i] = Math.tanh((l + fx[0][i]) * 1.15) * fade; R[i] = Math.tanh((r + fx[1][i]) * 1.15) * fade;
}
let peak = 0; for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
const gain = .89 / peak, pcm = Buffer.alloc(N * 4);
for (let i = 0; i < N; i++) { pcm.writeInt16LE(Math.round(L[i] * gain * 32767), i * 4); pcm.writeInt16LE(Math.round(R[i] * gain * 32767), i * 4 + 2); }
const h = Buffer.alloc(44);
h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22);
h.writeUInt32LE(SR, 24); h.writeUInt32LE(SR * 4, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
fs.mkdirSync(path.join(here, 'out'), { recursive: true });
fs.writeFileSync(path.join(here, 'out', 'music.wav'), Buffer.concat([h, pcm]));
console.log(`music.wav: ${TOTAL}s, ${bars} bars at ${TL.bpm} BPM, ${TL.sfx.length} sound effects, peak gain ${gain.toFixed(2)}`);
