# Run the full app locally on Windows

[Start here](README.md) / Local testing

```mermaid
flowchart LR
    web["Browser on your PC"] <--> local["Local PianoPebble server"]
    local <-->|"Optional AI requests"| ai["OpenAI"]
```

The browser and server both run on this PC. The server reads your private settings from `.env`. To use AI away from your PC, [set up the iPhone service](private-tutor.md).

**Already using the Windows preview launcher?** If you have **PianoPebble - Preview Main** in your Start menu, open it and use [port 3005](http://127.0.0.1:3005/). This optional launcher checks GitHub `main` every minute while open. It runs a separate copy. Skip to [try a complete lesson](#d-try-a-complete-lesson) and keep using the same port for your saved lessons.

**To run the checked-out code manually**, complete A through D. Your browser connects to PianoPebble on port 3000. The local server handles photo recognition and calls OpenAI over the internet when you submit a question, choose **Coach me** or confirm a new picture. Your key stays on the server. You can skip Apple setup, hosting, a database and family invitations.

## A. Install the app and the sheet music reader

If you need a new checkout, choose a writable parent folder and run `git clone https://github.com/vbucaj/piano-pebble.git` once. Skip cloning if you already have the project.

1. Open Windows PowerShell in the account that owns your checkout. The examples use the original Windows folder. Substitute your own path if different. Install [Node.js](https://nodejs.org/en/download) 22.12 or later with npm if needed. Reopen PowerShell after installing. Install Git for Windows and Python 3 if needed. Check the tools and your branch.

```powershell
Set-Location 'C:\Users\vbucaj\piano-pebble'
git status -sb
node --version
npm.cmd --version
tar.exe --version
```

If PowerShell cannot find Node or npm and you installed Node under your user account in `Programs\nodejs`, run `$env:Path = "$env:LOCALAPPDATA\Programs\nodejs;$env:Path"` and repeat the version checks in this window.

2. In a writable checkout, install the pinned dependencies and download the music recognition models (allow about 250 MB) and build the app. Run each line separately and stop on errors. If Windows reports **Access denied** or **EPERM**, the account running the build needs write access to the project. Resolve that before continuing. Avoid running package installation or the server as administrator.

```powershell
$env:ONNXRUNTIME_NODE_INSTALL = 'skip'
npm.cmd ci
npm.cmd run models
npm.cmd run build
Test-Path .\dist\index.html
```

**Expect `True`.** Keep the same PowerShell window open. Repeat installation only when dependencies change. Rebuild after changing the page or client code.

## B. Add your OpenAI key to the project `.env`

PianoPebble automatically reads `.env` beside `serve.js`. Set it up once. For built-in tips only, skip to C.

1. Choose a dedicated project in the [OpenAI API dashboard](https://platform.openai.com/). Check API billing, set a spending alert and [create a project key](https://developers.openai.com/api/docs/quickstart). API usage is billed separately from ChatGPT.
2. From the project folder, check that Git ignores the file. Expect `.env` from the first command and no output from the second. If either check fails, stop before adding the key.

```powershell
git check-ignore .env
git ls-files -- .env
```

3. Check **Properties → Security** in Windows. Git ignore rules do not restrict local access. If the project is read-only or other users can read the file, use the [private file alternative](#alternative-setup-for-a-private-key-file) below. Otherwise open the existing file or create it from the example if missing.

```powershell
if (-not (Test-Path -LiteralPath .env)) { Copy-Item .env.example .env }
notepad.exe .env
```

4. In Notepad, update the existing lines or add them if missing. Replace the placeholder with your key. The model line is optional. Keep other settings intact, save as `.env` without a `.txt` extension and close Notepad. Keep the key out of Git, chat, browser code and the family code box.

```dotenv
OPENAI_API_KEY=replace_with_your_project_key
OPENAI_MODEL=gpt-6-luna
```

## C. Start PianoPebble

From the project folder, run this each time you want to start the app with the project `.env`.

```powershell
npm.cmd start
```

The default address is `127.0.0.1:3000`. If port 3000 is busy, set `$env:PORT = '3002'` before starting and use [port 3002](http://127.0.0.1:3002/) for all links below. Keep using the same address and port to see saved lessons.

### Alternative setup for a private key file

Skip this if you used the project file. To store your key outside the checkout, run these lines once. Check the file permissions and save the same key settings shown in B.

```powershell
$folder = Join-Path $env:LOCALAPPDATA 'PianoPebble'
New-Item -ItemType Directory -Path $folder -Force | Out-Null
$config = Join-Path $folder '.env'
if (-not (Test-Path -LiteralPath $config)) { New-Item -ItemType File -Path $config | Out-Null }
notepad.exe $config
```

For this option, start the app from the project folder with the following command **instead of** `npm.cmd start`. It also works in a new PowerShell window.

```powershell
node --env-file="$env:LOCALAPPDATA\PianoPebble\.env" serve.js
```

Existing shell variables take precedence over either file. The server still reads the project `.env` for missing settings. Keep the key in one place and restart after editing it.

### Check the running app

Leave PowerShell running. Open [PianoPebble](http://127.0.0.1:3000/) in Chrome or Edge. Check [reader status](http://127.0.0.1:3000/api/scan) and [tutor status](http://127.0.0.1:3000/api/tutor). With models installed and a key set, both should include `"available":true`. Tutor status checks for a key without contacting OpenAI. If you skipped the key, expect `false` and use built-in tips in D.

## D. Try a complete lesson

1. **Scan a page.** Choose **Scan a lesson**, check **Scan on server to skip the download** and select **Choose a photo**. Open `e2e\dancing-kites.png` from your project. The server is your PC. Leave the box unchecked to try browser recognition instead. For a quick playback test, **Try a sample lesson** skips scanning.
2. **Play and save.** Try **Practice together** and **Play through**. Choose **Save lesson** and use a test nickname if prompted. Return to **My lessons** and reopen the lesson in the same browser.
3. **Ask about the current measure.** Open **Ask Pebble** inside a lesson. On the local server with an API key, choose **Ask a question**. A grown-up can select **Fingering** or type “How do I count this part?”, confirm what will be shared and press **Ask**. Try “Can we do just the first two notes?” as a follow-up. Each submission sends the music, your question and up to one previous exchange to OpenAI and can incur charges. Use sample music, omit personal details and close the panel to clear the conversation. On the home screen, select **Profiles** or your nickname and create or edit a profile to give the tutor a name.
4. **Try the practice tools.** Switch to **Practice tips**. The built-in tips are available without a key. Choose **Coach me** for a billable plan and look for “Here’s my tip for this part”. Try **Parent tip** and **Show me slowly**. The tutor uses musical facts, never a recording of your playing. Reopening the same step may reuse the response in memory. Reload before testing a new key.
5. **See the answer.** Choose **See the music** under a reply or a practice tip. Step through beats and check the highlighted keys, hand and suggested finger. Try **Picture it** under a chat answer to preview an idea. Creating one picture is optional and billed separately. The tutor writes a new picture idea for each suitable reply. Check the description before you confirm. The image model receives that description with general illustration instructions. Reopening the same picture before closing the tutor reuses it.
6. **Save a practice plan.** Choose **Save practice plan** in Ask Pebble. Open **Home** and check **Practice plan** for your exercise.
7. Stop with **Ctrl+C**. After a key change, restart the server and refresh the page. No rebuild is needed for a key change. To go back to built-in tips, remove the key from the active configuration and check that the tutor endpoint returns `false` after restart.

## Troubleshooting

| Symptom                                   | What to check                                                                                                                                                                                                                                                                                                                                                                                                |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The server is silent or says `EADDRINUSE` | Silence is normal. Try the local check. If the port is occupied, stop the old server or choose another port and change both URLs.                                                                                                                                                                                                                                                                            |
| Reader status is false                    | Stop the server, rerun `npm.cmd run models` and `npm.cmd run build`, check that `PIANO_SERVER_SCAN` is not set to `off`, then restart.                                                                                                                                                                                                                                                                       |
| No question field                         | Use the local web app at 127.0.0.1. Open a lesson and return from any exercise with **Back to lesson**. Check that tutor status includes `"questions":true`. On iPhone, check the hosted flags and family access below.                                                                                                                                                                                      |
| No **Coach me**                           | Use the local HTTP URL. An exported HTML file or the hosted demo cannot read your PC’s settings. Check the filename, restart and check `/api/tutor` again.                                                                                                                                                                                                                                                   |
| Available is true but AI fails            | Check project credits, key permissions, [model access](https://developers.openai.com/api/docs/models/gpt-6-luna) and [Moderation](https://developers.openai.com/api/docs/guides/moderation). If the tutor reports exhausted credits, check the API project’s billing and spending limit. A temporary rate limit means wait before retrying. A 502 can mean provider failure, timeout or a rejected response. |

## Optional iPhone service test

The full web app is ready after D. Only continue here to test the iPhone invitation requirement. Port 3010 serves an API with no web page.

Stop the website first. These commands assume the project file. For the private file, replace the first line with `$config = Join-Path $env:LOCALAPPDATA 'PianoPebble\.env'`. Use a test configuration with no `DATABASE_URL` set in the shell or the chosen file. The service runs database migrations on startup if it finds that variable.

```powershell
$config = '.env'
$env:HOST = '127.0.0.1'
$env:PORT = '3010'
$env:PIANO_TUTOR_QUESTIONS = 'on'
$env:PIANO_TUTOR_PICTURES = 'on'
$env:PIANO_TUTOR_CODES = node -p "require('node:crypto').randomBytes(24).toString('hex')"
node --env-file="$config" server/tutor-service.js
```

Open [health](http://127.0.0.1:3010/healthz) and [tutor status](http://127.0.0.1:3010/api/tutor). Expect `ok`, `available`, `requiresCode`, `questions` and `pictures` to be true. In a **second** PowerShell window, run this local check. It simulates the iPhone connection and verifies that a missing invitation is rejected without calling OpenAI.

```powershell
Set-Location 'C:\Users\vbucaj\piano-pebble'
@'
import { verifyTutor } from "./scripts/verify-tutor.js";
await verifyTutor("http://127.0.0.1:3010");
console.log("Family code protection passed.");
'@ | node --input-type=module -
```

For the simulated iPhone prompt, stop the server and run `npx.cmd playwright install webkit` followed by `npm.cmd run e2e:tutor` in the project. This automated test substitutes its own provider and invitation. It makes no paid calls. Stop any remaining test server with **Ctrl+C** and close the test windows. To test the invitation prompt in the actual iPhone app, [connect the hosted tutor](private-tutor.md). The phone needs an HTTPS address. Its own `127.0.0.1` points back to the phone.

[Continue to the iPhone release steps](release.md)
