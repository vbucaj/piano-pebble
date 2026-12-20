# PianoPebble

Guided piano practice for kids and parents, one note at a time.

Choose a lesson, tap a note, or press **Play** to follow the score and animated fingers. Purple indicates the right hand and teal indicates the left. Change the speed, loop the piece, or jump to a measure to practice a tricky passage.

## Run locally

Install Node.js 22 or newer and run these commands from the project directory.

```sh
npm ci
npm run check
```

Open `dist/PianoPebble.html` in a browser. This standalone build works offline. For development, serve the root directory with a local static web server and open `index.html`. Run `npm run format` before committing.

## How it works

- `src/main.js` coordinates playback, photo review, and user controls.
- `src/lessons.js` expands the student parts into timed events with hand, finger, pitch, and dynamics. In the prepared scores, X plays C and G together, lowercase g and a indicate bass notes, and a digit specifies duration in beats.
- `src/score.js`, `src/piano.js`, and `src/coach.js` render the same event as notation, finger placement, and plain-language guidance.
- `src/audio.js` synthesizes notes through Web Audio. Narration uses the browser's speech service when available.
- `src/scanner.js` processes images locally. The app keeps photos in memory for the current session.
- `tests/` contains Node tests. The check command verifies formatting, runs tests, and builds the standalone app.

## Photo recognition limits

Five prepared student pieces come from manual transcriptions. Full-page suggestions use approximate color and layout cues. Check the suggested title before starting. The experimental scanner for unfamiliar music expects a straight crop of one treble staff with simple quarter or half notes from middle C to G. Review the proposed notes and timing. The scanner cannot reliably infer chords, left-hand parts, repeats, or fingering. Teacher duets are excluded.

Keep the book transcriptions private unless you have permission to distribute them.
