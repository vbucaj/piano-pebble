# PianoPebble for iPhone

For signing, uploading and inviting testers, follow the [private TestFlight guide](testflight.md).

This development target supports iOS 17.4 and later. Capacitor loads a bundled copy of the lesson player in WKWebView. The iOS camera plugin handles the camera and Photos picker. The scanner, sheet, piano, audio samples, profiles and built-in practice guide share code with the website.

## Windows PC

For an iPhone beta, follow the [Windows route in the TestFlight guide](testflight.md). You can handle enrollment, hosting and invitations in Windows. Use Xcode on a rented Mac desktop for signing and upload. The existing GitHub Actions workflow compiles an unsigned simulator build. Running it alone does not upload a beta.

### Optional local web preview in PowerShell

For local edits and a browser preview, install [Git for Windows](https://git-scm.com/download/win), [Node.js 22.12 or later](https://nodejs.org/en/download) with npm, and Python 3. Open a new PowerShell window. Check that Windows includes `tar.exe`. For an existing checkout, open PowerShell in its root and skip the clone and directory change.

```powershell
tar.exe --version
git clone https://github.com/vbucaj/piano-pebble.git
Set-Location piano-pebble
$env:ONNXRUNTIME_NODE_INSTALL = "skip"
npm.cmd ci
npm.cmd run models
npm.cmd run check
npm.cmd start
```

Open http://127.0.0.1:3000 on the PC. Choose **Add a photo** and select `e2e/dancing-kites.png`. Stop the server with Ctrl+C. This checks the web experience. For real iPhone testing, continue through TestFlight.

If you edited code, commit and push the intended branch. Run `git rev-parse HEAD` on Windows. In a fresh checkout on the remote Mac, run `git fetch origin`, then `git switch --detach COMMIT_SHA` using the printed commit. Verify with `git rev-parse HEAD`. Install dependencies and download the models again on macOS. Never copy Windows `node_modules`, secrets or generated build folders between machines.

## Run on a local or remote Mac

Install Xcode 26 with an iPhone simulator runtime and Node.js 22.12 or newer. From the repository root run

```sh
ONNXRUNTIME_NODE_INSTALL=skip npm ci
npm run models
npm run ios:open
```

The first build needs network access for npm, model downloads and Swift packages. The app includes around 190 MB of assets so it can scan without a network connection. The build verifies each bundled model against the pinned hash. Keep the generated assets out of Git.

In Xcode select the **App** scheme and an iPhone simulator. Press **Run**. Drag `e2e/dancing-kites.png` onto the simulator to add it to Photos. In PianoPebble tap **Add a photo → Choose a photo**, select the image and tap **Scan on this device**. Use a physical iPhone to test the camera.

To sign the app on either Mac, select the **App** target and open **Signing & Capabilities**. Select your Apple development team and enable automatic signing. The proposed identifier is `com.vbucaj.pianopebble`. If your team needs a different identifier, change both Xcode build configurations and `appId` in `capacitor.config.json`. For a remote Mac, use the [TestFlight upload instructions](testflight.md) and test the camera after installation. On a local Mac, connect your iPhone, trust the Mac and enable Developer Mode when prompted. Choose the phone as the destination and run.

After changes to the shared app, run `npm run ios:sync` before building again. It regenerates `ios-web/` and copies the assets into `ios/App/App/public/`. Edit the source in `src/` or the Xcode project instead of editing generated files. The web build still uses `npm run build`.

## Data and optional server features

The default build has no API address. Practice as a guest or create a local nickname to save lessons and plans on this device. For optional backup and restore, follow the [portable API guide](portable-api.md). Ending a guest session or terminating the app clears the in-memory lesson. Backgrounding the app pauses playback and keeps the session available. Camera captures are processed in memory and are not added to Photos by the app. Selecting a photo leaves its original in the library. Saved lessons contain music data, excluding the page image.

For a private beta, follow the [private tutor setup](private-tutor.md). Set only `PIANO_IOS_TUTOR_ORIGIN` to keep scanning on the iPhone. That setting overrides the general server address for tutor requests.

For a connected development build with both APIs, host the existing Node server with HTTPS and set `PIANO_IOS_API=on` on the server. Configure `OPENAI_API_KEY` only on that server if AI tips are needed. Use your own HTTPS origin in place of the example below.

```sh
PIANO_IOS_API_ORIGIN=https://piano.example.org npm run ios:open
```

The app checks availability before showing the options. A server scan sends a grayscale copy of the selected area only when chosen. AI tips send musical context when requested. Leave the origin unset and sync again to restore the offline build. Never put credentials in the app. The server allows cross-origin requests from `capacitor://localhost` on the two API routes when enabled. Other Capacitor apps can share that origin. Add appropriate authentication, abuse controls and spending limits before public deployment.

## Verify before distribution

- Run `npm run check` and `npm run ios:sync`. To test the default offline package, run `npx playwright install webkit` and `npm run e2e:ios`. This exercises the packaged assets in WebKit with a simulated camera bridge. It cannot verify the native camera, WKWebView scheme handling or speaker output.
- On a real iPhone, try canceling the camera, denying access, choosing from Photos and photographing a lesson in airplane mode. Rotate and crop a page with a teacher duet. Confirm it opens a playable student part. Try a second scan and check memory use on the oldest supported device.
- Check speaker volume with the silent switch on, headphones, app switching and interruptions. Turn the phone both ways during full-screen playback. Check the sheet, moving note marker, finger labels and controls around the camera cutout and home indicator.
- End a guest session and reopen the app. Verify a deliberately saved profile lesson and plan survive a restart. If enabled, test both remote actions and the local fallback when the server is unavailable.
- Before TestFlight, confirm signing, the bundle identifier, the app privacy report and third-party manifests. Review child privacy, parental controls, model and sample distribution rights and reader source access. The included privacy manifest describes the default local build. Revisit it and App Store disclosures when enabling any remote services.
