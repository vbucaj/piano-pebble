import { whiteIndex } from "./notation.js";
const mix = (a, b, t) => a + (b - a) * t;
function smooth(x) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}
// Local coordinates for a right hand, in SVG units (46 per white key).
// Each digit has a knuckle, a maximum projected length and a limited
// sideways sweep. Mirror the entire pose for the left hand.
const digits = [
  { base: -58, length: 94, min: -179, max: -72, reach: 27 },
  { base: -50, length: 100, min: -99, max: -22, reach: 82 },
  { base: -14, length: 109, min: -49, max: 24, reach: 96 },
  { base: 22, length: 101, min: -1, max: 66, reach: 84 },
  { base: 54, length: 88, min: 46, max: 145, reach: 54 },
];
// The thumb opens from the palm and the outer knuckles fan slightly.
// Use the same pivot for the reach limit and the drawn finger.
export function knuckle(i, x) {
  const home = -10 + (i - 2) * 46;
  const spread = [0.57, 0.16, 0.08, 0.16, 0.24][i];
  return digits[i].base + (x - home) * spread;
}
const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi));
const keyHeight = (key) =>
  key && !Number.isInteger(whiteIndex(key.m)) ? 14 : 0;
const flexion = (i) => (i === 0 ? 8 : 10);

function lateralPose(contacts, compact) {
  // Side contact puts the thumb further out than a fifth upright digit.
  const home = compact ? [-80, -45, -10, 25, 60] : [-116, -54, -12, 30, 70];
  // Intersect the palm positions from which every contact is reachable.
  let lo = -Infinity,
    hi = Infinity,
    preferred = 0;
  for (const { i, x } of contacts) {
    lo = Math.max(lo, x - digits[i].max);
    hi = Math.min(hi, x - digits[i].min);
    preferred += x - home[i] + (i - 2) * 6;
  }
  if (lo > hi) return;
  const center = clamp(preferred / contacts.length, lo, hi);
  // Let the unplayed fingers follow a wide span without pulling them
  // all the way out to the chord's extremes.
  const spread = contacts.reduce(
    (s, { x, i }) => Math.max(s, Math.abs(x - center) - Math.abs(home[i])),
    0,
  );
  const tips = digits.map((digit, i) => {
    const contact = contacts.find((c) => c.i === i);
    const x = contact ? contact.x - center : home[i] + (i - 2) * spread * 0.22;
    return {
      x,
      contact,
      min: contact ? x : digit.min,
      max: contact ? x : digit.max,
    };
  });
  // Propagate space for idle fingers from both sides of a chord. Two
  // adjacent black/white contacts can be closer because they differ in depth.
  for (let i = 1; i < tips.length; i++) {
    const a = tips[i - 1],
      b = tips[i];
    b.gap =
      a.contact && b.contact && a.contact.black !== b.contact.black ? 23 : 34;
    b.min = Math.max(b.min, a.min + b.gap);
  }
  for (let i = 3; i >= 0; i--) {
    const a = tips[i],
      b = tips[i + 1];
    a.max = Math.min(a.max, b.max - b.gap);
  }
  if (tips.some((tip) => tip.min > tip.max)) return;
  return { center, tips };
}

function fit(contacts, compact, depth, black) {
  const layout = lateralPose(contacts, compact);
  if (!layout) return;
  const { center, tips } = layout;
  let back = -Infinity,
    front = Infinity,
    palm = depth + 26;
  for (const [i, tip] of tips.entries()) {
    tip.x = clamp(tip.x, tip.min, tip.max);
    const d = digits[i];
    // A sideways reach leaves less length for reaching up the keyboard.
    // Reserve the full press stroke even when planning an idle pose.
    tip.far =
      Math.sqrt(d.length ** 2 - (tip.x - knuckle(i, tip.x)) ** 2) - flexion(i);
    // A held thumb can pivot alongside the palm while the other
    // fingers play further up the keyboard.
    tip.near = i === 0 ? (tip.contact?.heldY != null ? -18 : 15) : 23;
    const c = tip.contact;
    if (!c) continue;
    const fixed = c.heldY ?? (c.black ? black + 4 : undefined);
    const adjacent = contacts.some(
      (other) => other.black && Math.abs(other.x - c.x) < 34,
    );
    tip.low = fixed ?? (adjacent ? black + 37 : black + 5);
    tip.high = fixed ?? depth + 3;
    back = Math.max(back, tip.low + tip.near);
    front = Math.min(front, tip.high + tip.far);
    if (c.black) palm = Math.min(palm, black + 4 + Math.max(70, d.reach + 6));
  }
  if (back > front) return;
  const y = clamp(palm, back, front);
  const fingers = tips.map((tip, i) => {
    const { contact, near, far } = tip;
    // Idle fingers curl part way back towards the white keys as the
    // palm moves forward to a sharp or flat.
    const curl = (depth + 26 - y) * 0.32;
    const rest = y - clamp(digits[i].reach - curl, near, far);
    return {
      x: center + tip.x,
      y: contact
        ? clamp(
            25 + ((202 - digits[i].reach) * depth) / 201,
            Math.max(tip.low, y - far),
            Math.min(tip.high, y - near),
          )
        : rest,
      key: contact?.key,
    };
  });
  return { center, y, fingers };
}

