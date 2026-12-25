# Install PianoPebble on your iPhone with TestFlight

**Working with Codex?** [Use the iOS TestFlight skill](ai-driven-development.md#resume-an-iphone-release) to check existing setup and find the next step. The manual instructions below work independently.

Follow these steps on a Windows PC or Mac. GitHub runs Xcode on a hosted Mac. You’ll need an iPhone running iOS 17.4 or later. You can test privately without publishing on the App Store.

> **Already see PianoPebble · iOS 1.0 Prepare for Submission?** Your app record exists. [Continue at Step 3](#step-3--check-the-bundle-id). You can leave the store listing unfinished.

| Where you stopped                      | Pick up here                                                              |
| -------------------------------------- | ------------------------------------------------------------------------- |
| You have an Apple Developer membership | [1. Register the App ID](#step-1--register-the-app-id)                    |
| Apple accepted the identifier          | [2. Create the app record](#step-2--create-the-app-record)                |
| Apple and GitHub show the same ID      | [4. Create the certificate](#step-4--create-the-distribution-certificate) |
| You saved `distribution.p12`           | [5. Download the profile](#step-5--download-the-profile)                  |
| You saved `app.mobileprovision`        | [6. Create the upload key](#step-6--create-the-upload-key)                |
| You saved `upload.p8` and both IDs     | [7. Connect GitHub](#step-7--connect-github-to-apple)                     |
| GitHub lists six secrets               | [8. Verify and upload](#step-8--verify-and-upload)                        |
| Apple processed the build              | [9. Install on your iPhone](#step-9--install-on-your-iphone)              |
| You’ve tested it yourself              | [10. Invite other testers](#step-10--invite-other-testers)                |

## Step 1 — Register the App ID

1. Check **Membership details** in [Apple Developer](https://developer.apple.com/account/). You need active Apple Developer Program membership and two-factor authentication. [Enroll if needed](https://developer.apple.com/programs/enroll/).
2. Open [Identifiers](https://developer.apple.com/account/resources/identifiers/list) and choose your team. If `com.pianopebble.app` is already there, skip to Step 2.
3. Click **+ → App IDs → Continue → App → Continue**.
4. Fill in **Register an App ID**.

| Field         | What to enter                                                                     |
| ------------- | --------------------------------------------------------------------------------- |
| Description   | PianoPebble                                                                       |
| App ID Prefix | Leave Apple’s selection in place                                                  |
| Bundle ID     | Select **Explicit** and enter `com.pianopebble.app`                               |
| Capabilities  | Leave the defaults. The app already includes camera and photo permission prompts. |

Click **Continue**, check the spelling, then click **Register**.

**Done when** [Identifiers](https://developer.apple.com/account/resources/identifiers/list) lists PianoPebble with that exact ID. If Apple says it’s unavailable, check the team and existing identifiers before choosing another ID.

## Step 2 — Create the app record

1. Open [App Store Connect → Apps](https://appstoreconnect.apple.com/apps). If PianoPebble already appears, go to Step 3.
2. If Apple requests an agreement, have the Account Holder review it under **Business**.
3. Click **+ → New App** and fill in the form.

| Field            | What to enter                                                                               |
| ---------------- | ------------------------------------------------------------------------------------------- |
| Platforms        | iOS                                                                                         |
| Name             | PianoPebble, if available                                                                   |
| Primary Language | English (U.S.)                                                                              |
| Bundle ID        | Select PianoPebble with `com.pianopebble.app`                                               |
| SKU              | `PIANOPEBBLE-IOS-001` or another unused internal reference                                  |
| User Access      | Full Access if you’re the only user. Otherwise limit access to the people managing the app. |

Click **Create**. If the bundle ID is missing, confirm you’re using the same Apple team as in Step 1.

**Done when** PianoPebble appears under **Apps**. A placeholder icon and **iOS 1.0 Prepare for Submission** are normal here.

[Apple’s App ID instructions](https://developer.apple.com/help/account/identifiers/register-an-app-id/) · [Apple’s app record instructions](https://developer.apple.com/help/app-store-connect/create-an-app-record/add-a-new-app/)

## Step 3 — Check the bundle ID

1. Open [Apps](https://appstoreconnect.apple.com/apps) → **PianoPebble → General → App Information**.
2. Under **General Information**, find **Bundle ID**. Look for `com.pianopebble.app`. The name people see on their phone is **PianoPebble**.
3. On GitHub’s `main` branch, check [Capacitor](https://github.com/vbucaj/piano-pebble/blob/main/capacitor.config.json) for `appId` and [Xcode](https://github.com/vbucaj/piano-pebble/blob/main/ios/App/App.xcodeproj/project.pbxproj) for both `PRODUCT_BUNDLE_IDENTIFIER` entries.
4. Open [Actions → iPhone TestFlight](https://github.com/vbucaj/piano-pebble/actions/workflows/testflight.yml). Wait until Step 8 to run it. The separate **iPhone** workflow only checks a simulator build.

**Done when** all three project values match Apple. If they differ, resolve the mismatch before creating a profile. You don’t need a second app record.

## Step 4 — Create the distribution certificate

This lets GitHub sign the iPhone app. If you already have a valid Apple Distribution certificate and its private key together in a password-protected `.p12`, reuse it and go to Step 5.

### Prepare your computer

1. On Windows, open **Start → Git Bash**. If it’s missing, install [Git for Windows](https://git-scm.com/download/win). On a Mac, open **Terminal**.
2. Run these lines one at a time. The first prints the OpenSSL version. The last prints your folder path.

```sh
openssl version
umask 077
mkdir -p "$HOME/PianoPebble-signing"
cd "$HOME/PianoPebble-signing"
pwd
```

On Windows, run `explorer.exe .` to open this folder in File Explorer. Turn on **View → Show → File name extensions** so you can check downloads. Keep this folder outside the repo and cloud sync. Back it up securely.

**Returning later?** Reopen Git Bash and run `cd "$HOME/PianoPebble-signing"` and `ls`. If you already have `signing.key` and `request.csr`, keep them together and continue at the certificate download.

### A. Make a certificate request

Run this once in the signing folder.

```sh
openssl req -new -newkey rsa:2048 -keyout signing.key -out request.csr
```

Choose a strong private key passphrase and save it in your password manager. Enter your details when prompted. Leave the optional challenge password empty.

**Check** that you see `request.csr` and `signing.key`. Only the request goes to Apple.

### B. Download the certificate

1. Open [Apple Developer → Certificates](https://developer.apple.com/account/resources/certificates/list).
2. Click **+ → Apple Distribution → Continue**.
3. Click **Choose File**, select `request.csr` and click **Continue**.
4. Click **Download**. Move the file into `PianoPebble-signing` and rename it `distribution.cer`.

If you hit the certificate limit, check with the team before revoking any existing certificate.

### C. Package the certificate for GitHub

In the same Git Bash window, run this command.

```sh
openssl x509 -inform DER -in distribution.cer -out distribution.pem
```

Then copy this entire block as one command.

```sh
openssl pkcs12 -export -inkey signing.key -in distribution.pem \
  -out distribution.p12 -name "Apple Distribution" \
  -keypbe PBE-SHA1-3DES -certpbe PBE-SHA1-3DES -macalg sha1
```

| Prompt                      | What to type                                                     |
| --------------------------- | ---------------------------------------------------------------- |
| Pass phrase for signing.key | The passphrase from part A                                       |
| Export Password             | Choose a strong, nonempty password and save it as `P12_PASSWORD` |
| Verifying Export Password   | Repeat the export password                                       |

**Done when** `distribution.p12` is in the folder and you’ve saved the export password. The terminal may hide characters while you type.

## Step 5 — Download the profile

The profile ties the app ID to the certificate you just created.

1. Open [Apple Developer → Profiles](https://developer.apple.com/account/resources/profiles/list) and click **+**.
2. Under **Distribution**, select **App Store Connect** for iOS and click **Continue**.
3. Choose **PianoPebble** with `com.pianopebble.app` and click **Continue**.
4. Choose the exact **Apple Distribution** certificate from Step 4 and click **Continue**.
5. Enter **PianoPebble TestFlight**, then click **Generate → Download**.
6. Move the file to `PianoPebble-signing` and rename it `app.mobileprovision`.

**Done when** you have `app.mobileprovision` beside `distribution.p12`. If Apple asks you to pick devices, go back and check the distribution type. TestFlight doesn’t require device IDs.

## Step 6 — Create the upload key

This key lets GitHub send a signed build to Apple.

1. Open [App Store Connect → Users and Access](https://appstoreconnect.apple.com/access/users) → **Integrations → App Store Connect API**.
2. If you see **Request Access**, the Account Holder must complete that request first.
3. Under **Team Keys**, click **Generate API Key** or **+**. Team keys can reach multiple apps, so use a dedicated key with the role below.
4. Enter **PianoPebble Upload** for the name, select **Developer** for access and click **Generate**.
5. Save the **Issuer ID** from the team page and the **Key ID** from the new key’s row. The Apple Developer Team ID is a different value.
6. Click **Download API Key**. Apple provides the private key once. Save it in `PianoPebble-signing` as `upload.p8`.

**Done when** you’ve saved both IDs and the folder contains `distribution.p12`, `app.mobileprovision` and `upload.p8`. Keep the originals private.

[Apple’s profile instructions](https://developer.apple.com/help/account/provisioning-profiles/create-an-app-store-provisioning-profile/) · [Apple’s API key instructions](https://developer.apple.com/help/app-store-connect/get-started/app-store-connect-api/)

## Step 7 — Connect GitHub to Apple

### A. Create the environment

1. Open [PianoPebble → Settings → Environments](https://github.com/vbucaj/piano-pebble/settings/environments).
2. Open `testflight` if it exists. Otherwise click **New environment**, enter `testflight` and click **Configure environment**.
3. Under **Deployment branches and tags**, choose **Selected branches and tags**. Add a **Branch** rule for `main` only.
4. Find **Environment secrets**. If the option is unavailable, check your repository permissions and GitHub plan. Keep credentials out of plain variables, chat, screenshots and Git.

Limit who can change `main` and review build scripts, dependencies and workflows before each release. Add a trusted deployment reviewer if supported.

### B. Save three text values

Click **Add environment secret** for each row. Paste the name into **Name**, enter the value in **Secret**, then click **Add secret**.

| Name            | Value                        |
| --------------- | ---------------------------- |
| `P12_PASSWORD`  | Export password from Step 4C |
| `ASC_KEY_ID`    | Key ID from Step 6           |
| `ASC_ISSUER_ID` | Issuer ID from Step 6        |

### C. Save three files as secrets

Open Git Bash. Run these two lines and confirm all three files are listed before continuing.

```sh
cd "$HOME/PianoPebble-signing"
ls distribution.p12 app.mobileprovision upload.p8
```

Each command below copies one encoded file to your clipboard. **Save each secret before running the next command.** Disable clipboard history and syncing first. On a Mac, replace `clip.exe` with `pbcopy`.

**1. Certificate** — Click **Add environment secret**, name it `DISTRIBUTION_P12_BASE64` and run this command.

```sh
openssl base64 -A -in distribution.p12 | clip.exe
```

Paste into **Secret** and click **Add secret**.

**2. Profile** — Add a secret named `PROFILE_BASE64`. Run this command, paste into **Secret** and save.

```sh
openssl base64 -A -in app.mobileprovision | clip.exe
```

**3. Upload key** — Add a secret named `ASC_KEY_BASE64`. Run this command, paste into **Secret** and save.

```sh
openssl base64 -A -in upload.p8 | clip.exe
```

Clear your clipboard. Anyone with the encoded text can recover the file.

### D. Choose what works on the phone

For a first test of scanning, playback and built-in tips, leave both connection variables empty. Check inherited repository variables too.

For **Ask Pebble with AI**, [set up and verify Render](private-tutor.md) first. Under **Environment variables → Add environment variable**, enter `PIANO_IOS_TUTOR_ORIGIN` and paste the service’s HTTPS origin only. Keep the OpenAI key on Render.

For **cloud backups**, use only `PIANO_BACKEND_ORIGIN` as described in the [build settings](release.md#2-choose-what-goes-into-the-app). Changing the connection requires a new build.

**Done when** the `testflight` environment lists all six secret names and at most one connection variable.

## Step 8 — Verify and upload

### A. Test signing first

1. Check [GitHub Actions usage and budget](https://github.com/settings/billing). Hosted Mac runs can incur charges.
2. Open [Actions → iPhone TestFlight](https://github.com/vbucaj/piano-pebble/actions/workflows/testflight.yml) and click **Run workflow**.
3. Choose branch **main** and action **verify**. Click the green **Run workflow** button.
4. Open the new run. If it’s waiting for approval, ask the designated reviewer to approve it.
5. Open the **release** job. If it fails, open the first failed step and [check common problems](#fix-common-problems).

**Done when** the summary says **Signed PianoPebble**. This run checks signing and export. Your TestFlight build list will still be empty.

### Before you distribute

- Publish a privacy policy covering photos, saved data, deletion, AI, retention and contact details. The project has disclosures but lacks a dedicated policy link. Add one to the help dialog in [index.html](../index.html), confirm it opens and give Apple the URL. Review SDK manifests, permission for third-party AI and child privacy. A family code alone does not establish parental consent.
- Confirm rights to distribute the examples in [src/lessons.js](../src/lessons.js) or replace them with original material. Review reader, sample and model licenses. Start with adults and nonpersonal scores. [Apple’s guidelines](https://developer.apple.com/app-store/review/guidelines/) apply to TestFlight.
- If you changed the app after the signing check, confirm the fixes are on `main` and run **verify** again before uploading.

### B. Send the build to Apple

1. Return to [iPhone TestFlight](https://github.com/vbucaj/piano-pebble/actions/workflows/testflight.yml). Start a **new** run on **main** and change **verify** to **upload**.
2. Click **Run workflow**. Wait for **Upload IPA to App Store Connect** to succeed. Save the build number from the summary.
3. Open [Apps](https://appstoreconnect.apple.com/apps) → **PianoPebble → TestFlight → Builds → iOS**. Wait for processing. If it fails, check Apple’s email.
4. If you see **Missing Compliance**, click **Manage**. Answer the encryption questions for this build and its dependencies. Supply any documentation Apple requests.

**Done when** you can select the matching build in TestFlight. This doesn’t publish PianoPebble on the App Store. Existing groups with automatic distribution enabled may receive the build.

[Upload builds](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds/) · [Export compliance](https://developer.apple.com/help/app-store-connect/test-a-beta-version/provide-export-compliance-information-for-beta-builds/)

## Step 9 — Install on your iPhone

### On your computer

1. Open [Apps](https://appstoreconnect.apple.com/apps) → **PianoPebble → TestFlight**.
2. Click **+** beside **Internal Testing**. Name the group **PianoPebble Team**. Leave automatic distribution off and click **Create**.
3. Open the group and click **Add Builds**. Select the processed build and click **Next**.
4. Paste the suggested test instructions below into **What to Test** and click **Add**.
5. Click **Invite Testers**, select your account and click **Add**. If you’re missing, check your role and app access under **Users and Access**.

### Suggested “What to Test” text

> Try the sample in Practice together. When the music pauses, is it clear what to try at the piano? Tell us which prompt helped and where you got stuck. Try Play through and check whether the highlighted notes, fingers and sound stay together. Turn the phone sideways, pause and change speed. Scan a page you have permission to use, without names or handwriting. Try Ask Pebble. Report the iPhone model, iOS version, build number and steps if anything goes wrong. Please omit personal photos and access codes.

### On your iPhone

1. Install [TestFlight](https://apps.apple.com/app/testflight/id899247664) and use the invited Apple account. A beta can replace a development copy with the same ID, so use disposable test data.
2. Open the invitation email on your phone. Tap **View in TestFlight → Accept → Install**.
3. Open **PianoPebble** from TestFlight. Check the build number against Step 8.
4. Tap **Try a sample lesson → Play part**. Confirm you can hear the piano and follow the highlighted keys with your PC turned off.

**Done when** you can play a lesson on your phone. You can stop here for personal testing.

### Try scanning and saving

1. Save the [Dancing Kites test image](../e2e/dancing-kites.png) to Photos from the repository if you have access. In the app, choose **Scan a lesson → Choose a photo → Scan on this device**. Check both hands and the moving beat. Test camera capture with your own music too.
2. Save a lesson under a test nickname and reopen the app. Confirm the saved progress returns. End a guest session and check that the guest work disappears. If AI is enabled, verify **Here’s my tip for this part** with the separate tutor code.

[Apple’s internal testing instructions](https://developer.apple.com/help/app-store-connect/test-a-beta-version/add-internal-testers/) · [Installing TestFlight builds](https://testflight.apple.com/)

If your own device test is enough, [return to the release checklist](release.md#4-submit-and-release). External testing is optional.

## Step 10 — Invite other testers

**Use an external group with email invitations only.** Keep the public link disabled. Testers need an iPhone with iOS 17.4 or later and TestFlight. They do not need a paid membership, repository access or a role in App Store Connect.

### Prepare the first TestFlight review

1. Go to **Apps → PianoPebble → TestFlight → Additional → Test Information**. Choose the language. Enter the beta description, a monitored feedback email, a privacy policy URL and the required reviewer contact details. Save.
2. Explain how to reach all features in **Review Notes**. Provide usable, separate review credentials in Apple’s private review fields when needed. For AI testing, keep the server available and the reviewer code active during review. Do not put codes in tester-facing text.
3. Beside **External Testing**, click **+**. Create **PianoPebble Families**. Open it → **Add Builds** → select the iOS version and build → **Add**. Paste the “What to Test” text from Step 9. Select **Automatically notify testers** if you want invitations sent as soon as eligible.
4. Choose **Submit Review** or **Submit for Review** when prompted. The first external build needs TestFlight App Review. Later builds may offer **Start Testing**. If rejected, open **General → App Review**, address Apple’s feedback and resubmit. This review is for beta access only.

### Copy and adapt for Apple

**Beta App Description**

> PianoPebble helps you practice with your child, even if you can’t read music. Scan a beginner exercise on your iPhone. Your child can follow the highlighted notes and fingers. You get a question to ask and a tip on what to listen for. The music pauses so your child can try each part at the piano. We’re testing camera recognition, playback and guided practice with adult testers.

**Review Notes**

> Guest practice requires no account. Tap Try a sample lesson, then Play part. The sheet appears above the piano. At Your turn, tap Hear again or Next part. Select Play through for uninterrupted playback. Use the full-screen icon and rotate to landscape. Tap Ask Pebble for guidance. To scan, tap Scan a lesson and choose a picture of printed piano music.

For AI testing, add the steps **Ask Pebble → Coach me → enter the dedicated reviewer code → Coach me**. Provide that working code only to the reviewer. For local practice, explain that this build uses the built-in guide.

### Send the first private invitation

After approval, open **PianoPebble Families → + next to Testers → Email**. Enter one adult’s name and email, then confirm **Add** or **Invite**. If manual notification is enabled, go to **TestFlight → Builds → iOS** and click **Notify Testers** for this build. Share any tutor code separately with the adult.

> **Second milestone reached** — Confirm the tester installed and played a lesson. Check their installation in TestFlight. Leave the public link off for a private beta. When the release build is ready, [continue to App Store submission](release.md#4-submit-and-release).

[Apple’s test information fields](https://developer.apple.com/help/app-store-connect/test-a-beta-version/provide-test-information/) · [Email invitations and review](https://developer.apple.com/help/app-store-connect/test-a-beta-version/invite-external-testers/)

## Keep the beta running

### Message to send with the invitation

> I’ve invited you to try PianoPebble privately. Install Apple’s TestFlight app, then open the invitation email on your iPhone. Tap View in TestFlight, Accept, Install and Open. Start with Try a sample lesson, then tap Play part. When you see Your turn, let your child try it on the piano. Did you know what to listen for? Please try rotating the phone and changing speed. Use a page you own with no personal details if you test the camera. Send feedback through TestFlight and leave out any private photos or codes.

### Fix common problems

**Queued or failed before the first step?** Check the run’s annotations and [diagnose the Mac runner queue](ai-driven-development.md#when-a-build-is-queued). A runner capacity error occurs before signing starts.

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
2. When the fixes are on `main`, repeat Step 8 and assign the new build to your groups. Complete any requested review. Testers tap **Update**.
3. Each build lasts up to **90 days from upload**. Upload a replacement before it expires. To end early, expire the build in TestFlight, remove testers as needed and separately revoke unused tutor codes in Render.

> **Keep access separate** — An Apple invitation installs the app. A tutor code authorizes paid coaching. Only the server uses the OpenAI API key. Removing an Apple tester does not revoke that person’s tutor code.

[TestFlight overview](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/) · [iPhone development](iphone.md) · [Private tutor](private-tutor.md) · [OpenAI guidance for under-18 users](https://developers.openai.com/api/docs/guides/safety-checks/under-18-api-guidance)
