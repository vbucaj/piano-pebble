import assert from "node:assert/strict";
import test from "node:test";
import { parseExercise } from "../src/notation.js";
import { passage } from "../src/together.js";
import { books, buildLesson } from "../src/lessons.js";

test("practice uses actual measure edges, including pickups and silent measures", () => {
  const song = parseExercise("C4 | D4 E4 F4:2 | -:3 | LC3+G4");
  for (const [pos, first, end] of [
    [0, 0, 1],
    [1, 1, 4],
    [3, 1, 4],
    [4, 4, 5],
    [5, 5, 6],
  ]) {
    const part = passage(song, pos);
    assert.deepEqual([part.first, part.end], [first, end]);
  }
  assert.match(passage(song, 4).question, /quiet/);
  assert.match(passage(song, 5).listen, /start together/);
});

test("a child can replay each part and progress through every sample", () => {
  for (const id of books.keys()) {
    const song = buildLesson(id);
    let cursor = 0;
    while (cursor < song.length) {
      const part = passage(song, cursor);
      assert.equal(part.first, cursor);
      assert.ok(part.end > cursor);
      assert.deepEqual(passage(song, part.end - 1), part);
      cursor = part.end;
    }
    assert.equal(cursor, song.length);
  }
});

test("parent cues describe the selected part, including finger changes and holds", () => {
  const song = parseExercise(
    "C4 D4 E4:2 | C4 C4 | C4(1) C4(2) | E4 - G4 | LC3+E4 ~LC3+F4 | G4 F4 | D4 A4",
  );
  for (const [pos, expected] of [
    [0, /2 steady beats/],
    [3, /between taps/],
    [5, /finger changes/],
    [7, /quiet/],
    [10, /stays lit/],
    [12, /lower/],
    [14, /higher/],
  ]) {
    assert.match(passage(song, pos).listen, expected);
  }
});
