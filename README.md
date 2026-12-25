# PianoPebble

**Piano practice, together.** Help your child practice even if you can’t read music. Take a photo of an exercise from their piano book. PianoPebble shows them which keys to press and gives you a question to ask and one thing to listen for.

> **[Start here · How PianoPebble works on iPhone](docs/README.md)**
>
> See what runs on the phone, how to connect Ask Pebble on Render and how to add cloud backups later. [Test locally](docs/local.md) · [TestFlight step by step](docs/testflight.md) · [Release on iPhone](docs/release.md)

## Try it with one phone

<p align="center">
  <a href="docs/images/welcome.png"><img src="docs/images/welcome.png" width="32%" alt="PianoPebble home screen with Scan a lesson and Try a sample lesson" /></a>
  <a href="docs/images/together.png"><img src="docs/images/together.png" width="32%" alt="A highlighted D on the sheet and keyboard with a question about the direction of the tune" /></a>
  <a href="docs/images/turn.png"><img src="docs/images/turn.png" width="32%" alt="Your turn with Hear again and Next part buttons" /></a>
</p>

1. Set the phone on the music stand. Tap **Try a sample lesson**, then **Play part**. Listen for the tune going down from E to D.
2. When **Your turn!** appears, Pebble waits. Ask your child, “Would you like me to count or just listen?” They can keep both hands at the piano. The app doesn’t record or grade their playing.
3. Let your child choose **Hear again** or **Next part**. Choose **Finish** after the last part, then **Hear full song** to hear it together.

**Practice together** pauses at the end of each measure. **Play through** continues from the current step without stopping. The parent prompts work on the device without an account or an API key. Tap **What should I listen for?** for more help from Pebble.

## Watch a lesson

![Dancing Kites playing in PianoPebble. A moving column follows the beat while teal and purple notes light up above the matching keys and numbered fingers.](docs/images/dancing-kites.gif)

