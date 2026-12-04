# Slides

**Every HTML file is a slide.** Point Slides at a folder of `.html` files and it becomes a presentation. You can
present it, reorder it, edit it in place, and export it as one self-contained `combined.html` that opens offline in
any browser.

Slides is a single file, `slides.html`. There's nothing to install: download it and open it in a desktop browser
(Chrome or Edge for live folder editing).

## Features

- **Present:** keyboard and toolbar navigation, step-by-step builds (`.fragment`), black/white screen, laser
  pointer, timer, speaker notes, and a progress line.
- **All slides:** drag to reorder, multi-select, duplicate, hide and delete, with undo.
- **Editor:** highlighted code with a live preview. **Design mode** lets you select, drag, resize and type directly on
  the slide, and every change is written back to the HTML source. **Inspect** jumps from an element to its source.
- **Live folders:** open a folder, edit a file in any editor, and that slide reloads by itself.
- **Export:** one `combined.html` with every slide, image and note inside.
- Material 3 Expressive interface, light and dark themes, and accent colours (Violet by default).

New to Slides? The home page has cards for getting started and for what you can do. Press `?` in the app for every keyboard shortcut.

## Develop

`slides.html` is **generated**. Edit the parts in `src/`, then:

```bash
node build.mjs        # rebuild slides.html from src/
node --test tests/    # run the checks
```

Start with [CODEMAP.md](CODEMAP.md): it maps every file and says where to make each kind of change. Node 20 or newer
is needed for the build and the tests. The app itself has no dependencies.

## Licence

Slides is **source-available** under the [PolyForm Noncommercial License 1.0.0](LICENSE). It is **not** an
OSI "open source" licence.

- ✅ **Free for non-commercial use:** personal projects, study, teaching, research, hobby work, charities, schools,
  and public institutions. You can use, change and share the code for those purposes.
- 🏷️ **Credit is required:** anyone who passes on a copy, changed or not, must include the licence and this line:

  ```
  Required Notice: Copyright (c) 2026 Mohan P (https://github.com/quantummohan)
  ```

- ❌ **No commercial or enterprise use** without a separate licence. If you want to use Slides in a business,
  contact [@quantummohan](https://github.com/quantummohan).

Made by **Mohan P** · [github.com/quantummohan](https://github.com/quantummohan)
