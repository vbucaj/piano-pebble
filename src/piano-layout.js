const median = (values) =>
  values.sort((a, b) => a - b)[Math.floor(values.length / 2)];
const clamp = (v, min, max) => Math.round(Math.max(min, Math.min(max, v)));

export function validLayout(v) {
  const between = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
  return (
    v &&
    between(v.count, 5, 52) &&
    between(v.first, 0, 6) &&
    between(v.depth, 155, 240) &&
    between(v.black, 76, v.depth - 35) &&
    between(v.width, 18, 30) &&
    (v.zoom === undefined || typeof v.zoom === "boolean")
  );
}

// Black keys sit over these white-key boundaries within each octave.
// Real sharps are offset a little to give the fingers more space.
const boundaries = [1, 2, 4, 5, 6];
const gaps = [1, 2, 1, 1, 2];
function findKeys(row, threshold) {
  const runs = [];
  for (let i = 0; i < row.length;) {
    if (row[i] >= threshold) {
      i++;
      continue;
    }
    const start = i;
    while (row[i] < threshold) i++;
    if (i - start >= 3) runs.push({ x: (start + i) / 2, w: i - start });
  }
  let best;
  for (let i = 0; i + 3 < runs.length; i++) {
    for (let phase = 0; phase < 5; phase++) {
      const first = runs[i];
      let pitch = (runs[i + 1].x - first.x) / gaps[phase];
      if (pitch < 6 || first.w < pitch * 0.28 || first.w > pitch * 0.95)
        continue;
      const keys = [first];
      let units = 0;
      for (let j = i + 1; j < runs.length; j++) {
        const r = runs[j];
        if (r.w < pitch * 0.25) continue;
        const gap = gaps[(phase + keys.length - 1) % 5];
        if (
          r.w > pitch * 1.04 ||
          Math.abs((r.x - keys.at(-1).x) / pitch - gap) > 0.46
        )
          break;
        units += gap;
        keys.push(r);
        pitch = (r.x - first.x) / units;
      }
      if (
        keys.length < 4 ||
        units === keys.length - 1 ||
        keys.length <= (best?.keys.length || 0)
      )
        continue;
      // Measure the end keys on this same scan line, before perspective
      // changes their spacing towards the front of the instrument.
      function margin(key, dir) {
        let x = Math.round(key.x + (dir * key.w) / 2);
        while (x >= 0 && x < row.length && Math.abs(x - key.x) < pitch * 3.5) {
          if (
            row[x] < threshold &&
            row[x + dir * Math.round(pitch * 0.22)] < threshold &&
            Math.abs(x - key.x) > pitch * 0.6
          )
            break;
          x += dir;
        }
        return clamp(Math.abs(x - key.x) / pitch, 1, 3);
      }
      const left = margin(first, -1),
        right = margin(keys.at(-1), 1);
      best = {
        keys,
        threshold,
        pitch,
        count: units + left + right,
        first: (boundaries[phase] - left + 7) % 7,
      };
    }
  }
  return best;
}

export function measurePiano({ data, width, height }) {
  const gray = new Uint8Array(width * height);
  for (let i = 0; i < gray.length; i++)
    gray[i] = (data[i * 4] + 2 * data[i * 4 + 1] + data[i * 4 + 2]) / 4;
  const retry = Error(
    "We couldn’t trace the keys. Try a closer photo with the full length of the keys visible and at least two groups of black keys.",
  );
  // Prefer the middle of the strongest run of rows so sloping end
  // keys are fully visible, away from the rear edge and key tips.
  const candidates = [];
  let longest = 0;
  for (let y = 0; y < height; y += Math.max(1, Math.floor(height / 150))) {
    const row = gray.subarray(y * width, (y + 1) * width);
    const sorted = row.slice().sort();
    const dark = sorted[Math.floor(width * 0.15)],
      light = sorted[Math.floor(width * 0.8)];
    if (light - dark < 48) continue;
    for (const fraction of [0.35, 0.5]) {
      const match = findKeys(row, dark + (light - dark) * fraction);
      if (!match || match.keys.length < longest) continue;
      if (match.keys.length > longest) {
        longest = match.keys.length;
        candidates.length = 0;
      }
      candidates.push({ ...match, y });
    }
  }
  const best = candidates[Math.floor(candidates.length / 2)];
  if (!best) throw retry;
  const { keys, threshold, pitch, y, first, count } = best;
  // Measure near the middle, where the apparent sideways motion of
  // the keys is smallest. A band spans both groups of an octave.
  const mid = (keys[0].x + keys.at(-1).x) / 2;
  const half = Math.min(3.5 * pitch, (keys.at(-1).x - keys[0].x) / 2);
  const l = Math.round(mid - half),
    r = Math.round(mid + half);
  function darkFraction(line) {
    let n = 0;
    for (let x = l; x < r; x++) if (gray[line * width + x] < threshold) n++;
    return n / (r - l);
  }
  let top = y,
    end = y;
  while (top && darkFraction(top - 1) < 0.81) top--;
  const low = darkFraction(y) * 0.55;
  while (end < height && darkFraction(end) > low && darkFraction(end) < 0.81)
    end++;
  // Stickers may cover a few rows of white keys. Stop only at a
  // sustained dark edge below the key fronts.
  let bottom = end;
  while (bottom < height) {
    if (
      darkFraction(bottom) > 0.8 &&
      (bottom + Math.round(pitch * 0.4) >= height ||
        darkFraction(bottom + Math.round(pitch * 0.4)) > 0.8)
    )
      break;
    bottom++;
  }
  const length = bottom - top;
  if (
    end - top < pitch * 0.65 ||
    bottom - end < pitch * 0.35 ||
    length > pitch * 10 ||
    count < 5 ||
    count > 53
  )
    throw retry;
  const depth = clamp((46 * length) / pitch, 155, 240);
  const central = keys.filter((k) => Math.abs(k.x - mid) <= half);
  return {
    count: Math.min(52, count),
    first,
    depth,
    black: clamp((depth * (end - top)) / length, 76, depth - 35),
    width: clamp((46 * median(central.map((k) => k.w))) / pitch, 18, 30),
  };
}
