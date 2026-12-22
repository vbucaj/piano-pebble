// Exercise the actual packaged assets, without an API or a CDN. Only the
// Capacitor camera bridge is simulated. The image reader and piano are real.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { once } from "node:events";
import { resolve, sep } from "node:path";
import { devices, webkit } from "playwright";

const root = resolve("ios/App/App/public");
const server = createServer(async (req, res) => {
  const file = resolve(root, "." + (req.url === "/" ? "/index.html" : req.url));
  if (!file.startsWith(root + sep)) return res.writeHead(404).end();
  try {
    const content = await readFile(file);
    res.writeHead(200, {
      "Content-Type": file.endsWith(".html")
        ? "text/html"
        : "application/octet-stream",
      "Content-Length": content.length,
    });
    res.end(content);
  } catch {
    res.writeHead(404).end();
  }
});
const browser = await webkit.launch({
  executablePath: process.env.WEBKIT_PATH,
});
try {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const origin = "http://127.0.0.1:" + server.address().port;
  const page = await browser.newPage(devices["iPhone 15"]);
  const errors = [],
    requests = [];
  page.on("pageerror", (error) => {
    errors.push(error);
    console.error(error);
  });
  page.on("request", (req) => requests.push(req.url()));
  await page.addInitScript(
    (base64String) => {
      window.CapacitorCustomPlatform = { name: "ios" };
      window.choices = [];
      window.Capacitor = {
        PluginHeaders: [
          { name: "Camera", methods: [{ name: "getPhoto", rtype: "promise" }] },
        ],
        nativePromise: async (plugin, method, options) => {
          window.choices.push({ plugin, method, ...options });
          if (window.choices.length === 1)
            throw Error("User cancelled photos app");
          if (window.choices.length === 2)
            throw Error("User denied access to camera");
          return { base64String };
        },
      };
    },
    (await readFile("e2e/dancing-kites.png")).toString("base64"),
  );
  await page.goto(origin);
  await page.tap("#profiles");
  await page.fill("#entry", "Maya");
  await page.tap("#confirmEntry");
  await page.tap("#add");
  await page.tap("#capture");
  assert.ok(await page.isVisible("#source"));
  assert.equal(await page.textContent("#pickerError"), "");
  await page.tap("#capture");
  await page.waitForSelector("#pickerError:not(:empty)");
  await page.tap("#choose");
  await page.waitForSelector("#phoneScan");
  assert.ok(await page.isHidden("#fastScan"));
  await page.tap("#closeDialog");
  await page.tap("#add");
  await page.tap("#capture");
  await page.tap("#phoneScan");
  const picks = await page.evaluate(() => window.choices);
  assert.deepEqual(
    picks.map((p) => p.source),
    ["CAMERA", "CAMERA", "PHOTOS", "CAMERA"],
  );
  assert.ok(
    picks.every(
      (p) =>
        p.plugin === "Camera" &&
        p.method === "getPhoto" &&
        p.resultType === "base64" &&
        !p.saveToGallery,
    ),
  );
  await page.waitForFunction(
    () =>
      document.querySelector("#error").textContent ||
      !document.querySelector("#lesson").hidden,
    null,
    { timeout: 190000 },
  );
  assert.equal(await page.textContent("#error"), "");
  assert.ok(await page.isVisible("#worksheet"));
  assert.equal(
    await page.getAttribute(".beatColumn.current", "data-jump"),
    "0",
  );
  assert.equal(
    await page.locator("#worksheet :is(image, img, button)").count(),
    0,
  );
  assert.equal(
    await page.locator("#sheetDrawing .current .noteHalo:visible").count(),
    2,
  );
  await page.tap("#play");
  await page.waitForFunction(() => +document.querySelector("#seek").value > 0);
  await page.tap("#expand");
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForFunction(
    () =>
      document.querySelector("#worksheet").getBoundingClientRect().bottom <=
      document.querySelector("#piano").getBoundingClientRect().top + 1,
  );
  await page.waitForFunction(() => +document.querySelector("#seek").value >= 2);
  assert.ok(
    await page.evaluate(
      () =>
        document.querySelector(".beatColumn.current").dataset.jump ===
        document.querySelector("#seek").value,
    ),
  );
  await page.tap("#expand");
  await page.setViewportSize({ width: 393, height: 852 });
  await page.tap("#play");
  await page.tap("#keep");
  await page.fill("#entry", "Kites");
  await page.tap("#confirmEntry");
  const position = await page.inputValue("#seek");
  await page.reload();
  await page.tap(".resumePiece");
  assert.ok(await page.isVisible("#worksheet"));
  assert.equal(
    await page.getAttribute(".beatColumn.current", "data-jump"),
    position,
  );
  assert.equal(
    await page.locator("#worksheet :is(image, img, button)").count(),
    0,
  );
  assert.ok(await page.locator(".current .noteHalo").first().isVisible());
  await page.tap("#ask");
  assert.ok(await page.isHidden("#generate"));
  await page.tap("#tipVisuals button");
  assert.ok(await page.isVisible(".musicGuide .illustratedKeys"));
  assert.ok(await page.isVisible(".beatBlock[aria-pressed=true]"));
  await page.tap(".musicGuide .icon");
  assert.deepEqual(
    requests.filter(
      (url) =>
        !url.startsWith("blob:") &&
        (!url.startsWith(origin + "/") || url.includes("/api/")),
    ),
    [],
  );
  assert.deepEqual(errors, []);
  console.log(
    "Packaged iPhone app passed camera handoff, cancellation, denied access, offline scan, playback, rotation and local tutoring.",
  );
} finally {
  await browser.close();
  server.close();
}
