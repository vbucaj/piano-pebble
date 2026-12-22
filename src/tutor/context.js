import { noteName } from "../notation.js";
// Share only a small, closed vocabulary of musical facts with the tutor.
export function contextFor(song, pos) {
  const bar = song[pos].bar;
  let start = pos,
    end = pos + 1;
  while (start > 0 && song[start - 1].bar === bar && pos - start < 12) start--;
  while (end < song.length && song[end].bar === bar && end - start < 24) end++;
  const all = song.flatMap((e) => e.keys);
  const summary = {
    measures: song.at(-1).bar,
    pitches: [...new Set(all.map((k) => k.m))].sort((a, b) => a - b),
    left: all.some((k) => k.left),
    right: all.some((k) => !k.left),
    together: song.some((e) => e.keys.length > 1),
    rests: song.some((e) => !e.keys.length),
    sustained: all.some((k) => k.held),
    changes: song.some((e, i) =>
      e.keys.some((k) =>
        song[i - 1]?.keys.some(
          (p) => p.m === k.m && (p.f !== k.f || p.left !== k.left),
        ),
      ),
    ),
  };
  return {
    summary,
    bar,
    focus: pos - start,
    partial: song[start - 1]?.bar === bar || song[end]?.bar === bar,
    steps: song.slice(start, end).map(({ keys, b, beat }) => ({
      beat,
      beats: b,
      notes: keys.map((k) => ({
        midi: k.m,
        hand: k.left ? "left" : "right",
        finger: k.f,
        held: !!k.held,
      })),
    })),
  };
}
export function practiceEvents(song, pos, plan) {
  const { steps, focus } = contextFor(song, pos);
  const from = pos - focus;
  const clip = song.slice(from, from + steps.length);
  return clip.map((e, i) => ({
    ...e,
    keys: e.keys
      .filter((k) => plan.hand === "all" || k.left === (plan.hand === "left"))
      .map((k) => ({ ...k, k: noteName(k.m), held: i > 0 && !!k.held })),
  }));
}

export const fields = ["intro", "step", "measure", "parent", "exercise"];
export function validAdvice(value, context) {
  if (
    !value ||
    !fields.every(
      (k) =>
        typeof value[k] === "string" &&
        value[k].trim() &&
        value[k].length <= 340 &&
        !/[<>]|https?:|www\./i.test(value[k]),
    )
  )
    return false;
  return (
    [0.5, 0.75].includes(value.speed) &&
    [1, 2, 3].includes(value.repeats) &&
    (value.hand === "all" ||
      context.steps.some((e) => e.notes.some((n) => n.hand === value.hand)))
  );
}

// Shared by the local composer and the server. This is a guard against
// accidental disclosure, not a reliable detector of personal information.
export function safePianoText(text, limit = 240) {
  if (typeof text !== "string" || !text.trim() || text.length > limit)
    return false;
  return !/[\u0000-\u001f\u007f<>@]|https?:|www\.|(?:\w+\.)+(?:com|net|org|io|me|edu)\b|sk[-_]|(?:\d[\s.()+-]*){7}|\b(?:my (?:name|address|school|number|email|phone)|i live|i go to school|call me|years? old|password|api key)\b/i.test(
    text,
  );
}
