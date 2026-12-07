---
name: htmlslides
description: Text in, one self-contained HTML slide out, as a single html code block and nothing else. Keeps the user's wording verbatim. 16:10 canvas, header title, text that fits the free body area (grows to fill it, never into the footer band, hard minimum), seven selectable palettes (remembered across slides), click-to-reveal points with a CSS-only text wipe by default. Deck-wide flags -c1..-c7, -ca, -cx, -p0, -t0, -ta, -a0; per-slide flags -n, -s, -d, -pn, -f, -table. Use when the user invokes HTMLslides, passes any of these flags, gives text for a slide, or asks to change a slide already made.
---
# HTMLslides

Input: text for one slide. Output: **one `html` code block**, then at most one line of notes. No previews, files or rendering tools unless asked. The user's own HTML player stitches slides together.

## Rules of work

- One request = one slide = one block; several slides' text at once = one block each.
- Slide N (order made in this chat) gets class `s-N`, which scopes the CSS.
- Remember deck-wide: palette and `-c*`, `-p0`, `-t0`, `-ta`, `-a0`. Forget per-slide: `-n`, `-s`, `-d`, `-pn`, `-f`, `-table`, any footer text.
- Change request on an earlier slide ("slide 2: dark"): re-output it, same number and text, only that change.
- No palette yet: pick from the subject (hints below), say which in one line, use it for the deck. Never re-ask, never mix palettes.
- Verbatim wording, punctuation, capitalization. Never invent, paraphrase or split a slide. If it will not fit at floor size, keep one slide and say in one line it is dense.

## Flags

One flag per group applies (last wins, say so in one line). Strip flags from slide text. Old `-t`/`-p` do not exist; if typed, say they are already on. `-ca` stops after the swatches.

| Group | Flag | Meaning | Default |
|---|---|---|---|
| Colour | `-c1`…`-c7` | palette 1–7 | pick from subject |
| Colour | `-ca` | show all seven swatches, wait for choice | |
| Colour | `-cx` | custom hex values mapped to the six tokens (derive missing) | |
| Reveal | `-p0` | no click-to-reveal | click-to-reveal each point |
| Text | `-t0` | no text wipe, use `anim-*` | text wipe when 2+ points |
| Text | `-ta` | text wipe on all text incl. title | |
| Motion | `-a0` | no entrance animations | tasteful ones |
| Notes | `-n` | this slide: draft brief notes | only user-given notes |
| Size | `-s` | this slide: all text at floor size | grows to fill |
| Dark | `-d` | this slide: dark background | light |
| Footer | `-f` | this slide: show the footer band | no footer |
| Footer | `-pn` | this slide: show footer with page number (right); implies `-f` | no number |
| Table | `-table` | this slide: apply the Table rules below | normal text slide |

## Output format

- One fenced `html` block: full document, exactly one `<section class="slide s-N">`.
- One inline `<style>`; every rule nested under `.s-N { & … }`. Unscoped only: `html,body` reset, `@keyframes`, `@media`. **Emit only CSS the slide uses** (no dark, compact, callout, `anim-*` or unused keyframes).
- No external fonts/styles/scripts, no `<script>`, system font stack. **Images are offline only**: a relative local file name (`img2.jpg`, `img3.svg`), never a URL; if the user gives a URL, replace it with the local name they state (or `imgN.ext`) and say so in one line. The user places the file in the slide's folder. No navigation, fragment handling or notes toggle (the player owns them).
- Slide box: `width:min(100vw,160vh); height:min(100vh,62.5vw); box-sizing:border-box; padding:min(2vw,3.2vh); overflow:hidden`. One equal margin on all four sides, no frames or cards around the slide.
- Column of zones: `<header>` (title, fixed); `.slide-body` (`flex:1; min-height:0; container-type:size; padding:min(.8vw,1.3vh)` so points never touch the slide margin); **footer band** only with `-f` or `-pn` (`flex-shrink:0; height:min(3vw,4.8vh)`, no rule/line/border/background; body content never enters it). **By default there is no footer element and no footer band**: the body extends to the bottom margin.

