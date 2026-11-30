/* ================================================================ tooltips: hover (or Tab to) any control with a title and its name
   pops up right away. The title moves to data-tip so the browser's own slow tooltip never doubles it.
   Controls that already slide their name out (card actions, home gear) are left alone. */
const Tips = (() => {
  const tip = $('#tip'), SKIP = '.card-acts .ib, #home-gear, #ov-close, #ed-close, #nt-close'; /* these reveal their own label on hover */
  let cur = null, showT = 0, hideT = 0;
  const target = n => { const el = n && n.closest && n.closest('[title],[data-tip]'); return el && !el.matches(SKIP) && !el.closest('iframe') ? el : null; };
  function text(el) {
    if (el.hasAttribute('title')) { el.dataset.tip = el.title; el.removeAttribute('title'); } /* the script may set a fresh title at any time */
    return el.dataset.tip || '';
  }
  function place(el) {
    const r = el.getBoundingClientRect(), w = tip.offsetWidth, hh = tip.offsetHeight, gap = 8;
    const below = r.top - hh - gap < 6;                                                 /* no room above: flip under */
    tip.style.left = Math.round(Math.max(6, Math.min(innerWidth - w - 6, r.left + r.width / 2 - w / 2))) + 'px';
    tip.style.top = Math.round(below ? r.bottom + gap : r.top - hh - gap) + 'px';
    tip.style.setProperty('--tip-o', below ? 'center top' : 'center bottom');
  }
  function show(el, now) {
    clearTimeout(showT); clearTimeout(hideT);
    const t = text(el); if (!t) return hide();
    cur = el; tip.classList.toggle('nav', !!el.closest('#nav'));
    /* quick when hovering from one icon to the next, a short beat for the first one */
    showT = setTimeout(() => { if (cur !== el) return; tip.textContent = t; tip.hidden = false; place(el); tip.classList.add('show'); follow(el); }, now || tip.classList.contains('show') ? 0 : 140);
  }
  /* cards lift and grow while they open: keep the tip glued to its icon until the motion settles */
  function follow(el) { const end = performance.now() + 700; (function tick() { if (cur !== el) return; place(el); if (performance.now() < end) requestAnimationFrame(tick); })(); }
  function hide() {
    clearTimeout(showT); cur = null; tip.classList.remove('show');
    hideT = setTimeout(() => { if (!cur) tip.hidden = true; }, 150);
  }
  document.addEventListener('pointerover', e => { if (e.pointerType === 'touch') return; const el = target(e.target); if (el) { if (el !== cur) show(el); } else if (cur) hide(); });
  document.addEventListener('pointerout', e => { if (cur && !cur.contains(e.relatedTarget)) hide(); });
  document.addEventListener('focusin', e => { const el = target(e.target); if (el && el.matches(':focus-visible')) show(el, true); else if (cur) hide(); });
  document.addEventListener('focusout', () => { if (cur) hide(); });
  ['pointerdown', 'wheel', 'keydown'].forEach(t => document.addEventListener(t, e => { if (cur && !(t === 'keydown' && e.key === 'Tab')) hide(); }, { capture: true, passive: true }));
  addEventListener('blur', hide);
  return { hide };
})();

