# PianoPebble

Turn a photo of printed piano music into guided practice. Select **Add a photo** to take a picture or choose one on your device. Select **Try a sample lesson** to explore without a book. Press **Play** or use the arrows for one step at a time. The speaker beside **Play** mutes or restores the piano. Audio uses your device’s media volume. Open **Follow the music** to hear individual notes or **Practice settings** to change lessons, speed or starting measure. Teal means left hand and purple means right hand. A dot marks middle C.

## iPhone app

The [iPhone development guide](docs/iphone.md) covers the Xcode project, native photo capture, offline recognition, optional server setup and device checks.

## Follow the worksheet

Tap **Sheet** above the keys, then **Play**. The whole worksheet stays above the piano, even when you turn your phone sideways in full screen. The keyboard spans the width of the display. In full-screen landscape, the practice staff fits more measures across each line so the notes can grow without reducing the keyboard. The original photo keeps its printed layout. Follow the measure and beat, match each highlighted note to its key, or tap a note to hear that step again. For example, a filled quarter note on middle C lasts one beat. A hollow half note with a stem on the same line lasts two. The bar under the notes fills as you hold the key.

When the scanner matches the music to the photo, a yellow band shows the current line, an outline marks the measure and a purple pointer moves from note to note. Teal and purple rings match the hands on the piano. Cropping a scan keeps the complete upright photo visible on your device while only the selection goes to the reader. **Show staff** switches to a simplified version drawn from the playable notes. If there is no reliable match or you change the transcription, the full photo stays available for reference without a pointer. Tap **Show staff** to follow the playable notes instead. Crop to the student part for best results. Photos are never added to saved lessons, so reopening a saved scan uses the staff.

## Full-screen piano

Tap the four corners at the top right of the piano and turn your phone sideways. The note names above the keyboard include the octave, so C4 means middle C. Match the circled number to the finger on the highlighted key. Left-hand notes are teal and right-hand notes are purple. Chords show each note, and **Rest** means to lift your fingers and wait.

The playback controls fade during landscape playback. Tap the piano to bring them back. Pause to examine the fingering, step with the arrows, or tap a key to hear and identify it. Tap the inward corners or press Escape to return to the lesson. On browsers that restrict native full screen, the piano fills the available page and browser controls may stay visible.

## Guest practice

New visitors start in guest mode. Play a sample, scan a photo or ask Pebble for help without creating a profile. An existing learner can select their nickname and **Continue as guest**. The guest lesson stays in memory, so **Resume lesson** works while the page remains open. **Home → End guest session**, reloading, navigating away or closing the tab ends the session. Switching apps or using the camera keeps it active.

Guest practice writes no photos, notes, tips or progress to the browser’s saved library. Choosing **Save lesson** or **Save practice plan** offers a profile, and **Continue as guest** dismisses the offer. To keep the lesson, explicitly create or select a profile and save it. Optional server scanning and AI tips use the same data handling described below.

## Learner profiles

Select **Profiles** on the home screen to create a learner with a nickname. You can also start as a guest and choose **Save lesson** from a sample, a scan, or your own exercise. Name the piece to add it to **My lessons**. A saved song remembers your step and playback speed when you pause, leave the lesson or switch away. Changing the playing order creates a new version you can save separately.

Open **Ask Pebble** on a step and choose **Save practice plan**. This also saves the lesson if needed. **Home → Practice plan** shows saved exercises with their tips, hands, speed and repetitions. Choose **Practice** to play a passage without losing your place in the full song. Use **Mark practiced** when you’ve tried it. When no exercises are pending, Pebble suggests a measure you haven’t added yet. Saving a new tip for the same step updates that exercise.

Select the nickname to switch learners, edit or remove a profile, or continue as a guest. The **•••** menu on a lesson lets you rename it or remove it and its exercises. These profiles are local to the browser and site address. Anyone with that browser can open them. Clearing site data or closing a private session can erase them. The iPhone app can also back up a selected learner to PostgreSQL with a family code. The browser stores nicknames, lesson names, notes or sample references, progress and selected tutor tips in local storage. Photos are excluded. The tutor API receives no profile information.

## Portable backend

The [Docker and PostgreSQL guide](docs/portable-api.md) covers the versioned API, optional iPhone cloud backup and using a stable domain across hosting providers. Guest sessions stay local.

## Run the full reader

Use Node.js 22 or later, npm, Python 3 and tar. The initial model setup needs internet access and about 250 MB of storage for the recognition assets.

```sh
ONNXRUNTIME_NODE_INSTALL=skip npm ci
npm run models
npm run check
npm start
```

Open http://127.0.0.1:3000 in a modern browser. For mobile devices, use HTTPS with the Node server. The install flag skips extra GPU downloads. The CPU runtime ships with the npm package on supported platforms. The server supplies isolation headers to enable multithreaded WebAssembly where supported. The full reader requires a web origin. Opening the HTML directly runs a lightweight fallback for a single treble row of simple middle C through G notes.

## Taking a photo

