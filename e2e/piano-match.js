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
    page.evaluate(() => localStorage.getItem("pianoPebble.pianoColors"));
  await open();
  assert.equal(await fill("#pianoCase"), "rgb(41, 38, 57)");
  assert.equal(
    await page.getAttribute("#matchCamera", "capture"),
    "environment",
  );
  // A two-octave test keyboard with a two-tone wooden case.
  const png = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 700;
    canvas.height = 300;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#a46937";
    ctx.fillRect(0, 0, 700, 300);
    ctx.fillStyle = "#593120";
    ctx.fillRect(0, 0, 120, 70);
    ctx.fillStyle = "#fbeed1";
    for (let i = 0; i < 14; i++) ctx.fillRect(i * 50, 70, 48, 220);
    ctx.fillStyle = "#251f19";
    for (let i = 1; i < 14; i++)
      if (i % 7 && i % 7 !== 3) ctx.fillRect(i * 50 - 14, 70, 26, 130);
    return canvas.toDataURL().split(",")[1];
  });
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
  assert.equal(await fill("#previewpianoCase"), "rgb(164, 105, 55)");
  assert.equal(await fill("#pianoCase"), "rgb(41, 38, 57)");
  await page.locator("#matchPhoto canvas").click({ position: { x: 10, y: 8 } });
  assert.equal(await fill("#previewpianoCase"), "rgb(89, 49, 32)");
  await click("#saveMatch");
  await page.waitForSelector("#matchPhoto canvas", { state: "detached" });
  assert.deepEqual(JSON.parse(await storage()), [
    "#593120",
    "#fbeed1",
    "#251f19",
  ]);
  assert.equal(await fill("#pianoCase"), "rgb(89, 49, 32)");
  assert.equal(
    await page
      .locator("#ivory stop")
      .nth(1)
      .evaluate((el) => getComputedStyle(el).stopColor),
    "rgb(251, 238, 209)",
  );
  await page.reload();
  await open();
  assert.equal(await fill("#pianoCase"), "rgb(89, 49, 32)");
  assert.equal(await page.locator("#matchPhoto canvas").count(), 0);
  await page.setInputFiles("#matchFile", file);
  await page.waitForSelector("#matchPhoto canvas");
  await click("#pianoMatch [data-dismiss]");
  assert.equal(await fill("#pianoCase"), "rgb(89, 49, 32)");
  await click("#next");
  assert.ok(await page.locator("#piano .key[data-hand]").count());
  await click("#expand");
  assert.ok(await page.isHidden("#pianoShortcut"));
  assert.equal(await fill("#pianoCase"), "rgb(89, 49, 32)");
  await click("#expand");
  await click("#settings summary");
  await click("#pianoLook");
  await click("#resetMatch");
  assert.equal(await storage(), null);
  assert.equal(await fill("#pianoCase"), "rgb(41, 38, 57)");
  assert.deepEqual(errors, []);
  assert.deepEqual(posts, []);
  console.log("Piano match passed");
} finally {
  await browser.close();
}
