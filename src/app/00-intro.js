(() => {
'use strict';
const C = window.SlidesCore;
const { ignore, esc, html, raw, clamp, debounce, plural, LIMITS, dirOf, baseName, stem, isSlidePath } = C;
/* The untouched document, captured before anything mutates it: export clones it and swaps in deck-data. */
const PRISTINE = document.documentElement.cloneNode(true);

