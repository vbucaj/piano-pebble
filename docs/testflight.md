# PianoPebble private iPhone beta with GitHub Actions

[Start here · iPhone release checklist](README.md) / Apple signing and beta testing

## Start here on Windows or Mac

**PianoPebble’s TestFlight workflow is already installed.** It builds the code on GitHub’s `main` branch. Check that the changes you want are there before starting a release. GitHub provides the Mac that builds the app. You can do the setup from a Windows PC or a Mac and test on an iPhone running iOS 17.4 or later.

### Find the workflow in GitHub

Sign in to GitHub and open [PianoPebble → Actions → iPhone TestFlight](https://github.com/vbucaj/piano-pebble/actions/workflows/testflight.yml). If you see **iPhone TestFlight** at the top, you’re done with this check. Wait until step 4 to click **Run workflow**. It needs the Apple credentials you’ll set up first.

- If you see **iPhone** without **TestFlight**, that’s the simulator check. Select **iPhone TestFlight** in the Actions sidebar.
- If the page is missing, check that your account can open [vbucaj/piano-pebble](https://github.com/vbucaj/piano-pebble). A repository admin can check **Settings → Actions → General** to confirm Actions is enabled and permits GitHub’s checkout and setup-node actions.

### Check your Apple membership

Sign in to [Apple Developer](https://developer.apple.com/account/). If you already have an active Apple Developer Program membership, use it. Otherwise [start enrollment](https://developer.apple.com/programs/enroll/). You can prepare your computer while Apple processes enrollment.

### Prepare your computer

- **Windows** — Install [Git for Windows](https://git-scm.com/download/win) with the default options. Open **Start**, type **Git Bash** and launch it.
- **Mac** — Open **Finder → Applications → Utilities → Terminal**.

Run these commands one line at a time. The first should print a version. The others create and open a private folder for your Apple signing files. You don’t need to download PianoPebble.

```sh
openssl version
umask 077
mkdir -p "$HOME/PianoPebble-signing"
cd "$HOME/PianoPebble-signing"
```

Keep this folder outside Git and cloud sync. Back it up securely. Never share signing files, passwords or encoded values in chat or an issue.

> **Next** — Once your Apple membership is active, register the app in step 1. Steps 2 and 3 set up signing. Step 4 builds the app. Stop after step 5 to test on your own iPhone, or continue to step 6 to invite other adults.

## 1. Register PianoPebble with Apple

### Confirm account access

1. Confirm two-factor authentication is enabled on your [Apple Developer account](https://developer.apple.com/account/). Apple lists US$99 per year with regional pricing. Individuals publish under their legal name. Organizations usually need a D‑U‑N‑S number and an authorized representative.
2. Open [App Store Connect](https://appstoreconnect.apple.com/). Have the Account Holder accept pending agreements under **Business**. These setup instructions assume Account Holder or Admin access. A free Personal Team cannot distribute through TestFlight.

### Register an explicit app identifier

In [Certificates, Identifiers & Profiles](https://developer.apple.com/account/resources/identifiers/list) select your team. Reuse the matching identifier if already registered. Otherwise select **Identifiers → + → App IDs → App → Continue**. Enter PianoPebble as the description. Choose **Explicit** and enter the following bundle ID.

```text
com.vbucaj.pianopebble
```

Choose **Continue → Register**. If unavailable, choose a unique ID you control. Before building, change `appId` in [capacitor.config.json](../capacitor.config.json) and both `PRODUCT_BUNDLE_IDENTIFIER` values in [the Xcode project](../ios/App/App.xcodeproj/project.pbxproj). Merge the changes into main. Use that same ID for every Apple step.

### Create the App Store Connect record

In [App Store Connect](https://appstoreconnect.apple.com/) go to **Apps → + → New App**. Reuse the existing record if one already exists for this ID.

| Field            | Suggested value                                                                          |
| ---------------- | ---------------------------------------------------------------------------------------- |
| Platform         | iOS                                                                                      |
| Name             | PianoPebble, if available                                                                |
| Primary language | English (U.S.) if appropriate                                                            |
| Bundle ID        | The exact explicit ID registered above                                                   |
| SKU              | A unique internal reference such as `PIANOPEBBLE-IOS-001`                                |
| User Access      | Limit to team members who need App Store Connect access. Invite beta testers separately. |

> **Checkpoint** — Click **Create** and confirm that PianoPebble appears under Apps. **Prepare for Submission** is normal. Leave the public product page unfinished for this beta.

[Register an App ID](https://developer.apple.com/help/account/identifiers/register-an-app-id/) · [Create an app record](https://developer.apple.com/help/app-store-connect/create-an-app-record/add-a-new-app/)

## 2. Create the Apple signing files

**Use Git Bash on Windows or Terminal on Mac.** If you already have a valid Apple Distribution certificate with its private key in a password-protected P12 and matching App Store profile, reuse those files and skip to the upload key.

### A. Create a certificate request

In the private folder from the first page, run the following command once. Choose a strong passphrase for the private key. Enter your name, email and organization details when asked, and leave the optional challenge password empty.

```sh
cd "$HOME/PianoPebble-signing"
openssl req -new -newkey rsa:2048 -keyout signing.key -out request.csr
```

1. Open [Apple Developer → Certificates](https://developer.apple.com/account/resources/certificates/list) → **+ → Apple Distribution → Continue**. Upload only `request.csr`. Download the resulting certificate to the private folder and name it `distribution.cer`. If the team has reached its certificate limit, coordinate with the team before replacing any certificates.
2. Run the commands below. Supply the private key passphrase, then choose a strong, nonempty export password. Save the **export password** as `P12_PASSWORD` in step 3. Keep the private key file on your computer.

```sh
openssl x509 -inform DER -in distribution.cer -out distribution.pem
openssl pkcs12 -export -inkey signing.key -in distribution.pem \
  -out distribution.p12 -name "Apple Distribution" \
  -keypbe PBE-SHA1-3DES -certpbe PBE-SHA1-3DES -macalg sha1
```

### B. Download the matching distribution profile

Open [Profiles](https://developer.apple.com/account/resources/profiles/list) → **+**. Under Distribution select **App Store Connect** for iOS. Select the app ID from step 1 and the exact distribution certificate from A. Name it **PianoPebble TestFlight**, generate it and save the download as `app.mobileprovision`. You do not need device IDs.

### C. Create a team upload key

In App Store Connect open **Users and Access → Integrations → App Store Connect API**. The Account Holder may need to request API access first. Under **Team Keys**, generate a dedicated key named **PianoPebble Upload** with **Developer** access. Team keys can affect multiple apps. Restrict access carefully.

> **Checkpoint** — Save the **Issuer ID**, **Key ID** and one-time private key download. Rename the downloaded file to `upload.p8` in the same folder. This key authenticates uploads to Apple. It is separate from the distribution certificate and any OpenAI key.

## 3. Protect credentials in GitHub

In [the repository](https://github.com/vbucaj/piano-pebble), open **Settings → Environments → New environment**. Name it exactly `testflight`. Under deployment branches and tags, choose **Selected branches and tags** and add a **branch** rule for `main` only. Add a trusted reviewer if supported. Restrict who can modify main and review changes to workflows, build scripts and dependencies before every release.

### Add six environment secrets

Choose **Add environment secret** once per row. Keep them in the testflight environment. If your plan lacks private repository environment secrets, resolve that before proceeding. Never put signing data in plain variables.

| Secret name               | Value                                      |
| ------------------------- | ------------------------------------------ |
| `DISTRIBUTION_P12_BASE64` | Encoded distribution.p12                   |
| `P12_PASSWORD`            | The P12 export password exactly as entered |
| `PROFILE_BASE64`          | Encoded app.mobileprovision                |
| `ASC_KEY_ID`              | Apple’s Key ID                             |
| `ASC_ISSUER_ID`           | Apple’s team Issuer ID                     |
| `ASC_KEY_BASE64`          | Encoded upload.p8                          |

**Windows Git Bash** — Run one line at a time in the private folder. Each copies one encoded file to your clipboard. Paste into the corresponding secret and save before running the next line. Disable clipboard sharing and history for this step.

```sh
openssl base64 -A -in distribution.p12 | clip.exe
openssl base64 -A -in app.mobileprovision | clip.exe
openssl base64 -A -in upload.p8 | clip.exe
```

**Mac Terminal** — Use the same three commands with `pbcopy` in place of `clip.exe`. Clear the clipboard afterward. Base64 is readable by anyone with the value.

### Choose the tutor mode

Leave environment variables empty for on-device practice, scanning and built-in help. To enable private AI tips, deploy the [private tutor](private-tutor.md). Under **Environment variables**, add `PIANO_IOS_TUTOR_ORIGIN` with the HTTPS service origin only. The workflow verifies service availability before building. This check makes no paid AI call. Test the model separately. Keep credentials on the server. For [PostgreSQL backups](portable-api.md), use only `PIANO_BACKEND_ORIGIN` instead and check its health manually.

> **Checkpoint** — Confirm all six secret names. Only the upload step receives the Apple upload key. No certificate files belong in the repository. Changing the tutor address requires another build.

## 4. Build and upload on GitHub

### Run a signing check

1. Open [Actions → iPhone TestFlight](https://github.com/vbucaj/piano-pebble/actions/workflows/testflight.yml). Check your [Actions usage and budget](https://github.com/settings/billing) first. Private repositories can incur macOS runner charges.
2. Click **Run workflow**, select **main**, keep **verify** selected and click the green **Run workflow** button. If you configured approval, open the run and request the designated reviewer’s approval.
3. Open **release**. GitHub’s macOS runner installs dependencies, downloads the reader, runs checks, syncs the app and signs a release archive. It validates the profile and exports an IPA. Look for **Signed PianoPebble** in the run summary. This checks local signing and export. Apple will validate the upload separately.

### Before you distribute

- Publish a privacy policy covering photos, saved data, deletion, AI, retention and contact details. The project has disclosures but lacks a dedicated policy link. Add one to the help dialog in [index.html](../index.html), confirm it opens and give Apple the URL. Review SDK manifests, permission for third-party AI and child privacy. A family code alone does not establish parental consent.
- Confirm rights to distribute the examples in [src/lessons.js](../src/lessons.js) or replace them with original material. Review reader, sample and model licenses. Start with adults and nonpersonal scores. [Apple’s guidelines](https://developer.apple.com/app-store/review/guidelines/) apply to TestFlight.
- If you changed the app after the signing check, confirm the fixes are on `main` and run **verify** again before uploading.

### Send the build to Apple

1. Start a **new** run of the same workflow from **main** and select **upload**. It rebuilds, signs and uploads to App Store Connect. The app version starts at 1.0. The build number uses the workflow run number and attempt, for example `2.1`. Use a fresh run for a new release.
2. After the upload step succeeds, open **App Store Connect → Apps → PianoPebble → TestFlight → Builds → iOS**. Wait for processing. Check the build number against the GitHub summary and check Apple’s email if processing fails.
3. For **Missing Compliance**, click **Manage**. Answer the encryption questions for this build and its dependencies and supply any required documentation.

> **Checkpoint** — The processed build can be selected in TestFlight. Continue to step 5. The workflow does not invite testers or submit an App Store version. Existing groups with automatic distribution may receive new builds.

[Upload builds](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds/) · [Export compliance](https://developer.apple.com/help/app-store-connect/test-a-beta-version/provide-export-compliance-information-for-beta-builds/)

## 5. Install your own private beta

**Continue in a Windows or Mac browser.** Apple requires an internal group before you can create an external one. Internal testers are eligible App Store Connect users who already have access to this app. You can start with yourself.

### Create the internal group

1. In **App Store Connect → Apps → PianoPebble → TestFlight**, click **+** beside **Internal Testing**. Name it **PianoPebble Team** and click **Create**. Leave automatic distribution off to choose each build manually.
2. Open the group → **Add Builds**. Select the processed iOS build, click **Next**, enter the test instructions below and click **Add**. If automatic distribution is on, check whether the build is already there.
3. Choose **Invite Testers**, select your own eligible account and click **Add**. If missing, check your role and app access under **Users and Access**. Wait for the invitation at that email address.

### Suggested “What to Test” text

> Try the sample in Practice together. When the music pauses, is it clear what to try at the piano? Tell us which prompt helped and where you got stuck. Try Play through and check whether the highlighted notes, fingers and sound stay together. Turn the phone sideways, pause and change speed. Scan a page you have permission to use, without names or handwriting. Try Ask Pebble. Report the iPhone model, iOS version, build number and steps if anything goes wrong. Please omit personal photos and access codes.

### Install on your phone

1. Install [Apple’s free TestFlight app](https://apps.apple.com/app/testflight/id899247664) on your iPhone. Use the invited account. Open the invitation email on the phone and tap **View in TestFlight → Accept → Install**. TestFlight can replace a development copy with the same ID. Use disposable test data.
2. Open PianoPebble **from TestFlight** and confirm the build number. Check that the lesson runs without the development server.
3. Save the [Dancing Kites test image](../e2e/dancing-kites.png) to Photos from the repository if you have access. In the app, choose **Scan a lesson → Choose a photo → Scan on this device**. Check both hands and the moving beat. Test camera capture with your own music too.
4. Save a lesson under a test nickname and reopen the app. Confirm the saved progress returns. End a guest session and check that the guest work disappears. If AI is enabled, verify **Here’s my tip for this part** with the separate tutor code.

> **First milestone reached** — If the TestFlight build opens and plays on your phone, your private internal beta works. Stop here for personal testing. Continue for friends, parents or teachers outside your Apple team.

[Apple’s internal testing instructions](https://developer.apple.com/help/app-store-connect/test-a-beta-version/add-internal-testers/) · [Installing TestFlight builds](https://testflight.apple.com/)

If your own device test is enough, [return to the release checklist](README.md#4-submit-and-release). External testing is optional.

## 6. Invite parents and teachers privately

**Use an external group with email invitations only.** Keep the public link disabled. Testers need an iPhone with iOS 17.4 or later and TestFlight. They do not need a paid membership, repository access or a role in App Store Connect.

### Prepare the first TestFlight review

1. Go to **Apps → PianoPebble → TestFlight → Additional → Test Information**. Choose the language. Enter the beta description, a monitored feedback email, a privacy policy URL and the required reviewer contact details. Save.
2. Explain how to reach all features in **Review Notes**. Provide usable, separate review credentials in Apple’s private review fields when needed. For AI testing, keep the server available and the reviewer code active during review. Do not put codes in tester-facing text.
3. Beside **External Testing**, click **+**. Create **PianoPebble Families**. Open it → **Add Builds** → select the iOS version and build → **Add**. Paste the “What to Test” text from step 5. Select **Automatically notify testers** if you want invitations sent as soon as eligible.
4. Choose **Submit Review** or **Submit for Review** when prompted. The first external build needs TestFlight App Review. Later builds may offer **Start Testing**. If rejected, open **General → App Review**, address Apple’s feedback and resubmit. This review is for beta access only.

### Copy and adapt for Apple

**Beta App Description**

> PianoPebble helps you practice with your child, even if you can’t read music. Scan a beginner exercise on your iPhone. Your child can follow the highlighted notes and fingers. You get a question to ask and a tip on what to listen for. The music pauses so your child can try each part at the piano. We’re testing camera recognition, playback and guided practice with adult testers.

**Review Notes**

> Guest practice requires no account. Tap Try a sample lesson, then Play part. The sheet appears above the piano. At Your turn, tap Hear again or Next part. Select Play through for uninterrupted playback. Use the full-screen icon and rotate to landscape. Tap Ask Pebble for guidance. To scan, tap Scan a lesson and choose a picture of printed piano music.

For AI testing, add the steps **Ask Pebble → Coach me → enter the dedicated reviewer code → Coach me**. Provide that working code only to the reviewer. For local practice, explain that this build uses the built-in guide.

### Send the first private invitation

After approval, open **PianoPebble Families → + next to Testers → Email**. Enter one adult’s name and email, then confirm **Add** or **Invite**. If manual notification is enabled, go to **TestFlight → Builds → iOS** and click **Notify Testers** for this build. Share any tutor code separately with the adult.

> **Second milestone reached** — Confirm the tester installed and played a lesson. Check their installation in TestFlight. Leave the public link off for a private beta. When the release build is ready, [continue to App Store submission](README.md#4-submit-and-release).

[Apple’s test information fields](https://developer.apple.com/help/app-store-connect/test-a-beta-version/provide-test-information/) · [Email invitations and review](https://developer.apple.com/help/app-store-connect/test-a-beta-version/invite-external-testers/)

## Keep the beta running

### Message to send with the invitation

> I’ve invited you to try PianoPebble privately. Install Apple’s TestFlight app, then open the invitation email on your iPhone. Tap View in TestFlight, Accept, Install and Open. Start with Try a sample lesson, then tap Play part. When you see Your turn, let your child try it on the piano. Did you know what to listen for? Please try rotating the phone and changing speed. Use a page you own with no personal details if you test the camera. Send feedback through TestFlight and leave out any private photos or codes.

### Fix common problems

| Symptom                                   | Next action                                                                                                                                                                  |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Signing fails or the bundle ID is missing | Check the paid team, bundle ID, P12 export password and certificate expiry. Regenerate the profile with the same valid certificate. Update the affected environment secrets. |
| Reader assets are missing                 | Inspect the Actions build log for download or hash errors. Retry transient failures with a fresh run.                                                                        |
| The upload is missing                     | Check the team, bundle ID, processing status and Apple’s email. Open the iOS build and resolve **Missing Compliance**.                                                       |
| The external group or build is missing    | Create an internal group first. Check that you have the Account Holder, Admin or App Manager role. Replace an Internal Only build with a regular upload.                     |
| The invitation never arrived              | Confirm the email, group membership and assigned build. Check spam, review approval and **Notify Testers**. Resend the invitation from TestFlight if necessary.              |
| The tutor is missing or fails             | Check the testflight environment variable and service health. Verify the code, rate limit and model. A changed origin requires a new build.                                  |
| Upload fails after signing                | Check the team Key ID, Issuer ID, encoded P8, permissions, app record and Apple agreements. For duplicate builds, start a new upload run.                                    |

### Send fixes and close the test

1. Review **TestFlight → Feedback** for crashes and screenshots. Ask for the build number and reproduction steps. Testers can open TestFlight, select PianoPebble and tap **Send Beta Feedback**.
2. When the fixes are on `main`, repeat step 4 and assign the new build to your groups. Complete any requested review. Testers tap **Update**.
3. Each build lasts up to **90 days from upload**. Upload a replacement before it expires. To end early, expire the build in TestFlight, remove testers as needed and separately revoke unused tutor codes in Render.

> **Keep access separate** — An Apple invitation installs the app. A tutor code authorizes paid coaching. Only the server uses the OpenAI API key. Removing an Apple tester does not revoke that person’s tutor code.

[TestFlight overview](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/) · [iPhone development](iphone.md) · [Private tutor](private-tutor.md) · [OpenAI guidance for under-18 users](https://developers.openai.com/api/docs/guides/safety-checks/under-18-api-guidance)
