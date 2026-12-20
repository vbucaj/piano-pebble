// Keep the printed page stationary. Only highlight measures that have
// detected noteheads, and never infer a rest's location from elapsed time.
export function photoMarkup(song, { width, height, locations, offset = 0 }) {
  const viewBox = `0 0 ${width} ${height}`;
  if (!locations) return { viewBox, html: "" };
  const rows = new Map(),
    bars = new Map();
  let spots = "",
    targets = "";
  for (const [i, { line, top, bottom, points }] of locations.entries()) {
    const attacks = points.filter((p) => !p.held);
    const id = line + "-" + song[i].bar;
    if (!rows.has(line)) rows.set(line, []);
    if (!bars.has(id)) bars.set(id, { first: i, points: [] });
    const bar = bars.get(id);
    bar.last = i;
    bar.points.push(...attacks);
    rows.get(line).push(...attacks);
    if (attacks.length) {
      const x = attacks.reduce((s, p) => s + p.x, 0) / attacks.length;
      const r = attacks[0].space;
      const y = Math.max(top - 0.4 * r, -offset + 2 * r);
      // A notehead may be only a few pixels wide on the whole page.
      // Let a tap anywhere in its column replay that attack.
      targets += `<rect data-jump="${i}" x="${x - 1.6 * r}" y="${top}" width="${3.2 * r}" height="${bottom - top}"/>`;
      spots += `<g class="playhead" data-from="${i}" data-through="${i}" pointer-events="none">
      <path d="M${x} ${y}V${bottom + r / 2}" stroke-width="${r * 0.75}"/>
      <path d="M${x - r * 1.35} ${y - 1.7 * r}h${r * 2.7}L${x} ${y}Z"/></g>`;
    }
    for (const p of points) {
      const r = p.space;
      spots += `<ellipse data-jump="${i}" data-hand="${p.left ? "left" : "right"}" class="photoSpot" cx="${p.x}" cy="${p.y}" rx="${1.18 * r}" ry="${r}" stroke-width="${0.24 * r}" ${p.held ? 'pointer-events="none"' : ""}/>`;
    }
  }
  let guides = "";
  for (const { first, last, points } of bars.values()) {
    if (!points.length) continue;
    const { line, top, bottom } = locations[first];
    const r = points[0].space;
    const xs = points.map((p) => p.x);
    const left = Math.min(...xs) - 1.8 * r;
    const right = Math.max(...xs) + 1.8 * r;
    const row = rows.get(line).map((p) => p.x);
    const x = Math.min(...row) - 2 * r;
    const y = top - r;
    guides += `<g class="measureGuide" data-from="${first}" data-through="${last}" pointer-events="none">
      <rect x="${x}" y="${y}" width="${Math.max(...row) + 2 * r - x}" height="${bottom - top + 2 * r}" rx="${r}" fill="#ffda48" fill-opacity=".24"/>
      <rect x="${left}" y="${y}" width="${right - left}" height="${bottom - top + 2 * r}" rx="${r * 0.6}" stroke="#6336d2" stroke-width="${r * 0.22}" fill="#ffdc45" fill-opacity=".44"/>
    </g>`;
  }
  return {
    viewBox,
    html: `<g transform="translate(0 ${offset})">${guides}${targets}${spots}</g>`,
  };
}
