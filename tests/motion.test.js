import test from "node:test";
import assert from "node:assert/strict";
import { parseExercise, whiteIndex } from "../src/notation.js";
import { planHands, interpolate, transition, knuckle } from "../src/motion.js";

const x = (m) => 46 * whiteIndex(m);
function checkReach({ left, center, y, fingers }) {
  const lengths = [94, 100, 109, 101, 88];
  let previous = -Infinity;
  for (const [i, f] of fingers.entries()) {
    const local = (left ? -1 : 1) * (f.x - center);
    const length = Math.hypot(local - knuckle(i, local), f.y - y);
    assert.ok(length <= lengths[i] + 1e-6, `finger ${i + 1} reached ${length}`);
    assert.ok(local - previous >= 23 - 1e-6, "fingers crossed or crowded");
    previous = local;
  }
}

test("a leap releases the key before carrying the whole hand across the keyboard", () => {
  for (const side of ["R", "L"]) {
    const [hand] = planHands(parseExercise(`${side}A0(3) ${side}C8(3)`), x);
    const [a, b] = hand.frames;
    const offset = a.fingers[2].x - a.center;
    let moving = 0;
    for (let i = 0; i <= 100; i++) {
      const pose = interpolate(hand, 0, i / 100, 1, 1);
      checkReach(pose);
      assert.ok(Math.abs(pose.fingers[2].x - pose.center - offset) < 1e-6);
      if (pose.center !== a.center && pose.center !== b.center) {
        moving++;
        assert.equal(pose.fingers[2].down, 0);
      }
    }
    assert.ok(moving > 20);
  }
});

test("a held thumb stays planted as the wrist pivots to a sharp and an octave", () => {
  for (const side of ["R", "L"]) {
    const other = side === "R" ? "5" : "3";
    const sharp = side === "R" ? "F#4" : "F#3";
    for (const end of [sharp + "(4)", "C" + other + "(5)"]) {
      const [hand] = planHands(
        parseExercise(`${side}C4(1) ~${side}C4(1)+${side}${end}`),
        x,
      );
      assert.equal(hand.frames[1].extra.length, 0);
      const start = interpolate(hand, 0, 0.1, 1, 1);
      const finish = interpolate(hand, 1, 0, 1, null);
      assert.ok(
        Math.hypot(finish.center - start.center, finish.y - start.y) > 20,
      );
      for (let j = 10; j <= 100; j++) {
        const pose = interpolate(hand, 0, j / 100, 1, 1);
        assert.deepEqual(pose.fingers[0], start.fingers[0]);
        checkReach(pose);
      }
      assert.equal(finish.fingers[0].y, start.fingers[0].y);
      assert.equal(finish.fingers[0].down, 1);
    }
  }
});

test("wide chords, black keys, rests and interrupted motion stay within reach", () => {
  const song = parseExercise(
    "C4(1)+C5(5) C#4(1) F#4(2)+A4(3)+C#5(5) - C4(1)+C#4(2) C5(5) C#5(5)",
  );
  for (const shape of [
    undefined,
    { depth: 240, black: 76 },
    { depth: 155, black: 120 },
  ]) {
    const [hand] = planHands(song, x, shape);
    const from = interpolate(hand, 0, 0.49, 0.6, 1);
    for (const [i, frame] of hand.frames.entries()) {
      assert.equal(frame.extra.length, 0);
      for (const f of frame.fingers) if (f.key) assert.equal(f.x, x(f.key.m));
      for (let j = 0; j <= 60; j++) {
        const pose = interpolate(hand, i, j / 100, 0.6, i + 1);
        checkReach(pose);
        checkReach(transition(from, pose, j / 60));
      }
    }
  }
});

test("an impossible chord keeps all note cues and prioritizes the planted finger", () => {
  const song = parseExercise("C4(1) ~C4(1)+E4(3)+C7(5)");
  const [hand] = planHands(song, x);
  const pose = interpolate(hand, 1, 0.12, 0.6, null);
  checkReach(pose);
  assert.deepEqual(
    pose.fingers.filter((f) => f.key).map((f) => f.key),
    song[1].keys.slice(0, 2),
  );
  assert.deepEqual(pose.extra, [{ key: song[1].keys[2], down: 1 }]);
});
