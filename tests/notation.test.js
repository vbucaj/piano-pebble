import test from "node:test";
import assert from "node:assert/strict";
import { parseExercise, whiteIndex } from "../src/notation.js";
test("Two-hand steps include held notes, accidentals and rests", () => {
  const song = parseExercise("E4+LC3 ~LC3+F#4 -:2 | Bb4:0.5");
  assert.deepEqual(
    song.map((e) => e.keys.map((k) => k.m)),
    [[64, 48], [48, 66], [], [70]],
  );
  assert.ok(song[1].keys[0].held);
  assert.equal(song[1].keys[0].f, song[0].keys[1].f);
  assert.equal(song[3].bar, 2);
  assert.equal(song[3].b, 0.5);
  assert.equal(whiteIndex(66), 3.5);
});
test("Fingers follow the phrase and respect overrides", () => {
  const song = parseExercise("LC3 LD3 LE3 LF3 LG3 | C4(3)");
  assert.deepEqual(
    song.map((e) => e.keys[0].f),
    [5, 4, 3, 2, 1, 3],
  );
});
test("Reject malformed notes, duplicate pitches and empty scans", () => {
  for (const input of [
    "",
    "-:2",
    "C4:0",
    "A9",
    "C4+LC4",
    "C4(1)+E4(1)",
    "C4:Infinity",
    "<script>",
  ])
    assert.throws(() => parseExercise(input));
});
