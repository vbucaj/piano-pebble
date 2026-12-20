import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readBank, renderAudio, leadIn } from "../src/render-audio.js";
import { buildLesson, books } from "../src/lessons.js";
import { parseExercise, whiteIndex } from "../src/notation.js";
import { planHands, interpolate } from "../src/motion.js";

const bank = readBank(
  new Uint8Array(
    readFileSync(new URL("../assets/salamander.bin", import.meta.url)),
  ),
);
const x = (m) => whiteIndex(m) * 46;
test("the piano and motion share the same notes, rests and clock", () => {
  const { times, wav } = renderAudio(bank, parseExercise("C4 - E4+G4:2"), 0.5);
  assert.deepEqual(times, [leadIn, leadIn + 0.5, leadIn + 1, leadIn + 2]);
  assert.equal(new TextDecoder().decode(wav.slice(0, 4)), "RIFF");
  const pcm = new Int16Array(wav.buffer, 44);
  const peak = (t) =>
    Math.max(
      ...pcm
        .slice(Math.round(t * 22050), Math.round((t + 0.07) * 22050))
        .map(Math.abs),
    );
  assert.equal(peak(0), 0);
  assert.ok(peak(leadIn) > 500);
  assert.equal(peak(leadIn + 0.7), 0);
  assert.ok(peak(leadIn + 1) > 500);
});
test("held notes have no new attack and the finger stays down", () => {
  const events = parseExercise("C4 ~C4");
  assert.deepEqual(
    renderAudio(bank, events, 0.5).wav,
    renderAudio(bank, parseExercise("C4:2"), 0.5).wav,
  );
  const [hand] = planHands(events, x);
  const finger = events[0].keys[0].f - 1;
  assert.equal(interpolate(hand, 0, 0.49, 0.5, 1).fingers[finger].down, 1);
  assert.equal(interpolate(hand, 1, 0, 0.5, null).fingers[finger].down, 1);
  assert.equal(interpolate(hand, 1, 0.5, 0.5, null).fingers[finger].down, 0);
});
test("a repeated note lifts the finger before striking again", () => {
  const [hand] = planHands(parseExercise("C4 C4"), x);
  const tip = (i, t) => interpolate(hand, i, t, 0.6, i ? null : 1).fingers[0];
  assert.ok(tip(0, 0.5).y > tip(0, 0.2).y + 6);
  assert.equal(tip(0, 0.6).down, 0);
  assert.equal(tip(1, 0.1).down, 1);
});
test("wrists and fingertips move continuously through all sample lessons", () => {
  for (const id of books.keys()) {
    const events = buildLesson(id);
    const hands = planHands(events, x);
    for (const hand of hands) {
      for (let i = 1; i < events.length; i++) {
        const before = interpolate(hand, i - 1, 0.6, 0.6, i);
        const after = interpolate(hand, i, 0, 0.6, i + 1);
        assert.ok(
          Math.abs(before.center - after.center) < 0.001 &&
            Math.abs(before.y - after.y) < 0.001,
        );
        before.fingers.forEach((f, j) => {
          assert.ok(
            Math.abs(f.x - after.fingers[j].x) < 0.001 &&
              Math.abs(f.y - after.fingers[j].y) < 0.001,
          );
        });
      }
    }
  }
});
test("resting thumbs stay clear during the middle C handoff", () => {
  const [l, r] = planHands(buildLesson(1), x);
  l.frames.forEach((f, i) =>
    assert.ok(r.frames[i].fingers[0].x - f.fingers[0].x >= 40),
  );
});
