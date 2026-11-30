/* apply the saved theme and accent before first paint, so nothing flashes */
(function () {
  /* accent presets: [name, hue°, chroma]. Chroma 0 = pure greys. The whole palette is derived from these two numbers. */
  var PRESETS = { graphite: ['Graphite', 0, 0], slate: ['Slate', 250, .04], violet: ['Violet', 295, .16], blue: ['Blue', 255, .15], teal: ['Teal', 190, .11],
    green: ['Green', 145, .14], amber: ['Amber', 75, .14], coral: ['Coral', 30, .16], rose: ['Rose', 350, .15] };
  /* any #rrggbb -> [hue, chroma] in OKLCH, chroma capped so text stays readable */
  function hexToHC(hex) {
    var n = parseInt(hex.slice(1), 16), c = [n >> 16 & 255, n >> 8 & 255, n & 255].map(function (v) { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); });
    var l = Math.cbrt(.4122214708 * c[0] + .5363325363 * c[1] + .0514459929 * c[2]), m = Math.cbrt(.2119034982 * c[0] + .6806995451 * c[1] + .1073969566 * c[2]), s = Math.cbrt(.0883024619 * c[0] + .2817188376 * c[1] + .6299787005 * c[2]);
    var a = 1.9779984951 * l - 2.4285922050 * m + .4505937099 * s, b = .0259040371 * l + .7827717662 * m - .8086757660 * s;
    return [(Math.atan2(b, a) * 180 / Math.PI + 360) % 360, Math.min(Math.hypot(a, b), .18)];
  }
  function apply(v) {
    var hc = PRESETS[v] ? PRESETS[v].slice(1) : /^#[0-9a-f]{6}$/i.test(v || '') ? hexToHC(v) : [0, 0], st = document.documentElement.style;
    st.setProperty('--h', hc[0].toFixed(1)); st.setProperty('--c', hc[1].toFixed(3));
  }
  window.SlidesAccent = { PRESETS: PRESETS, apply: apply, valid: function (v) { return !!PRESETS[v] || /^#[0-9a-f]{6}$/i.test(v || ''); } };
  var o = {}; try { o = JSON.parse(localStorage.getItem('slides.v3.settings')) || {}; } catch (e) { /* storage blocked */ }
  var t = o.theme || 'auto';
  if (t !== 'light' && t !== 'dark') t = matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  document.documentElement.dataset.theme = t;
  apply(o.accent || 'graphite');
})();
