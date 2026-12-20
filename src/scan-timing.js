import { maxStepBeats } from "./notation.js";

const longRest = (token) =>
  /^-:\d+(?:\.\d+)?$/.test(token) && Number(token.slice(2)) > maxStepBeats;
const duration = (token) => Number(token.split(":")[1] ?? 1);
const plausibleBar = (beats) =>
  Number.isFinite(beats) && beats >= 1 && beats <= 16;

// A scanner can emit a gap longer than an entire measure. Only repair such
// gaps. Do not scale the surrounding attacks, holds or normal rests.
export function fitScannedRests(text, meters = []) {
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
    if (!bar.some(longRest)) continue;
    const target = plausibleBar(meters[index]) ? meters[index] : fallback;
    const written = bar
      .filter((t) => !longRest(t))
      .reduce((sum, t) => sum + duration(t), 0);
    if (!Number.isFinite(written)) continue;
    const remaining = Number((target - written).toFixed(4));
    let replacement =
      remaining < 0.03 ? [] : [remaining === 1 ? "-" : "-:" + remaining];
    bars[index] = bar.flatMap((token) => {
      if (!longRest(token)) return [token];
      const gap = replacement;
      replacement = [];
      return gap;
    });
    adjusted.push(index + 1);
  }
  return {
    text: adjusted.length ? bars.map((b) => b.join(" ")).join(" |\n") : text,
    adjusted,
  };
}
