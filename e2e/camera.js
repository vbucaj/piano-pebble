import { chromium } from "playwright";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
try {
  const page = await browser.newPage({
    viewport: { width: 375, height: 812 },
    hasTouch: true,
    isMobile: true,
  });
  const errors = [],
    uploads = [];
  page.on("pageerror", (e) => errors.push(e));
  page.on("request", (req) => {
    if (req.method() === "POST") uploads.push(new URL(req.url()).pathname);
  });
  const file = fileURLToPath(new URL("./dancing-kites.heic", import.meta.url));
  async function choose(button, image) {
    const [input] = await Promise.all([
      page.waitForEvent("filechooser"),
      page.click(button),
    ]);
    await input.setFiles(image);
  }
  await page.goto("http://127.0.0.1:3000/");
  await page.click("#add");
  await page.waitForSelector("#serverMode");
  assert.equal(await page.isChecked("#serverMode"), false);
  await choose("#capture", {
    name: "empty.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.alloc(0),
  });
  await page.waitForSelector("#replace");
  assert.match(await page.textContent("#error"), /empty/);
  // Simulate a blocked model download. Keep the same decoded page for recovery.
  await page.route("**/models/segnet.onnx", (route) => route.abort());
  await choose("#replace", file);
  await page.waitForSelector("#retry");
  assert.match(await page.textContent("#error"), /reader/);
  assert.equal(await page.isVisible("#preview"), true);
  assert.deepEqual(uploads, []);
  await page.click("#switchScan");
  await page.waitForSelector("#play", { timeout: 100000 });
  assert.deepEqual(uploads, ["/api/scan"]);
  assert.equal(await page.textContent("#side"), "Both hands");
  assert.equal(await page.textContent("#count"), "1 / 11");
  assert.match(await page.inputValue("#notes"), /^E4\+LC3 ~LC3\+F4/);
  const start = await page.locator("#rh path").first().getAttribute("d");
  await page.click("#play");
  await page.waitForFunction(() => +document.querySelector("#seek").value > 0);
  assert.notEqual(
    await page.locator("#rh path").first().getAttribute("d"),
    start,
  );
  assert.equal(await page.locator("audio").evaluate((a) => a.paused), false);
  await page.click("#home");
  // Re-select the same photo via the camera input, using server mode from the start.
  await page.click("#add");
  await page.check("#serverMode");
  await choose("#capture", file);
  await page.waitForSelector("#play", { timeout: 100000 });
  assert.deepEqual(uploads, ["/api/scan", "/api/scan"]);
  await page.click("#home");
  await page.click("#add");
  assert.equal(await page.isChecked("#serverMode"), false);
  assert.deepEqual(errors, []);
  console.log(
    "Mobile HEIC import, blocked model recovery, server scan, animation and audio passed.",
  );
} finally {
  await browser.close();
}
