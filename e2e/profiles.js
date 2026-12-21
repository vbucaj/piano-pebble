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
  const enter = async (name) => {
    await page.fill("#entry", name);
    await tap("#confirmEntry");
  };
  const shot = async (name) => {
    assert.ok(
      await page.evaluate(() => document.body.scrollWidth <= innerWidth),
      name + " overflows screen",
    );
    if (process.env.SHOTS)
      await page.screenshot({ path: process.env.SHOTS + "/" + name + ".png" });
  };
  await page.goto("http://127.0.0.1:3000/");
  await shot("welcome");
  await tap("#demo");
  await tap("#next");
  await tap("#keep");
  await shot("create");
  await enter("Maya");
  await enter("My first song");
  assert.equal(await page.textContent("#keepLabel"), "Saved");
  await tap("#next");
  await tap("#ask");
  await tap("#savePlan");
  assert.match(await page.textContent("#planLabel"), /Added/);
  await tap("#tutor [data-dismiss]");
  await tap("#home");
  await shot("plan");
  await page.reload();
  assert.match(await page.textContent("#hello"), /Maya/);
  assert.match(await page.textContent("#shelf"), /Step 3/);
  await shot("shelf");
  await tap(".resumePiece");
  assert.equal(await page.inputValue("#seek"), "2");
  await tap("#next");
  await page.selectOption("#speed", ".75");
  await tap("#home");
  await tap("#plansTab");
  await tap(".planCard summary");
  assert.match(await page.textContent(".planCard details"), /Parent tip/);
  await tap(".planCard .primary");
  assert.match(await page.textContent("#cue"), /Round 1/);
  await page.selectOption("#speed", "1.25");
  assert.match(await page.textContent("#cue"), /1\.25×/);
  await tap("#completePlan");
  await tap("#leaveDrill");
  assert.equal(await page.inputValue("#seek"), "3");
  assert.equal(await page.inputValue("#speed"), ".75");
  await tap("#home");
  assert.match(await page.textContent(".planCount"), /1 of 1/);
  await tap(".suggestion .primary");
  assert.match(await page.textContent(".planCount"), /1 of 2/);
  await tap("#profiles");
  await tap("#newProfile");
  await enter("Jonah");
  assert.ok(await page.isHidden("#desk"));
  assert.ok(await page.isHidden("#resume"));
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
  await tap("#ask");
  await tap("#savePlan");
  await enter("C and G");
  await tap("#tutor [data-dismiss]");
  await page.reload();
  assert.equal(await page.textContent("#hello"), "Hi, Jonah!");
  assert.doesNotMatch(await page.textContent("#shelf"), /first song/);
  assert.ok(
    !(await page.evaluate(() =>
      JSON.stringify(localStorage).includes("data:image"),
    )),
  );
  await tap(".resumePiece");
  await tap("#play");
  await page.waitForFunction(() => +document.querySelector("#seek").value > 0);
  assert.match(await page.textContent("#guide"), /G4/);
  await tap("#home");
  await tap("#profiles");
  await shot("profiles");
  await tap("#people .row:first-child .pickLearner");
  assert.match(await page.textContent("#shelf"), /first song/);
  assert.doesNotMatch(await page.textContent("#shelf"), /C and G/);
  await tap("#plansTab");
  assert.match(await page.textContent(".planCount"), /1 of 2/);
  await tap("#lessonsTab");
  await tap(".practiceRow .icon");
  await enter("Renamed");
  assert.match(await page.textContent("#shelf"), /Renamed/);
  await tap(".practiceRow .icon");
  await tap("#removeItem");
  await tap("#confirmEntry");
  assert.ok(await page.isHidden("#desk"));
  await tap("#profiles");
  await tap("#people .row:first-child .link");
  await tap("#removeItem");
  await tap("#confirmEntry");
  assert.equal(await page.textContent("#profileLabel"), "Profiles");
  await page.reload();
  assert.ok(await page.isVisible("#welcome"));
  assert.deepEqual(errors, []);
  console.log(
    "Profiles, saved photo playback, bookmarks, practice tasks, switching and removal passed.",
  );
} finally {
  await browser.close();
}
