import assert from "node:assert/strict";
import { chromium, devices, webkit } from "playwright";

const phone = !!process.env.WEBKIT_PATH;
const browser = await (phone ? webkit : chromium).launch({
  executablePath: phone ? process.env.WEBKIT_PATH : process.env.CHROMIUM_PATH,
});
try {
  const page = await browser.newPage(devices["iPhone 15"]);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e));
  page.setDefaultTimeout(9000);
  const tap = (id) => page.tap("#" + id);
  const turn = async (position) => {
    await page.waitForSelector("#advance");
    assert.equal(await page.textContent("#phase"), "Your turn!");
    assert.ok(await page.isVisible("#familyCue.yourTurn"));
    assert.equal(await page.textContent("#play"), "Hear again");
    assert.equal(await page.inputValue("#seek"), position);
    assert.equal(
      await page.getAttribute(".beatColumn.current", "data-jump"),
      position,
    );
    assert.ok(await page.locator("audio").evaluate((el) => el.paused));
  };
  await page.goto("http://127.0.0.1:3000/");
  await tap("demo");
  assert.equal(await page.getAttribute("#together", "aria-pressed"), "true");
  assert.match(await page.textContent("#say"), /up or down/);
  assert.equal(await page.textContent("#partCount"), "Part 1 of 4");
  assert.equal(await page.textContent("#middleC"), "Middle C");
  assert.equal(await page.textContent("#sheetAction"), "Hide sheet");
  await tap("sheetToggle");
  assert.equal(await page.textContent("#sheetAction"), "Show sheet");
  assert.equal(
    await page.getAttribute("#sheetToggle", "aria-expanded"),
    "false",
  );
  await tap("sheetToggle");
  assert.equal(
    await page.getAttribute("#sheetToggle", "aria-expanded"),
    "true",
  );
  // Switching playback modes should not rescale or move the score.
  const layout = () =>
    page.evaluate(() => {
      const bounds = (selector) => {
        const { x, y, width, height } = document
          .querySelector(selector)
          .getBoundingClientRect();
        return [x + scrollX, y + scrollY, width, height].map(Math.round);
      };
      return {
        sheet: bounds("#sheetDrawing"),
        note: bounds("#sheetDrawing ellipse"),
        keyboard: bounds("#pianoCase"),
        lines: document.querySelectorAll(".staffLine").length,
      };
    });
  await page.evaluate(() => document.fonts.ready);
  for (const [width, height] of [
    [1280, 800],
    [320, 568],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForFunction(
      () => document.querySelectorAll(".staffLine").length === 1,
    );
    const guided = await layout();
    await tap("through");
    assert.deepEqual(await layout(), guided);
    await tap("together");
  }
  await tap("parentHelp");
  assert.equal(
    await page.getAttribute('[data-topic="parent"]', "aria-pressed"),
    "true",
  );
  await page.tap("#tutor [data-dismiss]");
  assert.deepEqual(
    await page
      .locator("#speed optgroup")
      .evaluateAll((groups) => groups.map((group) => group.label)),
    ["Slow", "Normal", "Fast"],
  );
  await page.selectOption("#speed", "1.25");
  await tap("play");
  await page.waitForFunction(
    () => document.getElementById("seek").value === "1",
  );
  await turn("0");
  await page.evaluate(() => {
    document.getElementById("player").requestFullscreen = () =>
      Promise.reject(new Error("Unavailable"));
  });
  await tap("expand");
  for (const [width, height] of [
    [844, 390],
    [812, 282],
    [568, 320],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForFunction(
      () => document.getElementById("player").clientWidth === innerWidth,
    );
    for (const id of ["advance", "play", "speed", "prev", "next", "expand"]) {
      await page.waitForFunction((id) => {
        const el = document.getElementById(id);
        const r = el.getBoundingClientRect();
        return (
          r.left >= 0 &&
          r.right <= innerWidth + 1 &&
          r.bottom <= innerHeight + 1 &&
          el.contains(
            document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2),
          )
        );
      }, id);
    }
  }
  await tap("play");
  await page.waitForSelector("#advance", { state: "hidden" });
  await turn("0");
  await tap("advance");
  await turn("4");
  assert.equal(await page.textContent("#partCount"), "Part 2 of 4");
  await tap("expand");
  await page.setViewportSize({ width: 390, height: 844 });
  await tap("home");
  await tap("help");
  await tap("manual");
  await page.fill("#notes", "C4:0.5 | LC3+E4 ~LC3+F4");
  await tap("save");
  await turn("0");
  await tap("advance");
  await turn("1");
  assert.match(await page.textContent("#hint"), /stays lit/);
  assert.equal(await page.textContent("#advance"), "Finish");
  await tap("advance");
  assert.equal(await page.textContent("#phase"), "You did it! 🎉");
  assert.equal(await page.textContent("#play"), "Practice again");
  assert.equal(await page.textContent("#advance"), "Hear full song");
  assert.ok(await page.isVisible("#familyCue img"));
  await tap("play");
  await turn("0");
  assert.equal(await page.textContent("#partCount"), "Part 1 of 2");
  await tap("advance");
  await turn("1");
  await tap("advance");
  await tap("advance");
  assert.equal(await page.getAttribute("#through", "aria-pressed"), "true");
  await page.waitForFunction(
    () => document.getElementById("play").textContent === "Replay",
  );
  assert.equal(await page.inputValue("#seek"), "2");
  assert.ok(await page.isHidden("#familyCue"));
  await tap("together");
  assert.equal(await page.inputValue("#seek"), "0");
  assert.deepEqual(
    await page.evaluate(() => [localStorage.length, sessionStorage.length]),
    [0, 0],
  );
  assert.deepEqual(errors, []);
  console.log(
    "Family prompts, pauses, replay, advancement, fullscreen, completion and guest privacy passed.",
  );
} finally {
  await browser.close();
}
