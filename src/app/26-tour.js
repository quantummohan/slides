/* welcome tour: shown once on the first visit to the app, and once the first time an exported deck is opened */
const Tour = (() => {
  const APP_KEY = 'slides.v3.toured', deckKey = t => 'slides.v3.toured.deck:' + C.hashStr(t || '');
  const GH = 'https://github.com/quantummohan';
  /* step fields: ico() returns trusted markup, title is PLAIN TEXT (escaped on render), body is trusted markup */
  /* a copy of the home logo, without .home-logo (which pins it to the screen corner) */
  const logo = () => { const s = $('.logo').cloneNode(true); s.classList.remove('home-logo'); return s.outerHTML; };
  const gh = () => $('.credit-gh').outerHTML;
  /* creator credit: shown on the opening welcome step, right under the intro */
  const credit = () => '<p class="tour-sign">Slides <b>V3</b> · designed and built by <b>Mohan P</b></p>' +
    '<a class="tour-gh" href="' + GH + '" target="_blank" rel="noopener noreferrer">' + gh() + '@quantummohan ↗</a>';
  const presentList = '<ul><li><kbd>→</kbd> / <kbd>Space</kbd> next &nbsp;·&nbsp; <kbd>←</kbd> back</li><li><kbd>Tab</kbd> all slides &nbsp;·&nbsp; <kbd>G</kbd> go to a slide</li><li><kbd>F11</kbd> fullscreen &nbsp;·&nbsp; <kbd>H</kbd> hide toolbar &nbsp;·&nbsp; <kbd>L</kbd> laser</li></ul>';
  const APP = [
    { ico: logo, title: 'Welcome to Slides', body: '<p>Every HTML file is a slide. Point the app at a folder of <code>.html</code> files and it becomes a presentation, or create a new slide from scratch. The getting-started cards on the home page show you how.</p>' + credit() },
    { ico: () => icon('i-folder'), title: 'Open a presentation', body: '<ul><li><b>Open → Folder</b> watches it: save a file and the slide updates live.</li><li><b>Open → Files</b> picks single slides or a <code>combined.html</code>.</li><li>Or drop a folder anywhere on the page.</li></ul>' },
    { ico: () => icon('i-next'), title: 'Present', body: presentList },
    { ico: () => icon('i-edit'), title: 'Edit and share', body: '<ul><li><kbd>E</kbd> edits the current slide · <kbd>N</kbd> opens notes</li><li><b>⋯ → Download as one file</b> packs the presentation into one file that opens in any browser.</li><li><kbd>?</kbd> lists every shortcut.</li></ul>' }
  ];
  const DECK = t => [
    { ico: logo, title: 'Welcome to “' + (t || 'this presentation') + '”', body: '<p>This whole presentation lives in one HTML file. Slides, images and notes are all inside, so it works offline in any browser.</p>' + credit() },
    { ico: () => icon('i-next'), title: 'Moving around', body: presentList + '<p style="margin-top:12px">The toolbar at the bottom does the same; <kbd>?</kbd> lists every shortcut.</p>' }
  ];
  const dlg = scrimDialog('dlg-tour', { onKey });
  let steps = APP, i = 0, last = 'Get started';
  function render() {
    const st = steps[i];
    $('#tr-body').innerHTML = html`<div class="tour-step"><div class="tour-ico" aria-hidden="true">${raw(st.ico())}</div><h2 id="tr-title">${st.title}</h2>${raw(st.body)}</div>`;
    $('#tr-dots').replaceChildren(...steps.map((_, j) => h('i', { class: j === i ? 'on' : '' })));
    $('#tr-prog').style.width = ((i + 1) / steps.length * 100) + '%';
    $('#tr-back').hidden = i === 0;
    $('#tr-skip').hidden = i === steps.length - 1;
    $('#tr-next').textContent = i === steps.length - 1 ? last : 'Next';
  }
  function go(d) { const n = i + d; if (n < 0) return; if (n >= steps.length) { dlg.close(); return; } i = n; render(); $('#tr-next').focus({ preventScroll: true }); }
  function onKey(e) {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(1); return true; }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); return true; }
    return false;
  }
  $('#tr-next').onclick = () => go(1);
  $('#tr-back').onclick = () => go(-1);
  $('#tr-skip').onclick = () => dlg.close();
  function show() { steps = APP; last = 'Get started'; i = 0; render(); store.set(APP_KEY, true); dlg.open({ focus: () => $('#tr-next').focus() }); }
  function showDeck(title) { steps = DECK(title); last = 'Start'; i = 0; render(); store.set(deckKey(title), true); dlg.open({ focus: () => $('#tr-next').focus() }); }
  return { show, showDeck, get seen() { return !!store.get(APP_KEY); }, deckSeen: t => !!store.get(deckKey(t)) };
})();
$('#home-tour').addEventListener('click', () => Tour.show());


/* first-use tips: the first time each view opens, one short tip says how to use it, with a Help button.
   Each shows once per browser (store key slides.v3.tip.<view>). */
const FirstUse = (() => {
  const TIPS = {
    app: 'Tip: press → or Space for the next slide, Tab for all slides. Move the pointer to the bottom for the toolbar; ⋯ has Download and End show.',
    overview: 'Tip: drag slides to change their order. Select one and press Enter to open it.',
    editor: 'Tip: click anything on the slide to select it, drag to move it, or double-click text to type.'
  };
  const key = v => 'slides.v3.tip.' + v;
  for (const v of Object.keys(TIPS)) {
    const el = $('#' + v);
    new MutationObserver(() => {
      if (el.hidden || store.get(key(v))) return;
      store.set(key(v), true);
      setTimeout(() => { if (!el.hidden) toast(TIPS[v], { ms: 10000, action: 'Help', onAction: () => toggleHelp() }); }, 600);
    }).observe(el, { attributes: true, attributeFilter: ['hidden'] });
  }
})();
