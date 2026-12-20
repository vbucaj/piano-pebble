import { $ } from "./ui.js";
import { whiteIndex } from "./notation.js";
import { fingers } from "./lessons.js";
const purple = "#653eda",
  teal = "#007f73";
function color(k) {
  return k.left ? teal : purple;
}
export function practiceStrip(song, pos) {
  const start = Math.floor((song[pos].bar - 1) / 4) * 4 + 1;
  const end = Math.min(start + 3, song.at(-1).bar);
  $("section").textContent = "Measures " + start + "–" + end;
  let html = "";
  song.forEach(({ bar, keys, b }, i) => {
    if (bar < start || bar > end) return;
    if (song[i - 1]?.bar !== bar)
      html += '<span class="barMarker">' + bar + "</span>";
    html +=
      '<button class="noteTile" data-note="' +
      i +
      '">' +
      (keys
        .map(
          (k) =>
            '<span style="color:' +
            color(k) +
            '">' +
            (k.held ? "↝ " : "") +
            k.k +
            " <small>" +
            (k.left ? "L" : "R") +
            k.f +
            "</small></span>",
        )
        .join("") || "Rest") +
      "<small>" +
      b +
      " beat" +
      (b === 1 ? "" : "s") +
      "</small></button>";
  });
  $("score").innerHTML = '<div class="strip">' + html + "</div>";
}
export function explain({ keys, b }) {
  const both = new Set(keys.map((k) => k.left)).size > 1;
  $("side").textContent = !keys.length
    ? "Rest"
    : both
      ? "Both hands"
      : keys[0].left
        ? "Left hand"
        : "Right hand";
  $("volumeCue").textContent = "Suggested fingers";
  $("action").textContent =
    keys.length > 1
      ? "Play together"
      : keys.length
        ? "Play " + (keys[0].m === 60 ? "middle C" : keys[0].k)
        : "Take a rest";
  $("guide").textContent =
    keys
      .map(
        (k) =>
          (k.held ? "Keep " : "") +
          (k.left ? "Left " : "Right ") +
          fingers[k.f - 1] +
          " (" +
          k.f +
          ") on " +
          k.k,
      )
      .join(". ") +
    (keys.length ? ". Hold" : "Lift your fingers") +
    " for " +
    b +
    " beat" +
    (b === 1 ? "" : "s") +
    ".";
  $("hint").textContent = keys.some((k) => k.held)
    ? "Keep the notes marked with an arrow down while playing the new keys."
    : both
      ? "Try tapping each hand’s rhythm separately before playing together."
      : keys.some((k) => !Number.isInteger(whiteIndex(k.m)))
        ? "Look for the highlighted black key. A sharp raises a note by one key, a flat lowers it by one."
        : keys.length > 1
          ? "Press the colored keys at the same time. Keep the wrist relaxed."
          : "C4 is middle C. Look for two black keys near the center. Middle C is the white key just to their left.";
}
