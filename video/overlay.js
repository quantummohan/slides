/* Injected into the page while recording: fake cursor, highlight ring, key chip, title/end cards.
   It lives outside the app (a fixed, pointer-events:none layer) and never touches app state. */
(() => {
  if (window.__ov) return;
  const root = document.createElement('div');
  root.id = '__ov';
  root.style.cssText = 'position:fixed;inset:0;z-index:2147483647;pointer-events:none;font-family:Inter,-apple-system,system-ui,sans-serif';
  root.innerHTML = `<style>
    #__ov .ring{position:fixed;border:4px solid #ffc21a;border-radius:20px;box-shadow:0 0 0 7px rgba(255,194,26,.22),0 0 44px rgba(255,194,26,.55);opacity:0;transition:left .5s cubic-bezier(.2,.8,.2,1),top .5s cubic-bezier(.2,.8,.2,1),width .5s cubic-bezier(.2,.8,.2,1),height .5s cubic-bezier(.2,.8,.2,1),opacity .35s}
    #__ov .cur{position:fixed;left:0;top:0;width:36px;height:36px;opacity:0;transition:transform .8s cubic-bezier(.35,.7,.2,1),opacity .3s;filter:drop-shadow(0 3px 5px rgba(0,0,0,.45))}
    #__ov .rip{position:fixed;width:20px;height:20px;margin:-10px 0 0 -10px;border-radius:50%;border:4px solid #ffc21a;opacity:0}
    #__ov .rip.go{animation:ovrip .6s ease-out}
    @keyframes ovrip{from{opacity:.95;transform:scale(.4)}to{opacity:0;transform:scale(3.4)}}
    #__ov .chip{position:fixed;left:36px;bottom:110px;display:flex;align-items:center;gap:14px;padding:14px 22px;border-radius:999px;background:rgba(18,16,28,.92);color:#fff;font-size:26px;font-weight:600;box-shadow:0 10px 30px rgba(0,0,0,.35);opacity:0;transform:translateY(14px);transition:opacity .3s,transform .3s}
    #__ov .chip.on{opacity:1;transform:none}
    #__ov .chip kbd{font:700 24px ui-monospace,SFMono-Regular,Menlo,monospace;background:#fff;color:#1b1530;border-radius:10px;padding:4px 14px;box-shadow:0 3px 0 #b7aee0}
    #__ov .chip span{opacity:.88;font-weight:500}
    #__ov .card{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;background:radial-gradient(1200px 700px at 30% 20%,#4b2fa0 0%,#1a1234 55%,#0c0a16 100%);color:#fff;opacity:0;transition:opacity .7s}
    #__ov .card.on{opacity:1}
    #__ov .card h1{margin:0;font-size:190px;line-height:1;letter-spacing:-8px;font-weight:800}
    #__ov .card h1 i{font-style:normal;color:#ffc21a}
    #__ov .card p{margin:0;font-size:46px;opacity:.9;font-weight:500}
    #__ov .card small{font-size:30px;opacity:.65;letter-spacing:.4px}
  </style>
  <div class="ring"></div><div class="chip"></div><div class="card"></div><div class="rip"></div>
  <svg class="cur" viewBox="0 0 24 24"><path d="M4 2l15 9-6.5 1.6L9 19z" fill="#fff" stroke="#111" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
  document.documentElement.appendChild(root);
  const $ = s => root.querySelector(s), ring = $('.ring'), chip = $('.chip'), card = $('.card'), cur = $('.cur'), rip = $('.rip');
  let chipTimer;
  window.__ov = {
    ring(r, pad = 10) {
      if (!r) { ring.style.opacity = 0; return; }
      Object.assign(ring.style, { left: r.x - pad + 'px', top: r.y - pad + 'px', width: r.w + pad * 2 + 'px', height: r.h + pad * 2 + 'px', opacity: 1 });
    },
    chip(html, ms = 2600) {
      clearTimeout(chipTimer);
      if (!html) { chip.classList.remove('on'); return; }
      chip.innerHTML = html; chip.classList.add('on');
      if (ms) chipTimer = setTimeout(() => chip.classList.remove('on'), ms);
    },
    card(html) {
      if (!html) { card.classList.remove('on'); return; }
      card.innerHTML = html; requestAnimationFrame(() => card.classList.add('on'));
    },
    cursor(x, y, show = true) {
      cur.style.opacity = show ? 1 : 0;
      cur.style.transform = `translate(${x - 6}px,${y - 4}px)`;
    },
    ripple(x, y) { rip.style.left = x + 'px'; rip.style.top = y + 'px'; rip.classList.remove('go'); void rip.offsetWidth; rip.classList.add('go'); }
  };
})();
