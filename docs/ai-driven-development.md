# AI-driven development

[Start here](README.md) / Development

Use Codex to take a change from a clean branch to a tested build. Paste the example prompts into a Codex chat opened in the project. The release examples use an optional skill called `$ios-testflight`.

## From an idea to review

Start with a behavior someone can check. For example, a learner should be able to switch piano styles without moving a note or changing playback.

1. **Plan.** Ask Codex to read [the project agreements](../AGENTS.md), inspect the current behavior and describe how it will test the change. Mention what must stay the same.
2. **Implement.** Start independent work on `feature/<short-description>` from the latest `origin/main`. Keep unrelated work on its own branch. Ask for a focused test that would catch the original problem.
3. **Check.** Run `npm run check` for formatting, tests and the web build. Choose a [browser test](../README.md#development) for the affected interaction. Record anything that still needs a physical phone.
4. **Review.** Read the diff and test results. When ready, ask Codex to push the same branch name to `origin` and set its upstream. Merge separately. The release workflow builds from `main`, so check that the reviewed change is there before releasing.

Example review prompt

> Compare this branch with origin/main. Check that the standard piano remains the default and that note positions, finger guidance and playback still work. Run the relevant tests. Report regressions and untested behavior without editing or publishing anything.

## Resume an iPhone release

Start here even if you have already completed part of the [manual walkthrough](testflight.md).

> $ios-testflight Check PianoPebble release readiness on main, read-only. Report the commit, matching Apple setup, missing GitHub secret names, latest run and next action. Do not create credentials, change settings or start a build.

The skill lives in the user's Codex skills folder. Cloning PianoPebble alone does not install it. On Windows, open `%USERPROFILE%\.codex\skills\ios-testflight\SKILL.md` in File Explorer. If you configured `CODEX_HOME`, look under its `skills` directory instead. The GitHub helper uses Python 3.10+ and an authenticated GitHub CLI. The Windows signing helper uses PowerShell 7.5+.

**Without the skill**, open [iPhone TestFlight runs](https://github.com/vbucaj/piano-pebble/actions/workflows/testflight.yml) and use the [resume table](testflight.md) to pick up at the first missing step. You can also ask Codex to follow that guide in read-only mode.

### What can be automated?

| Stage                                                                | Codex can help with                                                                                                       | You control                                                                                        |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| [Apple account and app](testflight.md#step-1--register-the-app-id)   | Check the team and compare the App Store Connect record with Capacitor and Xcode. PianoPebble uses `com.pianopebble.app`. | Enrollment, identity checks, payment, agreements, sign-in and the intended team.                   |
| [Signing](testflight.md#step-4--create-the-distribution-certificate) | Prepare a certificate request, package the matching certificate, and check the profile, team, bundle ID and expiry.       | Access to signing material, permission to create or reuse credentials, and secure backups.         |
| [GitHub](testflight.md#step-7--connect-github-to-apple)              | Check the `testflight` environment, restrict deployment to `main` and transfer six secrets after approval.                | Confirm the repository and who can change its workflows before sending credentials.                |
| [Build and upload](testflight.md#step-8--verify-and-upload)          | Run a signing check, monitor the exact run, diagnose failures and upload an approved build.                               | Choose features, review the commit, approve the upload and handle compliance decisions.            |
| [Testing and release](release.md#4-submit-and-release)               | Summarize build status, draft test instructions and collect issues for the next change.                                   | Test on a device, decide who receives the build and authorize review or public release separately. |

Keep private keys, passwords, certificates, profiles and encoded secret values out of Git, chat, screenshots and handoff notes. A list of secret names confirms presence only. Local key checks cannot confirm that Apple will accept an upload.

### Verify first, then upload

Check the [build settings](release.md#2-choose-what-goes-into-the-app) before starting. Leave both server addresses empty for offline practice. Use only `PIANO_IOS_TUTOR_ORIGIN` for the private tutor or only `PIANO_BACKEND_ORIGIN` for the backend with backups.

**Verify** after reviewing the commit. Replace `FULL_SHA` with the full commit ID from the readiness check.

> $ios-testflight Verify PianoPebble on main at FULL_SHA. If a run is already active, monitor it instead. Report the run URL and the archive, signing and export results. Stop before uploading.

For a successful verification, **Archive, sign and export** passes and **Upload IPA to App Store Connect** is skipped. The separate **iPhone** pull request check builds for the simulator. It cannot confirm distribution signing.

**Upload** after the [distribution checks](testflight.md#before-you-distribute). Use a new run with the `upload` input. Re-running a `verify` job repeats verification.

> $ios-testflight Upload PianoPebble once from main at FULL_SHA only if that commit passed verification and no upload is active or already successful. Stop if main changed. Report the build number, run link and Apple processing status if available. Do not invite testers or submit for review.

An upload may reach existing groups with automatic distribution. Check [App Store Connect](https://appstoreconnect.apple.com/apps) under **PianoPebble → TestFlight** for processing and compliance before [installing on your phone](testflight.md#step-9--install-on-your-iphone).

## When a build is queued

The [workflow](../.github/workflows/testflight.yml) runs one TestFlight build at a time. Starting a second run can leave it waiting behind the first.

- **Queued** — Check for a pending approval, an earlier active run and an assigned Mac runner. Follow the same run URL while it waits.
- **Failed with no steps** — Read the run summary and annotations. If GitHub reports that no hosted Mac acquired the job, signing never started. Retry once with the same inputs when authorized. If capacity fails again, stop and check [GitHub Status](https://www.githubstatus.com/).
- **Failed during upload** — Check whether Apple already received the build before retrying. Save the first relevant error without any secret values.

## Hand off to the next session

Ask Codex to summarize the repository, branch, full commit ID, bundle ID, build number, run link and attempt, last confirmed stage and next decision. Include any untested features. Paste that summary into the next session and ask it to refresh the live status first.

## Set up another app

Open the other app’s repository in Codex on a machine with the skill installed. The skill can use the project’s existing workflow or help prepare one for review. Keep each app’s signing files and GitHub environment separate.

> $ios-testflight Inspect this app and plan its first TestFlight build. Identify the release branch, Xcode scheme, bundle ID, Apple team and existing signing assets. Separate one-time account setup from work specific to this app. Tell me which steps need my input. Stop before creating resources, sharing credentials or launching a build.

Confirm the target app and team before reusing an existing team certificate or API key. Each app needs its own explicit bundle ID, app record and matching provisioning profile.
