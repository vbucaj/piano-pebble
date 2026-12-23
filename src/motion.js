import { whiteIndex } from "./notation.js";
const mix = (a, b, t) => a + (b - a) * t;
function smooth(x) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}
const reach = [-91, -44, 0, 42, 82];
const heights = [184, 150, 138, 148, 167];
function pose(group, left, x, spacing, shape) {
  const dir = left ? -1 : 1;
  const center =
    group.reduce((s, k) => s + x(k.m) - dir * reach[k.f - 1] * spacing, 0) /
    group.length;
  const active = group
    .map((k) => ({ i: k.f - 1, x: x(k.m) }))
    .sort((a, b) => a.i - b.i);
  const roll = group.reduce((sum, k) => sum + k.f - 3, 0) / group.length;
  const fingers = reach.map((offset, i) => {
    const key = group.find((k) => k.f === i + 1);
    // Fit free fingers between contacts on either side of a chord.
    const low = active.filter((a) => a.i < i).at(-1),
      high = active.find((a) => a.i > i);
    let px = center + dir * offset * spacing;
    if (key) px = x(key.m);
    else if (low && high)
      px = mix(low.x, high.x, (i - low.i) / (high.i - low.i));
    else if (low) px = low.x + dir * (offset - reach[low.i]) * spacing;
    else if (high) px = high.x + dir * (offset - reach[high.i]) * spacing;
    const black = key && !Number.isInteger(whiteIndex(key.m));
    const y = black
      ? (shape?.black ?? 99) + 4
      : 25 + (heights[i] - 25) * ((shape?.depth ?? 201) / 201);
    return { x: px, y, key };
  });
  const blackReach = group.some((k) => !Number.isInteger(whiteIndex(k.m)))
    ? -23
    : 0;
  return {
    center: center + dir * (12 + roll * 3),
    y: 15 + (shape?.depth ?? 201) + blackReach,
    roll,
    fingers,
    retreat: 0,
  };
}
export function planHands(events, x, shape) {
  const hands = [];
  for (const left of [true, false]) {
    const groups = events.map((e) => e.keys.filter((k) => k.left === left));
    if (!groups.some((g) => g.length)) continue;
    const frames = groups.map((group, i) => {
      if (!group.length) return null;
      const other = events[i].keys.filter((k) => k.left !== left);
      const close = other.some((k) =>
        group.some((g) => Math.abs(x(g.m) - x(k.m)) < 220),
      );
      return pose(group, left, x, close ? 0.78 : 1, shape);
    });
    let last = frames.find(Boolean);
    for (let i = 0; i < frames.length; i++) {
      if (frames[i]) {
        last = frames[i];
        continue;
      }
      // Let a resting hand stay near its keys unless it blocks the active hand.
      frames[i] = {
        ...last,
        fingers: last.fingers.map((f) => ({ ...f, key: null })),
        retreat: 0,
      };
    }
    hands.push({ left, frames });
  }
  if (hands.length === 2) {
    for (let i = 0; i < events.length; i++) {
      const [l, r] = hands.map((h) => h.frames[i]);
      // Leave room between thumbs when both hands take turns on one key.
      const gap = () => r.fingers[0].x - l.fingers[0].x;
      if (gap() >= 46) continue;
      for (const hand of [l, r]) {
        if (hand.fingers.some((f) => f.key)) continue;
        const direction = hand === l ? -1 : 1;
        const shift = direction * Math.min(240, 46 - gap());
        hand.center += shift;
        for (const finger of hand.fingers) finger.x += shift;
        if (gap() < 40) hand.retreat = 195;
      }
    }
  }
  return hands;
}
// seconds is relative to the hammer strike. The wrist starts to shift
// just before the next beat. Contact points on held notes remain fixed.
export function interpolate(hand, index, seconds, length, nextIndex) {
  const a = hand.frames[index],
    b = hand.frames[nextIndex] || a;
  const remaining = length - seconds;
  const travel = Math.min(0.26, length * 0.45);
  const t = smooth(1 - remaining / travel);
  const arc = 4 * t * (1 - t);
  const wrist = smooth(1 - remaining / (travel * 1.13));
  const distance = Math.abs(a.center - b.center);
  // Begin reaching down just before impact. Match the end of one frame
  // to the start of the next, even when a finger repeats the same note.
  const approach = smooth((seconds + 0.075) / 0.145);
  const prepare =
    nextIndex == null ? 0 : smooth((0.075 - remaining) / 0.145) * t;
  const press = smooth(seconds / Math.min(0.075, length * 0.3));
  const release = smooth(remaining / Math.min(0.18, length * 0.38));
  const retreat = mix(a.retreat, b.retreat, t);
  const fingers = a.fingers.map((f, i) => {
    const to = b.fingers[i];
    const held = nextIndex != null && to.key?.held && to.key.m === f.key?.m;
    const contact = f.key ? (held ? 1 : release) : 0;
    const down = contact * (f.key?.held ? 1 : press);
    const flex =
      contact * (f.key?.held ? 1 : approach) + (to.key && !held ? prepare : 0);
    const lift =
      held || nextIndex == null
        ? 0
        : arc * ((to.key ? 10 : 2) + Math.min(distance * 0.06, 12));
    return {
      x: mix(f.x, to.x, t),
      y: mix(f.y, to.y, t) + retreat + lift - flex * (i === 0 ? 12 : 16),
      down,
      key: f.key,
    };
  });
  // The wrist follows the fingertip, then rebounds as the hand relaxes.
  const impulse =
    smooth(seconds / 0.16) * smooth((0.52 - seconds) / 0.36) * release;
  const bounce = a.fingers.some((f) => f.key && !f.key.held) ? impulse : 0;
  const weight = Math.max(...fingers.map((f) => f.down));
  for (const [i, finger] of fingers.entries()) {
    if (!finger.key) finger.y -= bounce * (4 - Math.abs(i - 2));
  }
  return {
    left: hand.left,
    center:
      mix(a.center, b.center, wrist) + bounce * a.roll * (hand.left ? -2 : 2),
    y:
      mix(a.y, b.y, wrist) +
      retreat -
      weight * 4 -
      bounce * 6 +
      (nextIndex == null ? 0 : arc * (4 + Math.min(9, distance * 0.04))),
    roll: mix(a.roll, b.roll, wrist),
    fingers,
  };
}

// A tap, seek or restart can interrupt any pose, including a moving hand.
export function transition(from, to, progress) {
  const t = smooth(progress);
  for (const prop of ["center", "y", "roll"])
    to[prop] = mix(from[prop], to[prop], t);
  to.fingers.forEach((finger, i) => {
    for (const prop of ["x", "y", "down"])
      finger[prop] = mix(from.fingers[i][prop], finger[prop], t);
  });
  return to;
}
