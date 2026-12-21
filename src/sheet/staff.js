import { noteName } from "../notation.js";

// Count lines and spaces from the bottom line (1). E4 in treble, G2 in bass.
export function staffPosition(midi, left) {
  const name = noteName(midi);
  const pitch = (Number(name.at(-1)) - 4) * 7 + "CDEFGAB".indexOf(name[0]);
  return pitch + (left ? 11 : -1);
}

const rhythms = [
  [4, "Whole", 0],
  [3, "Dotted half", 0],
  [2, "Half", 0],
  [1.5, "Dotted quarter", 0],
  [1, "Quarter", 0],
  [0.75, "Dotted eighth", 1],
  [0.5, "Eighth", 1],
  [0.375, "Dotted sixteenth", 2],
  [0.25, "Sixteenth", 2],
  [0.125, "Thirty-second", 3],
];
export function rhythmName(b) {
  return rhythms.find(([beats]) => beats === b)?.[1];
}
function line(x, y, toX, toY, width = 1) {
  return `<path d="M${x} ${y}L${toX} ${toY}" stroke="currentColor" stroke-width="${width}" />`;
}
function staff(left, y, width, wide) {
  let html = "";
  for (let i = 0; i < 5; i++)
    html += line(4, y + i * 10, width - 4, y + i * 10, wide ? 1.15 : 0.85);
  // The treble clef curls around the second line. The bass dots flank F.
  const clef = left
    ? '<path d="M10 36Q37 19 28 6Q21 0 16 10C27 6 22 21 15 16Q7 3 23 4C44 4 36 28 10 36"/><circle cx="37" cy="5" r="1.8"/><circle cx="37" cy="15" r="1.8"/>'
    : '<path fill="none" stroke="currentColor" stroke-width="2.7" d="M24 39C39 42 38 19 24 23C13 26 17 36 22 35M25 53C40 47 12 8 27 -13C42 5 6 15 12 35Q16 44 25 40M25 53Q17 57 18 48"/><circle cx="18" cy="48" r="3.2"/>';
  return (
    html + `<g transform="translate(0 ${y})" fill="currentColor">${clef}</g>`
  );
}
function rest(x, y, b) {
  if (b >= 2)
    return `<rect x="${x - 7}" y="${y + (b >= 4 ? 10 : 15)}" width="14" height="5"/>`;
  if (b < 1)
    return `<g transform="translate(${x} ${y + 20})"><circle cx="-3" cy="-5" r="3.6"/><path d="M-5 -2L5 -8L-2 12" fill="none" stroke="currentColor" stroke-width="2.5"/></g>`;
  return `<path transform="translate(${x} ${y + 20})" d="M-4 -15L5 -5L0 1L6 9Q-6 3 0 15Q-12 6 0 5L-6 -2L0 -9Z"/>`;
}
function note(n, x, top, b, up, stem) {
  const p = staffPosition(n.m, n.left);
  const y = top + 45 - p * 5;
  const side = up ? 1 : -1;
  let html = `<circle class="noteHalo" cx="${x}" cy="${y}" r="12"/>`;
  for (let k = 11; k <= p; k += 2)
    html += line(x - 11, top + 45 - k * 5, x + 11, top + 45 - k * 5, 1.4);
  for (let k = -1; k >= p; k -= 2)
    html += line(x - 11, top + 45 - k * 5, x + 11, top + 45 - k * 5, 1.4);
  const name = noteName(n.m);
  if (name.length === 3)
    html += `<text x="${x - 19}" y="${y + 5}" font-family="serif" font-size="18" fill="currentColor">${name[1] === "#" ? "♯" : "♭"}</text>`;
  const flags = rhythms.find((r) => r[0] === b)?.[2] ?? (b < 1 ? 1 : 0);
  if (stem && b < 4) {
    const sx = x + side * 6,
      end = y - side * 30;
    html += line(sx, y, sx, end, 1.8);
    for (let j = 0; j < flags; j++)
      html += `<path d="M${sx} ${end + side * j * 6}q13 ${side * 8} 6 ${side * 16}q3 ${-side * 8} -6 ${-side * 11}" fill="currentColor"/>`;
  }
  html += `<ellipse cx="${x}" cy="${y}" rx="${b >= 4 ? 7.5 : 6}" ry="4.3" transform="rotate(-18 ${x} ${y})" stroke="currentColor" stroke-width="2" fill="${b >= 2 ? "white" : "currentColor"}"/>`;
  if ([3, 1.5, 0.75, 0.375].includes(b))
    html += `<circle cx="${x + 12}" cy="${y - (Math.abs(p) % 2 ? 4 : 0)}" r="2" fill="currentColor"/>`;
  return html;
}

// Measure a system without drawing it. A narrow screen needs fewer bars
// per line. A wide one can trade spare horizontal space for taller notes.
function systemLayout(song, first, end, wide) {
  const keys = song.slice(first, end).flatMap((e) => e.keys);
  const treble = keys.some((k) => !k.left) || !keys.length;
  const bass = keys.some((k) => k.left);
  const tops = { false: 24, true: treble ? (wide ? 98 : 106) : 24 };
  const low = bass ? tops.true : tops.false;
  const y = (k) => tops[k.left] + 45 - staffPosition(k.m, k.left) * 5;
  const min = Math.min(wide ? 6 : 0, ...keys.map((k) => y(k) - 35));
  const max = Math.max(low + (wide ? 53 : 61), ...keys.map((k) => y(k) + 35));
  // Reserve room for accidentals and adjacent chord heads.
  const spacing = wide
    ? keys.some((k) => noteName(k.m).length === 3)
      ? 42
      : 32
    : 50;
  const width = Math.max(245, 56 + (end - first) * spacing);
  return { first, end, treble, bass, tops, low, y, min, max, width, wide };
}

