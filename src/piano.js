import { $ } from "./ui.js";
import { whiteIndex, noteName } from "./notation.js";
import { planHands, interpolate, transition } from "./motion.js";

let layout,
  hands,
  faces,
  pressed = new Set();
const purple = "#6542d8",
  teal = "#007d74";
export function clearPiano() {
  layout?.disconnect();
  layout = null;
  hands = [];
  faces?.clear();
  pressed.clear();
  $("piano").replaceChildren();
}
export function piano(song, octaves, range = song, shape) {
  const notes = range.flatMap((event) =>
    event.keys.map((k) => whiteIndex(k.m)),
  );
  const lo = Math.floor(Math.min(0, ...notes)) - 3,
    hi = Math.ceil(Math.max(0, ...notes)) + 3;
  let count = Math.max(15, hi - lo + 1),
    first = Math.floor((lo + hi - count + 1) / 2);
  if (shape && !shape.zoom) {
    const start = firstWhite(shape);
    // Extend a cropped photo when a lesson needs additional notes.
    first = Math.min(start, Math.floor(Math.min(...notes)));
    count =
      Math.max(start + shape.count, Math.ceil(Math.max(...notes)) + 1) - first;
  }
  const width = 46 * count + 50;
  const x = (m) => 48 + (whiteIndex(m) - first) * 46;
  hands = planHands(song, x, shape);
  $("piano").setAttribute("viewBox", "0 0 " + width + " 314");
  $("piano").innerHTML =
    `<defs>
 <linearGradient id="skin" x2=".18" y2="1"><stop stop-color="#ffe0b9"/><stop offset=".6" stop-color="#ffc18d"/><stop offset="1" stop-color="#eea276"/></linearGradient>
 </defs>` +
    keyboardMarkup(x, width, octaves, shape) +
    hands.map(handMarkup).join("");
  fitPiano(x, width, first, count, shape);
  for (const hand of hands) {
    hand.node = $(hand.left ? "lh" : "rh");
    hand.outline = hand.node.querySelector("path");
    hand.tips = [...hand.node.querySelectorAll(".tipNumber")];
  }
}

function bounds(start, span, shape, height) {
  return [start, 0, span, height + (shape ? shape.depth - 201 : 0)].join(" ");
}

// Put the photographed pattern near middle C, fitting within A0–C8.
function firstWhite({ first, count }) {
  let start = first - 7 * Math.round(((count - 1) / 2 + first) / 7);
  if (start + count - 1 > whiteIndex(108)) start -= 7;
  return start;
}

export function previewKeyboard(svg, shape) {
  const width = 46 * shape.count + 50;
  const first = firstWhite(shape);
  svg.setAttribute("viewBox", bounds(0, width, shape, 244));
  svg.innerHTML = keyboardMarkup(
    (m) => 48 + (whiteIndex(m) - first) * 46,
    width,
    false,
    shape,
    "preview",
  );
  const keys = [...svg.querySelectorAll(".key")].sort(
    (a, b) => a.dataset.midi - b.dataset.midi,
  );
  const start = Math.max(0, Math.floor((keys.length - 7) / 2));
  [0, 2, 4, 5, 6].forEach((offset, i) => {
    const key = keys[start + offset];
    key.classList.add("samplePress");
    key.style.setProperty("--delay", i * 0.36 + "s");
  });
  return keys.length;
}

