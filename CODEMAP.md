# Slides — code map

`slides.html` is a single self-contained HTML app (presenter + slide editor). **It is generated.**
Edit the parts in `src/`, then:

```bash
node build.mjs          # src/ → slides.html (also: node build.mjs --check)
node --test tests/      # 12 checks: core logic, shim isolation, keymap, ids, CSS tokens, build up to date
```

Debug: open `slides.html?debug` (or `localStorage.setItem('slides.debug','1')`). This logs every
ignored error with where it happened, and warns on direct writes to guarded state.

## Mind map

```
slides.html  ◄── build.mjs ◄── src/slides.template.html   (@@include lines, in page order)
│
├─ boot/theme-boot.js ........ runs before paint: saved theme + accent → --h / --c
│
├─ css/  (look & motion — Material 3 Expressive)
│   01-tokens ......... ALL colours, shapes, motion curves, --t-* transitions, fixed colours
│   02-base ........... reset, focus ring, the one sprite-icon stroke rule, keyframes
│   03-controls ....... .btn .ib fields switches connected groups/lists swatches
│   04-menus  05-home  06-tour-busy  07-presenter (toolbar #nav, notes, blank, progress)
│   08-overview (All slides cards)  09-editor  10-design-panel  11-assets  12-dialogs
│   13-tips-toasts  14-motion (STATES only, incl. reduced motion)
│
├─ markup/  (static DOM; ids are looked up by the app)
│   01-icons.svg (sprite: <symbol id="i-…">)  02-home  03-presenter  04-overview
│   05-editor  06-dialogs (help table is EMPTY: built from KEYMAP)  07-globals (toasts, tip, inputs)
│
├─ core/  window.SlidesCore = C — pure logic, no DOM at load, runs in Node for tests
│   00-intro ........... DEBUG ignore() · esc html`` raw() · debounce · LIMITS · paths
│   01-ordering  02-validation  03-meta (FORMAT_VERSION, migrate, sanitizeMeta)
│   04-deck-data (combined.html deck-data parse)  05-text (timer view, names)  06-mime
│   07-history (undo stack)  08-source-text (attr/style rewriting)  09-highlight  10-source-map
│   11-frame-shims/ .... CODE THAT RUNS INSIDE SLIDE IFRAMES (copied as text!)
│   │   01-deck-shim ... builds/fragments, media, keys → parent (postMessage __deck)
│   │   02-design-shim . Design mode: select, drag, resize, text edit, overlay
│   │   03-inject ...... injectShim(html, cfg): adds the shims + cfg (incl. debug) to a slide
│   │   04-player ...... standalonePlayer + standaloneHTML: the page of the "slides only" export
│   12-hidden (_hidden slides, SETTINGS_SCHEMA, sanitizeSettings)  13-recent-exports (exports list)
│
└─ app/  one IIFE; modules are consts in order (later files may use earlier ones)
    00-intro (C, PRISTINE)  01-helpers ($ h icon store download)
    02-settings-theme (settings, Theme, Accent, ProgColor)
    03-state ........... S + setIndex / setSlides / setDirty / resetState, hist (undo)
    04-feedback (toast, busy, announce)  05-layers (panel stack, Esc, scrimDialog, confirm)
    06-files (disk read/write)  07-open-deck (open folder/files/combined, enter/close deck)
    08-recent  09-meta (.slides.json load/save, title)  10-watch (live reload)
    11-blobs (asset URLs, buildSlide)  12-frames (iframes, postTo)  13-player (show/go/skip/preload)
    14-chrome (counter, footer, citations, notes)  15-presenter-tools (timer, laser, blank, zen, digits)
    16-slide-ops (order, undo/redo, rename, hide, duplicate, delete)  17-overview (All slides)
    18-prompt-assets  19-codeview (highlighted textarea, find)
    20-editor/ ......... Editor = one closure split in sections:
    │   00-state 01-open-close 02-next-slide 03-code-view 04-preview 05-pick
    │   06-design-edits 07-slide-footer 08-inspector 09-format-boxes 10-modes-layout 11-save-api
    21-settings-dialog  22-export (combined.html; slides only)  23-keyboard (KEYMAP → onKey + help)
    24-wiring (toolbar buttons)  25-menus (⋯ and home Open menu)  26-tour  27-tips (tooltips)
    28-home (HomeRecent "Jump back in", HomeCards, HomeScroll)
    29-boot (browser note, window.SlidesApp, BOOT: opens embedded deck or shows home; closes the IIFE)
```

