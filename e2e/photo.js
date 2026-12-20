import { chromium } from "playwright";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error));
  await page.goto("http://127.0.0.1:3000/");
  assert.ok(await page.isVisible("#welcome"));
  assert.ok(await page.isHidden("#lesson"));
  await page.click("#help");
  await page.click("#helpDemo");
  assert.ok(await page.isVisible("#play"));
  assert.ok(await page.isHidden("#score"));
  assert.ok(await page.isHidden("#library"));
  await page.click("#next");
  await page.click("#home");
  await page.click("#resume");
  assert.equal(await page.inputValue("#seek"), "1");
  await page.click("#home");
  await page.click("#add");
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    page.click("#choose"),
  ]);
  await chooser.setFiles(
    fileURLToPath(new URL("./dancing-kites.png", import.meta.url)),
  );
  assert.ok(await page.isHidden("#editor"));
  await page.waitForFunction(
    () =>
      document.querySelector("#title").textContent === "Your photo lesson" ||
      document.querySelector("#error").textContent,
    {},
    { timeout: 190000 },
  );
  assert.equal(await page.textContent("#error"), "");
  assert.equal(
    (await page.inputValue("#notes")).replace(/\s+/g, " "),
    "E4+LC3 ~LC3+F4 G4+LG3 ~LG3+A4 | G4+E4+LC3:2 F4+D4+LG3:2 | E4+LF3 ~LF3+D4 C4+LG3 ~LG3+D4 | C4+LC3:4",
  );
  assert.equal(await page.textContent("#side"), "Both hands");
  await page.click("#play");
  await page.waitForFunction(() =>
    document.querySelector("#guide").textContent.includes("F4"),
  );
  await page.click("#play");
  await page.click("#edit");
  await page.fill("#notes", "C4+E4:2 -:2 | F#4 ~F#4+LA3 A4 B4");
  await page.click("#save");
  await page.click("#next");
  assert.match(await page.textContent("#guide"), /Lift your fingers/);
  await page.click("#next");
  assert.match(await page.textContent("#guide"), /F#4/);
  assert.deepEqual(errors, []);
  console.log(
    "Photo recognition, playback, corrections and navigation passed.",
  );
} finally {
  await browser.close();
}