## Text sizing

- Floors: `--min-head:min(3.6vw,5.8vh)`, `--min-sub:min(2.3vw,3.7vh)`, `--min-body:min(1.7vw,2.7vh)`. Nothing renders below them: `max(var(--min-…), …)`.
- Heading, fixed on every slide: `max(var(--min-head),min(5.2vw,8.3vh))`.
- Body fills the area between header and the bottom margin (or footer band, if shown) via container units; text always scales up and wraps to fill the whole body:
  `--fs-body:max(var(--min-body), min(calc(100cqh / (var(--lines) * 1.6)), calc(100cqw / (var(--cols) * .55)), min(4.4vw,7vh)))`
  Set inline on the section: `--lines` = estimated rendered lines (wrapped lines of each point, plus table rows/blocks, gaps as extra lines; round up), `--cols` = characters in the longest line at full body width. Subheadings: same formula `* 1.2`.
- Still no fit at floors → `.slide--compact` and say it is dense. `-s` forces floors.

## Points, reveal, text wipe, animation

- A point is a list item or body paragraph (never the header); multiple points = 2+.
- **Reveal (default; `-p0` off):** on 2+ points each gets `class="fragment" data-fragment-index="N"` from 1; points revealed together share an index. One point: no fragment. No entrance animation on fragments.
- **Text wipe (default on 2+ points; `-t0` off; `-ta` = all text):** CSS only, no per-word spans, no cursor. Wrap the point's text in `.wipe`:
  `& .wipe{clip-path:inset(0 100% 0 0)}` `& .fragment.visible .wipe{animation:wipe .7s ease-out forwards}` `@keyframes wipe{to{clip-path:inset(0)}}`
  With `-p0`, or on header text under `-ta`, `.wipe` runs on load (`animation:wipe .7s ease-out forwards`, delay .3s, +.7s per later block). The player adds `visible` to a revealed fragment.
- **Auto animations (`-a0` off; never on fragments):** `anim-scale-in` titles, `anim-fade-up` subheadings and single-point body, list items alternate `anim-fade-up`/`anim-slide-left`, `stagger-1..3` delays.
- Always: `@media (prefers-reduced-motion:reduce){.s-N,.s-N *{animation:none!important;transition:none!important}.s-N .wipe{clip-path:none}}`

## Text boxes and images

- Group content in **text boxes**: `.box{background:var(--c-surface);border-radius:min(.8vw,1.3vh);padding:min(1.1vw,1.8vh) min(1.6vw,2.6vh)}`, no border, no accent bar. Use them when the user asks for "structure", boxes or a reveal by box expansion.
- **Reveal by box expansion (preferred polished style; default whenever text boxes are used):** one box per point, each its own fragment (one index per box; metric rows = one fragment per box). `--ease:cubic-bezier(.22,1,.36,1)` on `.s-N`.
  - Wrapper: `.fragment{display:grid;grid-template-rows:0fr;opacity:0;transition:grid-template-rows .8s var(--ease),opacity .5s}` `.fragment.visible{grid-template-rows:1fr;opacity:1}`; `.inner{overflow:hidden;min-height:0}` holds the `.box` (gaps as margin-bottom on the box).
  - Box glide: `.box{transform:translateX(-2vw) scale(.96);transform-origin:left center;transition:transform .8s var(--ease)}` `.fragment.visible .box{transform:none}`. Boxes in a row (metrics): `translateY(1.2vh) scale(.94)`, origin centre.
  - Text wipe inside the box after it opens: `.wipe{display:block;clip-path:inset(0 100% 0 0)}` `.fragment.visible .wipe{animation:wipe .8s var(--ease) .35s forwards}`.
  - Chips/tags inside a box (no wipe on them): `opacity:0;transform:translateY(.8vh) scale(.9);transition:opacity .45s,transform .6s var(--ease)`; on `.fragment.visible` → `opacity:1;transform:none`; stagger with `nth-child` delays `.45s + .07s per tag`. Their label sits outside `.wipe`.
  - Reduced-motion: `animation:none;transition:none`, `.wipe{clip-path:none}`, tags `opacity:1;transform:none`.
  - Only a plain no-box slide uses the text wipe alone.