function pose(group, left, x, compact, shape, previous) {
  const dir = left ? -1 : 1;
  const contacts = group.map((key) => {
    const i = key.f - 1;
    const last = previous?.fingers[i];
    return {
      key,
      i,
      x: dir * x(key.m),
      black: !Number.isInteger(whiteIndex(key.m)),
      heldY: key.held && last?.key?.m === key.m ? last.y : undefined,
    };
  });
  // A scan or explicit fingering can ask for an impossible span. Keep
  // planted notes first, then as many other contacts as physically fit.
  // There are at most five fingers, so only 31 nonempty subsets.
  let best,
    score = 0;
  for (let mask = (1 << contacts.length) - 1; mask; mask--) {
    const subset = contacts.filter(
      (_, i) => mask & (1 << (contacts.length - 1 - i)),
    );
    const value = subset.reduce((s, c) => s + (c.heldY == null ? 1 : 6), 0);
    if (value <= score) continue;
    const frame = fit(subset, compact, shape?.depth ?? 201, shape?.black ?? 99);
    if (!frame) continue;
    score = value;
    best = frame;
    if (subset.length === contacts.length) break;
  }
  best.center *= dir;
  for (const f of best.fingers) f.x *= dir;
  best.roll = group.reduce((sum, k) => sum + k.f - 3, 0) / group.length;
  best.retreat = 0;
  best.extra = group.filter((k) => best.fingers[k.f - 1].key !== k);
  return best;
}
export function planHands(events, x, shape) {
  const hands = [];
  for (const left of [true, false]) {
    const groups = events.map((e) => e.keys.filter((k) => k.left === left));
    if (!groups.some((g) => g.length)) continue;
    let previous;
    const frames = groups.map((group, i) => {
      if (!group.length) {
        previous = null;
        return null;
      }
      const other = events[i].keys.filter((k) => k.left !== left);
      const close = other.some((k) =>
        group.some((g) => Math.abs(x(g.m) - x(k.m)) < 220),
      );
      previous = pose(group, left, x, close, shape, previous);
      return previous;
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
        extra: [],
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
        const shift = direction * Math.min(270, 46 - gap());
        hand.center += shift;
        for (const finger of hand.fingers) finger.x += shift;
        if (gap() < 40) hand.retreat = 195;
      }
    }
  }
  return hands;
}
// In an ascending right-hand scale (descending on the left), start
// bringing the thumb in while the previous finger still has the key.
// Reverse the sweep on the way back. Octave jumps are whole-hand moves.
function tuckThumb(left, a, b, remaining, travel, length, t, fingers) {
  const direction = left ? -1 : 1;
  const entering = !!b.fingers[0].key;
  const source = entering ? a : b;
  const target = entering ? b : a;
  if (source.fingers[0].key || !target.fingers[0].key) return;
  if (
    source.fingers.filter((f) => f.key).length !== 1 ||
    target.fingers.filter((f) => f.key).length !== 1
  )
    return;
  const from = source.fingers.find((f) => f.key);
  if (!from || from.key.f < 2 || from.key.f > 4) return;
  const step = direction * (target.fingers[0].x - from.x);
  if (step <= 0 || step > 69) return;
  const tuck = entering
    ? smooth((Math.min(length, travel * 1.8) - remaining) / travel) *
      (1 - smooth(t))
    : 4 * t * (1 - t);
  const center = mix(a.center, b.center, t);
  const thumb = fingers[0];
  const limit = Math.min(
    direction * center - 72,
    direction * fingers[1].x - 23,
  );
  thumb.x = direction * mix(direction * thumb.x, limit, tuck);
  thumb.y += tuck * 24;
}