function keyboardMarkup(x, width, octaves, shape, prefix = "") {
  const { depth = 201, black: short = 99, width: keyWidth = 24 } = shape || {};
  const defs = `<defs>
 <linearGradient id="${prefix}black" x2="0" y2="1"><stop stop-color="#181724"/><stop offset="1" stop-color="#413d54"/></linearGradient>
 <linearGradient id="${prefix}ivory" x2="0" y2="1"><stop stop-color="#dedde8"/><stop offset=".12" stop-color="#fff"/><stop offset="1" stop-color="#fffdfe"/></linearGradient>
 </defs>`;
  let whites = "",
    blacks = "";
  for (let m = prefix ? 0 : 21; m <= (prefix ? 120 : 108); m++) {
    const cx = x(m);
    if (prefix && (cx < 48 || cx > width - 48)) continue;

    const black = !Number.isInteger(whiteIndex(m));
    const key = `<g class="key${black ? " accidental" : octaves ? " octave" : ""}" data-midi="${m}">`;
    if (black) {
      blacks +=
        key +
        `<rect x="${cx - keyWidth / 2}" y="26" width="${keyWidth}" height="${short - 1}" rx="5" fill="#12111e"/><rect class="face" x="${cx - keyWidth / 2 + 2}" y="25" width="${keyWidth - 4}" height="${short - 8}" rx="4" fill="url(#${prefix}black)"/><text x="${cx}" y="53" text-anchor="middle">${noteName(m).slice(0, -1)}</text></g>`;
    } else {
      whites +=
        key +
        `<rect x="${cx - 22}" y="27" width="44" height="${depth - 2}" rx="6" fill="#bbb7c9"/><rect class="face" x="${cx - 22}" y="25" width="44" height="${depth - 8}" rx="5" fill="url(#${prefix}ivory)"/><text x="${cx}" y="76" font-size="15" font-weight="bold" text-anchor="middle" fill="#514765">${octaves ? noteName(m) : noteName(m)[0]}</text>${m === 60 ? '<circle cx="' + cx + '" cy="93" r="3.5" fill="#7049dc"/>' : ""}</g>`;
    }
  }
  return (
    defs +
    `<rect id="${prefix}pianoCase" x="16" y="12" width="${width - 32}" height="${depth + 22}" rx="${shape ? 6 : 15}" fill="#292639"/>
    ${whites}${blacks}`
  );
}

