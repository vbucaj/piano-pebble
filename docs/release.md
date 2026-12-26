# Release PianoPebble on iPhone

[Start here](README.md) / TestFlight and the App Store

**Using Codex?** [Resume an iPhone release](ai-driven-development.md#resume-an-iphone-release) with `$ios-testflight`. Start with a read-only check of the release branch, signing setup and latest run.

**[Follow the full TestFlight walkthrough](testflight.md)** for each click, field and command. If Apps shows **Prepare for Submission**, [start at Step 3](testflight.md#step-3--check-the-bundle-id).

**For the AI beta**, [get your Render address](private-tutor.md) for step 2 and keep the family invitation for testing on your phone. You can prepare Apple signing while you set up the service.

```mermaid
flowchart LR
    verify["GitHub<br/>Verify signing"] --> review{"You<br/>Approve upload?"}
    review -->|"Yes"| upload["GitHub<br/>Build and upload"]
    review -->|"No"| pause["Stop after verification"]
    upload --> beta["Apple<br/>Process build"]
    beta --> phone["You<br/>Test on iPhone"]
    classDef human fill:#fff0cc,stroke:#966000,color:#452b00
    classDef runner fill:#deefff,stroke:#276699,color:#103653
    class review,phone human
    class verify,upload runner
```

The approval in this diagram is your decision to start a separate `upload` run, either yourself or through Codex. The [iPhone TestFlight workflow](../.github/workflows/testflight.yml) runs on a Mac provided by GitHub. Choose `verify` to stop after signing and export. Choosing `upload` sends the build to Apple automatically if signing succeeds. The separate **iPhone** pull request check tests an unsigned simulator build.

## 1. Set up Apple and GitHub

**Check your Apple account.** Open [Apple Developer](https://developer.apple.com/account/) and check that your team has active Apple Developer Program membership. Then open [App Store Connect → Apps](https://appstoreconnect.apple.com/apps) and look for PianoPebble. If it exists, check its bundle ID before creating anything.

Do this once per app and team. Reuse valid credentials. Keep this page open and use the linked signing instructions for the exact commands.

- [ ] **Register the app.** [Enroll if needed](https://developer.apple.com/programs/enroll/), check pending agreements in App Store Connect, and [register the explicit App ID and app record](testflight.md#step-1--register-the-app-id). The project uses `com.pianopebble.app`, version `1.0`, and targets iPhones running iOS 17.4 or later. If you need a different ID, update [Capacitor](../capacitor.config.json) and both [Xcode configurations](../ios/App/App.xcodeproj/project.pbxproj) before signing.
- [ ] **Prepare signing.** On Windows, use [Git Bash to create a private folder](testflight.md#prepare-your-computer). Follow [the signing commands](testflight.md#step-4--create-the-distribution-certificate) to create a password-protected Apple Distribution certificate with its private key (`.p12`), a matching App Store Connect profile and an upload key (`.p8`). Save the Key ID and Issuer ID. Keep the files outside Git.
- [ ] **Configure GitHub.** In [Settings → Environments](https://github.com/vbucaj/piano-pebble/settings/environments), create or open `testflight`. Restrict deployments to the `main` branch. Follow [the six-secret checklist](testflight.md#step-7--connect-github-to-apple) through the encoding instructions, then return here. [GitHub environment settings](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments)

**Checkpoint.** The app record matches the project. The environment lists `DISTRIBUTION_P12_BASE64`, `P12_PASSWORD`, `PROFILE_BASE64`, `ASC_KEY_ID`, `ASC_ISSUER_ID` and `ASC_KEY_BASE64`. Check the names without exposing their values.

## 2. Choose what goes into the app

Choose **one** connection in GitHub under **Settings → Environments → testflight → Environment variables**. Check inherited repository variables too. Use the public HTTPS address alone, such as `https://your-service.onrender.com`. Keep the OpenAI key and family invitations out of the build.

| Build                                      | GitHub variable                                        | Before you build                                                                                                  |
| ------------------------------------------ | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| **AI beta now** · Save on the phone        | Set only `PIANO_IOS_TUTOR_ORIGIN`                      | [Verify the service](private-tutor.md#check-the-service). The workflow also checks access without calling OpenAI. |
| **Add backups later** · With or without AI | Replace the tutor variable with `PIANO_BACKEND_ORIGIN` | [Connect PostgreSQL](portable-api.md#connect-a-hosted-database) and check `/healthz` manually.                    |
| Offline practice · Built-in help only      | Leave both unset                                       | Skip Render. Scanning still runs on the phone.                                                                    |

The workflow rejects both variables together. Changing the service address requires a new app build. Adding backup controls also requires a new build, even at the same address. The iPhone build excludes server photo uploads and the [web payment pilot](family-plans.md).

## 3. Test on an iPhone

Check that the changes you want are on [GitHub main](https://github.com/vbucaj/piano-pebble/tree/main). A PC preview can update independently of a TestFlight installation.

1. **Verify signing.** Open [Actions → iPhone TestFlight](https://github.com/vbucaj/piano-pebble/actions/workflows/testflight.yml). Choose **Run workflow → main → verify**. Look for **Signed PianoPebble** in the run summary. This exports the app without uploading it. Check the runner’s Xcode version against [Apple’s current submission requirements](https://developer.apple.com/app-store/submitting/).
2. **Resolve release blockers.** Publish a privacy policy and make it accessible in the app’s [Help dialog](../index.html). This checkout lacks that link. Check the URL now and test the in-app link during the internal beta. Verify rights to distribute the [sample lessons](../src/lessons.js), [sounds and reader assets](../README.md#credits). Check the [privacy manifest](../ios/App/App/PrivacyInfo.xcprivacy), third-party SDKs and camera permissions against the chosen features. See [Apple’s review guidelines](https://developer.apple.com/app-store/review/guidelines/), especially sections 1.3 and 5.1. Recheck signing after changing the build.
3. **Upload.** Start a fresh run on **main** with **upload**. It rebuilds and sends the app to Apple. Record the commit, version and build number. In **App Store Connect → Apps → PianoPebble → TestFlight**, wait for processing and resolve any export compliance questions.
4. **Install privately.** [Create an internal group and invite your own eligible account](testflight.md#step-9--install-on-your-iphone). Install through [TestFlight](https://apps.apple.com/app/testflight/id899247664). Confirm the build number. Test a sample, camera permissions, [a scan](../e2e/dancing-kites.png) in airplane mode, both playback modes, saving and reopening, and ending a guest session. See [device checks](iphone.md#verify-before-distribution).
5. **If AI is enabled**, go online and choose **Ask Pebble → Practice tips → Coach me** (skip **Practice tips** when chat is off). Enter a family invitation, tap **Coach me** again and look for **Here’s my tip for this part**. Try **Show me slowly**. Verify the built-in guide still works offline. If only the local guide appears, check the installed build, its origin and the service health. If verification passes but AI fails, check model access, API billing and the invitation limit.
6. **If chat is enabled**, open **Ask a question**. As an adult using the sample score, enter the family code if prompted, confirm sharing and ask about the current notes. Check a follow-up and **See the music**. If pictures are enabled, open **Picture it** and confirm one billable image only if desired. Close the tutor and check that the conversation clears. Return to airplane mode and verify the diagrams still work in the built-in guide.
7. **If backups are enabled**, [back up and restore a test learner](portable-api.md#practice-on-two-phones). Confirm the restored lesson opens before relying on cloud storage.
8. **Optional external beta.** [Invite adult testers](testflight.md#step-10--invite-other-testers) after the internal test. Apple reviews the first external build. [TestFlight](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/) approval only covers beta distribution.

**Checkpoint.** You have tested the exact build you intend to submit. If you removed the private AI service, changed an origin or fixed code, upload and retest the replacement. For build failures see [common fixes](testflight.md#fix-common-problems).

## 4. Submit and release

The current AI service is an invitation-only pilot. Before a public release, [review access, consent, privacy and spending controls](private-tutor.md#before-involving-children). Keep the public build offline until those safeguards are ready. A basic website can host the privacy policy and support page separately from the mobile service.

Use [App Store Connect → Apps](https://appstoreconnect.apple.com/apps) with an Account Holder, Admin or App Manager. Open PianoPebble’s iOS version under **Distribution**.

- [ ] Complete app information, category, [age rating](https://developer.apple.com/help/app-store-connect/manage-app-information/set-an-app-age-rating/), content rights, [price](https://developer.apple.com/help/app-store-connect/manage-app-pricing/set-a-price/) and availability. Decide deliberately whether the Kids Category applies. For a free first release, select the free price.
- [ ] Enter the [version details](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information/), including description, keywords, working support URL with contact details and screenshots of the actual iPhone release. Complete [App Privacy](https://developer.apple.com/help/app-store-connect/manage-app-information/manage-app-privacy/) for the shipped configuration and its providers. Supply the public policy URL. Check the in-app link again.
- [ ] Under **Build → +**, [select the tested build](https://developer.apple.com/help/app-store-connect/manage-builds/choose-a-build-to-submit/) and save. Resolve outstanding compliance prompts. Give App Review a monitored contact and steps to try the sample, camera and any connected features. Provide working reviewer access in Apple’s private fields if required. Keep those services available.
- [ ] **Check encryption before App Review.** Confirm the TestFlight answer still fits the selected build. If the app or a bundled library added its own encryption, or the exemption status changed, [review Apple’s requirements](https://developer.apple.com/help/app-store-connect/reference/app-information/export-compliance-documentation-for-encryption/) and update the declaration as needed. If nothing relevant changed and Apple shows no outstanding questions, continue.
- [ ] For control over launch day, choose **Manually release this version**. Click **Add for Review**, open the draft and click **Submit for Review**. [Apple’s submission steps](https://developer.apple.com/help/app-store-connect/manage-submissions-to-app-review/submit-an-app/) distinguish preparing a draft from submitting it.
- [ ] If Apple requests changes, address the feedback in App Store Connect. Repeat step 3 for binary changes. After approval, wait for **Pending Developer Release**, then select [Release This Version](https://developer.apple.com/help/app-store-connect/manage-your-apps-availability/select-an-app-store-version-release-option/) when ready. Confirm the listing in a selected country and install the public app on a phone.

**For the next update**, increment both `MARKETING_VERSION` entries in Xcode to match the new App Store version. The workflow generates the build number. Repeat steps 2–4.

## What changes after a merge?

| Change on GitHub `main`                   | How it reaches a tester                                                                                   |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| App screens, scanner or practice features | Build and upload again, then install the new TestFlight build.                                            |
| Server behavior, such as a tutor prompt   | Deploy the new commit on Render. The included [Blueprint](../render.yaml) disables automatic deployments. |
| Both app and server                       | Deploy a compatible backend first, then upload and test the matching app.                                 |
| Documentation only                        | Read it on GitHub. No release is needed.                                                                  |

[Manage an existing beta](testflight.md#keep-the-beta-running) · [Develop locally on a Mac](iphone.md#optional-local-mac-development) · [Start here](README.md)
