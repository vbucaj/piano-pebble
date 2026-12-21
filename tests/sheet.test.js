import assert from "node:assert/strict";
import test from "node:test";
import { parseExercise } from "../src/notation.js";
import { buildLesson } from "../src/lessons.js";
import { staffPage, staffPosition, rhythmName } from "../src/sheet/staff.js";

test("Middle C sits on the ledger line outside either staff", () => {
  assert.equal(staffPosition(60, false), -1);
  assert.equal(staffPosition(60, true), 11);
  assert.equal(staffPosition(67, false), 3);
  assert.equal(staffPosition(55, true), 8);
});

test("A quarter and a half on the same key have distinct heads and durations", () => {
  assert.equal(rhythmName(1), "Quarter");
  assert.equal(rhythmName(2), "Half");
  const { html } = staffPage(parseExercise("C4 C4:2"));
  assert.deepEqual(
    [...html.matchAll(/<ellipse .*?cy="(.*?)".*?fill="(.*?)"/g)].map((m) =>
      m.slice(1),
    ),
    [
      ["74", "currentColor"],
      ["74", "white"],
    ],
  );
});

test("Held notes keep their highlight as the other hand moves", () => {
  const { html } = staffPage(parseExercise("LC3+E4 ~LC3+F4 -:2 | C4:2"));
  assert.match(html, /data-from="0" data-through="1" data-hand="left"/);
  assert.match(html, /data-from="1" data-through="1" data-hand="right"/);
  assert.equal(html.match(/class="noteHalo"/g).length, 4);
  assert.equal(html.match(/class="beatColumn"/g).length, 4);
});

test("The complete parade reflows at bar boundaries while keeping every step in order", () => {
  const song = buildLesson(4);
  const portrait = staffPage(song);
  const wide = staffPage(song, 518 / 208);
  assert.equal(portrait.html.match(/class="staffLine"/g).length, 4);
  assert.equal(wide.html.match(/class="staffLine"/g).length, 2);
  for (const page of [portrait, wide]) {
    const steps = [...page.html.matchAll(/data-jump="(\d+)"/g)].map(
      (m) => +m[1],
    );
    assert.deepEqual(
      steps,
      song.map((_, i) => i),
    );
    assert.equal(page.html.match(/class="staffMeasure"/g).length, 16);
  }
  assert.ok(
    +wide.viewBox.split(" ")[3] < +portrait.viewBox.split(" ")[3] * 0.5,
  );
});
