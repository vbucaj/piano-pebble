import { $ } from "./ui.js";
import { whiteIndex, noteName } from "./notation.js";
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
let first, count;
export function setupKeyboard(song) {
  const offsets = song.flatMap((e) => e.keys.map((k) => whiteIndex(k.m)));
  const low = Math.floor(Math.min(0, ...offsets)) - 2,
    high = Math.ceil(Math.max(0, ...offsets)) + 2;
  count = Math.max(15, high - low + 1);
  first = Math.floor((low + high - count + 1) / 2);
}
export function drawPractice(keys, press) {
  const width = 46 * count + 50;
  const x = (m) => 48 + (whiteIndex(m) - first) * 46;
  let whites = "",
    blacks = "",
    hands = "";
  for (let m = 21; m <= 108; m++) {
    const cx = x(m);
    if (cx < 47 || cx > width - 47) continue;
    const k = keys.find((n) => n.m === m);
    const black = !Number.isInteger(whiteIndex(m));
    const highlight = k ? (k.left ? "#6de4d0" : "#b7a3ff") : null;
    const key = '<g class="key" data-midi="' + m + '">';
    if (black) {
      blacks +=
        key +
        `<rect x="${cx - 12}" y="25" width="24" height="${k ? 103 : 98}" rx="5" fill="${highlight || "#252338"}" stroke="#17152a" stroke-width="2"/></g>`;
    } else {
      whites +=
        key +
        `<rect x="${cx - 22}" y="26" width="44" height="198" rx="5" fill="#bab7ce"/><rect x="${cx - 22}" y="25" width="44" height="${k ? 197 : 191}" rx="5" fill="${highlight || "#fff"}"/><text x="${cx}" y="63" font-size="15" font-weight="bold" text-anchor="middle" fill="#514765">${noteName(m)}</text>${m === 60 ? '<circle cx="' + cx + '" cy="82" r="4" fill="#7049dc"/>' : ""}</g>`;
    }
  }
  for (const left of [true, false]) {
    const group = keys.filter((k) => k.left === left);
    if (!group.length) continue;
    const sign = left ? -1 : 1;
    let center =
      group.reduce((sum, k) => sum + x(k.m) - sign * (k.f - 3) * 40, 0) /
      group.length;
    center = Math.max(103, Math.min(width - 103, center));
    const skin = left ? "#eaa276" : "#ffc795";
    let digits = "",
      badges = "";
    for (let i = 1; i <= 5; i++) {
      const k = group.find((k) => k.f === i);
      const tx = k ? x(k.m) : center + sign * (i - 3) * 40;
      const y = k
        ? (Number.isInteger(whiteIndex(k.m)) ? 158 : 102) -
          (k.held ? 10 : press)
        : [197, 163, 148, 161, 184][i - 1];
      const base = center + sign * (i - 3) * 30;
      const path = `M${base} 240 Q${base} ${y + 45} ${tx} ${y}`;
      digits += `<path d="${path}" stroke="#bc7450" stroke-width="36"/><path d="${path}" stroke="${skin}" stroke-width="32"/>`;
      if (k)
        badges += `<circle cx="${tx}" cy="${y}" r="15" fill="${color(k)}"/><text x="${tx}" y="${y + 6}" text-anchor="middle" fill="white" font-size="18" font-weight="bold">${i}</text>`;
    }
    hands += `<g pointer-events="none" stroke-linecap="round" fill="none">${digits}<rect x="${center - 76}" y="218" width="152" height="83" rx="40" fill="${skin}"/><rect x="${center - 55}" y="275" width="110" height="70" rx="12" fill="${color(group[0])}"/>${badges}</g>`;
  }
  $("piano").setAttribute("viewBox", "0 0 " + width + " 314");
  $("piano").innerHTML =
    `<rect x="16" y="12" width="${width - 32}" height="222" rx="15" fill="#292639"/>${whites}${blacks}${hands}`;
}
