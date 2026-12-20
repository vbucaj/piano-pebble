import { chromium, devices, webkit } from "playwright";
import assert from "node:assert/strict";

const phone = !!process.env.WEBKIT_PATH;
const browser = await (phone ? webkit : chromium).launch({
  executablePath: phone ? process.env.WEBKIT_PATH : process.env.CHROMIUM_PATH,
});
try {
  const page = await browser.newPage(
    phone ? devices["iPhone 15"] : { viewport: { width: 390, height: 844 } },
  );
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e));
  const tap = (selector) => (phone ? page.tap(selector) : page.click(selector));
  const label = () => page.textContent("#durationLabel");
  await page.goto("http://127.0.0.1:3000/");
  await tap("#help");
  await tap("#manual");
  await page.fill("#notes", "C4 C4:2 - | LC3+E4 ~LC3+F4");
  await tap("#save");
  await tap("#play");
  assert.ok(await page.isHidden("#worksheet"));
  await tap("#sheetToggle");
  assert.ok(await page.isHidden("#sheetSource"));
  assert.equal(await label(), "Quarter note · 1 beat");
  await tap('.beatColumn[data-jump="1"]');
  assert.equal(await page.inputValue("#seek"), "1");
  assert.equal(await label(), "Half note · 2 beats");
  assert.equal(await page.textContent("#pitchLabel"), "C4");
  assert.equal(
    await page.getAttribute("#sheetDrawing .current ellipse", "fill"),
    "white",
  );
  await page.waitForFunction(() => {
    const amount =
      document.querySelector("#holdFill").getBoundingClientRect().width /
      document.querySelector("#holdTrack").getBoundingClientRect().width;
    return (
      amount > 0.15 && amount < 0.85 && !document.querySelector("audio").paused
    );
  });
  await page.evaluate(
    () =>
      (document.getElementById("player").requestFullscreen = () =>
        Promise.reject(new Error("Denied"))),
  );
  await tap("#expand");
  const panel = page.locator("#worksheet"),
    piano = page.locator("#piano");
  const portrait = await panel.boundingBox();
  assert.ok(portrait.y + portrait.height <= (await piano.boundingBox()).y + 1);
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForFunction(
    () =>
      document.querySelector("#worksheet").getBoundingClientRect().bottom <=
      document.querySelector("#piano").getBoundingClientRect().top + 1,
  );
  assert.ok((await page.locator("#sheetPage").boundingBox()).height > 100);
  const viewBox = await page.getAttribute("#sheetPage", "viewBox");
  assert.equal(await page.locator(".beatColumn").count(), 5);
  assert.equal(await page.inputValue("#seek"), "1");
  const checkKeyboard = async () => {
    await page.waitForFunction(() => {
      const rect = (id) => document.getElementById(id).getBoundingClientRect();
      const keys = rect("pianoCase");
      return (
        keys.width > innerWidth * 0.9 &&
        rect("worksheet").bottom <= keys.top &&
        keys.bottom <= innerHeight + 1
      );
    });
  };
  await checkKeyboard();
  await page.setViewportSize({ width: 812, height: 282 });
  await checkKeyboard();
  await tap("#next");
  assert.equal(await label(), "Rest · 1 beat");
  await tap("#next");
  assert.equal(await page.textContent("#measureLabel"), "Measure 2 · Beat 1");
  assert.equal(await page.getAttribute("#sheetPage", "viewBox"), viewBox);
  assert.equal(
    await page.getAttribute(".staffMeasure.current", "data-from"),
    "3",
  );
  await tap("#next");
  assert.equal(
    await page.locator("#sheetDrawing [data-hand].current").count(),
    2,
  );
  assert.equal(await page.locator(".key[data-hand]").count(), 2);
  await tap("#sheetToggle");
  assert.ok(await panel.isHidden());
  assert.equal(await page.inputValue("#seek"), "4");
  await tap("#expand");
  assert.deepEqual(errors, []);
  console.log(
    "Sheet controls, note timing, tap to play, rotation, rests and sustained notes passed.",
  );
} finally {
  await browser.close();
}
