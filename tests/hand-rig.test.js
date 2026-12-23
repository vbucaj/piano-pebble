import test from "node:test";
import assert from "node:assert/strict";
import { articulate, bones } from "../src/hand-rig.js";
import { planHands, interpolate, transition } from "../src/motion.js";
import { parseExercise, whiteIndex } from "../src/notation.js";

const x = (m) => whiteIndex(m) * 46;
function checkJoints(pose) {
  for (const [i, { joints, span }] of articulate(pose).entries()) {
    // In each finger's bending plane the final pad must meet its target.
    const end = joints.at(-1);
    assert.ok(Math.hypot(end.u - span, end.z) < 0.001);
    for (const [j, length] of bones[i].entries()) {
      const a = joints[j],
        b = joints[j + 1];
      assert.ok(a.z >= 0);
      assert.ok(Math.abs(Math.hypot(a.u - b.u, a.z - b.z) - length) < 1e-6);
    }
  }
}

test("the thumb pivots lower, the middle finger is longest and the little finger is shorter", () => {
  const [hand] = planHands(parseExercise("E4(3)"), x);
  const rig = articulate(interpolate(hand, 0, 0.2, 0.6, null));
  assert.deepEqual(
    rig.map((d) => d.joints.length - 1),
    [2, 3, 3, 3, 3],
  );
  const [thumb, index, middle, ring, little] = rig;
  assert.ok(thumb.root > index.root + 25 && thumb.angle < -25);
  assert.ok(
    middle.y < index.y &&
      middle.y < ring.y &&
      ring.y < little.y &&
      little.y < thumb.y,
  );
  assert.ok(little.span < 0.85 * index.span);
});

test("finger links retain length through presses, wide spans, black keys and interrupted travel", () => {
  const song = parseExercise(
    "LC3(5)+C4(1)+C5(5) ~LC3(5)+C#4(1) LF#3(2)+E4(3) LG3(1)+F4(1) LC3(5)+C4(1)+E4(3)+G4(5)",
  );
  for (const layout of [
    undefined,
    { depth: 155, black: 120 },
    { depth: 240, black: 76 },
  ]) {
    for (const hand of planHands(song, x, layout)) {
      const from = interpolate(hand, 0, 0.42, 0.5, 1);
      for (let i = 0; i < song.length; i++) {
        for (let tick = 0; tick <= 40; tick++) {
          const pose = interpolate(hand, i, tick / 80, 0.5, i + 1);
          checkJoints(pose);
          checkJoints(transition(from, pose, tick / 40));
        }
      }
    }
  }
});

test("scale turns prepare the thumb while the middle finger is still planted on either hand", () => {
  for (const phrase of ["E4(3) F4(1)", "LE3(3) LD3(1)"]) {
    const [hand] = planHands(parseExercise(phrase), x);
    const start = interpolate(hand, 0, 0.15, 0.6, 1);
    const pivot = interpolate(hand, 0, 0.3, 0.6, 1);
    assert.equal(start.center, pivot.center);
    assert.ok(Math.abs(start.fingers[0].x - pivot.fingers[0].x) > 8);
    assert.equal(pivot.fingers[2].down, 1);
    assert.equal(pivot.fingers[2].x, start.fingers[2].x);
    const landing = interpolate(hand, 1, 0.1, 0.6, null).fingers[0];
    assert.equal(landing.x, x(landing.key.m));
    assert.equal(landing.elevation, 0);
  }
});

test("turning the thumb preserves the pad position and both segment lengths", () => {
  for (const phrase of [
    "E4(3) F4(1) ~F4(1)+F5(5) C#4(1)",
    "LE3(3) LD3(1) ~LD3(1)+LD2(5) LF#3(1)",
  ]) {
    const [hand] = planHands(parseExercise(phrase), x);
    for (const [index, frame] of hand.frames.entries()) {
      for (let tick = 0; tick <= 60; tick++) {
        const pose = interpolate(hand, index, tick / 100, 0.6, index + 1);
        const [thumb] = articulate(pose);
        const { base, root, hinge, joints } = thumb;
        const first = Math.hypot(
          hinge.x - base,
          hinge.y - root,
          hinge.z - joints[0].z,
        );
        const last = Math.hypot(hinge.x - thumb.x, hinge.y - thumb.y, hinge.z);
        assert.ok(Math.abs(first - bones[0][0]) < 0.001);
        assert.ok(Math.abs(last - bones[0][1]) < 0.001);
        if (frame.fingers[0].key && pose.fingers[0].down === 1) {
          const contact = pose.center + (hand.left ? -thumb.x : thumb.x);
          assert.ok(Math.abs(contact - x(frame.fingers[0].key.m)) < 1e-6);
        }
      }
    }
  }
});
