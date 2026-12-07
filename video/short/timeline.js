// Scene timing for the short, shared by short.html (pictures) and music.mjs (music + sound effects).
// Cuts sit on beats of the 100 BPM track (one beat = 0.6 s).
var TL = {
  bpm: 100,
  total: 41.4,
  scenes: {
    hook: [0, 3.6],    // "Turn your notes into a slide deck"
    s1: [3.6, 9.6],    // step 1: ask AI (prompt typed)
    s2: [9.6, 15.0],   // step 2: code streams in, Copy
    s3: [15.0, 21.6],  // step 3: paste into Slides → it's a slide
    s4: [21.6, 27.6],  // repeat for every slide → All slides
    s5: [27.6, 35.4],  // edit: ask, copy, updated
    end: [35.4, 41.4], // Slides. + GitHub link
  },
  // moments that get a sound: [time, kind]
  sfx: [
    [0.15, 'whoosh'], [1.2, 'tick'], [2.4, 'tick'],
    [3.6, 'whoosh'], [9.6, 'whoosh'], [13.2, 'click'],
    [15.0, 'whoosh'], [16.85, 'click'], [16.9, 'pop'], [19.6, 'whoosh'], [20.1, 'pop'],
    [21.6, 'whoosh'], [23.4, 'tick'], [25.2, 'whoosh'], [26.5, 'pop'],
    [27.6, 'whoosh'], [31.2, 'click'], [31.9, 'whoosh'], [32.9, 'sweep'], [33.9, 'pop'],
    [35.4, 'whoosh'], [35.5, 'pop'], [36.8, 'pop'],
  ],
};
if (typeof module !== 'undefined') module.exports = TL;
