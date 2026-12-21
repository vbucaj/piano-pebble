import assert from "node:assert/strict";
import { devices, webkit } from "playwright";
import { renderClient } from "../scripts/client.js";
import { base, code, testAPI } from "./backend.js";

await testAPI();
const env = {
  PIANO_BACKEND_ORIGIN: "https://api.example.test",
  DATABASE_URL: "do-not-bundle-db",
  OPENAI_API_KEY: "do-not-bundle-key",
  PIANO_TUTOR_CODES: code,
};
const html = await renderClient(true, env);
for (const secret of [env.DATABASE_URL, env.OPENAI_API_KEY, code])
  assert.ok(!html.includes(secret));
const browser = await webkit.launch({
  executablePath: process.env.WEBKIT_PATH,
});
const errors = [],
  events = [];
async function phone() {
  const page = await browser.newPage(devices["iPhone 15"]);
  page.setDefaultTimeout(8500);
  page.on("pageerror", (e) => {
    errors.push(e);
    console.error(e);
  });
  await page.route("**/*", async (route) => {
    const req = route.request(),
      url = new URL(req.url());
    if (url.protocol === "blob:") return route.continue();
    if (url.host === "app.example")
      return route.fulfill({ contentType: "text/html", body: html });
    if (
      url.origin !== env.PIANO_BACKEND_ORIGIN ||
      !url.pathname.startsWith("/api/v1/")
    ) {
      errors.push(url.href);
      return route.abort();
    }
    const headers = { origin: "capacitor://localhost" };
    for (const key of ["authorization", "content-type", "if-match"])
      if (req.headers()[key]) headers[key] = req.headers()[key];
    const response = await fetch(base + url.pathname, {
      headers,
      method: req.method(),
      body: req.postData() ?? undefined,
    });
    const cors = Object.fromEntries(response.headers);
    assert.equal(cors["access-control-allow-origin"], headers.origin);
    cors["access-control-allow-origin"] = "https://app.example";
    events.push([url.pathname, req.method(), response.status]);
    return route.fulfill({
      status: response.status,
      headers: cors,
      body: await response.text(),
    });
  });
  await page.goto("https://app.example/");
  return page;
}
async function connect(page) {
  await page.tap("#profiles");
  await page.tap("#openBackup");
  await page.fill("#backupCode", code);
  await page.tap("#familyLogin button");
  await page.waitForSelector("#cloudActions h3");
}
const name = "Learner " + String(Date.now()).slice(-8);
try {
  const a = await phone();
  await a.tap("#demo");
  await a.tap("#next");
  await a.tap("#keep");
  await a.fill("#entry", name);
  await a.tap("#confirmEntry");
  await a.fill("#entry", "Little song");
  await a.tap("#confirmEntry");
  await a.tap("#ask");
  await a.tap("#savePlan");
  await a.tap("#tutor [data-dismiss]");
  await a.tap("#home");
  assert.equal(events.filter((e) => e[0].includes("profiles")).length, 0);
  await connect(a);
  await a.getByText("Start backup", { exact: true }).tap();
  await a.waitForSelector("#backupStatus:text('Backed up')");
  await a.tap("#backup [data-dismiss]");
  await a.tap("#lessonsTab");
  await a.tap(".resumePiece");
  await a.tap("#next");
  await a.tap("#home");
  await a.waitForFunction(
    () =>
      JSON.parse(localStorage.getItem("pianopebble.practice.v1")).profiles[0]
        .lessons[0].pos === 2,
  );
  await a.waitForTimeout(900);
  assert.ok(events.filter((e) => e[1] === "PUT" && e[2] === 200).length >= 2);
  assert.ok(
    !(await a.evaluate(
      (secret) => JSON.stringify(localStorage).includes(secret),
      code,
    )),
  );
  const b = await phone();
  await connect(b);
  const row = b.locator("#cloudActions section").filter({ hasText: name });
  await row.getByText("Restore").tap();
  await b.getByText("Restore and open").tap();
  await b.waitForSelector("#shelf:has-text('Little song')");
  assert.match(await b.textContent("#shelf"), /Step 3/);
  await b.tap("#plansTab");
  assert.match(await b.textContent("#shelf"), /0 of 1/);
  await connect(b);
  await row.getByText("Delete backup").tap();
  await b.getByText("Delete cloud copy").tap();
  await b.waitForSelector("#backupStatus:text('Cloud copy deleted')");
  await b.tap("#backup [data-dismiss]");
  assert.ok(await b.isVisible("#desk"));
  await a.tap("#profiles");
  await a.tap("#guest");
  await a.tap("#demo");
  await a.tap("#next");
  await a.tap("#home");
  await a.waitForTimeout(700);
  assert.equal(events.at(-1)[1], "GET");
  assert.ok(!events.some((e) => e[2] >= 400));
  assert.deepEqual(errors, []);
  console.log(
    "Two iPhone sessions passed opt-in backup, automatic progress, restore, plan, cloud deletion and guest privacy checks.",
  );
} catch (error) {
  console.error(events);
  throw error;
} finally {
  await browser.close();
}
