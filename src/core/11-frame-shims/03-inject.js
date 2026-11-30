const SHIM_CSS = 'aside.notes{display:none!important}';
const FRAG_CSS = '.fragment,[data-reveal]{transition:opacity .4s ease,visibility .4s ease}' +
  '.fragment:not(.visible),[data-reveal]:not(.visible){opacity:0!important;visibility:hidden!important}';
/* Puts the runtime first in <head>. Edit-mode previews also get the design shim and show every fragment. */
function injectShim(html, cfg) {
  cfg = Object.assign({ debug: DEBUG }, cfg);
  const arg = JSON.stringify(cfg).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  const fns = cfg.mode === 'edit' ? [deckShim, designShim] : [deckShim];
  const code = 'var __deckCfg=' + arg + ';' + fns.map(f => '(' + f.toString() + ')(__deckCfg);').join('\n');
  const css = cfg.mode === 'edit' ? SHIM_CSS : SHIM_CSS + FRAG_CSS;
  const tag = '<style data-deck-shim>' + css + '</style><script data-deck-shim>' + code + '</' + 'script>';
  const m = /<head\b[^>]*>/i.exec(html) || /<html\b[^>]*>/i.exec(html) || /^\s*<!doctype[^>]*>/i.exec(html);
  if (m) { const k = m.index + m[0].length; return html.slice(0, k) + tag + html.slice(k); }
  return '<!doctype html>' + tag + html;
}

