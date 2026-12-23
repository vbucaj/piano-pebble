import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";

const browser = await (process.env.WEBKIT_PATH ? webkit : chromium).launch({
  executablePath: process.env.WEBKIT_PATH || process.env.CHROMIUM_PATH,
});
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e));
  const posts = [];
  // WebKit also routes local blob URLs through a catch-all handler.
  await page.route("https://**/*", (route) => {
    const request = route.request();
    if (request.method() === "POST") posts.push(request.url());
    return request.isNavigationRequest()
      ? route.fulfill({ path: "dist/index.html", contentType: "text/html" })
      : route.fulfill({ status: 404 });
  });
  await page.goto("https://piano.test/");
  const click = (selector) => page.click(selector);
  const open = async () => {
    await click("#demo");
    assert.equal(
      await page.locator("#settings").evaluate((el) => el.open),
      false,
    );
    await click("#pianoShortcut");
  };
  const fill = (selector) =>
    page.locator(selector).evaluate((el) => getComputedStyle(el).fill);
  const storage = () =>
    page.evaluate(() => localStorage.getItem("pianoPebble.pianoLayout"));
  await open();
  assert.equal(await fill("#pianoCase"), "rgb(41, 38, 57)");
  assert.equal(
    await page.getAttribute("#matchCamera", "capture"),
    "environment",
  );
  // A two-octave test keyboard with a display and button.
  const photo = (variant) =>
    page.evaluate((variant) => {
      const canvas = document.createElement("canvas");
      canvas.width = 700;
      canvas.height = 300;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = variant === 1 ? "#384670" : "#843919";
      ctx.fillRect(0, 0, 700, 300);
      ctx.fillStyle = "white";
      ctx.fillRect(280, 14, 140, 35);
      ctx.fillRect(50, 20, 18, 18);
      ctx.fillStyle = "#fbeed1";
      for (let i = 0; i < 14; i++) ctx.fillRect(i * 50, 70, 48, 220);
      ctx.fillStyle = "#251f19";
      for (let i = 1; i < 14; i++)
        if (i % 7 && i % 7 !== 3)
          ctx.fillRect(
            i * 50 - 14,
            70,
            variant === 2 ? 32 : 26,
            variant === 2 ? 100 : 130,
          );
      return canvas.toDataURL().split(",")[1];
    }, variant);
  const png = await photo(0);
  const file = {
    name: "piano.png",
    mimeType: "image/png",
    buffer: Buffer.from(png, "base64"),
  };
  await page.setInputFiles("#matchFile", {
    ...file,
    buffer: Buffer.from("invalid"),
  });
  await page.waitForSelector("#matchStatus:not(:empty)");
  assert.equal(await storage(), null);
  await page.setInputFiles("#matchCamera", file);
  await page.waitForSelector("#matchPhoto canvas");
  const key = '#piano .key[data-midi="61"] .face';
  const height = () => page.getAttribute(key, "height");
  assert.equal(await height(), "91");
  assert.equal(await fill("#previewpianoCase"), "rgb(41, 38, 57)");
  assert.equal(await page.locator("#previewpianoPanel rect").count(), 0);
  assert.equal(await page.locator("#matchPreview .samplePress").count(), 5);
  await click("#saveMatch");
  await page.waitForSelector("#matchPhoto canvas", { state: "detached" });
  const saved = JSON.parse(await storage());
  assert.equal(saved.count, 14);
  assert.equal(saved.first, 0);
  assert.equal(saved.width, 24);
  assert.equal(saved.black, 119);
  assert.equal(saved.zoom, false);
  assert.equal(await page.locator("#piano .key:visible").count(), 24);
  assert.equal(await height(), "111");
  await page.reload();
  await open();
  assert.equal(await height(), "111");
  assert.equal(await page.locator("#matchPhoto canvas").count(), 0);
  const upload = async (variant) => {
    await page.setInputFiles("#matchFile", {
      ...file,
      buffer: Buffer.from(await photo(variant), "base64"),
    });
    await page.waitForSelector("#matchPhoto canvas");
  };
  await upload(1);
  await click("#saveMatch");
  assert.deepEqual(JSON.parse(await storage()), saved);
  await click("#pianoShortcut");
  await upload(2);
  assert.equal(
    await page.getAttribute(
      '#matchPreview .key[data-midi="61"] .face',
      "width",
    ),
    "25",
  );
  await click("#pianoMatch [data-dismiss]");
  assert.equal(await fill("#pianoCase"), "rgb(41, 38, 57)");
  assert.equal(await height(), "111");
  await click("#next");
  assert.ok(await page.locator("#piano .key[data-hand]").count());
  await click("#expand");
  assert.ok(await page.isHidden("#pianoShortcut"));
  assert.equal(await fill("#pianoCase"), "rgb(41, 38, 57)");
  await click("#expand");
  await click("#settings summary");
  await click("#pianoLook");
  await page.check("#matchZoom");
  await click("#saveMatch");
  assert.equal(JSON.parse(await storage()).zoom, true);
  assert.ok((await page.locator("#piano .key:visible").count()) > 24);
  await click("#pianoLook");
  await click("#resetMatch");
  assert.equal(await storage(), null);
  assert.equal(await fill("#pianoCase"), "rgb(41, 38, 57)");
  assert.equal(await height(), "91");
  assert.deepEqual(errors, []);
  assert.deepEqual(posts, []);
  console.log("Piano match passed");
} finally {
  await browser.close();
}
