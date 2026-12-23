import test from "node:test";
import assert from "node:assert/strict";
import { measurePiano, validLayout } from "../src/piano-layout.js";
import { whiteIndex } from "../src/notation.js";
import { planHands } from "../src/motion.js";

test("trace a full keyboard starting on A with dark end blocks", () => {
  const width = 872,
    height = 136;
  const data = new Uint8Array(width * height * 4);
  for (let y = 40; y < 128; y++) {
    for (let x = 0; x < 832; x++) {
      const natural = (Math.floor((x + 8) / 16) + 5) % 7;
      if (x % 16 === 15) continue;
      if (
        y < 92 &&
        x > 8 &&
        x < 824 &&
        natural !== 0 &&
        natural !== 3 &&
        (x % 16 < 5 || x % 16 >= 11)
      )
        continue;
      data.fill(240, 4 * (y * width + x + 20), 4 * (y * width + x + 21));
    }
  }
  const layout = measurePiano({ data, width, height });
  assert.ok(validLayout(layout));
  assert.equal(layout.first, 5);
  assert.equal(layout.count, 52);
  assert.equal(layout.depth, 240);
  assert.ok(!validLayout({ ...layout, count: 53 }));
  // Shift both edges down across the frame, add a row of stickers
  // and leave a busy background above the instrument.
  const scene = new Uint8Array(width * 360 * 4);
  for (let x = 0; x < width; x++) {
    const offset = 90 + Math.floor(x * 0.035);
    for (let y = 0; y < 136; y++) {
      const i = 4 * ((y + offset) * width + x);
      const source = 4 * (y * width + x);
      if (y > 96 && y < 108 && x % 16 < 10) continue;
      scene.set(data.subarray(source, source + 4), i);
    }
    for (let y = 0; y < 76; y++)
      if (x % 91 < 60)
        scene.fill(180, 4 * (y * width + x), 4 * (y * width + x + 1));
  }
  const tilted = measurePiano({ data: scene, width, height: 360 });
  assert.equal(tilted.first, 5);
  assert.equal(tilted.count, 52);
  assert.ok(Math.abs(tilted.black - layout.black) < 10);
  assert.throws(
    () => measurePiano({ data: data.fill(0), width, height }),
    /trace/,
  );
});

test("finger contacts follow key depth without moving the notes", () => {
  const song = [
    {
      keys: [
        { left: false, m: 61, f: 2 },
        { left: false, m: 64, f: 4 },
      ],
    },
  ];
  const pose = (shape) =>
    planHands(song, (m) => whiteIndex(m) * 46, shape)[0].frames[0].fingers;
  const original = pose();
  const matched = pose({ depth: 170, black: 120 });
  assert.deepEqual(
    matched.map((f) => f.x),
    original.map((f) => f.x),
  );
  assert.equal(matched[1].key.m, 61);
  assert.equal(matched[3].key.m, 64);
  assert.equal(matched[1].y, 124);
  assert.ok(matched[3].y < original[3].y);
});
