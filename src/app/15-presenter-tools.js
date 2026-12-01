/* ================================================================ timer */
const timer = { running: false, start: 0, acc: 0 };
const elapsed = () => timer.acc + (timer.running ? Date.now() - timer.start : 0);
function renderTimer() {
  const t = C.timerView(elapsed(), settings.countdown, S.index, S.slides.length), el = $('#b-timer');
  el.textContent = t.text; el.className = ('info-pill ' + t.cls + (timer.running ? '' : ' paused') + (S.view === 'deck' && S.showTime ? ' on' : '')).trim(); /* keep 'on': it shows the timer pill */
}
function toggleTimer() {
  if (timer.running) { timer.acc += Date.now() - timer.start; timer.running = false; } else { timer.start = Date.now(); timer.running = true; }
  if (!S.showTime && timer.running) { S.showTime = true; renderToolbarInfo(); }
  renderTimer(); toast(timer.running ? 'Timer running' : 'Timer paused');
}
/* ⇧T: back to 00:00, stopped and hidden (T shows it again) */
function resetTimer() { timer.acc = 0; timer.start = Date.now(); timer.running = false; S.showTime = false; renderToolbarInfo(); toast('Timer reset and hidden'); }
setInterval(() => { if (S.view === 'deck' && S.showTime) renderTimer(); }, 500);

/* ================================================================ laser, blank, zen, fullscreen, idle toolbar */
const laser = { on: false, pts: [], raf: 0 };
const lc = $('#laser'), lctx = lc.getContext('2d');
const LASER_LIFE = 600;
function toggleLaser(force) {
  laser.on = typeof force === 'boolean' ? force : !laser.on;
  lc.hidden = !laser.on; laser.pts = [];
  $('#nv-laser').setAttribute('aria-pressed', String(laser.on));
  if (laser.on) sizeLaser();
}
function sizeLaser() {
  const dpr = devicePixelRatio || 1;
  lc.width = Math.round(innerWidth * dpr); lc.height = Math.round(innerHeight * dpr);
  lctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
function laserAdd(e) { laser.pts.push({ x: e.clientX, y: e.clientY, t: performance.now() }); if (!laser.raf) laser.raf = requestAnimationFrame(laserDraw); }
lc.addEventListener('pointermove', laserAdd);
lc.addEventListener('pointerdown', e => { lc.setPointerCapture(e.pointerId); laserAdd(e); });
function laserDraw() {
  laser.raf = 0;
  const now = performance.now();
  laser.pts = laser.pts.filter(p => now - p.t < LASER_LIFE);
  lctx.clearRect(0, 0, innerWidth, innerHeight);
  const pts = laser.pts;
  if (!pts.length) return;
  lctx.lineCap = 'round'; lctx.lineJoin = 'round';
  for (let i = 1; i < pts.length; i++) {
    const a = 1 - (now - pts[i].t) / LASER_LIFE;
    lctx.strokeStyle = 'rgba(255,40,60,' + (a * 0.85).toFixed(3) + ')'; lctx.lineWidth = 2 + 5 * a;
    lctx.beginPath(); lctx.moveTo(pts[i - 1].x, pts[i - 1].y); lctx.lineTo(pts[i].x, pts[i].y); lctx.stroke();
  }
  const p = pts[pts.length - 1];
  lctx.shadowColor = 'rgba(255,40,60,.9)'; lctx.shadowBlur = 18; lctx.fillStyle = '#ff3b4f';
  lctx.beginPath(); lctx.arc(p.x, p.y, 6, 0, Math.PI * 2); lctx.fill(); lctx.shadowBlur = 0;
  laser.raf = requestAnimationFrame(laserDraw);
}
let blankMode = '';
function setBlank(mode) {
  blankMode = mode; const b = $('#blank');
  b.hidden = !mode; b.classList.toggle('white', mode === 'white');
  if (mode) announce(mode === 'white' ? 'White screen. Press W to return.' : 'Black screen. Press B to return.');
}
const toggleBlank = mode => setBlank(blankMode === mode ? '' : mode);
$('#blank').addEventListener('click', () => setBlank(''));
function toggleZen() { S.zen = !S.zen; document.body.classList.toggle('zen', S.zen); toast(S.zen ? 'Toolbar hidden. Press H to show it.' : 'Toolbar shown'); }
function toggleFullscreen() {
  const d = document, el = d.documentElement;
  if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
  else { const req = el.requestFullscreen || el.webkitRequestFullscreen; if (req) Promise.resolve(req.call(el)).catch(e => toast('Full screen isn’t available here (' + errMsg(e) + ').', { type: 'error' })); }
}
const fsOK = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
const syncFull = () => $('#nv-full').setAttribute('aria-pressed', String(!!(document.fullscreenElement || document.webkitFullscreenElement)));
$('#nv-full').hidden = !fsOK;
['fullscreenchange', 'webkitfullscreenchange'].forEach(t => document.addEventListener(t, syncFull));
let idleT = 0;
function poke() { const n = $('#nav'); n.classList.remove('idle'); clearTimeout(idleT); idleT = setTimeout(() => { n.classList.add('idle'); syncMini(); }, 2800); syncMini(); }
/* full toolbar while the pointer is near the bottom edge (or on it, or a control has focus / its menu is open); mini otherwise */
function syncMini() {
  const n = $('#nav'), keep = n.matches(':hover') || !!n.querySelector(':focus-visible, [aria-expanded=true]');
  const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
  n.classList.toggle('mini', settings.miniBar && !keep && (n.classList.contains('idle') || (fine && !n.classList.contains('near'))));
}
['pointerenter', 'pointerleave', 'focusin', 'focusout'].forEach(t => $('#nav').addEventListener(t, () => setTimeout(syncMini)));
new MutationObserver(syncMini).observe($('#nv-more'), { attributes: true, attributeFilter: ['aria-expanded'] });
addEventListener('pointermove', e => { $('#nav').classList.toggle('near', e.clientY > innerHeight - 110); poke(); }, { passive: true });
document.addEventListener('pointerleave', () => { $('#nav').classList.remove('near'); syncMini(); });
/* the page-number chip opens the toolbar and hands focus to it */
$('#nv-chip').addEventListener('click', () => { const n = $('#nav'); n.classList.add('near'); poke(); $('#nv-count').focus({ preventScroll: true }); });
addEventListener('pointerdown', poke, { passive: true });

/* ================================================================ go to slide: digit typing */
let digitBuf = '', digitT = 0;
function addDigit(d) {
  digitBuf = (digitBuf + d).slice(-4);
  const el = $('#digits'); el.textContent = '→ ' + digitBuf; el.hidden = false;
  clearTimeout(digitT); digitT = setTimeout(clearDigits, 2500);
}
function clearDigits() { digitBuf = ''; $('#digits').hidden = true; clearTimeout(digitT); }
function commitDigits() {
  const r = C.parseJump(digitBuf, S.slides); clearDigits();
  if (r.index != null) Player.goTo(r.index); else toast(r.error);
}

