# Portrait short (1080x1920, ~41 s, no voice)

`./run.sh` makes `out/slides-short.mp4`: "make slides with AI" in 3 steps (ask AI → copy → paste into Slides), then
repeat, edit, and an end card with the GitHub link. Captions on screen, original music, no voice-over.

- `deck/`: the three example slides (the "AI-generated" code) and the edited title slide.
- `capture.mjs`: drives the real `../../slides.html` headlessly and saves screens to `out/shots/`.
- `short.html`: the video itself. Every frame is `render(t)`; open it in a browser to watch a live preview.
- `timeline.js`: scene times and sound-effect cues, shared by the picture and the music. Cuts sit on the beat.
- `music.mjs`: composes the soundtrack from scratch (100 BPM lo-fi pop + whooshes/clicks/pops) → `out/music.wav`.
- `render.mjs`: screenshots `short.html` at 30 fps → `out/frames/` (`--stills 3,12.5` for quick checks).

Change words in `short.html` (`headline(...)` calls), timing in `timeline.js`, and re-run `./run.sh`.
To use your own music track instead, replace `out/music.wav` and run only the ffmpeg line of `run.sh`.