Use **Add a photo** and include the clefs and all five staff lines. JPEG and PNG use the browser's image decoder. The hosted app also loads a HEIC decoder on demand for browsers without native HEIC support. The reader limits the long edge to 2,048 pixels on iPhone and iPad and 2,400 elsewhere.

On iPhone, tap **Take a photo** and then **Use Photo**. Check the preview and use **Rotate photo** if needed. For a page with a Teacher Duet, open **Crop to the student part** and move the bottom slider just above the duet before scanning. Choose **Scan on server** to avoid loading the recognition models on the phone or **Scan on this device** to keep the photo local. This preview also appears on iPad. Either scan opens the lesson when recognition succeeds. Tap **Play** to watch and hear it.

- **On this device** is the default outside the iPhone and iPad preview. Recognition runs in a separate browser worker. The first scan downloads about 185 MB of model and runtime files. Models are cached when available. The photo stays on the device.
- **Scan on server** skips that download. Turn it on for a single picture or choose **Scan on server instead** from an active or failed local scan. The browser sends a grayscale copy of the selected page or crop to this server without the filename or camera metadata. The image may still contain visible handwriting. The reader processes it in memory, returns MusicXML and detected note positions and exits. It doesn't save the photo or send it to OpenAI. The player uses the same editable notes and animation for both paths.
- If the page is hard to read, use **Crop to the student part** and rescan a single student line. A server retry for the same page or crop uses the server again. New photos require a new choice before any server upload.

The optional server reader needs the Node app, the model files and onnxruntime-node. Set `PIANO_SERVER_SCAN=off` to disable it. `POST /api/scan` accepts one bounded raster at a time, optionally gzip compressed, and stops the worker on disconnect or after 90 seconds. Keep request body logging disabled in any reverse proxy. A static host supports the browser reader only. The optional spoken prompts use the browser's speech service.

## Ask Pebble

From a lesson, select **Ask Pebble** to pause on the current step. **Lesson** introduces the score, **This part** explains the selected notes and measure, and **Parent tip** gives an adult a way to help. The speaker reads the tip and exercise when browser speech is available. **Show me slowly** plays the passage with the suggested hands, speed and number of repetitions. **Back to lesson** restores the original score and position. The guide works without an API key.

### Private iPhone tutor

Use the [private tutor setup](docs/private-tutor.md) for an invitation-only iPhone beta. The tutor endpoint requires a family code, accepts only music data, and works independently of photo scanning. A Render Blueprint and a connection check are included.

### Enable OpenAI coaching for local web development

1. Set `OPENAI_API_KEY` in the **server** environment or in a private, git-ignored `.env` next to `serve.js`. Use a dedicated OpenAI API project with billing enabled. Never put the key in client code, in `dist`, or in a chat message.
2. Optionally set `OPENAI_MODEL` to a Responses model with strict Structured Outputs. The default is `gpt-6-luna`. Restart the Node server with `npm start` after configuration changes. Static exports use the built-in guide only.
3. Open **Ask Pebble** and select **Get AI tips** to make a billable request. A successful response shows **AI tips by OpenAI**. If a call fails or times out, the built-in tips and practice player remain available. Successful tips are reused in browser memory for the same lesson and step.

The browser checks availability with `GET /api/tutor` (configuration only, no key validation or lesson data). Only tapping **Get AI tips** posts to the tutor endpoint. The server forwards a summary of music patterns and up to 24 steps from the current measure, including note values, suggested fingers, hands, durations and holds. Photos, filenames, audio, names and free text are excluded. Speech uses the browser’s own voice service, which may run remotely depending on the device.

The server requests structured advice through the OpenAI Responses API with `store: false` and screens generated text with the Moderation API. It limits accepted plans to the current excerpt, available hands, half or three-quarter speed and one to three rounds. Model output can be wrong. Actual playback always uses the local score.