export function staffPage(song, aspect = 0) {
  const starts = song.flatMap((e, i) =>
    i === 0 || song[i - 1].bar !== e.bar ? [i] : [],
  );
  const standard = starts.length === 4 ? 2 : 4;
  // Choose the largest uniform scale that fits every measure. Keep the
  // result independent of the playhead so the staff never jumps on a beat.
  let best;
  for (const count of aspect ? [2, 3, 4, 6, 8, 10, 12, 16] : [standard]) {
    const rows = [];
    let width = 0,
      height = 0;
    for (let i = 0; i < starts.length; i += count) {
      const row = systemLayout(
        song,
        starts[i],
        starts[i + count] ?? song.length,
        !!aspect,
      );
      width = Math.max(width, row.width);
      height += row.max - row.min + 16;
      rows.push(row);
    }
    const scale = Math.min(aspect / width, 1 / height);
    if (!best || scale > best.scale) best = { rows, width, height, scale };
    if (count >= starts.length) break;
  }
  const { rows, height } = best;
  const available = Math.max(best.width, aspect * height);
  let width = 0;
  let top = 0;
  const lines = rows.map((row, index) => {
    // Add space between beats, keeping clefs and noteheads proportional.
    if (aspect)
      row.width = Math.min(
        available,
        Math.max(row.width, 56 + (row.end - row.first) * 74),
      );
    width = Math.max(width, row.width);
    const html = renderSystem(song, row);
    const offset = top - row.min + (aspect ? 14 : 12);
    top += row.max - row.min + 16;
    return `<g class="staffLine" data-line="${rows.length > 1 ? index + 1 : ""}" transform="translate(0 ${offset})">${html}</g>`;
  });
  return { viewBox: `0 0 ${width} ${height}`, html: lines.join("") };
}

// A sustained key gets one head at its attack, even as the other hand moves.
function renderSystem(
  song,
  { first, end, treble, bass, tops, low, y, min, max, width, wide },
) {
  const step = (width - 54) / (end - first);
  const x = (i) => 48 + (i - first + 0.5) * step;
  let base =
    (treble ? staff(false, 24, width, wide) : "") +
    (bass ? staff(true, tops.true, width, wide) : "");
  base +=
    line(4, 24, 4, low + 40, 1.6) + line(width - 4, 24, width - 4, low + 40, 2);
  let targets = "",
    heads = "";
  for (let i = first; i < end; i++) {
    const event = song[i];
    if (i === first || event.bar !== song[i - 1].bar) {
      const edge = x(i) - step / 2;
      if (i !== first) base += line(edge, 24, edge, low + 40, 1.5);
      let last = i;
      while (last + 1 < end && song[last + 1].bar === event.bar) last++;
      targets += `<rect class="staffMeasure" data-from="${i}" data-through="${last}" x="${edge}" y="${min}" width="${(last - i + 1) * step}" height="${max - min}" rx="6" pointer-events="none"/>`;
      base += `<text x="${edge + 2}" y="${min - 1}" font-size="15" font-weight="bold" fill="#62567e">${event.bar}</text>`;
    }
    targets += `<rect class="beatColumn" data-jump="${i}" x="${x(i) - step / 2}" y="${min + 2}" width="${step}" height="${max - min - 4}" rx="9"/>`;
    if (!event.keys.length)
      heads += `<g data-from="${i}" data-through="${i}" fill="currentColor">${rest(x(i), 24, event.b)}</g>`;
    for (const left of [false, true]) {
      const chord = event.keys.filter(
        (k) => k.left === left && (!k.held || i === first),
      );
      if (!chord.length) continue;
      const up =
        chord.reduce((s, k) => s + y(k), 0) / chord.length > tops[left] + 20;
      chord.sort((a, b) => (y(a) - y(b)) * (up ? -1 : 1));
      // Nearby chord tones share a soft highlight so ring outlines never
      // cut through neighboring noteheads. Each key still releases separately.
      const clustered = chord.some(
        (key, j) => j > 0 && Math.abs(y(key) - y(chord[j - 1])) < 25,
      );
      if (clustered) heads += '<g class="closeChord">';
      let offset = false;
      for (const [j, k] of chord.entries()) {
        let through = i,
          beats = event.b;
        while (
          through + 1 < end &&
          song[through + 1].keys.some((n) => n.m === k.m && n.held)
        )
          beats += song[++through].b;
        offset = !!j && !offset && Math.abs(y(k) - y(chord[j - 1])) === 5;
        const cx = x(i) + (offset ? (up ? 12 : -12) : 0);
        let shape = note(k, cx, tops[left], beats, up, j === 0);
        if (j && beats < 4)
          shape += line(
            x(i) + (up ? 6 : -6),
            y(k),
            x(i) + (up ? 6 : -6),
            y(chord[0]),
            1.7,
          );
        heads += `<g data-from="${i}" data-through="${through}" data-hand="${left ? "left" : "right"}">${shape}</g>`;
      }
      if (clustered) heads += "</g>";
    }
  }
  return `${targets}<g pointer-events="none">${base}${heads}</g>`;
}