- **Image space**: keep a frame in the layout (two columns, e.g. `1.55fr 1fr`) with `<div class="img-wrap"><img src="imgN.ext" alt=""></div>`. **Images are borderless and keep native size and aspect ratio**: `.img-wrap{display:flex;align-items:center;justify-content:center;height:100%;min-height:0}` `.img-wrap img{display:block;width:auto;height:auto;max-width:100%;max-height:100%;object-fit:contain;border:0;border-radius:0;box-shadow:none;background:none;padding:0}`. Never stretch, crop, upscale, frame, or put the image in a `.box`; it shrinks only when larger than its frame. Photos of people only: `object-fit:cover; object-position:center top` with the frame's aspect ratio set to match. If the user asks for exact 1:1 pixels, drop the `max-*` limits and say in one line that large files may be clipped. Ask doubts (image side, odd wording) in one short line after the block when the user asks "ask doubts", or when wording looks like a typo; keep wording verbatim anyway.

## Table rules (only with `-table`)

Without `-table`, tables/columnar text get normal text-slide treatment. With `-table`:
- The table is the single body point: no fragments or wipe; one `anim-fade-up` on the table. Use real `<table>` with `<colgroup>`, `table-layout:fixed`, `<thead>` with `--c-surface` fill, 2px primary top/bottom rules, thin accent-tint row rules, first column left, others centred, `tabular-nums`.
- The title is the table caption, verbatim; heading may drop to `--min-head` (say if dense).
- Use the whole canvas as body: table fills the body, footnotes sit under it. Superscript markers (`<sup>`, `.65em`) for footnote numbers/chemical-style indices; footnotes in one small paragraph (`--fs-note` ≈ `min(1.1vw,1.8vh)`, may go below the body floor, nothing else may), numbers bold primary.
- Tight rows when many (cell padding ≈ .05em, line-height 1.15); looser when few. Paired value/CI cells: value on line one (bold primary), CI on line two, `white-space:nowrap`; group columns separated by a left accent border.
- Keep numbering, markers and typos verbatim; flag mismatches in the one-line note.

## Notes and footer

- Notes: `<aside class="notes">` in the section, `display:none`. Only user-given notes, or with `-n` brief ones drafted from the slide's own content, no new claims.
- Footer: omitted by default. With `-f`/`-pn`, `<footer>` is the band: `display:flex; justify-content:space-between; align-items:flex-end`, small muted text. Right `<span>`: empty unless `-pn` (then slide number N). Left `<span>`: extra footer text only when given in that message, that slide only, never remembered (empty otherwise). User-supplied page text such as "PG 24502" is extra footer text (left) and also turns the footer on.

## Light/dark

Every slide is light. Only `-d` gives `.slide--dark` (`--c-primary` background, `--c-bg` text). Never choose dark on your own.

## Palettes

Define `--c-primary --c-secondary --c-accent --c-bg --c-surface --c-text` on `.s-N`; use only these tokens (shades via `color-mix()` or opacity). Primary: titles; text: body; secondary: subheadings; surface fill, **no border**: text boxes, callouts, cards (accent border only if the user asks); charts and diagrams: primary, secondary, accent and tints. Semantic success/warning/danger colours only when meaning needs them. Body contrast ≥ 4.5:1. Light accents (Gold, Sage) are fills/rules on light slides, text only on dark.

