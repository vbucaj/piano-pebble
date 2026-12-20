import { $ } from "./ui.js";
import { index } from "./lessons.js";
export function renderScore(song, pos, book) {
  let start = Math.floor((song[pos].bar - 1) / 4) * 4 + 1;
  let slice = song
    .map((e, i) => ({ ...e, i }))
    .filter((e) => e.bar >= start && e.bar < start + 4);
  let lower = slice.some((e) => e.keys.some((k) => k.left)),
    h = lower ? 226 : 150,
    w = 1050,
    s = "";
  $("section").textContent =
    "Measures " +
    start +
    "–" +
    slice.at(-1).bar +
    (book === 2 ? (start === 1 ? " · First pass" : " · Soft repeat") : "");
  for (let y = 42; y <= 90; y += 12)
    s += '<path stroke="#585364" d="M8 ' + y + 'H1040"/>';
  if (lower) {
    for (let y = 126; y <= 174; y += 12)
      s += '<path stroke="#585364" d="M8 ' + y + 'H1040"/>';
    s +=
      '<path fill="#272439" d="M18 166Q51 146 38 132Q30 123 22 136Q34 131 31 141Q26 148 19 142Q14 125 34 125C58 125 55 156 18 166"/><circle cx="54" cy="132" r="2"/><circle cx="54" cy="144" r="2"/>';
  }
  s +=
    '<g fill="#262337"><path fill="none" stroke="currentColor" stroke-width="3.5" d="M32 97C51 108 68 73 43 69C25 67 26 90 40 88M43 117C62 113 22 40 46 21C63 47 14 62 21 83Q24 96 39 96M43 117Q29 122 32 111"/><circle cx="34" cy="111" r="5"/><text x="66" y="63" font-family="serif" font-size="28" font-weight="bold">4<tspan x="66" dy="25">4</tspan></text></g>';
  let width = 935 / (slice.at(-1).bar - start + 1);
  for (let { keys, b, bar, beat, i } of slice) {
    let base = 100 + (bar - start) * width,
      x = base + (width * (beat - 1 + b * 0.5)) / 4;
    if (beat === 1)
      s +=
        '<path stroke="#575366" d="M' +
        base +
        " 42V" +
        (lower ? 174 : 90) +
        '"/>';
    s += `<g transform="translate(${x} 0)" data-note="${i}"><rect x="-25" y="5" width="50" height="${h - 8}" rx="14" fill="transparent"/>`;
    for (let left of [false, true]) {
      let group = keys.filter((k) => k.left === left);
      if (!group.length) continue;
      let ys = group.map(({ k }) => (left ? 114 : 102) - index[k] * 6);
      s += `<g style="color:${left ? "#00786d" : "#5532b6"};fill:currentColor"><text y="${left ? 197 : 27}" text-anchor="middle" font-weight="bold" font-size="16">${group.map((k) => k.f).join("+")}</text>`;
      for (let y of ys)
        s += `${[102, 114].includes(y) ? '<path stroke="currentColor" d="M-14 ' + y + 'h28"/>' : ""}<ellipse cy="${y}" rx="${b === 4 ? 10 : 8}" ry="5.5" transform="rotate(-18 0 ${y})" stroke="currentColor" stroke-width="2.4" fill="${b === 1 ? "currentColor" : "white"}"/>`;
      if (b !== 4)
        s += `<path stroke="currentColor" stroke-width="2" d="M${left ? -8 : 8} ${left ? Math.min(...ys) : Math.max(...ys)}V${left ? Math.max(...ys) + 42 : Math.min(...ys) - 42}"/>`;
      if (b === 3) s += '<circle cx="16" cy="' + (ys[0] - 4) + '" r="2"/>';
      s += "</g>";
    }
    s += `<text y="${h - 10}" text-anchor="middle" font-weight="bold" font-size="15">${keys.map((k) => k.k.toUpperCase()).join("+")}</text></g>`;
  }
  $("score").innerHTML =
    `<svg viewBox="0 0 1050 ${h}" style="min-width:740px"><style>g.active rect{fill:#e9e1ff}</style>${s}<path stroke="#28253d" stroke-width="4" d="M1040 42V${lower ? 174 : 90}"/></svg>`;
}
