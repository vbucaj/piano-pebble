# Set up Ask Pebble on Render

[Start here](README.md) / Private iPhone beta

**The goal is to use Ask Pebble with your PC switched off.** Render hosts one copy of PianoPebble’s [mobile backend](../server/tutor-service.js). This service handles family invitations and calls OpenAI. You can add [cloud backups](portable-api.md#add-backups-to-an-existing-tutor) to it later.

```mermaid
sequenceDiagram
    participant Phone as iPhone
    participant API as PianoPebble on Render
    participant AI as OpenAI
    Phone->>API: Question, musical details and family code
    API->>API: Check invitation and allowance
    API->>AI: Question and musical context
    AI-->>API: Answer and optional picture idea
    API-->>Phone: Screened reply
    opt Adult confirms a picture
        Phone->>API: Selected idea ID and confirmation
        API->>AI: Approved description
        AI-->>API: Illustration
        API-->>Phone: Display picture
    end
```

The iPhone reads the sheet music locally. The mobile service never needs the original page or a recording. Ask Pebble can suggest how to practice a passage. It cannot hear or grade a performance. The built-in practice guide stays available without a connection. For Windows browser testing, use the [local walkthrough](local.md).

## Where the settings go

| Setting                  | Where it belongs                  | What it does                                                              |
| ------------------------ | --------------------------------- | ------------------------------------------------------------------------- |
| `OPENAI_API_KEY`         | Render secret                     | Lets the backend call OpenAI. Your PC’s `.env` stays on your PC.          |
| `PIANO_TUTOR_CODES`      | Render secret                     | Controls family access. A parent enters only their invitation in the app. |
| `PIANO_IOS_TUTOR_ORIGIN` | GitHub’s `testflight` environment | Gives the app the public HTTPS address of the service.                    |

## Host a small private beta

1. **Prepare OpenAI.** Create a dedicated [API project and server key](https://platform.openai.com/). Check API billing, set usage alerts and confirm access to the configured [text model](https://developers.openai.com/api/docs/models/gpt-6-luna), [moderation](https://developers.openai.com/api/docs/guides/moderation) and, if needed, [image generation](https://developers.openai.com/api/docs/guides/image-generation). Keep the key out of chat, Git and the app.
2. **Deploy once.** If you already host the backend for backups, add the key to that service, keep its named family invitations and go to step 3. Otherwise, in the [Render dashboard](https://dashboard.render.com/), select **New → Blueprint**, connect this repository and choose `main`. Review [render.yaml](../render.yaml), the service plan and any costs. Enter `OPENAI_API_KEY` in Render’s secret prompt and deploy. The [Dockerfile](../Dockerfile) starts the mobile backend. Skip PostgreSQL for this first beta.
3. **Enable the features you want.** Under the service’s **Environment** settings, set `PIANO_TUTOR_QUESTIONS=on` for adult-supervised chat. Also set `PIANO_TUTOR_PICTURES=on` for optional illustrations. Both default to off. Pictures require questions. Save changes and restart or redeploy the service.
4. **Collect two values.** Copy the service’s public HTTPS address and retrieve the generated `PIANO_TUTOR_CODES` value privately. For a new tutor-only service, that value is your first invitation. Anyone holding it can spend its allowance. For a service with named invitations, give the parent only the secret after the colon.

The Blueprint disables automatic deploys. Manually deploy new backend commits. A sleeping instance may take time to answer. The app can use built-in tips until you tap **Reconnect**.

## Check the service

Open `https://your-service.onrender.com/healthz` using your actual address. Expect `{"ok":true}`. At `/api/tutor`, check for `available` and `requiresCode` set to `true`. Look for `questions` and `pictures` if you enabled them.

**Check access without paying for an AI response.** In a new Windows PowerShell window with Node.js 22.12 or newer, replace the example address. Use only the HTTPS origin, without a path. These commands run the [verification script](../scripts/verify-tutor.js) directly so a local `.env` cannot redirect the check.

```powershell
Set-Location 'C:\Users\vbucaj\piano-pebble'
Remove-Item Env:PIANO_BACKEND_ORIGIN -ErrorAction SilentlyContinue
$env:PIANO_IOS_TUTOR_ORIGIN = 'https://YOUR-SERVICE.onrender.com'
node scripts/verify-tutor.js
```

Look for **Tutor reachable**. This checks iPhone connectivity and rejection of a missing invitation. It does not test the key with OpenAI. If you already use the full backend, set `$env:PIANO_BACKEND_ORIGIN` to the service address instead to check the versioned route.

### Optional live check

In the same window, enter a **family invitation** at the hidden prompt. The test sends three synthetic notes and can incur an API charge. Look for a valid practice plan.

```powershell
try {
    $env:PIANO_TEST_CODE = [System.Net.NetworkCredential]::new('', (Read-Host 'Family invitation' -AsSecureString)).Password
    node scripts/verify-tutor.js --live
} finally {
    Remove-Item Env:PIANO_TEST_CODE -ErrorAction SilentlyContinue
}
```

For Git Bash or macOS Terminal, export `PIANO_IOS_TUTOR_ORIGIN` and run `node scripts/verify-tutor.js`. For the optional live test, supply the family invitation privately as `PIANO_TEST_CODE`, add `--live` and clear the variable afterward.

## Connect the iPhone build

[Set up signing and choose the AI beta build](release.md#1-set-up-apple-and-github). Enter the service address in GitHub. The PowerShell setting above affects your PC only. If signing is ready, [go straight to the build settings](release.md#2-choose-what-goes-into-the-app).

On the phone, open a sample and choose **Ask Pebble → Practice tips → Coach me**. Enter the family invitation when prompted. Try **Show me slowly**, then ask a follow-up in **Ask a question** if enabled. End the guest session before handing the phone to another family. Switching learners or ending the session clears the invitation from app memory.

## Before involving children

AI receives musical context on request. Chat also sends the typed question and up to one prior exchange. No photo, recording or profile name is automatically attached. Keep personal details out of chat. Explain what leaves the device. [Apple requires disclosure and explicit permission](https://developer.apple.com/app-store/review/guidelines/#privacy) before sharing personal data with third-party AI. Review [OpenAI’s under-18 guidance](https://developers.openai.com/api/docs/guides/safety-checks/under-18-api-guidance) and [data controls](https://developers.openai.com/api/docs/guides/your-data). Do not send personal data of children under 13 or the applicable digital consent age without implementing Zero Data Retention first. `store: false` alone does not provide it. An invitation controls access and cannot establish parental consent. Keep the private tutor out of public builds until consent, disclosures, safeguards, reporting, revocation and durable usage limits are ready.

## Manage invitations

For more families, generate a separate random code for each family using `openssl rand -hex 16` in macOS Terminal or `node -p "require('node:crypto').randomBytes(16).toString('hex')"` in Windows PowerShell with Node installed. Set `PIANO_TUTOR_CODES` to the comma-separated list in Render. To revoke a code, remove it and restart the service. Code changes require no app update. Once you add PostgreSQL, follow the [named family code instructions](portable-api.md#connect-a-hosted-database) to keep each library connected to its family.

## Boundaries and operation

- Use `node server/tutor-service.js` for this service. The regular `npm start` website has different access controls. To use another host, run Node 22.12 or newer behind HTTPS with `HOST=0.0.0.0`, the host’s `PORT`, and the two required secrets. The service refuses to start with missing credentials. Set `OPENAI_MODEL` to override the default `gpt-6-luna` with a model that supports strict structured output.
- The service exposes `GET /healthz` and `GET`, `OPTIONS` and `POST` on `/api/tutor`. It has no worksheet upload endpoint. The server validates the score and sends at most 24 steps with summary facts. A chat request adds the current question and up to one previous exchange. The app does not attach photos, profile fields, lesson titles, audio or family codes to provider requests. Moderation checks questions and replies. Do not type personal information. Keep request bodies and authorization headers out of host logs.
- **Picture it** shows an illustration idea written alongside the specific answer. The tutor screens both texts and omits the picture option for missing, unsafe or unsuitable ideas. Review the description for personal details before confirming. The app sends a random idea ID and adult confirmation to `POST /api/tutor/picture` (or `/api/v1/tutor/picture`). The [image API](https://developers.openai.com/api/docs/guides/image-generation) receives the description and general drawing instructions. The app does not attach chat history, photos or profiles to that request. The server holds ideas in memory for 30 minutes, scoped to the requesting family on mobile. Use the same server instance for both requests. After a restart or expiration, ask again for a new idea. The default model is `gpt-image-2.5-flare` with one landscape image at the `low` quality setting per confirmation. Set `OPENAI_IMAGE_MODEL` on the server to use another compatible model. Each accepted attempt uses one family request, including provider failures. Additional image limits are one in flight and six per hour per server process across families. Pictures stay in memory for the open tutor, outside learner backups. Closing the panel may not cancel an incurred charge.
- The app asks for AI help only on a tap. The server uses `store: false`, moderates output and restricts practice controls to the current score. If anything fails, the built-in guide remains available. See [privacy and under-18 guidance](../README.md#enable-openai-coaching-for-local-web-development).
- The default is 20 accepted requests per invitation over a rolling 24 hours, including failed provider calls. Set `PIANO_TUTOR_DAILY_LIMIT` to adjust it. For questions and plans, the server also limits all families together to 12 per minute and three concurrent calls. Without a database, counters live in memory and reset on restart or sleep. With PostgreSQL, the daily family allowance persists. These limits are suitable for a small pilot. They cannot guarantee a spending cap.
- Before a public release, configure PostgreSQL and review individual revocation and abuse monitoring. Review age-appropriate consent, privacy disclosures, reporting and provider retention rules. A family code alone does not verify parental consent.
- Run `npm run e2e:tutor` after installing WebKit with `npx playwright install webkit`. The test uses a local HTTP server, simulated iPhone origin and simulated OpenAI responses. It never uses a live key.
