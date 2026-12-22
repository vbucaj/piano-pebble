import assert from "node:assert/strict";
// Keep this test independent of credentials. The server adapter has its own
// tests for Responses, moderation, and the music-only API contract.
export async function tutorChecks(page) {
  const requests = [];
  const tip = {
    intro: "Practice keeping one key down while the other hand moves.",
    step: "Keep your left finger on C3 and play F4 with your right hand.",
    measure: "The higher notes move up one key at a time.",
    parent: "Listen for the low sound underneath the higher notes.",
    exercise: "Try just the right hand and say each note as you play.",
    speed: 0.75,
    hand: "right",
    repeats: 2,
  };
  await page.route("**/api/tutor", (route) => {
    const req = route.request();
    if (req.method() === "GET")
      return route.fulfill({ json: { available: true } });
    requests.push(req.postDataJSON());
    if (requests.length === 1) return route.fulfill({ status: 502, json: {} });
    return route.fulfill({ json: tip });
  });
  await page.evaluate(() => {
    window.speechSynthesis.speak = (u) => {
      window.spokenTip = u.text;
    };
  });
  await page.click("#ask");
  await page.waitForSelector("#generate");
  assert.match(await page.textContent("#tutorStatus"), /Built-in/);
  assert.equal(requests.length, 0);
  await page.click('[data-topic="parent"]');
  assert.match(await page.textContent("#answer"), /finger staying down/);
  await page.click("#generate");
  await page.waitForFunction(
    () => document.querySelector("#generate").textContent === "Try again",
  );
  assert.match(await page.textContent("#tutorStatus"), /unavailable/);
  await page.click("#generate");
  await page.waitForFunction(() =>
    document
      .querySelector("#tutorStatus")
      .textContent.startsWith("Here’s my tip"),
  );
  assert.equal(requests.length, 2);
  assert.equal(
    requests[1].steps[requests[1].focus].notes.some((n) => n.midi === 65),
    true,
  );
  assert.ok(!JSON.stringify(requests[1]).includes("data:image"));
  assert.equal(await page.textContent("#answer"), tip.parent);
  await page.click('[data-topic="step"]');
  assert.equal(await page.textContent("#pattern"), tip.measure);
  assert.match(await page.textContent("#plan"), /Right hand · ¾ speed · Twice/);
  const position = await page.inputValue("#seek");
  await page.click("#listen");
  assert.equal(
    await page.evaluate(() => window.spokenTip),
    [tip.step, tip.measure, tip.exercise].join(" "),
  );
  await page.click("#listen");
  await page.click("#tryTask");
  assert.equal(await page.textContent("#hint"), tip.exercise);
  assert.equal(await page.locator("#lh").count(), 0);
  assert.equal(await page.locator("#rh").count(), 1);
  await page.waitForFunction(() =>
    document.querySelector("#cue").textContent.includes("Round 2"),
  );
  await page.waitForFunction(() =>
    document.querySelector("#play").textContent.includes("Replay"),
  );
  assert.equal(await page.inputValue("#seek"), "3");
  await page.click("#leaveDrill");
  assert.equal(await page.inputValue("#seek"), position);
  assert.equal(await page.locator("#lh").count(), 1);
  assert.equal(await page.inputValue("#speed"), "1");
  await page.click("#ask");
  assert.equal(await page.textContent("#answer"), tip.step);
  assert.equal(requests.length, 2);
  await page.keyboard.press("Escape");
  await page.unroute("**/api/tutor");
}
