# AI-driven development

[Start here](README.md) / Development

**You choose the goal and the stopping point.** Codex can carry out the steps in between when it has the required access. It should pause if a decision falls outside your instructions, a check fails that it cannot fix within scope, or a service requires you to sign in.

| Who has control?              | What happens                                                                                 | Example                                                                                |
| ----------------------------- | -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| **Codex works independently** | You have already authorized the task. Codex continues without waiting between routine steps. | Inspect the branch, run tests, follow a build and identify a failure.                  |
| **You decide, Codex acts**    | You can authorize a specific action up front or wait for Codex to ask at that point.         | Push a branch, send credentials to a named environment or upload one verified build.   |
| **You act personally**        | Codex explains where to go and waits. Tell it when you finish so it can check the result.    | Complete two-factor authentication, accept Apple’s terms or try the app on your phone. |

[Choose a stopping point](#choose-a-stopping-point) · [Build a feature](#from-an-idea-to-review) · [Set up signing](#first-time-apple-and-github-setup) · [Run TestFlight](#resume-an-iphone-release) · [Diagnose a queue](#when-a-build-is-queued)

## Choose a stopping point

These are examples to paste into Codex. They describe the limits of a request. They do not change your GitHub permissions.

- **Observe only** — “Check the latest build and explain what happened. Do not change files or start a run.”
- **Ask at a checkpoint** — “Make the change and run tests. Show me the diff before pushing.”
- **Delegate a bounded task** — “Monitor this run. If GitHub reports no Mac was assigned and no steps ran, retry once with the same inputs. Stop for any other failure.”

```mermaid
flowchart TD
    goal["You · Set the goal and limits"] --> next{"What does the<br/>next step need?"}
    next -->|"Already authorized"| act["Codex<br/>Do the work and test it"]
    next -->|"Personal access"| manual["You<br/>Sign in or accept terms"]
    next -->|"Your decision"| ask["You<br/>Approve, revise or stop"]
    ask -->|"Approve or revise"| act
    manual -->|"Tell Codex to resume"| act
    act --> done["Codex · Report results and next steps"]
    ask -->|"Stop here"| done
    classDef human fill:#fff0cc,stroke:#966000,color:#452b00
    classDef agent fill:#deefff,stroke:#276699,color:#103653
    class goal,ask,manual human
    class work,act,done agent
```

**Have Codex call you back into the decision.** Ask it to state the blocker, the proposed action and its effect, then wait for your reply. For example, after a runner failure Codex might ask “No Mac was assigned. No build started. Should I retry once? This run was configured to upload to Apple if it succeeds.”

**Take over at any time.** Say “Pause. I’ll handle the upload. Give me the run link and what has already happened.” Codex should pause before any further actions. A GitHub job already running continues on GitHub. To stop that job, cancel the specific run in Actions or explicitly ask Codex to cancel it. An upload already accepted by Apple cannot be undone by cancelling the job.

**Hand control back.** Say “I finished the manual step. Recheck the live status, skip completed work and continue through verification only.” In a new chat, include the repo, commit, run URL and attempt number. Leave out secrets.

## From an idea to review

Example request for work on the lesson piano

> Make the piano style switch easier to find. Keep the standard piano as the default. Check that note positions, finger guidance and playback still work. Stop after local tests and show me the diff.

```mermaid
sequenceDiagram
    actor You
    participant Agent as Codex
    participant Git as GitHub
    You->>Agent: Set the goal and limits
    Agent->>Git: Fetch the latest main
    Note over Agent: Branch, edit and test
    Agent-->>You: Show the diff and test results
    Note over You,Agent: Review, revise or stop here
    You->>Agent: Approve publishing the branch
    Agent->>Git: Push and set the upstream
    Agent-->>You: Return the branch link and commit
    Note over You,Git: Merging into main is a separate decision
```

Codex follows [the project agreements](../AGENTS.md), starts `feature/<description>` from `origin/main`, runs `npm run check` and chooses a [browser test](../README.md#development) for the affected behavior. You can take over for a hands-on check before approving the push.

## First-time Apple and GitHub setup

Use the `$ios-testflight` skill in the app’s Codex chat. On another app, first confirm its own team, bundle ID, app record, profile and repository. Reuse team credentials only with permission.

> $ios-testflight Inspect this app read-only. List what already exists, what you can automate, and what I need to do personally. Ask before creating resources or transferring credentials.

| Step                                                                                 | Codex can do this with access and approval                                                                                           | When you take over                                                                                                       |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| [Apple account and app](testflight.md#step-1--register-the-app-id)                   | Compare the app record with Capacitor and Xcode. PianoPebble uses `com.pianopebble.app`.                                             | Choose the team. Handle enrollment, payment, sign-in and legal agreements. Create the app record if Codex lacks access.  |
| [Certificate and profile](testflight.md#step-4--create-the-distribution-certificate) | Generate the signing request, package the returned certificate, and check the profile against the app, team, expiry and certificate. | If using Apple’s portal, upload only the request, select the distribution certificate and download the matching profile. |
| [API key](testflight.md#step-6--create-the-upload-key)                               | Check the downloaded key locally and prepare the identifiers.                                                                        | Approve access, select the role and secure the one-time download.                                                        |
| [GitHub environment](testflight.md#step-7--connect-github-to-apple)                  | Check the `main` rule and, once authorized, store six secrets in `testflight` and confirm their names.                               | Confirm the destination and who can change its workflows. Complete GitHub sign-in if prompted.                           |

Keep credentials and encoded secret values out of Git, chat, screenshots and handoff notes. Confirming that six names exist does not prove the upload key works.

## Resume an iPhone release

**Start with a status check.** If setup is complete, Codex should skip it.

> $ios-testflight Check PianoPebble on main, read-only. Report the full commit ID, latest run URL and attempt, last confirmed step, and the next decision I need to make.

```mermaid
sequenceDiagram
    actor You
    participant Agent as Codex
    participant CI as GitHub
    participant Apple
    You->>Agent: Verify this commit
    Agent->>CI: Check main and active runs
    Agent->>CI: Start verify if idle
    CI-->>Agent: Signing and export results
    Agent-->>You: Report the run and commit
    Note over You,Agent: Stop here unless you authorize upload
    You->>Agent: Upload this verified commit
    Agent->>CI: Recheck main and run upload
    CI->>Apple: Send signed build
    Apple-->>CI: Accept or reject
    CI-->>Agent: Upload result
    Agent-->>You: Result and build number
    Note over You,Apple: You handle compliance and test on a device
```

**1. You choose the build.** Review the [server settings](release.md#2-choose-what-goes-into-the-app) and replace `FULL_SHA` below with the commit ID from the status check.

> $ios-testflight Verify PianoPebble on main at FULL_SHA. Monitor any existing run instead of starting a duplicate. Stop after verification.

**2. Codex checks the result.** A successful `verify` run shows **Archive, sign and export** passed and **Upload IPA to App Store Connect** skipped. A green simulator check alone is insufficient. If the commit changes, verify again.

**3. You decide whether to send it to Apple.** Complete the [distribution checks](testflight.md#before-you-distribute). Existing groups with automatic distribution may receive the build. Re-running `verify` repeats verification. Use a fresh `upload` run.

> $ios-testflight Upload PianoPebble once from main at FULL_SHA if verification passed on that commit. Stop if main changed or an upload is active or already succeeded. Report the run link, build number and Apple processing status if available. Do not invite testers or submit for review.

**4. You test the result.** An accepted upload still needs processing. In [App Store Connect](https://appstoreconnect.apple.com/apps), open **PianoPebble → TestFlight**, resolve compliance questions and [install on your phone](testflight.md#step-9--install-on-your-iphone). [Public release](release.md#4-submit-and-release) requires a separate decision.

## When a build is queued

The [workflow](../.github/workflows/testflight.yml) runs one TestFlight build at a time. Follow the [existing run](https://github.com/vbucaj/piano-pebble/actions/workflows/testflight.yml) before starting another.

| What Codex finds                          | What Codex can do independently                                                       | When it hands back to you                                                  |
| ----------------------------------------- | ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| No Mac assigned yet                       | Monitor the run and check for competing work.                                         | If a reviewer is required, tell you where to approve.                      |
| GitHub reports no runner acquired the job | Confirm no steps ran. Retry once if already authorized.                               | Ask before retrying without permission. Stop if the retry also fails.      |
| Upload failed or the outcome is unclear   | Check for the build in Apple’s system if accessible. Report the first relevant error. | Ask you to confirm receipt if access is missing. Avoid a duplicate upload. |

## Find the skill

The skill is installed per user. Cloning this repository alone does not install it. On Windows, paste `%USERPROFILE%\.codex\skills\ios-testflight\SKILL.md` into File Explorer. If you configured `CODEX_HOME`, look under its `skills` folder instead. The GitHub helper uses Python 3.10+ and an authenticated GitHub CLI. The Windows signing helper uses PowerShell 7.5+.

Without the skill, use the [manual TestFlight walkthrough](testflight.md) or ask Codex to follow that guide one step at a time.
