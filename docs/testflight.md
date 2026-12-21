# PianoPebble private iPhone beta

## Start here on Windows or Mac

**You can manage the beta from Windows without owning a Mac.** For this guide, use a rented Mac desktop to run Xcode, sign the app and upload it to Apple. If you already have a compatible Mac, go straight to step 1. Both routes end with an invitation on your iPhone.

| Task                                                       | Windows owner         | Mac owner                    |
| ---------------------------------------------------------- | --------------------- | ---------------------------- |
| Enroll with Apple, set up Render if needed, manage testers | Windows browser       | Mac browser                  |
| Build, sign and upload                                     | Remote Mac desktop    | Local Mac desktop            |
| Test the camera and audio                                  | iPhone via TestFlight | iPhone via USB or TestFlight |

### Windows route

1. **Start in your Windows browser.** Complete the Apple account instructions in step 1 first. Check that you can sign in to [App Store Connect](https://appstoreconnect.apple.com/) and open the [GitHub repository](https://github.com/vbucaj/piano-pebble). Wait for membership activation before paying for Mac time.
2. **Choose a remote Mac.** For example, review [MacinCloud](https://www.macincloud.com/) or [MacStadium](https://www.macstadium.com/). Confirm pricing, minimum rental, private persistent access, a Windows-compatible graphical desktop, Xcode 26 or newer with iOS support, permission to install Node.js and access to Apple signing and Keychain. Choose a trusted host. A shell-only plan will not support these Xcode steps.
3. **Connect from Windows.** Follow the host’s setup email. If supplied with an RDP connection file, open it in Windows Remote Desktop Connection. Otherwise use the provider’s specified client and any required VPN. Verify the host and sign in with the rental credentials. You should see the macOS desktop.
4. **Work inside that window.** Press Command + Space on the Mac or use Finder → Applications → Utilities → Terminal. Continue with the Xcode instructions in step 1. Clone the repository there even if you have it on Windows. Run all shell blocks in this guide in macOS Terminal. No Windows development tools or USB connection are required.
5. **After upload**, return to your Windows browser for TestFlight. If you used a rental, retain the release commit, bundle ID and uploaded build number. Before returning the Mac, remove your accounts, credentials and signing keys from that machine, sign out and follow the provider’s data-erasure process. Keep needed signing material secure. Check billing separately.

> **Where to test** — A remote Mac usually cannot see an iPhone plugged into Windows. Use the simulator if available, then install through internal TestFlight in step 5. For optional local Windows development, see [Windows PowerShell setup](iphone.md#windows-pc).

## 1. Apple account and build setup

**Your first milestone is installing PianoPebble from an email on your own iPhone.** Stop after step 5 for your own private test. Continue to step 6 to invite parents or teachers. Both paths use TestFlight. Neither publishes a public App Store listing.

The [iPhone workflow](https://github.com/vbucaj/piano-pebble/actions/runs/50709395646) passed an unsigned simulator build and automated tests. You still need your Apple team to sign and upload a build. The existing repository includes the iPhone project.

### Set up Apple in either browser

1. Sign in to your [Apple Developer account](https://developer.apple.com/account/) with two-factor authentication. If your team already has an active Apple Developer Program membership, use it. Otherwise [enroll](https://developer.apple.com/programs/enroll/). Apple lists US$99 per year, with regional pricing. Individuals publish under their legal name. Organizations usually need a D‑U‑N‑S number and someone authorized to enroll.
2. Once active, open [App Store Connect](https://appstoreconnect.apple.com/). Have the Account Holder accept pending agreements under **Business**. This guide assumes you are the Account Holder or an Admin. A free Personal Team can run locally but cannot distribute through TestFlight.

### On your local or remote Mac

Install or verify the latest stable [Xcode](https://apps.apple.com/app/xcode/id497799835) compatible with your Mac and [Apple’s upload requirements](https://developer.apple.com/support/upcoming-requirements/). Use Xcode 26 or later with the iOS 26 SDK or later. Open it, install iOS components and add your Apple Account under **Xcode → Settings → Accounts**. PianoPebble itself supports iPhones running iOS 17.4 or later.

### Prepare the project

Install [Node.js 22.12 or later](https://nodejs.org/en/download) with npm. Open **Terminal** on the Mac. Select the current Xcode in **Settings → Locations → Command Line Tools** if the first command below fails. Confirm Git, Python 3 and tar are available.

```sh
xcodebuild -version
node -v
git --version
python3 --version
tar --version
```

For a fresh checkout, run these commands. If you already have the project, open its folder in Terminal, check out your intended release revision and start at the third command.

```sh
git clone https://github.com/vbucaj/piano-pebble.git
cd piano-pebble
ONNXRUNTIME_NODE_INSTALL=skip npm ci
npm run models
npm run check
```

> **Checkpoint** — Formatting, tests and build pass. Keep this Terminal open in the repository root. The model download needs internet access. Sign in to GitHub if prompted.

## 2. Choose what the beta includes

**Choose one path.** For the quickest first test, use A. To test the private OpenAI tutor with invited adults from the first build, use B. Both keep scanning on the phone. Neither requires a separate website deployment, custom domain or PostgreSQL database.

### A. Local practice and built-in tutoring

```sh
unset PIANO_BACKEND_ORIGIN PIANO_IOS_API_ORIGIN PIANO_IOS_TUTOR_ORIGIN
npm run ios:open
```

Go to step 3. You can add the online tutor later by following B and uploading a new build.

### B. Private OpenAI tutoring on Render

1. Create an [OpenAI project](https://platform.openai.com/) with billing, spend alerts and a server key. Check access to the Responses API, strict structured outputs and moderation. Never put the key in Xcode, GitHub, invitations or reviewer notes.
2. In your Windows or Mac browser, open [Render](https://dashboard.render.com/) and choose **New → Blueprint**. Connect `vbucaj/piano-pebble`, choose your release branch and review [render.yaml](../render.yaml) and pricing. Supply `OPENAI_API_KEY` in the secret prompt and deploy. In **Environment**, check `OPENAI_MODEL`. The template names `gpt-6-luna`. Verify access or replace it with a compatible model your project can use. Save changes and redeploy.
3. Copy the service’s HTTPS address. Store the generated `PIANO_TUTOR_CODES` value privately. It is your first tutor code. For each extra family and the reviewer, run `openssl rand -hex 24` separately. In Render, keep all active codes in one comma-separated list and redeploy. Give each adult only their own code. Leave `DATABASE_URL` unset for this guide.
4. In the local or remote Mac Terminal, replace the example below with your Render address. Use only the HTTPS origin. Keep the same Terminal session through the build.

```sh
unset PIANO_IOS_API_ORIGIN PIANO_BACKEND_ORIGIN
export PIANO_IOS_TUTOR_ORIGIN=https://your-service.onrender.com
npm run tutor:verify
```

5. This first check verifies the service and access controls. For an actual AI check, add `PIANO_TEST_CODE=your-own-tutor-code` to the private, Git-ignored `.env` in the repository root. Substitute your tutor code. Run the first command below. If it succeeds, remove the test code line and run the second command. The live check uses a synthetic score and can incur a charge.

```sh
npm run tutor:verify -- --live
npm run ios:open
```

> **Checkpoint** — Xcode opens the App project. For B, also confirm the live check returned a valid plan. If it fails, check the code, billing and model access in the [tutor guide](private-tutor.md). A Render instance that sleeps may need time to wake up.

## 3. Sign the app and check the build

**Keep the same app identity throughout.** The project proposes `com.vbucaj.pianopebble`. You must confirm that your team can use it. The name displayed under the icon is PianoPebble.

### Configure Xcode on your local or remote Mac

1. Let Xcode finish resolving Swift packages. Select the blue **App** project in the left navigator, then **TARGETS → App → Signing & Capabilities**. Enable **Automatically manage signing**, select your paid team and check both Debug and Release.
2. Confirm the bundle identifier. If another team owns it, choose a unique reverse-domain identifier you control. Update both build configurations and `appId` in [capacitor.config.json](../capacitor.config.json). Run `npm run ios:sync` from the configured Terminal after changing it.
3. In [Certificates, Identifiers & Profiles](https://developer.apple.com/account/resources/identifiers/list), check for the exact ID. If automatic signing has not registered it, use **Identifiers → + → App IDs → App → Continue**. Enter a description, choose **Explicit**, enter the same ID, then **Continue → Register**. [Apple’s registration steps](https://developer.apple.com/help/account/identifiers/register-an-app-id/) cover permissions and capabilities.
4. In **General → Identity**, check **Version** and **Build**. The project starts at `1.0` and `1`. If already uploaded, choose a higher unused build number. In the toolbar choose scheme **App**.

### Test with the hardware available

**Windows with a remote Mac** — In Xcode, select an iPhone simulator and press **Run** if supported. Drag `e2e/dancing-kites.png` into the simulator to try Photos. If Xcode reports no registered devices for a development profile, select the generic iOS destination in step 4 and archive for distribution. TestFlight requires no device registration. Test the camera and sound on your iPhone after step 5, before inviting families.

**Local Mac** — Connect and unlock the phone, trust the Mac and enable **Settings → Privacy & Security → Developer Mode** if prompted. Select the phone in Xcode and press **Run**. TestFlight installs skip Developer Mode.

Tap **Try a sample lesson → Sheet → Play**. Rotate in full screen, pause, seek and change speed. Use **Add a photo** to scan music you own. Check camera denial and the Photos picker. For B, try **Ask Pebble → Get AI tips** with your own code and verify that the device can still practice offline.

### Resolve before distributing a build

- The app has a privacy manifest and explanatory text but lacks a dedicated privacy-policy link. Publish a policy on a stable public page covering photos, saved data, deletion, AI, retention and contact details. Add a visible **Privacy Policy** link in the help dialog in [index.html](../index.html), confirm it opens on the phone and give Apple the same URL. Review SDK manifests, permission for third-party AI and child privacy for your build.
- Confirm distribution rights for examples in [src/lessons.js](../src/lessons.js) or replace them with original material. Review reader, model and audio license obligations. Use adult testers and nonpersonal scores first. A tutor code alone cannot establish parental consent.

> **Checkpoint** — Check the selected team and resolve any distribution signing errors during upload. Apply any needed fixes, rerun `npm run check` and `npm run ios:sync` with the chosen environment, then retest. [Apple’s guidelines](https://developer.apple.com/app-store/review/guidelines/) also apply to TestFlight.

## 4. Create the Apple record and upload

**Create the record once.** If the app already exists under your team, open that record and verify its bundle ID. Creating a record reserves a place for the build in App Store Connect. It does not publish the app.

### Fill out the New App form

In either browser, open [App Store Connect](https://appstoreconnect.apple.com/) → **Apps → + → New App**. Use the following values, then click **Create**.

| Field            | What to enter                                                                                                         |
| ---------------- | --------------------------------------------------------------------------------------------------------------------- |
| Platform         | iOS                                                                                                                   |
| Name             | PianoPebble, if available                                                                                             |
| Primary language | English (U.S.) if that is your primary language                                                                       |
| Bundle ID        | Select the exact registered ID from step 3                                                                            |
| SKU              | A unique internal reference, for example `PIANOPEBBLE-IOS-001`                                                        |
| User Access      | Limit access to the team members who need it. This controls App Store Connect access, separate from beta invitations. |

If the ID is missing, check the selected Apple team and identifier registration. **Prepare for Submission** is normal. You can leave the public product page unfinished for this beta.

### Upload from Xcode on the local or remote Mac

1. Confirm the **App** scheme. Choose **Any iOS Device (arm64)** or the equivalent generic iOS device destination. If **Archive** is gray, switch away from a simulator.
2. Choose **Product → Archive**. When it completes, open **Window → Organizer → Archives**. Locate the new PianoPebble archive and verify the version and build number.
3. Select **Validate App** if available. Fix validation errors. Choose **Distribute App → App Store Connect** and follow the upload prompts. Use automatic signing and check the final team, ID and build number. Click **Upload**. Labels can vary by Xcode version.
4. **Avoid TestFlight Internal Only** if you want to invite families later. Apple restricts those uploads to internal groups. If you already chose it, upload a new build through App Store Connect.
5. Wait for processing. In **Apps → PianoPebble → TestFlight → Builds → iOS**, open the uploaded build. If it shows **Missing Compliance**, click **Manage**. Answer Apple’s encryption questions for this exact build and its dependencies. Supply documentation if requested. If processing fails, check Apple’s email and the build details.

> **Checkpoint** — Your processed build is available to add to a TestFlight group. Stay in the **TestFlight** tab. The public App Store submission controls are outside this workflow.

[Create an app record](https://developer.apple.com/help/app-store-connect/create-an-app-record/add-a-new-app/) · [Upload builds](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds/) · [Export compliance](https://developer.apple.com/help/app-store-connect/test-a-beta-version/provide-export-compliance-information-for-beta-builds/)

## 5. Install your own private beta

**Continue in a Windows or Mac browser.** Apple requires an internal group before you can create an external one. Internal testers are eligible App Store Connect users who already have access to this app. You can start with yourself.

### Create the internal group

1. In **App Store Connect → Apps → PianoPebble → TestFlight**, click **+** beside **Internal Testing**. Name it **PianoPebble Team** and click **Create**. Leave automatic distribution off to choose each build manually.
2. Open the group → **Add Builds**. Select the processed iOS build, click **Next**, enter the test instructions below and click **Add**. If automatic distribution is on, check whether the build is already there.
3. Choose **Invite Testers**, select your own eligible account and click **Add**. If missing, check your role and app access under **Users and Access**. Wait for the invitation at that email address.

### Suggested “What to Test” text

> Try a sample and check whether the highlighted notes, fingers and sound stay together. Turn the phone sideways, pause and change speed. Scan a page you have permission to use, without names or handwriting. Try Ask Pebble. Report the iPhone model, iOS version, build number and steps if anything goes wrong. Please omit personal photos and access codes.

### Install on your phone

1. Install [Apple’s free TestFlight app](https://apps.apple.com/app/testflight/id899247664) on your iPhone. Use the invited account. Open the invitation email on the phone and tap **View in TestFlight → Accept → Install**. TestFlight can replace a development copy with the same ID. Use disposable test data.
2. Open PianoPebble **from TestFlight** and confirm the build number. Unplug any USB cable. Check that the lesson runs without the development server.
3. Save the [Dancing Kites test image](../e2e/dancing-kites.png) to Photos from the repository if you have access. In the app, choose **Add a photo → Choose a photo → Scan on this device**. Check both hands and the moving beat. Test camera capture with your own music too.
4. Save a lesson under a test nickname and reopen the app. Confirm the saved progress returns. End a guest session and check that the guest work disappears. For B, verify **AI tips by OpenAI** with the separate tutor code.

> **First milestone reached** — If the TestFlight build opens and plays on your phone, your private internal beta works. Stop here for personal testing. Continue for friends, parents or teachers outside your Apple team.

[Apple’s internal testing instructions](https://developer.apple.com/help/app-store-connect/test-a-beta-version/add-internal-testers/) · [Installing TestFlight builds](https://testflight.apple.com/)

## 6. Invite parents and teachers privately

**Use an external group with email invitations only.** Keep the public link disabled. Testers need an iPhone with iOS 17.4 or later and TestFlight. They do not need a paid membership, repository access or a role in App Store Connect.

### Prepare the first TestFlight review

1. Go to **Apps → PianoPebble → TestFlight → Additional → Test Information**. Choose the language. Enter the beta description, a monitored feedback email, a privacy policy URL and the required reviewer contact details. Save.
2. Explain how to reach all features in **Review Notes**. Provide usable, separate review credentials in Apple’s private review fields when needed. For B, keep the server available and the reviewer code active during review. Do not put codes in tester-facing text.
3. Beside **External Testing**, click **+**. Create **PianoPebble Families**. Open it → **Add Builds** → select the iOS version and build → **Add**. Paste the “What to Test” text from step 5. Select **Automatically notify testers** if you want invitations sent as soon as eligible.
4. Choose **Submit Review** or **Submit for Review** when prompted. The first external build needs TestFlight App Review. Later builds may offer **Start Testing**. If rejected, open **General → App Review**, address Apple’s feedback and resubmit. This review is for beta access only.

### Copy and adapt for Apple

**Beta App Description**

> PianoPebble turns printed beginner piano music into a practice lesson. Scan a page on iPhone, hear the notes, follow the highlighted sheet and watch the suggested fingering. We’re testing camera recognition, playback and guided practice with adult testers.

**Review Notes**

> Guest practice requires no account. Tap Try a sample lesson, then Sheet and Play. Use the full-screen icon and rotate to landscape. Tap Ask Pebble for guidance. To scan, tap Add a photo and choose a picture of printed piano music.

For B, add the steps **Ask Pebble → Get AI tips → enter the dedicated reviewer code → Get AI tips**. Provide that working code only to the reviewer. For A, explain that this build uses the built-in guide.

### Send the first private invitation

After approval, open **PianoPebble Families → + next to Testers → Email**. Enter one adult’s name and email, then confirm **Add** or **Invite**. If manual notification is enabled, go to **TestFlight → Builds → iOS** and click **Notify Testers** for this build. Share any tutor code separately with the adult.

> **Second milestone reached** — Confirm the tester installed and played a lesson. Check their installation in TestFlight. Leave the public link off and stop before public App Store submission.

[Apple’s test information fields](https://developer.apple.com/help/app-store-connect/test-a-beta-version/provide-test-information/) · [Email invitations and review](https://developer.apple.com/help/app-store-connect/test-a-beta-version/invite-external-testers/)

## Keep the beta running

### Message to send with the invitation

> I’ve invited you to try PianoPebble privately. Install Apple’s TestFlight app, then open the invitation email on your iPhone. Tap View in TestFlight, Accept, Install and Open. Start with Try a sample lesson, then tap Sheet and Play. Please try rotating the phone and changing speed. Use a page you own with no personal details if you test the camera. Send feedback through TestFlight and leave out any private photos or codes.

### Fix common problems

| Symptom                                   | Next action                                                                                                                                                                                                       |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Signing fails or the bundle ID is missing | Select the paid team in Xcode and App Store Connect. Confirm the identifier matches exactly and the Account Holder has accepted agreements.                                                                       |
| Reader assets are missing                 | Run `npm run models` in the project root, then `npm run ios:sync` with the settings from step 2. Build again.                                                                                                     |
| The upload is missing                     | Check the team, bundle ID, processing status and Apple’s email. Open the iOS build and resolve **Missing Compliance**.                                                                                            |
| The external group or build is missing    | Create an internal group first. Check that you have the Account Holder, Admin or App Manager role. Replace an Internal Only build with a regular upload.                                                          |
| The invitation never arrived              | Confirm the email, group membership and assigned build. Check spam, review approval and **Notify Testers**. Resend the invitation from TestFlight if necessary.                                                   |
| The tutor is missing or fails             | A has no online AI button. For B, check the service is awake, retry the live check and confirm the origin was exported before sync. Verify the code, rate limit and model. A changed origin requires a new build. |

### Send fixes and close the test

1. Review **TestFlight → Feedback** for crashes and screenshots. Ask for the build number and reproduction steps. Testers can open TestFlight, select PianoPebble and tap **Send Beta Feedback**.
2. After edits on Windows, push the changes and check out the same commit on the remote Mac. Repeat the build with the chosen environment on macOS. Increment **Build** in Xcode, for example from `1.0 (1)` to `1.0 (2)`. Archive, upload and assign the new build to the groups. Complete any requested review. Testers tap **Update**.
3. Each build lasts up to **90 days from upload**. Upload a replacement before it expires. To end early, expire the build in TestFlight, remove testers as needed and separately revoke unused tutor codes in Render.

> **Keep access separate** — An Apple invitation installs the app. A tutor code authorizes paid coaching. Only the server uses the OpenAI API key. Removing an Apple tester does not revoke that person’s tutor code.

[TestFlight overview](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/) · [iPhone development](iphone.md) · [Private tutor](private-tutor.md) · [OpenAI guidance for under-18 users](https://developers.openai.com/api/docs/guides/safety-checks/under-18-api-guidance)
