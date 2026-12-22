# Start here · Run PianoPebble locally and release it on iPhone

**[Run the full app locally](#run-the-full-app-locally)** on Windows. Scan sheet music, play and save lessons, then get AI tips from OpenAI in the same browser window.

**Ready to ship?** Start by playing a lesson on your own iPhone through TestFlight. GitHub runs Xcode on a hosted Mac. The camera, on-device music reader, piano, local profiles and built-in tips work without an OpenAI key, a server or a payment system.

| Where you are                                     | Continue here                                                        |
| ------------------------------------------------- | -------------------------------------------------------------------- |
| Want to test the app before signing up with Apple | [Full web app with OpenAI](#run-the-full-app-locally)                |
| No Apple app record or signing setup yet          | [1. Set up Apple and GitHub](#1-set-up-apple-and-github)             |
| Ready to make a build                             | [2. Choose what goes into the app](#2-choose-what-goes-into-the-app) |
| Want AI coaching on the phone                     | [Optional · Connect OpenAI](#connect-openai)                         |
| Have a signed build or want to invite testers     | [3. Test on an iPhone](#3-test-on-an-iphone)                         |
| Tested the version you want to publish            | [4. Submit and release](#4-submit-and-release)                       |

## Run the full app locally

**One server runs the whole web app.** Complete A through D. Your browser connects to PianoPebble on port 3000. The local server handles photo recognition and calls OpenAI over the internet when you submit a question or choose **Coach me**. Your key stays on the server. You can skip Apple setup, hosting, a database and family invitations.

### A. Install the app and the sheet music reader

1. Open Windows PowerShell in the account that owns your checkout. The examples use the original Windows folder. Substitute your own path if different. Install [Node.js](https://nodejs.org/en/download) 22.12 or later with npm if needed. Reopen PowerShell after installing. Install Git for Windows and Python 3 if needed. Check the tools and your branch.

```powershell
Set-Location 'C:\Users\vbucaj\piano-pebble'
git status -sb
node --version
npm.cmd --version
tar.exe --version
```

2. In a writable checkout, install the pinned dependencies and download the music recognition models (allow about 250 MB) and build the app. Run each line separately and stop on errors. If Windows reports **Access denied** or **EPERM**, the account running the build needs write access to the project. Resolve that before continuing. Avoid running package installation or the server as administrator.

```powershell
$env:ONNXRUNTIME_NODE_INSTALL = 'skip'
npm.cmd ci
npm.cmd run models
npm.cmd run build
Test-Path .\dist\index.html
```

**Expect `True`.** Keep the same PowerShell window open. Repeat installation only when dependencies change. Rebuild after changing the page or client code.

### B. Add the OpenAI key privately

1. In the [OpenAI API dashboard](https://platform.openai.com/), choose a dedicated project. Check API billing, set a spending alert and [create a project key](https://developers.openai.com/api/docs/quickstart). API usage is billed separately from ChatGPT. Keep the key out of Git, screenshots, chat, browser code and the family code box.
2. Pick **one** file below. A Git ignore rule prevents ordinary staging but does not restrict who can read a file. On a shared PC, check **Properties → Security** before adding a key. Only use a file private to your account and trusted administrators.

**Recommended for a shared checkout.** Keep a local `.env` in your Windows profile. This preserves the existing project file.

```powershell
$folder = Join-Path $env:LOCALAPPDATA 'PianoPebble'
New-Item -ItemType Directory -Path $folder -Force | Out-Null
$config = Join-Path $folder '.env'
if (-not (Test-Path -LiteralPath $config)) { New-Item -ItemType File -Path $config | Out-Null }
notepad.exe $config
```

**Alternative for a private, writable project folder.** Use the `.env` beside `serve.js`. Confirm `git check-ignore .env` prints `.env`. If it does not, stop and check the ignore rules. Open the existing file or create it from the example only if missing.

```powershell
git check-ignore .env
$config = Join-Path (Get-Location) '.env'
if (-not (Test-Path -LiteralPath $config)) { Copy-Item .env.example $config }
notepad.exe $config
```

**Save the key.** In Notepad, edit existing entries or add missing ones. Replace the placeholder with your key. Keep other settings intact. Save as `.env`, with no `.txt` extension. Leave the model line out to use the project default.

```dotenv
OPENAI_API_KEY=replace_with_your_project_key
OPENAI_MODEL=gpt-6-luna
```

### C. Start PianoPebble

1. In the **same** window, start the server. These settings keep the server on this PC. OpenAI usage can still cost money. The command works with either file from B. The server also reads the project `.env` for missing settings. Existing shell values take precedence, so start with a clean shell if switching keys.

```powershell
$env:HOST = '127.0.0.1'
$env:PORT = '3000'
node --env-file="$config" serve.js
```

**When you reopen PowerShell**, return to the project folder, repeat just the `$config = ...` line from B for your file (for the profile option, also repeat the `$folder = ...` line), then run the three startup lines above.

2. Leave PowerShell running. Open [PianoPebble](http://127.0.0.1:3000/) in Chrome or Edge. Use this address each time so your saved lessons appear.
3. In separate tabs, open [reader status](http://127.0.0.1:3000/api/scan) and [tutor status](http://127.0.0.1:3000/api/tutor). Both should show `{"available":true}`. This checks for reader files and a configured key. Only a real request confirms OpenAI access.

### D. Try a complete lesson

1. **Scan a page.** Choose **Scan a lesson**, check **Scan on server to skip the download** and select **Choose a photo**. Open `e2e\dancing-kites.png` from your project. The server is your PC. Leave the box unchecked to try browser recognition instead. For a quick playback test, **Try a sample lesson** skips scanning.
2. **Play and save.** Try **Practice together** and **Play through**. Choose **Save lesson** and use a test nickname if prompted. Return to **My lessons** and reopen the lesson in the same browser.
3. **Ask about the current measure.** Open **Ask Pebble** inside a lesson. On the local server with an API key, choose **Ask a question**. A grown-up can select **Fingering** or type “How do I count this part?”, confirm what will be shared and press **Ask**. Try “Can we do just the first two notes?” as a follow-up. Each submission sends the music, your question and up to one previous exchange to OpenAI and can incur charges. Use sample music, omit personal details and close the panel to clear the conversation. On the home screen, select **Profiles** or your nickname and create or edit a profile to give the tutor a name.
4. **Try the practice tools.** Switch to **Practice tips**. The built-in tips are available without a key. Choose **Coach me** for a billable plan and look for “Here’s my tip for this part”. Try **Parent tip** and **Show me slowly**. The tutor uses musical facts, never a recording of your playing. Reopening the same step may reuse the response in memory. Reload before testing a new key.
5. **Save a practice plan.** Choose **Save practice plan** in Ask Pebble. Open **Home** and check **Practice plan** for your exercise.
6. Stop with **Ctrl+C**. After a key change, restart the server and refresh the page. No rebuild is needed for a key change. To go back to built-in tips, remove the key from the active configuration and check that the tutor endpoint returns `false` after restart.

| Symptom                                   | What to check                                                                                                                                                                                                                                                                                                                                                                                                |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The server is silent or says `EADDRINUSE` | Silence is normal. Try the local check. If the port is occupied, stop the old server or choose another port and change both URLs.                                                                                                                                                                                                                                                                            |
| Reader status is false                    | Stop the server, rerun `npm.cmd run models` and `npm.cmd run build`, check that `PIANO_SERVER_SCAN` is not set to `off`, then restart.                                                                                                                                                                                                                                                                       |
| No question field                         | Use the local web app at 127.0.0.1. Open a lesson and return from any exercise with **Back to lesson**. Check that tutor status includes `"questions":true`. The invitation-only iPhone service accepts music only.                                                                                                                                                                                          |
| No **Coach me**                           | Use the local HTTP URL. An exported HTML file or the hosted demo cannot read your PC’s settings. Check the filename, restart and check `/api/tutor` again.                                                                                                                                                                                                                                                   |
| Available is true but AI fails            | Check project credits, key permissions, [model access](https://developers.openai.com/api/docs/models/gpt-6-luna) and [Moderation](https://developers.openai.com/api/docs/guides/moderation). If the tutor reports exhausted credits, check the API project’s billing and spending limit. A temporary rate limit means wait before retrying. A 502 can mean provider failure, timeout or a rejected response. |

### Optional iPhone service test

The full web app is ready after D. Only continue here to test the iPhone invitation requirement. Port 3010 serves an API with no web page.

Stop the website first. In the same window, use the same key file and a temporary invitation. Use a test configuration with no `DATABASE_URL` set in the shell or the chosen file. The service runs database migrations on startup if it finds that variable.

```powershell
$env:HOST = '127.0.0.1'
$env:PORT = '3010'
$env:PIANO_TUTOR_CODES = node -p "require('node:crypto').randomBytes(24).toString('hex')"
node --env-file="$config" server/tutor-service.js
```

Open [health](http://127.0.0.1:3010/healthz) and [tutor status](http://127.0.0.1:3010/api/tutor). Expect `ok`, `available` and `requiresCode` to be true. In a **second** PowerShell window, run this local check. It simulates the iPhone connection and verifies that a missing invitation is rejected without calling OpenAI.

```powershell
Set-Location 'C:\Users\vbucaj\piano-pebble'
@'
import { verifyTutor } from "./scripts/verify-tutor.js";
await verifyTutor("http://127.0.0.1:3010");
console.log("Family code protection passed.");
'@ | node --input-type=module -
```

For the simulated iPhone prompt, stop the server and run `npx.cmd playwright install webkit` followed by `npm.cmd run e2e:tutor` in the project. This automated test substitutes its own provider and invitation. It makes no paid calls. Stop any remaining test server with **Ctrl+C** and close the test windows. To test the invitation prompt in the actual iPhone app, [connect the hosted tutor](#connect-openai). The phone needs an HTTPS address. Its own `127.0.0.1` points back to the phone.

[Continue to the iPhone release steps](#1-set-up-apple-and-github)

## 1. Set up Apple and GitHub

**Check your Apple account.** Open [Apple Developer](https://developer.apple.com/account/) and check that your team has active Apple Developer Program membership. Then open [App Store Connect → Apps](https://appstoreconnect.apple.com/apps) and look for PianoPebble. If it exists, check its bundle ID before creating anything.

Do this once per app and team. Reuse valid credentials. Keep this page open and use the linked signing instructions for the exact commands.

- [ ] **Register the app.** [Enroll if needed](https://developer.apple.com/programs/enroll/), check pending agreements in App Store Connect, and [register the explicit App ID and app record](testflight.md#1-register-pianopebble-with-apple). The project uses `com.vbucaj.pianopebble`, version `1.0`, and targets iPhones running iOS 17.4 or later. If you need a different ID, update [Capacitor](../capacitor.config.json) and both [Xcode configurations](../ios/App/App.xcodeproj/project.pbxproj) before signing.
- [ ] **Prepare signing.** On Windows, use [Git Bash to create a private folder](testflight.md#prepare-your-computer). Follow [the signing commands](testflight.md#2-create-the-apple-signing-files) to create a password-protected Apple Distribution certificate with its private key (`.p12`), a matching App Store Connect profile and an upload key (`.p8`). Save the Key ID and Issuer ID. Keep the files outside Git.
- [ ] **Configure GitHub.** In [Settings → Environments](https://github.com/vbucaj/piano-pebble/settings/environments), create or open `testflight`. Restrict deployments to the `main` branch. Follow [the six-secret checklist](testflight.md#3-protect-credentials-in-github) through the encoding instructions, then return here. [GitHub environment settings](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments)

**Checkpoint.** The app record matches the project. The environment lists `DISTRIBUTION_P12_BASE64`, `P12_PASSWORD`, `PROFILE_BASE64`, `ASC_KEY_ID`, `ASC_ISSUER_ID` and `ASC_KEY_BASE64`. Check the names without exposing their values.

## 2. Choose what goes into the app

**Check the code first.** The [signed workflow](../.github/workflows/testflight.yml) only builds GitHub’s [main branch](https://github.com/vbucaj/piano-pebble/tree/main). The separate **iPhone** check compiles an unsigned simulator build. A browser preview, a local commit or a passing pull request check cannot put a change on your phone. Check that the changes you want are on main before running the release workflow.

**Choose one row.** Use **Settings → Environments → testflight → Environment variables**. Both addresses are public values bundled into the app. Check for inherited repository variables too.

| What you want                                                  | What to set before building                                                                                                                                                                                                                          |
| -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Recommended first build** · Local practice and built-in help | Leave both origin variables unset. [Go to step 3](#3-test-on-an-iphone).                                                                                                                                                                             |
| Private AI tips with local scanning                            | Set only `PIANO_IOS_TUTOR_ORIGIN`. [Set up the tutor](#connect-openai), then return to step 3.                                                                                                                                                       |
| Optional learner backups, with or without AI                   | Follow [the hosted PostgreSQL setup](portable-api.md#connect-a-hosted-database). Set only `PIANO_BACKEND_ORIGIN`. Verify `/healthz` and [restore a test learner](portable-api.md#practice-on-two-phones). Then [go to step 3](#3-test-on-an-iphone). |

The workflow rejects both variables together. A change of address requires a new build.

## 3. Test on an iPhone

1. **Verify signing.** Open [Actions → iPhone TestFlight](https://github.com/vbucaj/piano-pebble/actions/workflows/testflight.yml). Choose **Run workflow → main → verify**. Look for **Signed PianoPebble** in the run summary. This exports the app without uploading it. Check the runner’s Xcode version against [Apple’s current submission requirements](https://developer.apple.com/app-store/submitting/).
2. **Resolve release blockers.** Publish a privacy policy and make it accessible in the app’s [Help dialog](../index.html). This checkout lacks that link. Check the URL now and test the in-app link during the internal beta. Verify rights to distribute the [sample lessons](../src/lessons.js), [sounds and reader assets](../README.md#credits). Check the [privacy manifest](../ios/App/App/PrivacyInfo.xcprivacy), third-party SDKs and camera permissions against the chosen features. See [Apple’s review guidelines](https://developer.apple.com/app-store/review/guidelines/), especially sections 1.3 and 5.1. Recheck signing after changing the build.
3. **Upload.** Start a fresh run on **main** with **upload**. It rebuilds and sends the app to Apple. Record the commit, version and build number. In **App Store Connect → Apps → PianoPebble → TestFlight**, wait for processing and resolve any export compliance questions.
4. **Install privately.** [Create an internal group and invite your own eligible account](testflight.md#5-install-your-own-private-beta). Install through [TestFlight](https://apps.apple.com/app/testflight/id899247664). Confirm the build number. Test a sample, camera permissions, [a scan](../e2e/dancing-kites.png) in airplane mode, both playback modes, saving and reopening, and ending a guest session. See [device checks](iphone.md#verify-before-distribution).
5. **If AI is enabled**, go online and choose **Ask Pebble → Coach me**. Enter a family invitation, tap **Coach me** again and look for **Here’s my tip for this part**. Try **Show me slowly**. Verify the built-in guide still works offline. If only the local guide appears, check the installed build, its origin and the service health. If verification passes but AI fails, check model access, API billing and the invitation limit.
6. **Optional external beta.** [Invite adult testers](testflight.md#6-invite-parents-and-teachers-privately) after the internal test. Apple reviews the first external build. [TestFlight](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/) approval only covers beta distribution.

**Checkpoint.** You have tested the exact build you intend to submit. If you removed the private AI service, changed an origin or fixed code, upload and retest the replacement. For build failures see [common fixes](testflight.md#fix-common-problems).

## 4. Submit and release

Use [App Store Connect → Apps](https://appstoreconnect.apple.com/apps) with an Account Holder, Admin or App Manager. Open PianoPebble’s iOS version under **Distribution**.

- [ ] Complete app information, category, [age rating](https://developer.apple.com/help/app-store-connect/manage-app-information/set-an-app-age-rating/), content rights, [price](https://developer.apple.com/help/app-store-connect/manage-app-pricing/set-a-price/) and availability. Decide deliberately whether the Kids Category applies. For a free first release, select the free price.
- [ ] Enter the [version details](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information/), including description, keywords, working support URL with contact details and screenshots of the actual iPhone release. Complete [App Privacy](https://developer.apple.com/help/app-store-connect/manage-app-information/manage-app-privacy/) for the shipped configuration and its providers. Supply the public policy URL. Check the in-app link again.
- [ ] Under **Build → +**, [select the tested build](https://developer.apple.com/help/app-store-connect/manage-builds/choose-a-build-to-submit/) and save. Resolve outstanding compliance prompts. Give App Review a monitored contact and steps to try the sample, camera and any connected features. Provide working reviewer access in Apple’s private fields if required. Keep those services available.
- [ ] For control over launch day, choose **Manually release this version**. Click **Add for Review**, open the draft and click **Submit for Review**. [Apple’s submission steps](https://developer.apple.com/help/app-store-connect/manage-submissions-to-app-review/submit-an-app/) distinguish preparing a draft from submitting it.
- [ ] If Apple requests changes, address the feedback in App Store Connect. Repeat step 3 for binary changes. After approval, wait for **Pending Developer Release**, then select [Release This Version](https://developer.apple.com/help/app-store-connect/manage-your-apps-availability/select-an-app-store-version-release-option/) when ready. Confirm the listing in a selected country and install the public app on a phone.

**For the next update**, increment both `MARKETING_VERSION` entries in Xcode to match the new App Store version. The workflow generates the build number. Repeat steps 2–4.

## Connect OpenAI

Skip this section for the first offline build. If you want AI, complete these steps before building your next beta. Start with an adult and a sample lesson.

1. **OpenAI.** Create a dedicated [API project and server key](https://developers.openai.com/api/docs/quickstart). Confirm API billing and set usage alerts. ChatGPT and API billing are separate. Check access to [GPT-6 Luna](https://developers.openai.com/api/docs/models/gpt-6-luna), the configured default, and [Moderation](https://developers.openai.com/api/docs/guides/moderation). The app already has the [API integration](../server/openai.js).
2. **Render.** In [Render](https://dashboard.render.com/), choose **New → Blueprint**, connect this repository, and select the reviewed branch with [render.yaml](../render.yaml). Review the hosting plan and enter `OPENAI_API_KEY` only in Render’s secret prompt. Deploy. The [Blueprint](https://render.com/docs/infrastructure-as-code) creates `PIANO_TUTOR_CODES` and disables automatic redeploys. In the service’s **Environment** settings, copy the generated invitation for your own test. Keep it private. Never put the OpenAI key in the phone, GitHub, a URL or chat.
3. **Verify the service.** Open `https://YOUR-SERVICE.onrender.com/healthz` with your own hostname. Expect `{"ok":true}`. For a fuller check, use Windows PowerShell with Node.js 22.12+ in the original clone. Replace the example address. Use a new PowerShell window. These commands run the [verification script](../scripts/verify-tutor.js) directly so a local `.env` cannot change the destination.

```powershell
Set-Location 'C:\Users\vbucaj\piano-pebble'
Remove-Item Env:PIANO_BACKEND_ORIGIN -ErrorAction SilentlyContinue
$env:PIANO_IOS_TUTOR_ORIGIN = 'https://YOUR-SERVICE.onrender.com'
node scripts/verify-tutor.js
```

4. **Confirm a real response.** Look for **Tutor reachable** above. That checks connectivity and access controls without calling OpenAI. For an optional billable test, run the following in the same PowerShell window. Paste a **family invitation** into the hidden prompt. The test sends three synthetic notes and consumes one request. A pass reports a valid practice plan.

```powershell
try {
    $env:PIANO_TEST_CODE = [System.Net.NetworkCredential]::new('', (Read-Host 'Family invitation' -AsSecureString)).Password
    node scripts/verify-tutor.js --live
} finally {
    Remove-Item Env:PIANO_TEST_CODE -ErrorAction SilentlyContinue
}
```

5. **Connect the iPhone build.** Copy just the HTTPS origin into GitHub’s `PIANO_IOS_TUTOR_ORIGIN` variable. Leave off `/healthz` and `/api/tutor`. The PowerShell setting affects only your PC. Return to [step 3](#3-test-on-an-iphone). See [private tutor operations](private-tutor.md#boundaries-and-operation) for code rotation and quotas.

**Before involving children.** AI receives musical context on request, excluding photos, audio and learner names. Explain what leaves the device. [Apple requires disclosure and explicit permission](https://developer.apple.com/app-store/review/guidelines/#privacy) before sharing personal data with third-party AI. Review [OpenAI’s under-18 guidance](https://developers.openai.com/api/docs/guides/safety-checks/under-18-api-guidance) and [data controls](https://developers.openai.com/api/docs/guides/your-data). Do not send personal data of children under 13 or the applicable digital consent age without implementing Zero Data Retention first. `store: false` alone does not provide it. An invitation controls access and cannot establish parental consent. Keep the private tutor out of public builds until consent, disclosures, safeguards, reporting, revocation and durable usage limits are ready.

## Other tasks

- [Run the website locally on Windows](iphone.md#optional-local-web-preview-in-powershell) or [try AI on localhost](../README.md#enable-openai-coaching-for-local-web-development).
- [Develop on a Mac](iphone.md#optional-local-mac-development) or [manage an existing beta](testflight.md#keep-the-beta-running).
