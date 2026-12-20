// A space advances time. A plus sign keeps notes on the same beat.
// Example: LC3+C4 E4:2 - | G4. The optional ~ continues a held key.
export const minStepBeats = 0.03;
export const maxStepBeats = 32;
const steps = "CDEFGAB";
const semitones = [0, 2, 4, 5, 7, 9, 11];
export const noteName = (m) =>
  ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"][m % 12] +
  (Math.floor(m / 12) - 1);
export function whiteIndex(m) {
  const name = noteName(m);
  return (
    7 * (Math.floor(m / 12) - 5) +
    steps.indexOf(name[0]) +
    (name.includes("b") ? -0.5 : name.includes("#") ? 0.5 : 0)
  );
}
export function midi(step, octave, alter = 0) {
  const i = steps.indexOf(step);
  const m = (Number(octave) + 1) * 12 + semitones[i] + Number(alter);
  if (i < 0 || !Number.isInteger(m) || m < 21 || m > 108)
    throw Error(
      "A note is outside the piano range. Check the photo or edit the notes.",
    );
  return m;
}
function parseKey(value) {
  const match = /^(~)?([LR])?([A-G])([#b]?)([0-8])?(?:\(([1-5])\))?$/.exec(
    value,
  );
  if (!match) throw Error("Check “" + value + "”. Try C4, LG3 or C4+E4.");
  const [, held, hand, letter, sign, octave = "4", finger] = match;
  const m = midi(letter, octave, sign === "#" ? 1 : sign === "b" ? -1 : 0);
  return {
    m,
    k: noteName(m),
    left: hand === "L" || (!hand && m < 60),
    held: !!held,
    f: Number(finger) || null,
  };
}
// Find a stable five-key position by looking ahead until the next shift.
// Finger choices are teaching suggestions, not claims about printed markings.
function position(events, i, left, anchor) {
  let low = Infinity,
    high = -Infinity;
  for (const event of events.slice(i, i + 12)) {
    const pitches = event.keys
      .filter((k) => k.left === left)
      .map((k) => Math.round(whiteIndex(k.m)) * (left ? -1 : 1));
    if (!pitches.length) continue;
    const nextLow = Math.min(low, ...pitches),
      nextHigh = Math.max(high, ...pitches);
    if (nextHigh - nextLow > 4 && Number.isFinite(low)) break;
    low = nextLow;
    high = nextHigh;
    if (high - low >= 4) break;
  }
  return Math.min(low, Math.max(high - 4, anchor));
}
function assignFingers(events, i, anchors) {
  const keys = events[i].keys,
    previous = events[i - 1]?.keys || [];

  for (const left of [false, true]) {
    const group = keys
      .filter((k) => k.left === left)
      .sort((a, b) => (left ? b.m - a.m : a.m - b.m));
    if (!group.length) continue;
    if (
      group.some((k) => {
        const step = Math.round(whiteIndex(k.m)) * (left ? -1 : 1);
        return step < anchors[left] || step > anchors[left] + 4;
      })
    )
      anchors[left] = position(events, i, left, anchors[left]);
    if (group.length > 5)
      throw Error(
        "More than five notes for one hand. Check the chord or crop to the student part.",
      );
    const used = new Set(group.map((k) => k.f).filter(Boolean));
    if (used.size !== group.filter((k) => k.f).length) {
      const error = Error("Use different fingers for simultaneous notes.");
      error.code = "FINGER_CONFLICT";
      throw error;
    }
    for (const [i, k] of group.entries()) {
      const before = previous.find((p) => p.left === left && p.m === k.m);
      if (k.held && !before) k.held = false;
      if (k.f) continue;
      const distance = Math.round(whiteIndex(k.m)) * (left ? -1 : 1);
      const target = before?.f ?? 1 + distance - anchors[left];
      const finger = Math.min(
        5 - (group.length - i - 1),
        Math.max((group[i - 1]?.f || 0) + 1, target),
      );
      k.f = [finger, 1, 2, 3, 4, 5].find(
        (n) => n > 0 && n <= 5 && !used.has(n),
      );
      used.add(k.f);
    }
  }
}
export function parseExercise(text) {
  const events = [];
  const explicit = text.includes("|");
  let bar = 1,
    beat = 1;
  for (const token of text
    .trim()
    .replaceAll("|", " | ")
    .split(/\s+/)
    .filter(Boolean)) {
    if (token === "|" || (!explicit && beat >= 5)) {
      if (beat > 1) {
        bar++;
        beat = 1;
      }
      if (token === "|") continue;
    }
    const [notes, duration = "1", ...extra] = token.split(":");
    const b = Number(duration);
    if (
      extra.length ||
      !Number.isFinite(b) ||
      b < minStepBeats ||
      b > maxStepBeats
    ) {
      const error = new Error(
        `Measure ${bar} has an invalid length in “${token}”. Use ${minStepBeats} to ${maxStepBeats} beats per step.`,
      );
      error.token = token;
      throw error;
    }
    const keys = notes === "-" ? [] : notes.split("+").map(parseKey);
    if (new Set(keys.map((k) => k.m)).size !== keys.length)
      throw Error("The same key appears twice in a chord.");

    events.push({ keys, b, bar, beat: +beat.toFixed(3), dynamic: "mf" });
    beat += b;
  }
  if (!events.some((e) => e.keys.length))
    throw Error("Add at least one note to start playing.");
  const anchors = { true: 0, false: 0 };
  events.forEach((_, i) => assignFingers(events, i, anchors));
  return events;
}
