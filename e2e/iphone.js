import { webkit, devices } from "playwright";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const browser = await webkit.launch({
  executablePath: process.env.WEBKIT_PATH,
});
try {
  const page = await browser.newPage({
    ...devices["iPhone 15"],
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/137.0.7151.107 Mobile/15E148 Safari/604.1",
  });
  const errors = [],
    uploads = [],
    models = [];
  page.on("pageerror", (e) => errors.push(e));
  page.on("request", (req) => {
    if (req.method() === "POST") uploads.push(new URL(req.url()).pathname);
    if (req.url().includes("/models/")) models.push(req.url());
  });
  await page.goto("http://127.0.0.1:3000/");
  await page.tap("#profiles");
  await page.fill("#entry", "Kai");
  await page.tap("#confirmEntry");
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
  await page.tap("#sheetToggle");
  assert.equal(await page.textContent("#sheetSource"), "Show photo");
  assert.ok(await page.isHidden("#sheetImage"));
  assert.equal(
    await page.getAttribute(".beatColumn.current", "data-jump"),
    "0",
  );
  await page.tap("#sheetSource");
  assert.equal(await page.textContent("#sheetSource"), "Follow notes");
  assert.equal(await page.locator(".photoSpot.current").count(), 2);
  await page.tap("#sheetToggle");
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
  assert.match(await page.textContent("#warning"), /timing in measure 2/);
  // The reader only received the crop. Keep the whole original for reference
  // even if an older reader returns just MusicXML without note positions.
  await page.tap("#play");
  await page.tap("#sheetToggle");
  assert.ok(await page.isHidden("#sheetImage"));
  assert.ok(await page.isHidden("#mapNote"));
  assert.equal(await page.locator(".beatColumn").count(), 3);
  assert.equal(
    await page.textContent("#durationLabel"),
    "Dotted half note · 3 beats",
  );
  await page.waitForFunction(
    () => document.querySelector(".beatColumn.current")?.dataset.jump === "1",
    null,
    { timeout: 6000 },
  );
  assert.equal(await page.inputValue("#seek"), "1");
  assert.equal(await page.textContent("#pitchLabel"), "");
  assert.equal(await page.textContent("#durationLabel"), "Rest · 3 beats");
  await page.tap("#play");
  await page.tap("#sheetSource");
  assert.equal(await page.textContent("#sheetSource"), "Follow notes");
  assert.equal(+(await page.getAttribute("#sheetImage", "height")), fullHeight);
  assert.ok(await page.isVisible("#sheetImage"));
  assert.ok(await page.isVisible("#mapNote"));
  assert.equal(await page.locator(".photoSpot").count(), 0);
  // Closing a static reference and reopening Sheet should follow playback again.
  await page.tap("#sheetToggle");
  await page.tap("#sheetToggle");
  assert.equal(
    await page.getAttribute(".beatColumn.current", "data-jump"),
    "1",
  );
  assert.ok(await page.isHidden("#sheetImage"));
  await page.tap("#sheetToggle");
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

  await page.waitForFunction(
    () => +document.querySelector("#seek").value > 0,
    null,
    { timeout: 5000 },
  );
  assert.equal(await page.isVisible("#modal"), false);
  assert.match(await page.inputValue("#notes"), /-:4/);
  // Bad edits offer recovery on the same screen with no rescan.
  await page.tap("#edit");
  await page.fill("#notes", "C4 wrong D4");
  await page.tap("#save");
  assert.ok(await page.isDisabled("#save"));
  assert.ok(await page.isVisible("#error"));
  await page.tap("#restoreScan");
  await page.waitForFunction(
    () => +document.querySelector("#seek").value > 0,
    null,
    { timeout: 5000 },
  );
  assert.equal(await page.isVisible("#modal"), false);
  await page.tap("#home");
  // A reader error in a pitched note used to leave Start stuck in review.
  await page.route("**/api/scan", (route) =>
    route.fulfill({
      json: {
        xml: xml.replace(
          "<rest/>",
          "<pitch><step>G</step><octave>4</octave></pitch>",
        ),
      },
    }),
  );
  await capture("png");
  await page.tap("#fastScan");
  await page.waitForSelector("#play", { timeout: 8000 });
  assert.equal(
    (await page.inputValue("#notes")).replace(/\s+/g, " "),
    "E4:3 | G4:3 | F4:3",
  );
  await page.tap("#play");
  await page.waitForFunction(
    () => +document.querySelector("#seek").value > 0,
    null,
    { timeout: 5000 },
  );
  assert.equal(await page.isVisible("#modal"), false);
  // A stalled media request from the actual review tap must be retryable.
  await page.tap("#edit");
  await page.evaluate(() => {
    document.querySelector("audio").play = () => new Promise(() => {});
  });
  await page.tap("#save");
  await page.waitForFunction(
    () =>
      document
        .querySelector("#cue")
        .textContent.includes("Sound couldn’t start"),
    null,
    { timeout: 7000 },
  );
  const hand = page.locator("#rh path").first();
  const initial = await hand.getAttribute("d");
  await page.tap("#play");
  await page.waitForFunction(
    () => +document.querySelector("#seek").value > 0,
    null,
    { timeout: 6000 },
  );
  assert.notEqual(await hand.getAttribute("d"), initial);
  await page.tap("#home");
  // Keep the photo and offer a crop instead of an unusable Start button.
  const impossible = [..."CDEFGAB"]
    .map(
      (step, i) =>
        `<note>${i ? "<chord/>" : ""}<pitch><step>${step}</step><octave>4</octave></pitch><duration>1</duration></note>`,
    )
    .join("");
  await page.route("**/api/scan", (route) =>
    route.fulfill({
      json: {
        xml:
          "<score-partwise><part><measure>" +
          impossible +
          "</measure></part></score-partwise>",
      },
    }),
  );
  await capture("png");
  await page.tap("#fastScan");
  await page.waitForSelector("#retry", { timeout: 8000 });
  assert.match(await page.textContent("#error"), /crop/);
  assert.ok(await page.isVisible("#crop"));
  assert.ok(await page.isHidden("#save"));
  assert.deepEqual(errors, []);
  console.log(
    "WebKit iPhone profile passed camera handoff, photo rotation, cancellation, server and local scans, cropping, long rest recovery and playback.",
  );
} finally {
  await browser.close();
}
