import { noteName } from "../notation.js";

// Count lines and spaces from the bottom line (1). E4 in treble, G2 in bass.
export function staffPosition(midi, left) {
  const name = noteName(midi);
  const pitch = (Number(name.at(-1)) - 4) * 7 + "CDEFGAB".indexOf(name[0]);
  return pitch + (left ? 11 : -1);
}

function columns(sheet) {
  const rows = [];
  for (const system of sheet) {
    const points = [];
    for (const staff of system) {
      for (const [x, y, position] of staff.notes) {
        if (
          ![x, y, position, staff.space].every(Number.isFinite) ||
          staff.space < 1
        )
          return [];
        points.push({ x, y, position, space: staff.space });
      }
    }
    if (!points.length) continue;
    const top = Math.min(...system.map((s) => s.top));
    const bottom = Math.max(...system.map((s) => s.bottom));
    if (!Number.isFinite(top + bottom)) return [];
    const row = { top, bottom, columns: [] };
    for (const p of points.sort((a, b) => a.x - b.x)) {
      let col = row.columns.at(-1);
      if (!col || p.x - col.x > p.space * 0.85) {
        col = { x: p.x, points: [] };
        row.columns.push(col);
      }
      // An open notehead can be segmented as two touching halves.
      if (
        !col.points.some(
          (q) =>
            Math.abs(p.y - q.y) < p.space * 0.32 && q.position === p.position,
        )
      )
        col.points.push(p);
    }
    rows.push(row);
  }
  return rows
    .sort((a, b) => a.top - b.top)
    .flatMap((row, line) =>
      row.columns.map((c) => ({
        ...c,
        line,
        top: row.top,
        bottom: row.bottom,
      })),
    );
}

// The score decoder and image detector are independent. Require matching
// onset counts, chord sizes and staff pitches before linking a page. Never
// spread a guessed playhead uniformly across a photographed book.
export function locateNotes(events, sheet) {
  if (!sheet?.length) return null;
  const groups = columns(sheet);
  const result = [];
  const held = new Map();
  let cursor = 0,
    near = 0,
    total = 0;
  for (const { keys } of events) {
    const attacks = keys.filter((k) => !k.held).sort((a, b) => a.m - b.m);
    const group = attacks.length ? groups[cursor++] : null;
    if (attacks.length !== (group?.points.length || 0)) return null;
    const points = [];
    for (const key of keys.filter((k) => k.held)) {
      const original = held.get(key.m);
      if (!original) return null;
      points.push({ ...original, held: true });
    }
    const candidates = group?.points.sort((a, b) => b.y - a.y);
    for (const [i, key] of attacks.entries()) {
      const p = candidates[i];
      const diff = Math.abs(p.position - staffPosition(key.m, key.left));
      if (diff > 1) return null;
      total++;
      near += diff;
      const hit = { ...p, left: key.left, line: group.line };
      points.push(hit);
      held.set(key.m, hit);
    }
    const row = group || groups[Math.max(0, cursor - 1)];
    if (!row) return null;
    result.push({ line: row.line, top: row.top, bottom: row.bottom, points });
  }
  if (cursor !== groups.length || !total || near > total * 0.2) return null;
  return result;
}
