// Run after npm run build. Serve the built app with a simulated tutor only.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { once } from "node:events";
const html = await readFile("dist/index.html");
const server = createServer((req, res) => {
  res.setHeader("Content-Type", "text/html");
  res.end(html);
}).listen(0, "127.0.0.1");
await once(server, "listening");
let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
  });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(5000);
  const calls = [];
  await page.route("**/api/tutor", (route) => {
    const r = route.request();
    if (r.method() === "GET")
      return route.fulfill({
        json: { available: true, questions: true, pictures: true },
      });
    calls.push(r.postDataJSON());
    return route.fulfill({
      json: {
        answer: "Tap twice and play.",
        scene: {
          id: "reply-" + calls.length,
          title: "Picture it",
          caption:
            calls.length === 1
              ? "Two drumsticks tap together."
              : "A parade moves in slow motion.",
        },
      },
    });
  });
  let pictures = 0;
  await page.route("**/api/tutor/picture", async (route) => {
    assert.deepEqual(route.request().postDataJSON(), {
      scene: "reply-" + (pictures + 1),
      adultConfirmed: true,
    });
    pictures++;
    return route.fulfill({
      contentType: "image/png",
      body: await readFile("e2e/dancing-kites.png"),
    });
  });
  await page.goto("http://127.0.0.1:" + server.address().port);
  await page.click("#profiles");
  await page.fill("#entry", "Test learner");
  await page.fill("#tutorName", "Pip");
  await page.click("#confirmEntry");
  await page.reload();
  await page.click("#demo");
  assert.equal(await page.innerText("#ask"), "Ask Pip");
  await page.click("#ask");
  await page.waitForSelector("#askForm");
  assert.equal(await page.innerText("#tutorHello"), "Hi, I’m Pip!");
  await page.click("#countPrompt");
  await page.click("#sendQuestion");
  assert.equal(calls.length, 0);
  await page.check("#adultConfirmed");
  await page.fill("#pianoQuestion", "Here is me@example.org");
  await page.click("#sendQuestion");
  assert.match(await page.innerText("#askStatus"), /contact details/);
  assert.equal(calls.length, 0);
  await page.click("#fingerPrompt");
  await page.click("#sendQuestion");
  await page.waitForSelector(".reply");
  assert.ok(calls[0].steps.length);
  await page.click(".reply .visualAction:first-child");
  assert.match(await page.innerText(".fingerList"), /E4/);
  await page.click('[aria-label="Next step"]');
  assert.match(await page.innerText(".fingerList"), /D4/);
  await page.click(".beatBlock:first-child");
  assert.match(await page.innerText(".fingerList"), /E4/);
  await page.click(".musicGuide .icon");
  await page.click(".reply .visualAction:last-child");
  assert.equal(pictures, 0);
  assert.ok(await page.isDisabled(".picturePrompt button"));
  await page.check(".pictureCheck input");
  await page.click(".picturePrompt button");
  await page.waitForSelector(".sceneImage");
  await page.click(".musicGuide .icon");
  await page.click(".reply .visualAction:last-child");
  await page.waitForSelector(".sceneImage");
  assert.equal(pictures, 1);
  await page.click(".musicGuide .icon");
  assert.ok(
    !JSON.stringify(calls).includes("Pip") &&
      !JSON.stringify(calls).includes("Test learner"),
  );
  await page.fill("#pianoQuestion", "How slowly?");
  await page.press("#pianoQuestion", "Enter");
  await page.locator(".reply").nth(1).waitFor();
  assert.equal(calls[1].previous.question, calls[0].question);
  assert.equal(calls[1].previous.answer, "Tap twice and play.");
  await page.locator(".reply").nth(1).locator(".visualAction").last().click();
  assert.equal(
    await page.innerText(".sceneCaption"),
    "A parade moves in slow motion.",
  );
  assert.ok(await page.isDisabled(".picturePrompt button"));
  assert.equal(pictures, 1);
  await page.check(".pictureCheck input");
  await page.click(".picturePrompt button");
  await page.waitForSelector(".sceneImage");
  assert.equal(pictures, 2);
  await page.click(".musicGuide .icon");
  await page.click("#tipsView");
  await page.click('[data-topic="parent"]');
  await page.click("#chatView");
  assert.equal(await page.locator(".reply").count(), 2);
  await page.keyboard.press("Escape");
  await page.waitForSelector("#conversation:empty", { state: "attached" });
  await page.click("#ask");
  await page.waitForSelector("#askForm");
  assert.equal(await page.isChecked("#adultConfirmed"), false);
  assert.equal(await page.locator(".reply").count(), 0);
  assert.ok(
    !(await page.evaluate(() => JSON.stringify(localStorage))).includes(
      "How slowly?",
    ),
  );
  console.log("Profile, consent, questions, follow-up and reset passed.");
} finally {
  await browser?.close();
  server.close();
}
