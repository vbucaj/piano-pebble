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
  assert.deepEqual(errors, []);
  console.log(
    "WebKit iPhone profile passed camera handoff, photo rotation, cancellation, server and local scans, and playback.",
  );
} finally {
  await browser.close();
}
