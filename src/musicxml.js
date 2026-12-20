import { midi, noteName } from "./notation.js";
const get = (node, selector) =>
  node.querySelector(selector)?.textContent.trim();
const round = (x) => Math.round(x * 10000) / 10000;
// Read each part independently. MusicXML backup/forward movements reposition
// the cursor within a measure for independent voices and the lower staff.
export function transcribe(xml) {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  const measures = [];
  for (const part of doc.querySelectorAll("score-partwise > part")) {
    let divisions = 1,
      clefs = {};
    part.querySelectorAll("measure").forEach((measure, i) => {
      const bar = (measures[i] ??= { notes: [], end: 0 });
      let time = 0,
        previous = 0;
      for (const child of measure.children) {
        if (child.localName === "attributes") {
          divisions = Number(get(child, "divisions")) || divisions;
          for (const clef of child.querySelectorAll("clef"))
            clefs[clef.getAttribute("number") || 1] = get(clef, "sign");
          continue;
        }
        const b = Number(get(child, "duration")) / divisions;
        if (!(b > 0)) continue;
        if (child.localName === "backup") {
          time = Math.max(0, time - b);
          continue;
        }
        if (child.localName === "forward") {
          time += b;
          continue;
        }
        if (child.localName !== "note" || child.querySelector("grace"))
          continue;
        const chord = child.querySelector("chord");
        const start = round(chord ? previous : time),
          end = round(start + b);
        if (!chord) {
          previous = start;
          time = end;
        }
        bar.end = Math.max(bar.end, end);
        if (!child.querySelector("pitch")) continue;
        const m = midi(
          get(child, "step"),
          get(child, "octave"),
          get(child, "alter") || 0,
        );
        const staff = get(child, "staff") || "1";
        const left = clefs[staff]
          ? clefs[staff] === "F"
          : staff === "2" || m < 60;
        const finger = get(child, "fingering");
        const token =
          (left ? "L" : m < 60 ? "R" : "") +
          noteName(m) +
          (/^[1-5]$/.test(finger) ? "(" + finger + ")" : "");
        bar.notes.push({ start, end, token, m });
      }
    });
  }
  const lines = measures
    .filter((b) => b.end > 0)
    .map(({ notes, end }) => {
      const boundaries = [
        ...new Set([0, end, ...notes.flatMap((n) => [n.start, n.end])]),
      ].sort((a, b) => a - b);
      return boundaries
        .slice(0, -1)
        .map((t, i) => {
          const active = new Map();
          for (const n of notes)
            if (n.start <= t && n.end > t)
              active.set(n.m, (n.start < t ? "~" : "") + n.token);
          const duration = round(boundaries[i + 1] - t);
          return (
            ([...active.values()].join("+") || "-") +
            (duration === 1 ? "" : ":" + duration)
          );
        })
        .join(" ");
    });
  if (!measures.some((m) => m.notes.length))
    throw Error("No playable notes found.");
  return lines.join(" |\n");
}
