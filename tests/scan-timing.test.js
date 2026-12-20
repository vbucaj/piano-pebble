import test from "node:test";
import assert from "node:assert/strict";
import { fitScannedRests, prepareScan } from "../src/scan-timing.js";
import { parseExercise } from "../src/notation.js";

test("a scanner's 64-beat rest doesn't block the surrounding lesson", () => {
  const input =
    "LC3+LG3 ~LG3+LD3 ~LG3+LE3:2 | LC3 ~LC3+LE3 ~LC3+LG3 ~LC3+LE3 | LBb2 ~LBb2+LE3 ~LBb2+LG3 ~LBb2+LE3 | LA2 ~LA2+LF3 ~LA2+LA3 ~LA2+LF3 | LG3+LG2 LF3+LB2 LE3+LC3:2 | -:64 | C4:4";
  const { text, adjusted } = fitScannedRests(input);
  assert.deepEqual(adjusted, [6]);
  const events = parseExercise(text);
  assert.equal(events.at(-2).b, 4);
  assert.deepEqual(events.at(-2).keys, []);
  assert.equal(events.at(-1).bar, 7);
  assert.equal(events[1].keys[0].held, true);
  assert.deepEqual(fitScannedRests(text), { text, adjusted: [] });
});
test("only unused beats become rests, including in other meters", () => {
  assert.equal(fitScannedRests("E4:2 -:64 G4", [4]).text, "E4:2 - G4");
  assert.equal(fitScannedRests("C4:4 -:64", [4]).text, "C4:4");
  assert.equal(fitScannedRests("-:64 | E4:3", [3, 3]).text, "-:3 |\nE4:3");
  assert.equal(fitScannedRests("A4:3 | C4 -:64").text, "A4:3 |\nC4 -:2");
  assert.equal(fitScannedRests("C4 -:64 C4:0.5", [3]).text, "C4 -:1.5 C4:0.5");
});
test("manual validation and correct rhythms stay intact", () => {
  for (const text of [
    "E4:2 -:2 | F4 G4 -:2",
    "C4:64",
    "C4 -:0",
    "-:32 | G4",
    "A4:0.25 ~A4+E4:0.75",
  ]) {
    assert.deepEqual(fitScannedRests(text), { text, adjusted: [] });
  }
  assert.throws(() => parseExercise("C4 -:64"), { token: "-:64" });
  assert.throws(() => parseExercise("C4:64"));
  assert.throws(
    () => parseExercise(fitScannedRests("-:64").text),
    /Add at least one note/,
  );
});

test("scan preparation validates the whole score, including pitched durations and small gaps", () => {
  const raw =
    "LC3+LG3 ~LG3+LD3 ~LG3+LE3:2 | -:64 | C4+E4:64 G4 | -:0.0001 D4 ~D4:0.0001 E4:0.01";
  const { text, events, notice } = prepareScan(raw, [4, 4, 3, 4]);
  assert.match(notice, /3 measures/);
  assert.equal(
    text.replace(/\s+/g, " "),
    "LC3+LG3 ~LG3+LD3 ~LG3+LE3:2 | -:4 | C4+E4:2 G4 | D4 E4:0.03",
  );
  assert.deepEqual(events, parseExercise(text));
  assert.equal(events[1].keys[0].held, true);
  assert.equal(prepareScan(text).notice, "");
});

test("conflicting reader fingering can be replaced without changing notes", () => {
  const scan = prepareScan("C4(1)+G4(1) | LC3(2)+D4");
  assert.match(scan.notice, /finger/);
  assert.deepEqual(scan.events, parseExercise("C4+G4 | LC3+D4"));
  assert.throws(() => parseExercise("C4(1)+G4(1)"), /different fingers/);
  assert.throws(() => prepareScan("C4+D4+E4+F4+G4+A4"), /crop/);
  assert.throws(() => prepareScan("-:64"), /Add at least one note/);
});
