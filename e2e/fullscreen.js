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
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e);
    console.error(e);
  });
  const tap = (selector) => (phone ? page.tap(selector) : page.click(selector));
  const notes = () => page.locator(".noteTag b").allTextContents();
  const active = () =>
    page
      .locator(".key[data-hand]")
      .evaluateAll((keys) =>
        keys.map((k) => +k.dataset.midi).sort((a, b) => a - b),
      );
  async function fits() {
    await page.waitForFunction(() => {
      const rect = (id) => document.getElementById(id).getBoundingClientRect();
      const player = rect("player");
      return (
        Math.abs(player.height - innerHeight) < 2 &&
        Math.abs(player.width - innerWidth) < 2
      );
    });
    const outside = await page.evaluate(() =>
      [
        ...document.querySelectorAll(
          "#expand,#sound,#play,#prev,#next,.noteTag,.key[data-hand] .face",
        ),
      ]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return (
            r.left < -1 ||
            r.top < -1 ||
            r.bottom > innerHeight + 1 ||
            r.right > innerWidth + 1 ||
            !r.width
          );
        })
        .map((el) => el.id || el.outerHTML),
    );
    assert.deepEqual(outside, []);
  }
  await page.goto("http://127.0.0.1:3000/");
  await tap("#demo");
  if (!phone) {
    await tap("#expand");
    await page.waitForFunction(
      () => document.fullscreenElement?.id === "player",
    );
    await fits();
    await page.evaluate(() => document.exitFullscreen());
    await page.waitForFunction(
      () => !document.documentElement.classList.contains("pianoMode"),
    );
    assert.equal(
      await page.getAttribute("#expand", "aria-label"),
      "Full screen",
    );
  }
  // Even if a host denies native fullscreen, the expanded layout still works.
  await page.evaluate(() => {
    document.getElementById("player").requestFullscreen = () =>
      Promise.reject(new Error("Denied"));
  });
  await tap("#expand");
  await fits();
  assert.ok(await page.isVisible("#rotateHint"));
  assert.deepEqual(await notes(), ["E4"]);
  assert.deepEqual(await active(), [64]);
  assert.equal(await page.textContent(".noteTag strong"), "3");
  await tap("#play");
  await page.setViewportSize({ width: 844, height: 390 });
  await fits();
  assert.ok(await page.isHidden("#rotateHint"));
  await page.waitForFunction(() =>
    document.querySelector("#player").classList.contains("quiet"),
  );
  assert.ok(+(await page.inputValue("#seek")) > 0);
  await tap("#piano");
  assert.equal(await page.locator("audio").evaluate((el) => el.paused), false);
  await tap("#play");
  const step = await page.inputValue("#seek");
  await tap("#expand");
  assert.equal(await page.inputValue("#seek"), step);
  assert.ok(await page.isHidden("#nowPlaying"));
  await tap("#home");
  await tap("#help");
  await tap("#manual");
  await page.fill(
    "#notes",
    "LC3(5)+F#4(2):8 | ~LC3(5)+G4(3) - | LBb3(2)+C4(1)+E4(3)+G4(5)",
  );
  await tap("#save");
  await tap("#play");
  await tap("#expand");
  await page.setViewportSize({ width: 812, height: 290 });
  await fits();
  assert.deepEqual(await notes(), ["C3", "F#4"]);
  assert.deepEqual(await active(), [48, 66]);
  assert.deepEqual(await page.locator(".noteTag strong").allTextContents(), [
    "5",
    "2",
  ]);
  assert.equal(await page.textContent('.key[data-midi="66"] text'), "F#");
  assert.ok(await page.isVisible('.key[data-midi="66"] text'));
  for (const hand of ["left", "right"]) {
    const color = await page
      .locator('.noteTag[data-hand="' + hand + '"]')
      .evaluate((el) => getComputedStyle(el).backgroundColor);
    assert.equal(
      await page
        .locator('.key[data-hand="' + hand + '"] .face')
        .evaluate((el) => getComputedStyle(el).fill),
      color,
    );
  }
  if (process.env.SHOTS)
    await page.screenshot({
      path: process.env.SHOTS + "/p-full.png",
      scale: "css",
    });
  await tap("#next");
  await page.waitForFunction(
    () =>
      document.querySelector('.key[data-midi="67"]').dataset.hand === "right",
  );
  assert.deepEqual(await notes(), ["C3", "G4"]);
  assert.equal(await page.textContent(".held b"), "C3");
  await tap("#next");
  await page.waitForFunction(() => !document.querySelector(".key[data-hand]"));
  assert.equal(await page.textContent("#nowPlaying"), "Rest");
  await tap("#next");
  await page.waitForFunction(
    () => document.querySelectorAll(".key[data-hand]").length === 4,
  );
  assert.deepEqual(await notes(), ["Bb3", "C4", "E4", "G4"]);
  assert.deepEqual(await active(), [58, 60, 64, 67]);
  await page.setViewportSize({ width: 568, height: 320 });
  await fits();
  await tap('.key[data-midi="62"] .face');
  assert.deepEqual(await notes(), ["D4"]);
  await page.waitForFunction(
    () => document.querySelectorAll(".noteTag").length === 4,
  );
  await page.keyboard.press("Escape");
  assert.ok(await page.isHidden("#nowPlaying"));
  assert.equal(await page.inputValue("#seek"), "3");
  assert.ok(
    await page.locator("#home").evaluate((el) => !el.closest("[inert]")),
  );
  assert.deepEqual(errors, []);
  console.log(
    "Fullscreen, rotation, uninterrupted sound, key labels, held notes, chords, rests and exit passed.",
  );
} finally {
  await browser.close();
}
