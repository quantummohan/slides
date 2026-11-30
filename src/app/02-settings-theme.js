/* ================================================================ settings */
const SETTINGS_KEY = 'slides.v3.settings';
const settings = C.sanitizeSettings(store.get(SETTINGS_KEY));
const saveSettings = () => store.set(SETTINGS_KEY, settings);

/* ================================================================ theme: Auto follows the system, Light / Dark pin it.
   The head script applies it before first paint; this keeps it in sync afterwards. Slides are never recoloured. */
const Theme = (() => {
  const mq = matchMedia('(prefers-color-scheme: light)');
  const resolved = () => (settings.theme === 'auto' ? (mq.matches ? 'light' : 'dark') : settings.theme);
  const label = () => (settings.theme === 'auto' ? 'Auto (' + resolved() + ')' : settings.theme === 'light' ? 'Light' : 'Dark');
  function apply() {
    document.documentElement.dataset.theme = resolved();
    $$('#st-theme input, #home-theme input').forEach(r => { r.checked = r.value === settings.theme; }); /* Settings and the home Appearance card */
  }
  function set(t) { if (!C.SETTINGS_SCHEMA.theme[1](t)) return; settings.theme = t; saveSettings(); apply(); }
  function cycle() { const order = ['auto', 'light', 'dark']; set(order[(order.indexOf(settings.theme) + 1) % order.length]); announce('Theme: ' + label()); }
  mq.addEventListener('change', () => { if (settings.theme === 'auto') apply(); });
  apply();
  return { set, cycle, label, apply };
})();

/* ================================================================ accent colour: a preset (Graphite = greys, the default) or any custom colour.
   The head script owns the presets and the maths (SlidesAccent); this builds the picker in Settings and saves the choice. */
const Accent = (() => {
  const P = SlidesAccent.PRESETS;
  const name = v => (P[v] ? P[v][0] : 'Custom ' + v.toUpperCase());
  /* the same picker is mounted twice: Settings (#st-accent) and the home Appearance card (#home-accent) */
  const boxes = [], customs = [];
  function mount(box, group) {
    const swatch = (id, [label, hue, c]) => h('label', { class: 'swatch', title: label, style: '--sw-c:oklch(.62 ' + c + ' ' + hue + ')' },
      h('input', { type: 'radio', name: group, value: id, 'aria-label': label }));
    const custom = h('input', { type: 'color', 'aria-label': 'Pick a custom accent color', value: '#6750a4' });
    box.replaceChildren(...Object.entries(P).map(([id, v]) => swatch(id, v)), h('label', { class: 'swatch custom', title: 'Custom color' }, custom));
    box.addEventListener('change', e => { if (e.target.name === group) { set(e.target.value); announce('Accent: ' + name(settings.accent)); } });
    custom.addEventListener('input', () => set(custom.value.toLowerCase()));   /* live preview while dragging in the picker */
    boxes.push(box); customs.push(custom);
  }
  function apply() {
    SlidesAccent.apply(settings.accent);
    const isCustom = !P[settings.accent];
    boxes.forEach(box => box.querySelectorAll('input[type=radio]').forEach(r => { r.checked = r.value === settings.accent; }));
    customs.forEach(c => { const l = c.closest('label'); l.classList.toggle('on', isCustom); if (isCustom) { c.value = settings.accent; l.style.setProperty('--sw-c', settings.accent); } });
    $('#st-accent-name').textContent = name(settings.accent);
  }
  function set(v) { if (!SlidesAccent.valid(v)) return; settings.accent = v; saveSettings(); apply(); }
  mount($('#st-accent'), 'accent'); mount($('#home-accent'), 'accent-home');
  apply();
  return { set, apply };
})();

/* ================================================================ progress line colour: vivid hues that read on light and dark slides (no black or white) */
const ProgColor = (() => {
  const P = { blue: ['Blue', '#3b82f6'], cyan: ['Cyan', '#06b6d4'], teal: ['Teal', '#14b8a6'], green: ['Green', '#22c55e'], amber: ['Amber', '#f59e0b'],
    orange: ['Orange', '#f97316'], red: ['Red', '#ef4444'], pink: ['Pink', '#ec4899'], violet: ['Violet', '#8b5cf6'], accent: ['Accent color', 'var(--primary)'] };
  const box = $('#st-prog');
  box.replaceChildren(...Object.entries(P).map(([id, [label, c]]) => h('label', { class: 'swatch', title: label, style: '--sw-c:' + c },
    h('input', { type: 'radio', name: 'progc', value: id, 'aria-label': label }))));
  function apply() {
    document.documentElement.style.setProperty('--prog-c', P[settings.progColor][1]);
    $$('input', box).forEach(r => { r.checked = r.value === settings.progColor; });
    $('#st-prog-name').textContent = P[settings.progColor][0];
  }
  box.addEventListener('change', e => { settings.progColor = e.target.value; saveSettings(); apply(); announce('Progress bar: ' + P[settings.progColor][0]); });
  apply();
  return { apply };
})();

