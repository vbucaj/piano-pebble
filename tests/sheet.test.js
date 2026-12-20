import assert from "node:assert/strict";
import test from "node:test";
import { parseExercise } from "../src/notation.js";
import { photoMarkup } from "../src/sheet/page.js";
import { locateNotes, staffPosition } from "../src/sheet/locations.js";
import { buildLesson } from "../src/lessons.js";
import { staffPage, rhythmName } from "../src/sheet/staff.js";

function system(top, notes) {
  return [{ top, bottom: top + 120, space: 10, notes }];
}

test("Middle C sits on the ledger line outside either staff", () => {
  assert.equal(staffPosition(60, false), -1);
  assert.equal(staffPosition(60, true), 11);
  assert.equal(staffPosition(67, false), 3);
  assert.equal(staffPosition(55, true), 8);
});

test("Printed notes follow attacks in reading order, including a held bass note and a rest", () => {
  const events = parseExercise("LC3+E4 ~LC3+F4 -:2 | C4:2");
  const sheet = [
    system(250, [[50, 300, -1]]),
    system(50, [
      [140, 85, 2],
      [80, 90, 1],
      [81, 155, 4],
    ]),
  ];
  const positions = locateNotes(events, sheet);
  assert.deepEqual(
    positions.map((s) => s.points.map((p) => p.x)),
    [[81, 80], [81, 140], [], [50]],
  );
  assert.equal(positions[1].points[0].held, true);
  assert.equal(positions[1].points[0].left, true);
  assert.equal(positions[3].line, 1);
});

test("An extra attack, missing chord member or pitch mismatch disables photo tracking", () => {
  const sheet = [
    system(0, [
      [50, 50, -1],
      [90, 30, 3],
    ]),
  ];
  for (const text of ["C4", "C4 G4+C4", "G4 C4", "C4 G4 C4"])
    assert.equal(locateNotes(parseExercise(text), sheet), null);
  assert.equal(locateNotes(parseExercise("C4"), null), null);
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

test("After cropping, both lines and their markers stay on the full page", () => {
  const song = parseExercise("C4 G4 | E4 F4");
  const locations = locateNotes(song, [
    system(10, [
      [30, 60, -1],
      [80, 40, 3],
    ]),
    system(180, [
      [45, 220, 1],
      [100, 215, 2],
    ]),
  ]);
  const page = photoMarkup(song, {
    width: 400,
    height: 540,
    offset: 95,
    locations,
  });
  assert.equal(page.viewBox, "0 0 400 540");
  assert.match(page.html, /translate\(0 95\)/);
  assert.equal(page.html.match(/class="measureGuide"/g).length, 2);
  assert.equal(page.html.match(/class="playhead"/g).length, 4);
  assert.match(page.html, /data-jump="2" [^>]+cx="45" cy="220"/);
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
