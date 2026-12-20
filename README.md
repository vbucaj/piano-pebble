# PianoPebble

Turn a photo of printed piano music into guided practice. Select **Add a photo** to take a picture or choose one on your device. Select **Try a sample lesson** to explore without a book. Press **Play** or use the arrows for one step at a time. The speaker beside **Play** mutes or restores the piano. Audio uses your device’s media volume. Open **Follow the music** to hear individual notes or **Practice settings** to change lessons, speed or starting measure. Teal means left hand and purple means right hand. A dot marks middle C.

## Run the full reader

Use Node.js 22 or later, npm and Python 3. The initial model setup needs internet access and about 250 MB of storage for the recognition assets.

```sh
npm ci
npm run models
npm run check
npm start
```

Open http://127.0.0.1:3000 in a modern browser. The server only serves files from dist. For mobile devices, serve the built dist directory over HTTPS. The server supplies isolation headers to enable multithreaded WebAssembly where supported. The full reader requires a web origin. Opening the HTML directly runs a lightweight fallback for a single treble row of simple middle C through G notes.

The app runs recognition in a separate browser worker. The browser downloads approximately 185 MB on the first full scan. Model files are cached when available. Photos stay in memory on the device. The optional spoken prompts use the browser's speech service.

## Accuracy and practice

Frame the student part, including the clefs, with even lighting and minimal page curvature. Use **Review notes** to compare the result with the original, crop out a duet, or correct the notes. Exercises use quarter-note units and a steady practice tempo. Recognition can miss or insert notes, merge adjacent parts, or misread the rhythm. Repeats, ties, expression markings, lyrics and printed finger numbers are not reliably interpreted. Suggestions for hand positions and fingering are estimates.

Each space advances time. A vertical bar separates measures. C4 is middle C, Bb3 is B flat, and F#4 is F sharp. Prefix a note with L or R for hand choice. Use C4(3) to specify the middle finger. A plus sign combines notes. The tilde sustains a note from the last step. Use a dash for a rest. Append :2 to hold a step for two beats.

```text
LC3+E4 ~LC3+F4 G4:2 | C4+E4+G4:2 -:2
```

## Development

- `npm run check` verifies formatting, runs Node tests and bundles the web app. Use `npm run format` to format source.
- Run `npx playwright install chromium` once or point CHROMIUM_PATH at a local Chromium executable. With the full reader running on port 3000, `npm run e2e` uploads the original Dancing Kites test image, compares the transcription with expected notes and exercises the mobile player, including its audio signal and mute control.
- `src/recognizer.js` calls the unmodified homr-ts worker. `src/musicxml.js` combines timed voices and `src/notation.js` validates editable steps and assigns fingers.
- `src/render-audio.js` mixes sampled piano notes into a passage. `src/audio.js` plays it and sends media timestamps to `src/main.js`. Both sample and photo lessons use `src/motion.js` and `src/piano.js` to animate the hands and keys. `src/crop.js` and `src/scanner.js` handle cropping and the limited offline fallback.
- The optional examples use `src/lessons.js`, `src/piano.js`, `src/score.js` and `src/coach.js`. The reader never matches photos against these examples. Keep the book transcriptions private unless you have distribution rights.

## Credits

Piano sounds use [Salamander Grand Piano by Alexander Holm](assets/README.md) under CC BY 3.0, trimmed and resampled for offline use.

Uses homr (https://github.com/liebharc/homr), licensed under AGPL-3.0. The standalone [homr-ts worker](https://github.com/qbm5/homr-ts/tree/v0.2.1) is served separately with its source, notices, license and app permission in dist/engine. homr model weights by the homr contributors, https://github.com/liebharc/homr, licensed under CC BY-SA 4.0. The decoder_loop.onnx variant was adapted by [homr-ts](https://github.com/qbm5/homr-ts) under the same license. See dist/models/MODELS-NOTICE.txt and dist/engine/NOTICE.md.
