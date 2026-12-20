import { $ } from "./ui.js";
const xs = [278, 324, 370, 416, 462],
  ys = [176, 136, 124, 133, 158];
export function piano() {
  let s =
    '<defs><linearGradient id="black" x2="0" y2="1"><stop stop-color="#161525"/><stop offset="1" stop-color="#414054"/></linearGradient><linearGradient id="skin" x2=".3" y2="1"><stop stop-color="#ffd3a9"/><stop offset="1" stop-color="#efa377"/></linearGradient></defs><rect x="16" y="12" width="708" height="222" rx="15" fill="#292639"/>';
  for (let i = 0; i < 15; i++) {
    let x = 25 + i * 46,
      l = "EFGABCD"[i % 7],
      m = 52 + 12 * Math.floor(i / 7) + [0, 1, 3, 5, 7, 8, 10][i % 7];
    s += `<g class="key" data-midi="${m}"><rect x="${x}" y="32" width="44" height="193" rx="6" fill="#c7c4d2"/><rect id="k${m}" x="${x}" y="28" width="44" height="190" rx="5" fill="white"/><text x="${x + 22}" y="${94}" text-anchor="middle" font-weight="bold" fill="#57516c">${l}</text></g>`;
  }
  for (let i of [1, 2, 3, 5, 6, 8, 9, 10, 12, 13]) {
    let x = 58 + i * 46,
      m = [54, 56, 58, 61, 63, 66, 68, 70, 73, 75][
        [1, 2, 3, 5, 6, 8, 9, 10, 12, 13].indexOf(i)
      ];
    s += `<g class="key" data-midi="${m}"><rect x="${x}" y="26" width="24" height="99" rx="5" fill="#11101e"/><rect x="${x + 2}" y="25" width="20" height="92" rx="4" fill="url(#black)"/></g>`;
  }
  $("piano").innerHTML = s + '<g id="hand" pointer-events="none"></g>';
}
export function draw(keys, press, book) {
  let hands = "";
  for (let left of [true, false]) {
    let group = keys.filter((a) => a.left === left);
    if (!group.length) {
      if (book !== 0) continue;
      group = [{ x: left ? 278 : 462, f: 3, rest: true }];
    }
    let scale = book === 0 ? 0.74 : book === 4 && left ? 0.82 : 1,
      sign = left ? -1 : 1;
    let offset = group[0].x - sign * scale * xs[group[0].f - 1];
    let active = (i) => group.some((k) => !k.rest && k.f === i + 1);
    let y = ys.map((v, i) => v - (active(i) ? press : 0));
    hands += `<g transform="translate(${offset} 0) scale(${sign * scale} 1)" style="filter:drop-shadow(3px 6px 4px #42254135)"><path fill="url(#skin)" stroke="#c97853" stroke-width="2.5" d="M353 330L350 291Q349 272 324 249L266 190Q249 166 276 ${y[0] - 13}Q287 ${y[0] - 15} 297 182L314 198L306 ${y[1]}a18 18 0 0 1 36 0L348 183L352 ${y[2]}a18 18 0 0 1 36 0L391 181L398 ${y[3]}a18 18 0 0 1 36 0L429 194L446 ${y[4]}a16 16 0 0 1 32 7L457 245Q448 269 447 291L450 330"/><path fill="${left ? "#38ada0" : "#8972ee"}" stroke="#5540ad" stroke-width="3" d="M336 325L336 294Q336 284 346 284H453Q463 284 463 294V325"/><path stroke="#ae9aff" stroke-width="5" d="M342 298H457"/>${xs.map((x, i) => `<circle cx="${x}" cy="${y[i] + 3}" r="14" fill="${active(i) ? (left ? "#008579" : "#6342dc") : "#fff5e6"}"/><text transform="translate(${x} 0) scale(${sign} 1)" x="0" y="${y[i] + 9}" font-size="17" font-weight="bold" text-anchor="middle" fill="${active(i) ? "white" : "#76452d"}">${i + 1}</text>`).join("")}</g>`;
  }
  $("hand").innerHTML = hands;
}
