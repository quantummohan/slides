# Intro video (headless)

`./run.sh` records `slides-intro.mp4` (about 2:42, 1080p) with no window and no screen recorder:

- `script.mjs`: the voice-over and the on-screen actions, one clip per sentence. Edit the words here.
- `record.mjs`: voices each clip with macOS `say`, drives `../slides.html` in headless Chromium over the DevTools protocol, screencasts it, then calls the encoder.
- `overlay.js`: the cursor, highlight ring, key chips and title/end cards drawn on top while recording.
- `encode.swift`: muxes the frames and the narration into H.264 + AAC (AVFoundation, so no ffmpeg needed).

Output goes to `out/`: `slides-intro.mp4`, `captions.srt` (upload as YouTube subtitles) and `timings.json`.
Options: `node record.mjs --voice Daniel --rate 165`. List voices with `say -v '?'`.
