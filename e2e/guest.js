import { chromium, devices, webkit } from "playwright";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";

const phone = !!process.env.WEBKIT_PATH;
const browser = await (phone ? webkit : chromium).launch({
  executablePath: phone ? process.env.WEBKIT_PATH : process.env.CHROMIUM_PATH,
});
try {
  const page = await browser.newPage(
    phone ? devices["iPhone 15"] : { viewport: { width: 375, height: 812 } },
  );
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e);
    console.error(e);
  });
  const tap = (selector) => (phone ? page.tap(selector) : page.click(selector));
  const data = () =>
    page.evaluate(() => [
      JSON.stringify(localStorage),
      JSON.stringify(sessionStorage),
    ]);
  const url = "http://127.0.0.1:3000/";
  async function cleared() {
    await page.waitForSelector("#guestInfo");
    for (const key of ["#resume", "#endGuest", "#lesson", "#desk"])
      assert.ok(await page.isHidden(key), key);
    assert.equal(await page.inputValue("#notes"), "");
    assert.equal(await page.textContent("#answer"), "");
    assert.equal(
      await page.locator("#worksheet :is(image, img, button)").count(),
      0,
    );
    assert.equal(await page.locator("#sheetDrawing *").count(), 0);
    assert.ok(await page.isHidden("#worksheet"));
    assert.equal(await page.locator("audio").getAttribute("src"), null);
    assert.equal(await page.locator("#piano .key").count(), 0);
    assert.equal(await page.locator('#library option[value="-1"]').count(), 0);
    assert.equal(await page.locator('img[src^="data:image/jpeg"]').count(), 0);
    assert.deepEqual(await data(), ["{}", "{}"]);
  }
  await page.goto(url);
  await cleared();
  if (process.env.SHOTS)
    await page.screenshot({ path: process.env.SHOTS + "/guest.png" });
  await tap("#profiles");
  await tap("#guest");
  await tap("#add");
  if (!phone) {
    await page.waitForSelector("#serverMode");
    await page.check("#serverMode");
  }
  await page.route("**/api/scan", (route) =>
    route.fulfill({
      json: {
        xml: "<score-partwise><part><measure><note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration></note><note><pitch><step>G</step><octave>4</octave></pitch><duration>1</duration></note></measure></part></score-partwise>",
      },
    }),
  );
  await page.setInputFiles(
    "#camera",
    fileURLToPath(new URL("./dancing-kites.png", import.meta.url)),
  );
  if (phone) await tap("#fastScan");
  await page.waitForSelector("#worksheet");
  assert.equal(
    await page.locator("#worksheet :is(image, img, button)").count(),
    0,
  );
  assert.ok(await page.isVisible(".current .noteHalo"));
  assert.equal(await page.locator("#showScore img").count(), 0);
  await tap('.beatColumn[data-jump="1"]');
  assert.equal(await page.inputValue("#seek"), "1");
  assert.equal(await page.textContent("#pitchLabel"), "G4");
  await tap("#sheetToggle");
  await tap("#sheetToggle");
  assert.equal(
    await page.getAttribute(".beatColumn.current", "data-jump"),
    "1",
  );
  await tap("#ask");
  await tap("#savePlan");
  await tap("#guest");
  await tap("#tryTask");
  await tap("#leaveDrill");
  await tap("#keep");
  await page.fill("#entry", "Discard me");
  await tap("#guest");
  await tap("#home");
  assert.deepEqual(await data(), ["{}", "{}"]);
  await tap("#resume");
  assert.equal(await page.inputValue("#seek"), "1");
  await tap("#home");
  await tap("#endGuest");
  await tap("#confirmEntry");
  await cleared();
  assert.equal(await page.inputValue("#entry"), "");

  await tap("#demo");
  await tap("#ask");
  await page.evaluate(() =>
    window.dispatchEvent(
      new PageTransitionEvent("pagehide", { persisted: true }),
    ),
  );
  await cleared();
  await tap("#demo");
  await tap("#next");
  await page.reload();
  await cleared();

  // Switching out of a real profile must leave its existing bookmark alone.
  await tap("#demo");
  await tap("#next");
  await tap("#keep");
  await page.fill("#entry", "Maya");
  await tap("#confirmEntry");
  await tap("#confirmEntry");
  await tap("#home");
  await tap("#profiles");
  await tap("#guest");
  const before = await data();
  await tap("#demo");
  await tap("#next");
  await tap("#next");
  await tap("#home");
  await page.reload();
  assert.deepEqual(await data(), before);
  assert.ok(await page.isVisible("#guestInfo"));
  assert.ok(await page.isHidden("#resume"));
  await tap("#profiles");
  await tap(".pickLearner");
  await tap(".resumePiece");
  assert.equal(await page.inputValue("#seek"), "1");

  // Guest controls work without access to storage.
  await page.addInitScript(() =>
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new Error("Blocked");
      },
    }),
  );
  await page.reload();
  await tap("#demo");
  await tap("#home");
  await tap("#endGuest");
  await tap("#confirmEntry");
  assert.ok(await page.isHidden("#resume"));
  assert.deepEqual(errors, []);
  console.log(
    "Guest photo, tutor, end session, navigation, reload, isolated bookmarks and storage denial passed.",
  );
} finally {
  await browser.close();
}
