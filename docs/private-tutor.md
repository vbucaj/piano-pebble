# Private iPhone tutor

[Start here · iPhone release checklist](README.md) / Invitation-only AI coaching

To use the full web app with OpenAI on your PC, follow [Run the full app locally](README.md#run-the-full-app-locally). The hosting steps below are for the iPhone beta.

Ask Pebble offers explanations, a parent tip and a practice plan for the current passage. **Show me slowly** plays the score using the suggested hands, speed and repeats. The tutor cannot hear or grade a performance. Anyone can use the built-in guide without a code, a learner profile or an internet connection.

For a tutor with optional PostgreSQL learner backups, see the [portable backend guide](portable-api.md). The steps below configure the tutor alone. Both modes use one service. See [what goes on the iPhone](README.md#what-goes-on-the-iphone).

## Host a small private beta

1. Create a dedicated [OpenAI API project](https://platform.openai.com/) with API billing and access to the Responses and Moderations APIs. Set spend alerts and review usage. Create a server key. Keep it out of chat, GitHub, app builds and the family code field.
2. In the [Render dashboard](https://dashboard.render.com/), choose **New → Blueprint**. Connect the PianoPebble GitHub repository and select the branch containing [render.yaml](../render.yaml). Review the free web service and any account charges. Supply `OPENAI_API_KEY` in Render’s secret prompt and deploy. The service runs Node inside Docker and does not need Xcode, the web build, a database or recognition models.
3. Copy the HTTPS service address. In the service environment settings, retrieve the generated `PIANO_TUTOR_CODES` value. This is the first family invitation. Share it privately with a parent. Anyone holding it can spend that invitation’s allowance. Never give testers the OpenAI key.
4. For more families, generate a separate random code for each family using `openssl rand -hex 16` in macOS Terminal or `node -p "require('node:crypto').randomBytes(16).toString('hex')"` in Windows PowerShell with Node installed. Set `PIANO_TUTOR_CODES` to the comma-separated list in Render. To revoke a code, remove it and restart the service. Code changes require no app update.

The Blueprint disables automatic deploys. Redeploy manually to publish backend fixes. A free instance can sleep. The first request after inactivity may take a minute. While waiting, you can still practice with the built-in guide. If needed, tap **Reconnect**.

## Verify the server and build the app

You can configure Render in a Windows or Mac browser. For [GitHub Actions](testflight.md), set the testflight environment variable `PIANO_IOS_TUTOR_ORIGIN` to the service origin. The workflow checks it and packages the app. For a separate manual check, use Git Bash on Windows or Terminal on Mac in a checkout with Node.js 22.12 or newer. Replace the sample address with your service’s HTTPS origin. Use the domain alone, without an API path. Leave `PIANO_IOS_API_ORIGIN` unset to keep photo scanning local.

```sh
export PIANO_IOS_TUTOR_ORIGIN=https://your-service.onrender.com
npm run tutor:verify
```

This checks health, iPhone access, invitation requirements and rejection of unauthorized requests. It does not validate the OpenAI key. For a live check, set `PIANO_TEST_CODE` to one family invitation in a private, git-ignored `.env` file, then run

```sh
npm run tutor:verify -- --live
```

The live check uses a synthetic three-note measure, consumes one family request and can incur API charges. It checks that a valid plan comes back through the provider and moderation steps. Remove the test code from the file afterward. Never use the OpenAI key as the test code.

For optional local Mac development, complete the [iPhone prerequisites](iphone.md) and run `npm run ios:open` in the same shell with the exported address. Only the HTTPS origin goes into the app. Changing that address requires a rebuild. For an offline Actions build, delete the tutor origin variable and start a fresh workflow. For local Mac builds, unset all three iPhone origin variables and run `npm run ios:sync`.

For chat, set `PIANO_TUTOR_QUESTIONS=on` in the hosted service environment. For adult-confirmed pictures, also set `PIANO_TUTOR_PICTURES=on`. Restart the service. Both settings default to off on mobile. The app checks availability each time it connects.

On the phone, open a sample and tap **Ask Pebble → Coach me** (under **Practice tips** when chat is enabled). A grown-up pastes the family code and taps **Coach me** again. Check for **Here’s my tip for this part**, try **Parent tip** and play **Show me slowly**. End the guest session before handing the phone to another family. Switching learners or ending the session clears the invitation from app memory.

Once the service checks pass, [return to the iPhone build and test steps](README.md#3-test-on-an-iphone).

## Boundaries and operation

- Use `node server/tutor-service.js` for this service. The regular `npm start` website has different access controls. To use another host, run Node 22.12 or newer behind HTTPS with `HOST=0.0.0.0`, the host’s `PORT`, and the two required secrets. The service refuses to start with missing credentials. Set `OPENAI_MODEL` to override the default `gpt-6-luna` with a model that supports strict structured output.
- The service exposes `GET /healthz` and `GET`, `OPTIONS` and `POST` on `/api/tutor`. It has no worksheet upload endpoint. The server validates the score and sends at most 24 steps with summary facts. A chat request adds the current question and up to one previous exchange. The app does not attach photos, profile fields, lesson titles, audio or family codes to provider requests. Moderation checks questions and replies. Do not type personal information. Keep request bodies and authorization headers out of host logs.
- **Picture it** shows an illustration idea written alongside the specific answer. The tutor screens both texts and omits the picture option for missing, unsafe or unsuitable ideas. Review the description for personal details before confirming. The app sends a random idea ID and adult confirmation to `POST /api/tutor/picture` (or `/api/v1/tutor/picture`). The [image API](https://developers.openai.com/api/docs/guides/image-generation) receives the description and general drawing instructions. The app does not attach chat history, photos or profiles to that request. The server holds ideas in memory for 30 minutes, scoped to the requesting family on mobile. Use the same server instance for both requests. After a restart or expiration, ask again for a new idea. The default model is `gpt-image-2.5-flare` with one landscape image at the `low` quality setting per confirmation. Set `OPENAI_IMAGE_MODEL` on the server to use another compatible model. Each accepted attempt uses one family request, including provider failures. Additional image limits are one in flight and six per hour per server process across families. Pictures stay in memory for the open tutor, outside learner backups. Closing the panel may not cancel an incurred charge.
- The app asks for AI help only on a tap. The server uses `store: false`, moderates output and restricts practice controls to the current score. If anything fails, the built-in guide remains available. See [privacy and under-18 guidance](../README.md#enable-openai-coaching-for-local-web-development).
- The default is 20 accepted requests per invitation over a rolling 24 hours, including failed provider calls. Set `PIANO_TUTOR_DAILY_LIMIT` to adjust it. For questions and plans, the server also limits all families together to 12 per minute and three concurrent calls. Without a database, counters live in memory and reset on restart or sleep. With PostgreSQL, the daily family allowance persists. These limits are suitable for a small pilot. They cannot guarantee a spending cap.
- Before a public release, configure PostgreSQL and review individual revocation and abuse monitoring. Review age-appropriate consent, privacy disclosures, reporting and provider retention rules. A family code alone does not verify parental consent.
- Run `npm run e2e:tutor` after installing WebKit with `npx playwright install webkit`. The test uses a local HTTP server, simulated iPhone origin and simulated OpenAI responses. It never uses a live key.