The included Node server is for private use. It has a shared limit of 12 tutor requests per minute and three in flight. Before a public deployment, put the API behind access controls and per-user quotas, configure cost controls and implement age-appropriate disclosures, supervision and reporting. Review [OpenAI's under-18 guidance](https://developers.openai.com/api/docs/guides/safety-checks/under-18-api-guidance) and [data controls](https://developers.openai.com/api/docs/guides/your-data). Disabling response storage does not establish Zero Data Retention. Do not process personal data of children under 13 or the applicable age of digital consent through the API without implementing Zero Data Retention first.

## Accuracy and practice

Frame the student part, including the clefs, with even lighting and minimal page curvature. Use **Review notes** to compare the result with the original, crop out a duet, or correct the notes. Exercises use quarter-note units and a steady practice tempo. Recognition can miss or insert notes, merge adjacent parts, or misread the rhythm. Repeats, ties, expression markings, lyrics and printed finger numbers are not reliably interpreted. Suggestions for hand positions and fingering are estimates.

Both readers validate the whole scan before opening the piano. Tap **Play** to hear the lesson. A step over 32 beats is fitted to the available space in its measure using the time signature, the median of plausible measure lengths, or four beats as a fallback. The reader removes gaps and held-only steps shorter than 0.03 beats and keeps new attacks at the minimum playable length. Conflicting finger numbers fall back to suggested fingering. The player flags these changes for review. If the result is still unplayable, crop the same photo to the student part and scan again.

**Start lesson** plays an edit immediately. Oversized rests in photo edits are shortened automatically. For invalid edits, **Play without my edits** returns to the last playable version. In manual entry, **Fix long rests and start** is optional. If native audio is blocked or stalls, tap **Play** again to retry with Web Audio where available.

Each space advances time. A vertical bar separates measures. C4 is middle C, Bb3 is B flat, and F#4 is F sharp. Prefix a note with L or R for hand choice. Use C4(3) to specify the middle finger. A plus sign combines notes. The tilde sustains a note from the last step. Use a dash for a rest. Append :2 to hold a step for two beats.

```text
LC3+E4 ~LC3+F4 G4:2 | C4+E4+G4:2 -:2
```

## Development

- `npm run check` verifies formatting, runs Node tests and bundles the web app. Use `npm run format` to format source.
- Run `npx playwright install chromium` once or point CHROMIUM_PATH at a local Chromium executable. With the full reader running on port 3000, `npm run e2e` uploads the original Dancing Kites test image, compares the transcription with expected notes and exercises the mobile player, including its audio signal, mute control and tutor practice. The camera tests also exercise HEIC decoding, a blocked model download, explicit server scan opt-in and recovery on the same photo. Tests simulate OpenAI responses and never require a key.
- `src/sheet/` matches note positions to attacks and renders the photo or practice staff. The sheet follows the audio timestamps used by the piano. Run `npm run e2e:sheet` with the server running to check tap-to-play, timing, note shapes and rotation.
- `src/piano-view.js` manages the full-screen controls and note indicators. Run `npm run e2e:fullscreen` with the server running to check native full screen in Chromium and the browser fallback. Set `WEBKIT_PATH` for the iPhone WebKit simulation.
- `src/journal.js` stores learner data. `src/profiles.js` manages the library and practice plan. Run `npm run e2e:guest` to verify guest isolation, session cleanup and playback with storage disabled. Run `npm run e2e:profiles` against the running app to test profile switching, saving a scanned exercise, resuming playback and practicing. Set `WEBKIT_PATH` to a Playwright WebKit executable to run the iPhone profile.
- `src/tutor/` builds the music context, on-device advice, tutor panel and practice excerpts. `server/tutor.js` validates requests and `server/openai.js` handles the OpenAI APIs.
- With a local server running on port 3000, use `npx playwright install webkit` and `npm run e2e:iphone` to check native file input, rotation, consent, both recognition paths and playback. The WebKit iPhone profile simulates file selection and cannot test physical iOS camera permissions.
- `src/photo-flow.js` manages scan attempts, `src/photo.js` decodes images and `server/scan.js` launches the optional CPU reader in `server/read-page.js`.
- `src/recognizer.js` calls the adapted homr-ts worker. `src/musicxml.js` combines timed voices and `src/notation.js` validates editable steps and assigns fingers.
- `src/render-audio.js` mixes sampled piano notes into a passage. `src/audio.js` plays it and sends media timestamps to `src/main.js`. Both sample and photo lessons use `src/motion.js` and `src/piano.js` to animate the hands and keys. `src/crop.js` and `src/scanner.js` handle cropping and the limited offline fallback.
- The optional examples use `src/lessons.js`, `src/piano.js`, `src/score.js` and `src/coach.js`. The reader never matches photos against these examples. Keep the book transcriptions private unless you have distribution rights.

## Credits

Piano sounds use [Salamander Grand Piano by Alexander Holm](assets/README.md) under CC BY 3.0, trimmed and resampled for offline use.

HEIC support uses [heic-to 1.6.7](https://github.com/hoppergee/heic-to) and [libheif 1.23.7](https://github.com/strukturag/libheif) under the LGPL. The standalone decoder module and license are served at `/heic.js` and `/heic-license.txt`. The HEIC test fixture is a re-encoding of the original Dancing Kites music in this repository.

Uses homr (https://github.com/liebharc/homr), licensed under AGPL-3.0. Both readers use [homr-ts 0.2.1](https://github.com/qbm5/homr-ts/tree/v0.2.1) with PianoPebble changes to return notehead coordinates in the scanned image. The build applies the changes to a copy of the pinned sources and packages the adapted source, build script, notices, license and app permission in `dist/engine/source.tar.gz`. Download the archive from the help dialog, extract it and run `npm install` then `npm run build` to rebuild the readers. homr model weights by the homr contributors, https://github.com/liebharc/homr, licensed under CC BY-SA 4.0. The decoder_loop.onnx variant was adapted by [homr-ts](https://github.com/qbm5/homr-ts) under the same license. See dist/models/MODELS-NOTICE.txt and dist/engine/NOTICE.md.