// All parts of the hand share one travel curve. Interpolating two
// bounded knuckle-to-tip vectors keeps the entire stroke within reach.
export function interpolate(hand, index, seconds, length, nextIndex) {
  const a = hand.frames[index];
  const next = hand.frames[nextIndex];
  const b = next || a;
  const remaining = length - seconds;
  const distance = Math.hypot(b.center - a.center, b.y - a.y);
  const travel = Math.min(0.09 + distance / 1050, 0.36, length * 0.5);
  const t = next ? smooth(1 - remaining / travel) : 0;
  const arc = 4 * t * (1 - t);
  const held = a.fingers.map(
    (f, i) => next && b.fingers[i].key?.held && b.fingers[i].key.m === f.key?.m,
  );
  // Release before leaving the key. Pivot around any held fingertips
  // instead of lifting them along with the rest of the hand.
  const release = smooth(
    (remaining - (next ? travel : 0)) / Math.min(0.065, length * 0.2),
  );
  const press = smooth(seconds / Math.min(0.075, length * 0.3));
  const approach = smooth((seconds + 0.075) / 0.145);
  const prepare = smooth((0.075 - remaining) / 0.145) * t;
  const lift = held.some(Boolean) ? 0 : arc * Math.min(distance * 0.045, 9);
  const shift = mix(a.retreat, b.retreat, t) + lift;
  const fingers = a.fingers.map((f, i) => {
    const to = b.fingers[i];
    const contact = f.key ? (held[i] ? 1 : release) : 0;
    const down = contact * (f.key?.held ? 1 : press);
    const strike = f.key?.held ? 1 : Math.max(approach, press);
    const arrival = to.key?.held ? t : prepare;
    const flex = contact * strike + (to.key && !held[i] ? arrival : 0);
    return {
      x: mix(f.x, to.x, t),
      y:
        mix(f.y, to.y, t) +
        shift +
        (held[i] ? 0 : arc * (to.key ? 7 : 2)) -
        flex * flexion(i),
      // Height above the keys. Raise the next finger before the strike;
      // a sustained fingertip stays down as its neighbours move.
      elevation:
        mix(keyHeight(f.key), keyHeight(to.key), t) +
        (1 - down) * (12 + (held[i] ? 0 : arc * (to.key ? 18 : 6))),
      down,
      key: f.key,
    };
  });
  if (next) tuckThumb(hand.left, a, b, remaining, travel, length, t, fingers);
  const weight = Math.max(...fingers.map((f) => f.down));
  const bounce = a.fingers.some((f) => f.key && !f.key.held)
    ? smooth(seconds / 0.16) * smooth((0.52 - seconds) / 0.36) * release
    : 0;
  return {
    left: hand.left,
    center: mix(a.center, b.center, t),
    y: mix(a.y, b.y, t) + shift - weight * 2 - bounce * 3,
    height: lift * 1.8 - weight * 7 + bounce * 4,
    roll: mix(a.roll, b.roll, t),
    fingers,
    extra: a.extra.map((key) => ({
      key,
      down:
        (key.held ? 1 : press) *
        (next && b.extra.some((k) => k.held && k.m === key.m) ? 1 : release),
    })),
  };
}

// A tap, seek or restart can interrupt any pose, including a moving hand.
export function transition(from, to, progress) {
  // For a new position, release before moving and land after arriving.
  const moving = from.center !== to.center || from.y !== to.y;
  const t = moving ? smooth((progress - 0.15) / 0.7) : smooth(progress);
  for (const prop of ["center", "y", "roll", "height"])
    to[prop] = mix(from[prop], to[prop], t);
  to.fingers.forEach((finger, i) => {
    const start = from.fingers[i];
    for (const prop of ["x", "y", "elevation"])
      finger[prop] = mix(start[prop], finger[prop], t);
    finger.down =
      moving && start.key?.m !== finger.key?.m
        ? start.down * smooth(1 - progress / 0.15) +
          finger.down * smooth((progress - 0.85) / 0.15)
        : mix(start.down, finger.down, t);
  });
  return to;
}
