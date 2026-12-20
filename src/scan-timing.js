import { minStepBeats, maxStepBeats, parseExercise } from "./notation.js";

const duration = (token) => Number(token.split(":")[1] ?? 1);
const plausibleBar = (beats) =>
  Number.isFinite(beats) && beats >= 1 && beats <= 16;
const timed = (notes, beats) =>
  beats === 1 ? notes : notes + ":" + Number(beats.toFixed(4));

// Edited text is strict except for oversized scan rests. Only the reader
// can correct note lengths and discard sub-step gaps between voices.
export function fitScannedRests(text, meters = []) {
  return fitTiming(text, meters, false);
}
function fitTiming(text, meters, fromReader) {
  const bars = text
    .split("|")
    .map((bar) => bar.trim().split(/\s+/).filter(Boolean));
  const lengths = bars.map((bar) =>
    bar.reduce((sum, token) => sum + duration(token), 0),
  );
  const typical = lengths.filter(plausibleBar).sort((a, b) => a - b);
  const fallback = typical[Math.floor(typical.length / 2)] ?? 4;
  const adjusted = [];
  for (const [index, bar] of bars.entries()) {
    const invalid = (token) =>
      fromReader
        ? duration(token) > maxStepBeats || duration(token) < minStepBeats
        : /^-:\d+(?:\.\d+)?$/.test(token) && duration(token) > maxStepBeats;
    const defects = bar.filter(invalid);
    if (!defects.length) continue;
    const target = plausibleBar(meters[index]) ? meters[index] : fallback;
    const written = bar
      .filter((t) => !invalid(t))
      .reduce((sum, t) => sum + duration(t), 0);
    if (!Number.isFinite(written)) continue;
    const oversize = defects.filter((t) => duration(t) > maxStepBeats);
    const share = oversize.length ? (target - written) / oversize.length : 0;
    bars[index] = bar.flatMap((token) => {
      if (!invalid(token)) return [token];
      const notes = token.split(":")[0];
      if (duration(token) < minStepBeats) {
        // A rounding sliver must not turn into a full beat or erase a new attack.
        if (notes === "-" || notes.split("+").every((n) => n.startsWith("~")))
          return [];
        return [timed(notes, minStepBeats)];
      }
      if (share >= minStepBeats) return [timed(notes, share)];
      return notes === "-" ? [] : [notes];
    });
    adjusted.push(index + 1);
  }
  return {
    text: adjusted.length ? bars.map((b) => b.join(" ")).join(" |\n") : text,
    adjusted,
  };
}

export function timingNotice(adjusted) {
  if (!adjusted.length) return "";
  const where =
    adjusted.length === 1
      ? "measure " + adjusted[0]
      : adjusted.length + " measures";
  return (
    "We adjusted the timing in " + where + ". Check it against your music. "
  );
}

// Validate the complete scan before leaving the photo flow. Unplayable
// results go to crop/retry, never to a Start button with invalid input.
export function prepareScan(raw, meters = []) {
  const { text, adjusted } = fitTiming(raw, meters, true);
  let notice = timingNotice(adjusted);
  try {
    return { text, events: parseExercise(text), notice };
  } catch (error) {
    if (error.code !== "FINGER_CONFLICT") throw error;
    // Printed numbers are optional. Keep pitches, hands and rhythm intact.
    const suggested = text.replace(/\([1-5]\)/g, "");
    notice += "Some finger numbers conflicted. We suggested new ones. ";
    return { text: suggested, events: parseExercise(suggested), notice };
  }
}
