// Use a real loopback tutor service and iOS client bundle. Substitute only
// the provider transport and the web view's capacitor:// origin.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { once } from "node:events";
import { devices, webkit } from "playwright";
import { createTutorService } from "../server/tutor-service.js";
import { askOpenAI } from "../server/openai.js";
import { renderClient } from "../scripts/client.js";
import { verifyTutor } from "../scripts/verify-tutor.js";

const code = "invited-test-family-12345";
const env = {
  OPENAI_API_KEY: "sk-fake-test-secret",
  PIANO_TUTOR_CODES: code,
  PIANO_TUTOR_DAILY_LIMIT: "5",
  PIANO_TUTOR_QUESTIONS: "on",
  PIANO_TUTOR_PICTURES: "on",
  PIANO_IOS_TUTOR_ORIGIN: "https://tutor.example",
};
const html = await renderClient(true, env);
assert.ok(!html.includes(env.OPENAI_API_KEY) && !html.includes(code));
let providerCalls = 0,
  moderations = 0;
const tip = {
  intro: "Play the first group slowly.",
  step: "Look for the highlighted key.",
  measure: "Count as you play.",
  parent: "Tap along together.",
  exercise: "Try one slow round.",
  hand: "all",
  speed: 0.5,
  repeats: 1,
};
let images = 0;
const server = createTutorService({
  generate: async (description) => {
    assert.equal(description, "A metronome swings evenly.");
    images++;
    const png = await readFile("e2e/dancing-kites.png");
    return Response.json({ data: [{ b64_json: png.toString("base64") }] });
  },
  env,
  provider: (ctx, opts) =>
    askOpenAI(ctx, {
      ...opts,
      request: async (url, init) => {
        assert.equal(
          init.headers.Authorization,
          "Bearer " + env.OPENAI_API_KEY,
        );
        assert.ok(!init.body.includes(code));
        if (url.endsWith("/moderations")) {
          moderations++;
          const input = JSON.parse(init.body).input;
          return Response.json({
            results: (Array.isArray(input) ? input : [input]).map(() => ({
              flagged: false,
            })),
          });
        }
        assert.equal(url, "https://api.openai.com/v1/responses");
        assert.equal(JSON.parse(init.body).store, false);
        assert.equal(JSON.parse(init.body).model, "gpt-6-luna");
        assert.equal(JSON.parse(init.body).reasoning.effort, "none");
        providerCalls++;
        return Response.json({
          status: "completed",
          output: [
            {
              type: "message",
              content: [
                {
                  type: "output_text",
                  text: JSON.stringify(
                    opts.chat
                      ? {
                          answer: "Count each step.",
                          illustration: "A metronome swings evenly.",
                        }
                      : tip,
                  ),
                },
              ],
            },
          ],
        });
      },
    }),
});
const browser = await webkit.launch({
  executablePath: process.env.WEBKIT_PATH,
});
try {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = "http://127.0.0.1:" + server.address().port;
  await verifyTutor(base);
  assert.equal(providerCalls, 0);
  assert.equal((await fetch(base + "/api/scan")).status, 404);
  assert.equal(
    (
      await fetch(base + "/api/tutor", {
        headers: { Origin: "https://unknown.example" },
      })
    ).status,
    403,
  );
  await verifyTutor(base, code);
  assert.equal(providerCalls, 1);
  const page = await browser.newPage(devices["iPhone 15"]);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e));
  let offline = true;
  await page.route("**/*", async (route) => {
    const req = route.request();
    if (req.url().startsWith("blob:https://app.example/"))
      return route.continue();
    if (req.url() === "https://app.example/")
      return route.fulfill({ contentType: "text/html", body: html });
    if (
      ![
        "https://tutor.example/api/tutor",
        "https://tutor.example/api/tutor/picture",
      ].includes(req.url())
    ) {
      errors.push(req.url());
      return route.abort();
    }
    if (offline) return route.abort();
    const headers = { origin: "capacitor://localhost" };
    for (const key of ["authorization", "content-type"])
      if (req.headers()[key]) headers[key] = req.headers()[key];
    const response = await fetch(base + new URL(req.url()).pathname, {
      method: req.method(),
      body: req.postData() ?? undefined,
      headers,
    });
    const cors = Object.fromEntries(response.headers);
    assert.equal(cors["access-control-allow-origin"], headers.origin);
    cors["access-control-allow-origin"] = "https://app.example";
    return route.fulfill({
      status: response.status,
      headers: cors,
      body: Buffer.from(await response.arrayBuffer()),
    });
  });
  const tap = (id) => page.tap(id);
  const status = (s) =>
    page.waitForFunction(
      (text) =>
        document.querySelector("#tutorStatus").textContent.includes(text),
      s,
    );
  await page.goto("https://app.example/");
  await tap("#demo");
  await tap("#ask");
  await status("couldn’t connect");
  assert.ok(await page.isVisible("#tryTask"));
  offline = false;
  await tap("#generate");
  await status("musical details");
  await tap("#tipsView");
  await tap("#generate");
  await page.fill("#tutorCode", "wrong-code");
  await tap("#generate");
  await status("didn’t work");
  assert.equal(providerCalls, 1);
  await tap("#chatView");
  await tap("#countPrompt");
  await page.check("#adultConfirmed");
  await page.fill("#chatCode", code);
  await tap("#sendQuestion");
  await page.waitForSelector(".reply");
  await tap(".reply .visualAction:first-child");
  assert.ok(await page.isVisible(".illustratedKeys"));
  await tap(".musicGuide .icon");
  await tap(".reply .visualAction:last-child");
  assert.equal(
    await page.innerText(".sceneCaption"),
    "A metronome swings evenly.",
  );
  assert.equal(images, 0);
  await page.check(".pictureCheck input");
  await tap(".picturePrompt button");
  await page.waitForSelector(".sceneImage");
  assert.equal(images, 1);
  await tap(".musicGuide .icon");
  await tap("#tipsView");
  await tap("#generate");
  await status("Here’s my tip for this part");
  assert.equal(await page.textContent("#answer"), tip.intro);
  assert.equal(await page.inputValue("#tutorCode"), "");
  await tap("#tryTask");
  assert.equal(await page.textContent("#hint"), tip.exercise);
  await page.waitForFunction(() => !document.querySelector("audio").paused);
  await tap("#leaveDrill");
  for (const text of ["Here’s my tip for this part", "used today"]) {
    await tap("#next");
    await tap("#ask");
    await tap("#tipsView");
    await tap("#generate");
    await status(text);
    await tap("#tutor [data-dismiss]");
  }
  assert.equal(moderations, 5);
  assert.equal(providerCalls, 4);
  assert.ok(
    await page.evaluate(() => !localStorage.length && !sessionStorage.length),
  );
  await tap("#home");
  await tap("#endGuest");
  await tap("#confirmEntry");
  await tap("#demo");
  await tap("#ask");
  await page.waitForSelector("#chatCode");
  assert.equal(await page.inputValue("#chatCode"), "");
  await tap("#tipsView");
  await tap("#generate");
  await page.waitForSelector("#tutorCode");
  assert.equal(await page.inputValue("#tutorCode"), "");
  assert.deepEqual(errors, []);
  console.log(
    "Private tutor passed service checks, recovery, family access, moderation, practice, quota and guest reset.",
  );
} finally {
  await browser.close();
  server.close();
}