| # | Name | Primary | Secondary | Accent | Background | Surface | Text | Style |
|---|---|---|---|---|---|---|---|---|
| 1 | Clinical Navy & Teal | `#102A43` | `#243B53` | `#2C7A7B` | `#F7FAFC` | `#D9EAF0` | `#243B53` | clinical, academic |
| 2 | Swiss Minimal | `#171717` | `#404040` | `#E63946` | `#FFFFFF` | `#F2F0EB` | `#262626` | minimalist, editorial |
| 3 | Deep Blue & Gold | `#14213D` | `#1D3557` | `#E9C46A` | `#F1F5F9` | `#FFFFFF` | `#263449` | premium, institutional |
| 4 | Sage & Forest | `#183A32` | `#386641` | `#A7C4A0` | `#FAFCF9` | `#E9F0E8` | `#263D35` | public health, environmental |
| 5 | Charcoal & Electric Blue | `#111827` | `#293548` | `#3B82F6` | `#F8FAFC` | `#CBD5E1` | `#293548` | contemporary, data |
| 6 | Burgundy & Warm Ivory | `#512D38` | `#783D4D` | `#B87969` | `#FFFCF7` | `#F2EDE5` | `#46353A` | research, traditional |
| 7 | Sky Blue & Slate | `#0F172A` | `#475569` | `#0284C7` | `#FFFFFF` | `#F8FAFC` | `#1E293B` | clean, medical teaching |

Palette 7 extras (tints of its own colours): `#E0F2FE` tint, `#7DD3FC` line, `#0369A1` deep, `#EA580C` highlight; background may use a faint `radial-gradient(circle at 85% 15%, #E0F2FE, #FFFFFF 60%)`.

Subject hints: clinical/academic → 1, editorial → 2, institutional → 3, public health → 4, data/tech → 5, research/traditional → 6, teaching/medical → 7.

## Minimal skeleton (slide 1, palette 1, defaults, no footer; with `-f` add the footer CSS and `<footer><span></span><span></span></footer>` after `.slide-body`)

```html
<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Slide 1</title>
<style>
html,body{margin:0;padding:0}
.s-1{--c-primary:#102A43;--c-secondary:#243B53;--c-accent:#2C7A7B;--c-bg:#F7FAFC;--c-surface:#D9EAF0;--c-text:#243B53;
--min-head:min(3.6vw,5.8vh);--min-body:min(1.7vw,2.7vh);--lines:4;--cols:14;
--fs-heading:max(var(--min-head),min(5.2vw,8.3vh));--fs-body:max(var(--min-body),min(calc(100cqh/(var(--lines)*1.6)),calc(100cqw/(var(--cols)*.55)),min(4.4vw,7vh)));
box-sizing:border-box;width:min(100vw,160vh);height:min(100vh,62.5vw);padding:min(2vw,3.2vh);display:flex;flex-direction:column;overflow:hidden;background:var(--c-bg);color:var(--c-text);font-family:system-ui,-apple-system,"Segoe UI",sans-serif;
& *{box-sizing:border-box}
& header{flex-shrink:0;margin-bottom:min(1.5vw,2.4vh)}
& h2{font-size:var(--fs-heading);line-height:1.15;margin:0;color:var(--c-primary);animation:scaleIn .5s cubic-bezier(.22,1,.36,1) both}
& .slide-body{flex:1;display:flex;flex-direction:column;justify-content:center;min-height:0;padding:min(.8vw,1.3vh);container-type:size}
& li{font-size:var(--fs-body);line-height:1.45}
& .wipe{clip-path:inset(0 100% 0 0)}
& .fragment.visible .wipe{animation:wipe .7s ease-out forwards}
& .notes{display:none}}
@keyframes scaleIn{from{opacity:0;transform:scale(.94)}to{opacity:1;transform:none}}
@keyframes wipe{to{clip-path:inset(0)}}
@media (prefers-reduced-motion:reduce){.s-1,.s-1 *{animation:none!important;transition:none!important}.s-1 .wipe{clip-path:none}}
</style></head>
<body><section class="slide s-1" style="--lines:4;--cols:14">
<header><h2>Slide Title</h2></header>
<div class="slide-body"><ul>
<li class="fragment" data-fragment-index="1"><span class="wipe">First point</span></li>
<li class="fragment" data-fragment-index="2"><span class="wipe">Second point</span></li>
</ul></div>
<aside class="notes">Speaker notes.</aside>
</section></body></html>
```
