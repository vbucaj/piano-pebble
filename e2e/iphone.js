import { webkit, devices } from "playwright";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const browser = await webkit.launch({
  executablePath: process.env.WEBKIT_PATH,
});
try {
  const page = await browser.newPage(devices["iPhone 15"]);
  const errors = [],
    uploads = [],
    models = [];
  page.on("pageerror", (e) => errors.push(e));
  page.on("request", (req) => {
    if (req.method() === "POST") uploads.push(new URL(req.url()).pathname);
    if (req.url().includes("/models/")) models.push(req.url());
  });
  await page.goto("http://127.0.0.1:3000/");
  async function capture(ext) {
    await page.tap("#add");
    const [chooser] = await Promise.all([
      page.waitForEvent("filechooser"),
      page.tap("#capture"),
    ]);
    assert.equal(
      await chooser.element().getAttribute("capture"),
      "environment",
    );
    await chooser.setFiles(
      fileURLToPath(new URL("./dancing-kites." + ext, import.meta.url)),
    );
    await page.waitForSelector("#fastScan");
    await page.locator("#preview").evaluate((el) => el.decode());
  }
  await capture("heic");
  assert.deepEqual(uploads, []);
  assert.deepEqual(models, []);
  const dims = () =>
    page.locator("#preview").evaluate(async (el) => {
      await el.decode();
      return [el.naturalWidth, el.naturalHeight];
    });
  const [width, height] = await dims();
  assert.ok(width === 2048 && height < width);
  await page.tap("#rotatePage");
  assert.deepEqual(await dims(), [height, width]);
  await page.tap("#closeDialog");
  assert.deepEqual(uploads, []);
  await capture("heic");
  await page.tap("#fastScan");
  await page.waitForSelector("#play", { timeout: 100000 });
  assert.deepEqual(uploads, ["/api/scan"]);
  assert.deepEqual(models, []);
  assert.equal(await page.textContent("#side"), "Both hands");
  await page.tap("#play");
  await page.waitForFunction(
    () => Number(document.querySelector("#seek").value) > 0,
  );
  assert.equal(await page.locator("audio").evaluate((a) => a.paused), false);
  await page.tap("#home");
  await capture("png");
  await page.tap("#phoneScan");
  await page.waitForSelector("#play", { timeout: 180000 });
  assert.ok(models.length > 0);
  assert.deepEqual(uploads, ["/api/scan"]);
  await page.tap("#home");
  // Model a bad scan in a three-beat measure and check that only the
  // selected student rows are sent. A gap of 64 beats used to block Start.
  const xml = `<score-partwise><part id="p">
  <measure number="1"><attributes><divisions>2</divisions><time><beats>3</beats><beat-type>4</beat-type></time></attributes>
  <note><pitch><step>E</step><octave>4</octave></pitch><duration>6</duration></note></measure>
  <measure number="2"><note><rest/><duration>128</duration></note></measure>
  <measure number="3"><note><pitch><step>F</step><octave>4</octave></pitch><duration>6</duration></note></measure>
  </part></score-partwise>`;
  let sentHeight;
  await page.route("**/api/scan", (route) => {
    sentHeight = Number(route.request().headers()["x-page-height"]);
    return route.fulfill({ json: { xml } });
  });
  await capture("png");
  const [, fullHeight] = await dims();
  await page.tap("#crop summary");
  await page.locator("#bottomCut").evaluate((slider) => {
    slider.value = "75";
    slider.dispatchEvent(new Event("input"));
  });
  await page.tap("#fastScan");
  await page.waitForSelector("#play", { timeout: 8000 });
  assert.equal(sentHeight, Math.round(fullHeight * 0.75));
  assert.equal(
    (await page.inputValue("#notes")).replace(/\s+/g, " "),
    "E4:3 | -:3 | F4:3",
  );
  assert.match(await page.textContent("#warning"), /long rest in measure 2/);
  await page.tap("#edit");
  await page.tap("#save");
  await page.waitForFunction(
    () => !document.querySelector("audio").paused,
    null,
    { timeout: 4000 },
  );
  assert.equal(await page.isVisible("#modal"), false);
  await page.tap("#edit");
  await page.fill("#notes", "LC3+LG3 ~LG3+LD3 ~LG3+LE3:2 | -:64 | G4");
  await page.tap("#save");
  await page.tap("#fixRest");
  await page.waitForFunction(
    () => +document.querySelector("#seek").value > 0,
    null,
    { timeout: 5000 },
  );
  assert.equal(await page.isVisible("#modal"), false);
  assert.match(await page.inputValue("#notes"), /-:4/);
  assert.deepEqual(errors, []);
  console.log(
    "WebKit iPhone profile passed camera handoff, photo rotation, cancellation, server and local scans, cropping, long rest recovery and playback.",
  );
} finally {
  await browser.close();
}