function fitPiano(x, width, first, count, shape) {
  pressed.clear();
  faces = new Map(
    [...$("piano").querySelectorAll(".key")].map((el) => {
      const face = el.querySelector(".face");
      return [
        +el.dataset.midi,
        {
          el,
          face,
          fill: face.getAttribute("fill"),
          height: +face.getAttribute("height"),
        },
      ];
    }),
  );
  // On a short landscape screen expand the range on both sides rather
  // than stretching the hands. The lesson keeps its original coordinates.
  const svg = $("piano");
  function fitKeyboard() {
    const compact =
      document.documentElement.classList.contains("pianoMode") &&
      $("player").classList.contains("withSheet") &&
      matchMedia("(orientation: landscape)").matches;
    const ratio =
      compact && svg.clientHeight ? svg.clientWidth / svg.clientHeight : 0;
    const extra =
      shape && !shape.zoom
        ? 0
        : Math.max(0, Math.floor((ratio * 252 - width) / 46));
    const before = Math.min(
      Math.max(0, first - whiteIndex(21)),
      Math.ceil(extra / 2),
    );
    const after = Math.min(
      Math.max(0, whiteIndex(108) - first - count + 1),
      extra - before,
    );
    const start = -46 * before;
    const span = width + (before + after) * 46;
    const height = compact ? Math.max(245, Math.min(314, span / ratio)) : 314;
    svg.setAttribute("viewBox", bounds(start, span, shape, height));
    $("pianoCase").setAttribute("x", start + 16);
    $("pianoCase").setAttribute("width", span - 32);
    for (const [m, { el }] of faces) {
      const cx = x(m) - start;
      el.style.display = cx < 47 || cx > span - 47 ? "none" : "";
    }
  }
  layout?.disconnect();
  // Changing the viewBox inside a resize callback can resize the SVG
  // again in WebKit. Ignore callbacks from a previous lesson.
  layout = new ResizeObserver((_, observer) =>
    requestAnimationFrame(() => {
      if (layout === observer) fitKeyboard();
    }),
  );
  layout.observe(svg);
  fitKeyboard();
}
function handMarkup({ left }) {
  const color = left ? teal : purple;
  return `<g id="${left ? "lh" : "rh"}" pointer-events="none" style="filter:drop-shadow(2px 5px 3px #3d21422b)">
 <path fill="url(#skin)" stroke="#bd744b" stroke-linejoin="round" stroke-width="2.2"/>
 <rect x="-49" y="66" width="103" height="95" rx="12" fill="${left ? "#43b9a7" : "#9982f4"}" stroke="${color}" stroke-width="2.5"/>
 <path d="M-43 78H48" stroke="white" stroke-width="4" opacity=".38"/>
 ${[1, 2, 3, 4, 5].map((n) => `<g class="tipNumber"><circle r="13.5"/><text y="6" text-anchor="middle" font-size="17" font-weight="900">${n}</text></g>`).join("")}</g>`;
}
function paintHand({ node, outline, tips }, pose) {
  const { center, y, roll, fingers, left } = pose;
  const sign = left ? -1 : 1;
  node.setAttribute("transform", `translate(${center} ${y}) scale(${sign} 1)`);
  const points = fingers.map((f, i) => {
    const x = (f.x - center) * sign,
      v = f.y - y;
    const tip = tips[i];
    tip.setAttribute("transform", `translate(${x} ${v + 2}) scale(${sign} 1)`);
    tip.firstChild.setAttribute(
      "fill",
      f.key ? (left ? teal : purple) : "#fff5df",
    );
    tip.lastChild.setAttribute("fill", f.key ? "white" : "#844725");
    return { x, v, r: [18, 17, 17, 16, 15][i] + f.down * 0.8 };
  });
  // One joined contour from the thumb across each fingertip and back to
  // the wrist. The knuckles rotate slightly as weight transfers to a finger.
  const thumb = points[0];
  let path = `M-40 110 L-40 75 Q-41 52 -69 30 L${thumb.x - 12} ${thumb.v + 14}
 C${thumb.x - 37} ${thumb.v - 10} ${thumb.x - 3} ${thumb.v - 33} ${thumb.x + 14} ${thumb.v - 9}
 Q${thumb.x + 21} ${thumb.v} -59 ${-17 + roll * 2}`;
  for (let i = 1; i < 5; i++) {
    const { x, v, r } = points[i];
    const base = [0, -44, -10, 22, 51][i];
    const web = [0, -27, -30, -19][i] + roll * (2 - i);
    path += ` Q${base - 17} ${v * 0.52} ${x - r} ${v} C${x - r} ${v - r * 1.32} ${x + r} ${v - r * 1.32} ${x + r} ${v}`;
    if (i < 4) path += ` Q${base + 19} ${v * 0.5} ${base + 17} ${web}`;
    else path += ` Q70 18 56 37 Q42 53 43 77 L43 110Z`;
  }
  outline.setAttribute("d", path);
}
export function beginMotion() {
  for (const hand of hands) hand.start = hand.last;
}
export function draw(index, elapsed, duration, nextIndex, progress = 1) {
  const active = new Map();
  for (const hand of hands) {
    const pose = interpolate(hand, index, elapsed, duration, nextIndex);
    if (hand.start && progress < 1) transition(hand.start, pose, progress);
    hand.last = pose;
    paintHand(hand, pose);
    for (const f of pose.fingers) if (f.key) active.set(f.key.m, f);
  }
  for (const m of new Set([...pressed, ...active.keys()])) {
    const { el, face, fill, height } = faces.get(m),
      finger = active.get(m);
    const side = finger ? (finger.key.left ? "left" : "right") : undefined;
    if (el.dataset.hand !== side) {
      if (side) el.dataset.hand = side;
      else delete el.dataset.hand;
    }
    face.setAttribute(
      "fill",
      finger ? (finger.key.left ? "#79e2cf" : "#b4a1ff") : fill,
    );
    face.setAttribute("height", height + 6 * (finger?.down || 0));
  }
  pressed = new Set(active.keys());
}