## Where do I change…

| I want to… | Go to |
|---|---|
| a colour, radius, curve, duration | `css/01-tokens.css` (never a literal colour elsewhere) |
| how a control animates | its `--t-*` token in 01-tokens, or the one `transition:` in the component's file |
| hover / press / select behaviour | `css/14-motion.css` (states); the button state layer and shape morph are in `03-controls.css` |
| a keyboard shortcut or its help text | `app/23-keyboard.js` → `KEYMAP` (help dialog updates itself) |
| keys inside All slides / editor / design mode | `17-overview.js` / `20-editor/` / `02-design-shim.js` **and** its help-only row in KEYMAP |
| what happens on next/prev, builds | `app/13-player.js` + `core/11-frame-shims/01-deck-shim.js` |
| Design mode editing | `app/20-editor/06-design-edits.js` (source rewrite) + `02-design-shim.js` (in-frame UI) |
| the inspector / Format pane | `app/20-editor/08-inspector.js`, `09-format-boxes.js`, markup `05-editor.html` |
| opening decks, folders, files | `app/07-open-deck.js`, `06-files.js`, `10-watch.js` |
| export / combined.html | `app/22-export.js`, format in `core/04-deck-data.js` |
| export without the viewer (slides only) | `app/22-export.js` (`buildStandalone`) + player in `core/11-frame-shims/04-player.js` |
| .slides.json or deck format | `core/03-meta.js` / `04-deck-data.js`: bump `FORMAT_VERSION`, add a `MIGRATIONS` step |
| a setting | `core/12-hidden.js` `SETTINGS_SCHEMA` + UI in `markup/06-dialogs.html` + `21-settings-dialog.js` |
| welcome tour / credit / first-use tips | `app/26-tour.js` (Tour, FirstUse) |
| the Help dialog text for a view | `app/23-keyboard.js` → `HELP_VIEWS` (Help button, ‹?›, ‹F1›) |
| button styles: main / secondary / Cancel | `.btn.pri` / `.btn` / `.btn.txt` (Cancel, toolbar tools) in `css/03-controls.css`; main action bottom right in dialogs |
| connected groups / lists (round ends, small inner corners) | `.seg` `.radios` `.split` and the list rule in `css/03-controls.css` |
| home page (first screen, "Jump back in", guide, sections) | `markup/02-home.html`, `css/05-home.css`, `app/28-home.js`; the recent list itself is `app/08-recent.js` (`onChange`) |
| what happens at start-up | `app/29-boot.js` |

## Rules that keep it safe (tests enforce the starred ones)

- ★ **Shims (and the slides-only player) are copied as text** (`fn.toString()`) into each slide: they may use only browser globals and
  their own locals, never `C`, `$`, `esc`, `clamp`… Pass data through `cfg`. Use the local `ign()`, not `ignore()`.
- ★ **KEYMAP is the only list of shortcuts**: no key bound twice; help groups must exist.
- ★ **CSS**: every `var(--x)` is defined, every `:root` token is used, colours live in 01-tokens,
  no `transition:` in 14-motion.
- ★ Every `$('#id')` in the app exists in the markup.
- ★ **Saved data is versioned**: readers call `migrate()`; a newer file is refused, not half-read.
- Build HTML with `` html`…${value}` `` (escapes) and `raw()` only for trusted markup, never `'<b>' + text`.
- Expected failures: `catch (e) { ignore(e, 'what failed'); }`, never an empty catch.
- `S.index`, `S.slides`, `S.dirty` are written only via `setIndex`, `setSlides`, `setDirty` and `resetState`.
- Frames ↔ app talk by `postMessage`: app → frame `{ deckCmd }` via `postTo()`; frame → app `{ __deck: 1, type }`
  arrives in the one `message` listener in `app/12-frames.js`, which routes it on (editor frames → `Editor.onFrameMessage`).
- Target is desktop only: no phone or touch layouts.
