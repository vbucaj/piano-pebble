# Cloud backups and the mobile backend

[Start here](README.md) / Family backup and restore

## Add backups to an existing tutor

**Keep the Render service you already use.** Add a managed PostgreSQL database for saved learners and persistent family usage limits. Families choose when to start a backup or restore a saved learner. Practice stays available offline.

```mermaid
flowchart LR
    first["First iPhone"] -->|"Start backup"| api["Existing Render service"]
    api <-->|"Read and write"| db[("PostgreSQL")]
    api -->|"Restore"| next["Another iPhone"]
```

1. **On Render**, [connect the database](#connect-a-hosted-database). Keep the same service URL, OpenAI key and tutor switches. Change the invitation setting to named family codes. Redeploy and confirm `/healthz` returns `{"ok":true}`.
2. **In GitHub**, remove `PIANO_IOS_TUTOR_ORIGIN` from the `testflight` environment. Set only `PIANO_BACKEND_ORIGIN` to the **same HTTPS address**. The new setting enables the backup controls and connects the tutor through the versioned API.
3. **In TestFlight**, [build and install the updated app](release.md#3-test-on-an-iphone). Older tutor-only builds have no backup controls. Test Ask Pebble, then [back up and restore a test learner](#practice-on-two-phones).

**If you only want backups**, deploy the [same Docker image](../Dockerfile) with PostgreSQL and named invitations, leaving `OPENAI_API_KEY` unset. The supplied Render Blueprint assumes you want AI. For storage alone, use a Docker web service with the settings below. Skip tutor-specific checks.

## Connect a hosted database

- Build the root Dockerfile. The image runs as the unprivileged Node user. It uses the host’s `PORT`, defaults to port 3010, and listens on all interfaces inside the container. Terminate TLS at the host or reverse proxy. Set health checks to `/healthz`.
- The included Render Blueprint builds the image and starts in tutor-only mode. To add storage, provision a PostgreSQL database separately, then set `DATABASE_URL` and **replace** the generated code with named family invitations in the service environment. Review database charges and retention before provisioning. For Cloud Run, deploy the same image with a reachable PostgreSQL service and pass the secrets through Secret Manager.
- Use a private database network or verified TLS with a trusted CA. Give the application role access to its own database and schema. Startup applies ordered SQL migrations under a transaction lock. The role needs migration privileges. Each container opens up to five connections. Limit replicas to the database’s connection capacity.
- Set `PIANO_TUTOR_CODES` to comma-separated **family-id:secret** pairs. Use unique, opaque IDs with lowercase letters, digits, hyphens or underscores. Only the random secret goes to a parent. Never reuse a family ID for a different family. Keep the ID fixed to rotate a lost code without losing data. Removing the pair revokes access after restart. Never place names, keys or codes in URLs, image layers, Git, build variables or logs.
- Set `PIANO_TUTOR_DAILY_LIMIT` to control the rolling 24-hour request allowance per family. It defaults to 20. With PostgreSQL the allowance survives restarts and is shared across replicas. The per-minute and concurrency limits remain process-local. Configure project spend alerts separately.
- For supervised typed questions, set `PIANO_TUTOR_QUESTIONS=on` on the API service. For optional adult-confirmed pictures, also set `PIANO_TUTOR_PICTURES=on`. Both are off by default in Compose. Verify the capabilities with `GET /api/v1/tutor`. Pictures and questions use the same invitation and daily allowance as plans.
- The API stores nicknames, saved notation or sample references, progress and practice plans. It excludes original photos. AI plans use validated musical facts. Optional chat also sends the adult’s question and up to one previous exchange. Pictures use a screened visual description written for the reply and reviewed by an adult. Enable these on this same backend using the [hosted tutor guide](private-tutor.md). The invitation grants access to the whole family library, including deletion. Use privately with trusted adults. Before a public launch, review consent, deletion, retention, App Store disclosures and abuse protection. Replace shared invitations with individual authentication as appropriate.

## Practice on two phones

Select a saved learner and open **Profiles → Cloud backup**. Enter the family code and tap **Start backup** for that learner. The first copy and subsequent saved changes during this session go to PostgreSQL. The code stays in memory. Close the app, switch learners or choose **Stop automatic backup** to disconnect. The device keeps its own copy. With no network, practice stays local. Reconnect and start backup again to send local changes.

On another phone, open **Profiles → Cloud backup** and enter the same code. Select **Restore**, review the confirmation and choose **Restore and open**. Restoring replaces that learner’s local copy. Start backup again if you want to send new changes from this phone. There is no automatic merge across devices. A stale revision is rejected, leaving both copies intact. Delete cloud and local copies separately. Guest practice never creates a backup.

## Stable domain and iPhone builds

`api.pianopebble.com` is an example. Configure only a domain you control. Add the API hostname to the hosting service, create the DNS records the service requests, and verify a valid certificate for that exact name. Test health over HTTPS before compiling the phone app. For [GitHub Actions](testflight.md), set the testflight environment variable `PIANO_BACKEND_ORIGIN` to the verified HTTPS origin and remove `PIANO_IOS_TUTOR_ORIGIN`. Check the hosted health endpoint before running the workflow. Use the following block only for local Mac development with the tutor enabled.

```sh
export PIANO_BACKEND_ORIGIN=https://api.pianopebble.com
curl --fail "$PIANO_BACKEND_ORIGIN/healthz"
npm run tutor:verify
npm run ios:open
```

The tutor check requires an enabled tutor. See the [optional live check](private-tutor.md#optional-live-check). The iPhone build reads the exported origin from the build shell. Leave `PIANO_IOS_API_ORIGIN` unset for on-device scanning. Older builds using `PIANO_IOS_TUTOR_ORIGIN` still work with the previous tutor route. Without any configured origin the app stays offline.

When changing providers, first test the destination with the same image, database schema and family IDs. Back up PostgreSQL, coordinate writes during cutover, and verify a restore if moving the database. Provision TLS for the original hostname on the new provider, switch DNS, then check health, coaching and a test learner. Keep a rollback path until DNS caches expire. A build already using the stable hostname needs no App Store update for that change.

## Local development

1. Install Docker with Compose v2. Copy `.env.example` to a **new** `.env` or add its settings to your existing private file.
2. Run `openssl rand -hex 24` twice in macOS Terminal. In Windows PowerShell with Node installed, use `node -p "require('node:crypto').randomBytes(24).toString('hex')"` twice. Use one random value for `POSTGRES_PASSWORD` and the other as the secret part of `PIANO_TUTOR_CODES=family-01:random-value`. Use URL-safe passwords for the Compose URL.
3. Leave `OPENAI_API_KEY` empty to test storage alone. Set it on the server to enable paid coaching. The default `OPENAI_MODEL=gpt-6-luna` uses reasoning effort `none`. Other models use their own defaults.
4. Run the following commands from the repository root. For Windows, use Docker Desktop in Linux container mode and replace `curl` with `curl.exe` in PowerShell.

```sh
docker compose up --build --wait
curl --fail http://127.0.0.1:3010/healthz
docker compose ps
```

The API is bound to loopback. PostgreSQL is private to the Docker network. The named volume survives `docker compose down`. A volume is not a separate disaster recovery backup. Test recovery from a database dump before relying on it.

For native Node development install dependencies with `npm ci --prefix server`. Set `DATABASE_URL` in your server environment and run `npm run tutor:start`. The general website at `npm start` remains a separate development server.

## HTTP contract

Send the family secret in an Authorization bearer header. The app uses JSON, checks for failures and refuses redirects. Mobile CORS permits `capacitor://localhost`. Family authorization is checked separately.

| Route                          | Purpose                                                                                      |
| ------------------------------ | -------------------------------------------------------------------------------------------- |
| `GET /healthz`                 | Readiness, including a database query when configured                                        |
| `GET /api/v1/tutor`            | Coaching availability and code requirement                                                   |
| `POST /api/v1/tutor`           | A moderated practice plan. The original `/api/tutor` remains supported                       |
| `GET /api/v1/profiles`         | This family’s backup names, IDs, revisions and save dates                                    |
| `GET /api/v1/profiles/{id}`    | One saved profile, lessons, plans, progress and revision                                     |
| `PUT /api/v1/profiles/{id}`    | Atomic snapshot. Send the previous revision for an update. Omit it only for creation         |
| `DELETE /api/v1/profiles/{id}` | Delete the cloud copy and its lessons and progress. Requires a quoted revision in `If-Match` |

Profile routes require PostgreSQL. A stale revision returns 409. The server accepts up to 20 learners per family, 100 lessons per learner, 100 plans per lesson and 512 KiB per snapshot. See [the API tests](../e2e/backend.js) for example payloads and [the integration workflow](../.github/workflows/backend.yml) for isolated, synthetic test settings.
