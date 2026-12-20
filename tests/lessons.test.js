import test from "node:test";
import assert from "node:assert/strict";
import { buildLesson, books } from "../src/lessons.js";
import { scan, guess } from "../src/scanner.js";
test("Each prepared measure contains four beats", () => {
  books.forEach(([name], i) => {
    const song = buildLesson(i);
    assert.equal(song.at(-1).bar, [8, 8, 8, 8, 16, 4][i], name);
    for (const events of Object.values(
      Object.groupBy(song, (event) => event.bar),
    ))
      assert.equal(
        events.reduce((beats, event) => beats + event.b, 0),
        4,
        name,
      );
  });
});
test("Best Friends uses both middle fingers in measure two", () => {
  assert.deepEqual(
    buildLesson(0)
      .find((e) => e.bar === 2)
      .keys.map((k) => [k.left, k.f, k.m]),
    [
      [true, 3, 60],
      [false, 3, 67],
    ],
  );
});
test("March changes fingers and hands without changing pitch", () => {
  const notes = buildLesson(1);
  assert.ok(notes.every((n) => n.keys[0].m === 60));
  assert.deepEqual(
    notes.filter((e) => e.beat === 1).map((e) => e.keys[0].f),
    [1, 2, 3, 3, 1, 2, 3, 3],
  );
  assert.ok(notes.every((n) => n.keys[0].left === n.bar > 4));
});
test("A Ten-Second Song repeats softly", () =>
  assert.ok(
    buildLesson(2).every((e) => e.dynamic === (e.bar > 4 ? "p" : "f")),
  ));
test("Manual exercise keeps note lengths", () =>
  assert.deepEqual(
    buildLesson(-1, "C D G2").map((e) => [e.keys[0].m, e.b]),
    [
      [60, 1],
      [62, 1],
      [67, 2],
    ],
  ));
test("A blank image returns no suggestion", () => {
  const image = {
    width: 120,
    height: 100,
    getContext: () => ({
      getImageData: () => ({ data: new Uint8ClampedArray(48000).fill(255) }),
    }),
  };
  assert.equal(guess(image), -1);
  assert.equal(scan(image), "");
});
