import { names } from "./lessons.js";
// Layout suggestions only. The adult confirms the title before using a transcription.
export function guess(c) {
  let w = c.width,
    h = c.height;
  if (w / h > 2) return -1;
  let p = c.getContext("2d").getImageData(0, 0, w, h).data;
  let blue = 0,
    green = 0,
    red = 0,
    orange = 0,
    yellow = 0,
    center = 0,
    left = 0;
  for (let y = Math.floor(h * 0.085); y < h * 0.41; y += 2)
    for (let x = Math.floor(w * 0.24); x < w * 0.91; x += 2) {
      let j = 4 * (y * w + x),
        r = p[j],
        g = p[j + 1],
        b = p[j + 2];
      if (x > w * 0.58) {
        if (b > r + 42 && b > g + 14) blue++;
        if (g > r + 24 && g > b - 12) green++;
        if (r > g + 60 && g < 105) red++;
        if (r > b + 65 && g > b + 30 && g > 85) yellow++;
      }
      if (r > g + 45 && g > b + 10 && g < 140) {
        orange++;
        if (x < w * 0.53) left++;
        if (x > w * 0.54 && x < w * 0.73) center++;
      }
    }
  let unit = (w * h) / 40000;
  if (blue > 33 * unit) return 1;
  if (green > 48 * unit && red > 9 * unit && yellow < 15 * unit) return 3;
  if (red > 35 * unit && yellow > 16 * unit) return 2;
  if (
    orange > 3 * unit &&
    (left > unit * 1.2 || blue > unit || center < orange * 0.65)
  ) {
    return blue < unit ? 51 : 4;
  }
  if (center > unit * 2 && center > orange * 0.7) return 0;
  return -1;
}

export function scan(canvas) {
  const w = canvas.width,
    h = canvas.height,
    p = canvas.getContext("2d").getImageData(0, 0, w, h).data,
    ink = new Uint8Array(w * h);
  for (let i = 0; i < ink.length; i++)
    ink[i] = p[i * 4] + p[i * 4 + 1] + p[i * 4 + 2] < 585;
  let best = 0,
    staff;
  for (let shift = -Math.round(w * 0.08); shift <= w * 0.08; shift++) {
    let rows = new Int32Array(h);
    for (let x = 0; x < w; x += 3) {
      let off = Math.round(shift * (x / w - 0.5));
      for (let y = 0; y < h; y++) if (ink[y * w + x]) rows[y - off]++;
    }
    let lines = [];
    for (let y = 0; y < h; y++)
      if (rows[y] > w * 0.105) {
        let a = y;
        while (rows[y + 1] > w * 0.105) y++;
        lines.push((a + y) / 2);
      }
    for (let i = 4; i < lines.length; i++) {
      let r = lines.slice(i - 4, i + 1),
        d = (r[4] - r[0]) / 4;
      if (
        d < 5 ||
        d > w * 0.08 ||
        r.some((v, j) => Math.abs(v - r[0] - j * d) > d * 0.14)
      )
        continue;
      let quality = r.reduce((sum, v) => sum + rows[Math.round(v)], 0);
      if (quality > best) {
        best = quality;
        staff = { bottom: r[4], d, shift };
      }
    }
  }
  if (!staff) return "";
  let { bottom, d, shift } = staff;
  function at(x, y) {
    return ink[Math.round(y + shift * (x / w - 0.5)) * w + Math.round(x)] || 0;
  }
  let candidates = [];
  for (let x = d; x < w - d; x += Math.max(1, d / 10)) {
    for (let n = 0; n < 5; n++) {
      let y = bottom + (1 - n / 2) * d,
        inside = 0,
        out = 0;
      for (let a of [-0.36, -0.18, 0, 0.18, 0.36])
        for (let b of [-0.29, -0.18, 0.18, 0.29])
          inside += at(x + a * d, y + (b - a * 0.2) * d);
      for (let a of [-0.3, 0, 0.3])
        for (let b of [-0.74, 0.74]) out += at(x + a * d, y + b * d);
      let stem = 0;
      for (let a = 0.42; a < 0.85; a += 0.05) {
        let total = 0;
        for (let b = 0.6; b < 2.7; b += 0.1) total += at(x + a * d, y - b * d);
        stem = Math.max(total, stem);
      }
      let rim = 0,
        center = 0;
      for (let a of [-0.24, 0, 0.24])
        for (let sign of [-1, 1]) {
          rim += at(x + a * d, y + (sign * 0.45 - a * 0.22) * d);
          center += at(x + a * d, y + (sign * 0.13 - a * 0.22) * d);
        }
      let open =
        center <= 2 &&
        rim >= 4 &&
        at(x - 0.59 * d, y + 0.12 * d) &&
        at(x + 0.59 * d, y - 0.12 * d);
      if ((inside >= 16 || open) && out <= 2 && stem >= 14)
        candidates.push({
          x,
          n,
          open,
          q: (open ? 17 : inside) - out + stem * 0.25,
        });
    }
  }
  let found = [];
  for (let a of candidates.sort((a, b) => b.q - a.q))
    if (found.every((b) => Math.abs(a.x - b.x) > 1.25 * d)) found.push(a);
  return found
    .sort((a, b) => a.x - b.x)
    .map((a) => names[a.n] + (a.open ? "2" : ""))
    .join(" ");
}
