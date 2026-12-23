import { knuckle } from "./motion.js";

// Approximate lengths in the keyboard's scale (one white key = 46).
// From MCP to fingertip pad. The thumb has one interphalangeal joint,
// and moves from the side of the hand, below the four knuckles.
export const bones = [
  [49, 44],
  [66, 40, 27],
  [73, 45, 29],
  [68, 42, 27],
  [55, 33, 26],
];

// For a given bend at the first joint, couple the outer joint to it.
// Solve in the vertical plane passing through the knuckle and contact.
// u measures horizontal distance along the finger, z height above the key.
function arc([a, b, c = 0], bend) {
  const end = 1.6 * bend;
  const u = a + b * Math.cos(bend) + c * Math.cos(end);
  const z = b * Math.sin(bend) + c * Math.sin(end);
  return { u, z, length: Math.hypot(u, z) };
}

function flex(links, span, height) {
  let open = 0,
    closed = links.length === 2 ? 1.45 : 1.86;
  // Settle the knuckle on a long reach, arch it on a short one.
  const rise = (length) => Math.sqrt(Math.max(0, length ** 2 - span ** 2));
  const dz = Math.min(
    rise(arc(links, 0).length),
    Math.max(rise(arc(links, closed).length), height),
  );
  const distance = Math.hypot(span, dz);
  for (let step = 0; step < 18; step++) {
    const mid = (open + closed) / 2;
    if (arc(links, mid).length > distance) open = mid;
    else closed = mid;
  }
  const bend = (open + closed) / 2;
  const end = arc(links, bend);
  const angle = Math.atan2(dz, span) - Math.atan2(end.z, end.u);
  const joints = [{ u: 0, z: dz }];
  for (const [j, length] of links.entries()) {
    const pitch = angle + [0, 1, 1.6][j] * bend;
    const prev = joints.at(-1);
    joints.push({
      u: prev.u + length * Math.cos(pitch),
      z: prev.z - length * Math.sin(pitch),
    });
  }
  return joints;
}

// Rotate the thumb's bending plane outwards around the line between
// its base and the pad. Neither endpoint moves when the thumb turns.
function thumbHinge(x, y, dx, dy, span, joints) {
  const [{ z: rise }, { u, z }] = joints;
  const distance = Math.hypot(span, rise);
  const offset = (u * rise + (z - rise) * span) / distance;
  const turn = 0.37;
  const side = offset * Math.sin(turn);
  const drop = (offset * (1 - Math.cos(turn))) / distance;
  const along = span - u + rise * drop;
  return {
    x: x - (along * dx + side * dy) / span,
    y: y + (along * dy - side * dx) / span,
    z: z - span * drop,
  };
}

export function articulate(pose) {
  const sign = pose.left ? -1 : 1;
  return pose.fingers.map((finger, i) => {
    const x = (finger.x - pose.center) * sign,
      y = finger.y - pose.y;
    const base = knuckle(i, x);
    const dx = x - base;
    // The thumb's metacarpal rotates forward for black keys.
    const root =
      i === 0
        ? Math.min(42, y + Math.sqrt(89 ** 2 - dx ** 2))
        : [0, 0, -5, 0, 10][i] + (i - 2) * pose.roll;
    const span = Math.hypot(dx, root - y);
    const height =
      [47, 72, 78, 71, 57][i] +
      pose.height -
      finger.elevation -
      (i - 2) * pose.roll * 2;
    const joints = flex(bones[i], span, height);
    return {
      x,
      y,
      base,
      root,
      span,
      joints,
      hinge: i === 0 ? thumbHinge(x, y, dx, root - y, span, joints) : undefined,
      angle: (Math.atan2(dx, root - y) * 180) / Math.PI,
    };
  });
}