[Watch with sound (12s)](docs/images/dancing-kites.mp4?raw=1) · [Sample score](e2e/dancing-kites.png) · [Run locally](#run-the-full-reader) · [iPhone release checklist](docs/release.md)

**Watch the first two beats of _Dancing Kites_.** The left little finger holds C3 for two beats while the right hand moves from E4 to F4. Look for one hollow half note below two filled quarter notes. Can you hear the low note ringing under both high notes?

## From a page to a lesson

<p align="center">
  <a href="docs/images/scan.png"><img src="docs/images/scan.png" width="32%" alt="iPhone preview of Dancing Kites with crop, rotate and scan options" /></a>
  <a href="docs/images/portrait.png"><img src="docs/images/portrait.png" width="32%" alt="The scanned lesson with the first beat highlighted on the music and piano" /></a>
  <a href="docs/images/turn-scan.png"><img src="docs/images/turn-scan.png" width="32%" alt="After the first measure the sheet returns to the starting chord and waits" /></a>
</p>

1. **Choose a piece.** Tap **Scan a lesson** to use the camera or pick a picture. You can also start as a guest with **Try a sample lesson**.
2. **Check the page.** Include the symbols at the left of each line. If the book includes a teacher duet, crop it out. On iPhone, choose where to scan. [See photo tips and privacy details](#taking-a-photo).
3. **Tap Play part.** The animated sheet opens above the keys in Practice together. Use **Hide sheet** or **Show sheet** to change the view. If something sounds off, open **Review notes** to compare the result with your photo and make corrections.

## Follow the worksheet

The yellow band marks the current measure. The purple column moves with the beat. Tap a note to hear that step again, or use **Follow the music** to listen one step at a time.

| What you see                  | What to play                                                                                        |
| ----------------------------- | --------------------------------------------------------------------------------------------------- |
| Teal and purple keys          | Play teal with your left hand and purple with your right. Press notes in the same column together.  |
| A number on a fingertip       | Start with **1** for the thumb and count out to **5** for the little finger on either hand.         |
| A dot on the keyboard         | Use it to find middle C, also called **C4**.                                                        |
| A note that stays highlighted | Keep that key down while the other fingers move. The bar below the music shows how long to hold it. |
| **Rest**                      | Lift your fingers and keep counting until the next note.                                            |

## Full-screen piano

Tap the full-screen icon above the keyboard and turn your phone sideways. The sheet stays above the keys, with playback controls within reach.

- **Slow down** with the speed menu. Choose 0.5×, 0.75×, 1× or 1.25×. Changing speed replays the current step at the new pace.
- **Practice a tricky spot.** Pause and use the arrows to move one step at a time, drag the slider to jump ahead, or tap a key to hear it. Open **Practice settings** to choose a starting measure or change lessons. Switch to **Play through** to enable **Repeat lesson**.
- **Listen** with your device’s media volume turned up. The speaker button mutes or restores the piano.

Tap the inward corners or press Escape to return to the lesson. Some mobile browsers keep their own controls visible in full screen.

## Ask Pebble

Tap **Ask Pebble** to pause on a tricky note. The built-in guide works without an API key. Choose **Lesson** for an overview or **This part** for the fingers and timing at the current step.

<p align="center">
  <a href="docs/images/explain.png"><img src="docs/images/explain.png" width="32%" alt="Ask Pebble explains how to start Dancing Kites with the right middle finger on E4 and left little finger on C3" /></a>
  <a href="docs/images/parent.png"><img src="docs/images/parent.png" width="32%" alt="Parent tip suggesting listening for one long sound under the changing notes" /></a>
  <a href="docs/images/plan.png"><img src="docs/images/plan.png" width="32%" alt="An example learner’s saved practice plan for measure one at half speed, twice" /></a>
</p>

**Helping a child practice?** Open **Parent tip** for something specific to listen for. In this example, ask your child if they can keep the low note ringing while the higher notes change. The speaker reads the tip and exercise aloud when browser speech is available.

Tap **Show me slowly** to hear the suggested exercise. You can adjust its speed as you practice. **Back to lesson** restores your place and pace. Choose **Save practice plan** to keep the exercise in a learner profile.

## Guest practice

New visitors start in guest mode. Play a sample, scan a photo or ask Pebble for help without creating a profile. An existing learner can select their nickname and **Continue as guest**. The guest lesson stays in memory, so **Resume lesson** works while the page remains open. **Home → End guest session**, reloading, navigating away or closing the tab ends the session. Switching apps or using the camera keeps it active.

Guest practice writes no photos, notes, tips or progress to the browser’s saved library. Choosing **Save lesson** or **Save practice plan** offers a profile, and **Continue as guest** dismisses the offer. To keep the lesson, explicitly create or select a profile and save it. Optional server scanning and AI tips use the same data handling described below.

## Learner profiles

Select **Profiles** on the home screen to create a learner with a nickname. You can also start as a guest and choose **Save lesson** from a sample, a scan, or your own exercise. Name the piece to add it to **My lessons**. A saved song remembers your step and playback speed when you pause, leave the lesson or switch away. Changing the playing order creates a new version you can save separately.

Open **Ask Pebble** on a step and choose **Save practice plan**. This also saves the lesson if needed. **Home → Practice plan** shows saved exercises with their tips, hands, speed and repetitions. Choose **Practice** to play a passage without losing your place in the full song. Use **Mark practiced** when you’ve tried it. When no exercises are pending, Pebble suggests a measure you haven’t added yet. Saving a new tip for the same step updates that exercise.

Select the nickname to switch learners, edit or remove a profile, or continue as a guest. The **•••** menu on a lesson lets you rename it or remove it and its exercises. These profiles are local to the browser and site address. Anyone with that browser can open them. Clearing site data or closing a private session can erase them. The iPhone app can also back up a selected learner to PostgreSQL with a family code. The browser stores nicknames, lesson names, notes or sample references, progress and selected tutor tips in local storage. Photos are excluded. The tutor API receives no profile information.

## Today’s practice and family plans

Save a lesson and open **My lessons → Start today’s practice**. Try an unfinished task or a short exercise based on the saved measure. Choose **Finish today’s practice** to record a local check-in and see how many of the last seven days you practiced. Daily practice is available without billing.

The [commercialization plan](docs/commercialization.md) separates the current pilot from proposed pricing and later phases. The [engineering guide](docs/family-plans.md) explains installation, verification and launch requirements. The optional web sandbox includes Free (2 server scans per UTC month), Plus (25 per billing month) and one-time credit packs. On-device scanning and playback remain free. Billing defaults to off and rejects live keys.

## Taking a photo

Use **Scan a lesson** and include the clefs and all five staff lines. JPEG and PNG use the browser's image decoder. The hosted app also loads a HEIC decoder on demand for browsers without native HEIC support. The reader limits the long edge to 2,048 pixels on iPhone and iPad and 2,400 elsewhere.

On iPhone, tap **Take a photo** and then **Use Photo**. Check the preview and use **Rotate photo** if needed. For a page with a Teacher Duet, open **Crop to the student part** and move the bottom slider just above the duet before scanning. Choose **Scan on server** to avoid loading the recognition models on the phone or **Scan on this device** to keep the photo local. This preview also appears on iPad. Either scan opens the lesson when recognition succeeds. Tap **Play** to watch and hear it.

- **On this device** is the default outside the iPhone and iPad preview. Recognition runs in a separate browser worker. The first scan downloads about 185 MB of model and runtime files. Models are cached when available. The photo stays on the device.
- **Scan on server** skips that download. Turn it on for a single picture or choose **Scan on server instead** from an active or failed local scan. The browser sends a grayscale copy of the selected page or crop to this server without the filename or camera metadata. The image may still contain visible handwriting. The reader processes it in memory, returns MusicXML and detected note positions and exits. It doesn't save the photo or send it to OpenAI. The player uses the same editable notes and animation for both paths.
- If the page is hard to read, use **Crop to the student part** and rescan a single student line. A server retry for the same page or crop uses the server again. New photos require a new choice before any server upload.

The optional server reader needs the Node app, the model files and onnxruntime-node. Set `PIANO_SERVER_SCAN=off` to disable it. `POST /api/scan` accepts one bounded raster at a time, optionally gzip compressed, and stops the worker on disconnect or after 90 seconds. Keep request body logging disabled in any reverse proxy. A static host supports the browser reader only. The optional spoken prompts use the browser's speech service.

## Accuracy and practice

Frame the student part, including the clefs, with even lighting and minimal page curvature. Use **Review notes** to compare the result with the original, crop out a duet, or correct the notes. Exercises use quarter-note units and a steady practice tempo. Recognition can miss or insert notes, merge adjacent parts, or misread the rhythm. Repeats, ties, expression markings, lyrics and printed finger numbers are not reliably interpreted. Suggestions for hand positions and fingering are estimates.

Both readers validate the whole scan before opening the piano. Tap **Play** to hear the lesson. A step over 32 beats is fitted to the available space in its measure using the time signature, the median of plausible measure lengths, or four beats as a fallback. The reader removes gaps and held-only steps shorter than 0.03 beats and keeps new attacks at the minimum playable length. Conflicting finger numbers fall back to suggested fingering. The player flags these changes for review. If the result is still unplayable, crop the same photo to the student part and scan again.

**Start lesson** plays an edit immediately. Oversized rests in photo edits are shortened automatically. For invalid edits, **Play without my edits** returns to the last playable version. In manual entry, **Fix long rests and start** is optional. If native audio is blocked or stalls, tap **Play** again to retry with Web Audio where available.

Each space advances time. A vertical bar separates measures. C4 is middle C, Bb3 is B flat, and F#4 is F sharp. Prefix a note with L or R for hand choice. Use C4(3) to specify the middle finger. A plus sign combines notes. The tilde sustains a note from the last step. Use a dash for a rest. Append :2 to hold a step for two beats.

```text
LC3+E4 ~LC3+F4 G4:2 | C4+E4+G4:2 -:2
```

## Run the full reader

On Windows, use the [full app setup](docs/local.md). On macOS or Linux, use Node.js 22.12 or later, npm, Python 3 and tar. The initial model setup needs internet access and about 250 MB of storage for the recognition assets.

```sh
ONNXRUNTIME_NODE_INSTALL=skip npm ci
npm run models
npm run check
npm start
```

Open http://127.0.0.1:3000 in a modern browser. For mobile devices, use HTTPS with the Node server. The install flag skips extra GPU downloads. The CPU runtime ships with the npm package on supported platforms. The server supplies isolation headers to enable multithreaded WebAssembly where supported. The full reader requires a web origin. Opening the HTML directly runs a lightweight fallback for a single treble row of simple middle C through G notes.

## iPhone app

Use the [release checklist](docs/release.md) for signing, TestFlight, optional AI and App Store submission. For development only, see [local iPhone setup](docs/iphone.md).

## Portable backend

The [Docker and PostgreSQL guide](docs/portable-api.md) covers the versioned API, optional iPhone cloud backup and using a stable domain across hosting providers. Guest sessions stay local.

## Optional tutor setup

### Private iPhone tutor

Use the [private tutor setup](docs/private-tutor.md) for an invitation-only iPhone beta. The tutor endpoint requires a family code, supports opt-in questions and pictures, and works independently of photo scanning. A Render Blueprint and a connection check are included.

### Enable OpenAI coaching for local web development

For a Windows walkthrough, see [Run the full app locally](docs/local.md). It covers scanning, playback, saved practice and connecting Ask Pebble to OpenAI.

1. Set `OPENAI_API_KEY` in the **server** environment or in a private, git-ignored `.env` next to `serve.js`. Use a dedicated OpenAI API project with billing enabled. Never put the key in client code, in `dist`, or in a chat message.
2. Optionally set `OPENAI_MODEL` to a Responses model with strict Structured Outputs. The default is `gpt-6-luna`. Restart the Node server with `npm start` after configuration changes. Static exports use the built-in guide only.
3. Open **Ask Pebble → Practice tips** and select **Coach me** to make a billable request. A successful response shows **Here’s my tip for this part**. If a call fails or times out, the built-in tips and practice player remain available. Successful tips are reused in browser memory for the same lesson and step.

The browser checks availability with `GET /api/tutor` (configuration only, no key validation or lesson data). With the local server and a key, **Ask** sends a question and **Coach me** requests a practice plan. The server forwards a summary of music patterns and up to 24 steps from the current measure, including note values, suggested fingers, hands, durations and holds. The app excludes photos, filenames, audio and profile data. The plan request contains musical facts only. Speech uses the browser’s own voice service, which may run remotely depending on the device.

**Tutor questions.** In a lesson choose **Ask Pebble → Ask a question**. A grown-up can type a short piano question, choose a suggestion or ask a follow-up. The server sends the question, music and at most the preceding question and answer to OpenAI. It moderates input before generation and checks replies before display. The panel shows up to three exchanges and clears them on close. Never include identifying details. The filters and adult confirmation are limited safeguards. See [OpenAI’s data controls](https://developers.openai.com/api/docs/guides/your-data) for provider retention. Set `PIANO_TUTOR_QUESTIONS=off` and restart to keep just the tips. The hosted iPhone service requires explicit opt-in. See [what goes on the iPhone](docs/README.md#what-goes-on-the-iphone).

**Illustrations.** Open **See the music** for an offline keyboard and beat diagram. For creative explanations, an adult can choose **Picture it** after a chat reply and confirm an extra image charge. Review the new picture idea written for that specific reply before you confirm. Set `PIANO_TUTOR_PICTURES=off` to disable pictures locally.

Choose **Profiles** on the home screen to create or edit a learner and set a tutor nickname. Leave it blank for Pebble. The nickname stays in this browser, separate from cloud backups and tutor requests. After building, run `node e2e/questions.js` with Playwright Chromium or set `CHROMIUM_PATH` to Chrome. This check uses simulated replies.

The server requests structured advice through the OpenAI Responses API with `store: false` and screens generated text with the Moderation API. It limits accepted plans to the current excerpt, available hands, half or three-quarter speed and one to three rounds. Model output can be wrong. Actual playback always uses the local score.

The included Node server is for private use. It has a shared limit of 12 tutor requests per minute and three in flight. Before a public deployment, put the API behind access controls and per-user quotas, configure cost controls and implement age-appropriate disclosures, supervision and reporting. Review [OpenAI's under-18 guidance](https://developers.openai.com/api/docs/guides/safety-checks/under-18-api-guidance) and [data controls](https://developers.openai.com/api/docs/guides/your-data). Disabling response storage does not establish Zero Data Retention. Do not process personal data of children under 13 or the applicable age of digital consent through the API without implementing Zero Data Retention first.

## Development

**[AI-driven development](docs/ai-driven-development.md)** · Use Codex to plan a change, check a branch, or resume an iPhone release with the `$ios-testflight` skill.

- `npm run check` verifies formatting, runs Node tests and bundles the web app. Use `npm run format` to format source.
- Run `npx playwright install chromium` once or point CHROMIUM_PATH at a local Chromium executable. With the full reader running on port 3000, `npm run e2e` uploads the original Dancing Kites test image, compares the transcription with expected notes and exercises the mobile player, including its audio signal, mute control and tutor practice. The camera tests also exercise HEIC decoding, a blocked model download, explicit server scan opt-in and recovery on the same photo. Tests simulate OpenAI responses and never require a key.
- `src/together.js` uses measure boundaries to select each demonstration and listening prompt. Run `npm run e2e:together` with the server running to check turn-taking, rotation, replay and continuous playback.
- `src/sheet/` renders the practice staff directly from the playable notes. The sheet follows the audio timestamps used by the piano. Run `npm run e2e:sheet` with the server running to check tap-to-play, timing, note shapes and rotation.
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
