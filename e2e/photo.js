import { tutorChecks } from "./tutor.js";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  ignoreDefaultArgs: ["--mute-audio"],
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
  await page.click("#ask");
  assert.match(await page.textContent("#answer"), /right hand/);
  await page.click('[data-topic="step"]');
  assert.match(await page.textContent("#answer"), /right middle finger/);
  await page.click("#tryTask");
  assert.match(await page.textContent("#cue"), /Round 1 of 2/);
  await page.click("#leaveDrill");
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
  await page.click("#sheetToggle");
  assert.equal(await page.textContent("#sheetSource"), "Show photo");
  assert.equal(
    await page.getAttribute(".beatColumn.current", "data-jump"),
    "0",
  );
  assert.ok(await page.isHidden("#sheetImage"));
  await page.click("#sheetSource");
  assert.equal(await page.textContent("#sheetSource"), "Follow notes");
  assert.equal(
    await page.getAttribute("#sheetPage", "viewBox"),
    "0 0 2080 1000",
  );
  assert.equal(await page.textContent("#lineLabel"), "Line 1");
  assert.equal(await page.getAttribute(".playhead.current", "data-from"), "0");
  const spots = page.locator(".photoSpot.current");
  assert.equal(await spots.count(), 2);
  const firstNote = page.locator('.photoSpot.current[data-hand="right"]');
  assert.ok(Math.abs(+(await firstNote.getAttribute("cx")) - 418) < 10);
  assert.ok(Math.abs(+(await firstNote.getAttribute("cy")) - 354) < 10);
  await page.click("#play");
  await page.waitForFunction(() =>
    document.querySelector("#guide").textContent.includes("F4"),
  );
  assert.ok(+(await firstNote.getAttribute("cx")) > 450);
  assert.equal(await page.textContent("#measureLabel"), "Measure 1 · Beat 2");
  // Inspect the media signal while a recognized lesson is playing.
  const peak = await page.evaluate(async () => {
    const audio = document.querySelector("audio");
    if (audio.paused || audio.muted) return 0;
    const ctx = new AudioContext();
    await ctx.resume();
    const stream = audio.captureStream();
    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    source.connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    let peak = 0;
    for (let i = 0; i < 12; i++) {
      await new Promise((resolve) => setTimeout(resolve, 25));
      analyser.getFloatTimeDomainData(samples);
      peak = Math.max(peak, ...samples.map(Math.abs));
    }
    stream.getTracks().forEach((track) => track.stop());
    await ctx.close();
    return peak;
  });
  assert.ok(peak > 0.005, "Expected a piano signal during playback");
  await page.click("#sound");
  assert.equal(await page.locator("audio").evaluate((a) => a.muted), true);
  await page.click("#sound");
  assert.equal(await page.locator("audio").evaluate((a) => a.muted), false);
  await page.click("#play");
  assert.equal(await page.locator("audio").evaluate((a) => a.paused), true);
  await page.click('.photoSpot[data-jump="10"]');
  assert.equal(
    await page.getAttribute("#sheetPage", "viewBox"),
    "0 0 2080 1000",
  );
  assert.equal(await page.getAttribute(".playhead.current", "data-from"), "10");
  assert.equal(await page.textContent("#measureLabel"), "Measure 4 · Beat 1");
  // Seek to the exact step before exercising the tutor on a real scan.
  await page.locator("#seek").evaluate((input) => {
    input.value = "1";
    input.dispatchEvent(new Event("input"));
  });
  await page.click("#sheetSource");
  assert.equal(await page.textContent("#sheetSource"), "Show photo");
  await page.click("#sheetToggle");
  await tutorChecks(page);
  await page.click("#edit");
  await page.fill("#notes", "C4+E4:2 -:2 | F#4 ~F#4+LA3 A4 B4");
  await page.click("#save");
  await page.click("#next");
  assert.match(await page.textContent("#guide"), /Lift your fingers/);
  await page.click("#next");
  assert.match(await page.textContent("#guide"), /F#4/);
  // A browser refusal should leave the lesson at its current step and explain why.
  await page.evaluate(() => {
    document.querySelector("audio").play = () =>
      Promise.reject(new DOMException("Blocked", "NotAllowedError"));
  });
  const step = await page.inputValue("#seek");
  await page.click("#play");
  await page.waitForFunction(() =>
    document.querySelector("#cue").textContent.includes("Sound couldn’t start"),
  );
  assert.equal(await page.inputValue("#seek"), step);
  assert.equal((await page.textContent("#play")).trim(), "Play");
  // Retry while native play() is still blocked, using the alternate clock.
  await page.click("#play");
  await page.waitForFunction(
    (step) => document.querySelector("#seek").value !== step,
    step,
    { timeout: 5000 },
  );
  await page.click("#home");
  await page.reload();
  await page.click("#demo");
  await page.evaluate(() => {
    document.querySelector("audio").play = () => new Promise(() => {});
  });
  await page.click("#play");
  await page.waitForFunction(
    () =>
      document
        .querySelector("#cue")
        .textContent.includes("Sound couldn’t start"),
    null,
    { timeout: 7000 },
  );
  assert.equal((await page.textContent("#play")).trim(), "Play");
  await page.click("#play");
  await page.waitForFunction(
    () => +document.querySelector("#seek").value > 0,
    null,
    { timeout: 5000 },
  );
  assert.deepEqual(errors, []);
  console.log(
    "Photo recognition, playback, tutor practice, corrections and navigation passed.",
  );
} finally {
  await browser.close();
}
