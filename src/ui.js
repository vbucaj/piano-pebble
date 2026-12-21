export const $ = (id) => document.getElementById(id);
const paths = {
  expand: "M8 4H4v4m12-4h4v4M4 16v4h4m8 0h4v-4",
  shrink: "M4 8h4V4m8 0v4h4M4 16h4v4m8 0v-4h4",
  family:
    "M10 7a3.5 3.5 0 1 1-7 0a3.5 3.5 0 1 1 7 0M1 20v-1a6 6 0 0 1 10-4M20 10a3 3 0 1 1-6 0a3 3 0 1 1 6 0M12 20a5 5 0 0 1 10 0",
  person: "M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0",
  bookmark: "M6 4q0-1 1-1h10q1 0 1 1v17l-6-4-6 4Z",
  check: "M4 12l5 5L20 6",
  spark: "M9 3Q10 11 17 12Q10 13 9 21Q8 13 1 12Q8 11 9 3ZM19 2V8M16 5H22",
  upload: "M12 16V3M6 9l6-6 6 6M4 15v5h16v-5",
  camera: "M3 7h4l2-3h6l2 3h4v13H3Z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  edit: "M4 16 16 4l4 4L8 20H4Zm10-10 4 4",
  music:
    "M9 18V5l11-2v13M9 9l11-2M9 18a3 2.5 0 1 1-6 0 3 2.5 0 1 1 6 0M20 16a3 2.5 0 1 1-6 0 3 2.5 0 1 1 6 0",
  prev: "M6 5v14M18 5 9 12l9 7Z",
  next: "M18 5v14M6 5l9 7-9 7Z",
  speed: "M4 18a9.6 9.6 0 1 1 16 0H4Zm8-5 4-5M6.5 12H7m5-6v.5m5 5.5h.5",
  play: "M6 4 19 12 6 20Z",
  pause: "M7 5h3v14H7Zm7 0h3v14h-3Z",
  loop: "M17 2l4 4-4 4M21 6H7q-4 0-4 5m4 11-4-4 4-4m-4 4h14q4 0 4-5",
  volume: "M3 9h4l5-4v14l-5-4H3Zm13 0q3 3 0 6m3-9q6 6 0 12",
  mute: "M3 9h4l5-4v14l-5-4H3Zm13 1 5 5m0-5-5 5",
  hand: "M7 13V5a1.6 1.6 0 0 1 3.2 0v6-8a1.6 1.6 0 0 1 3.2 0v8-6a1.6 1.6 0 0 1 3.2 0v7-4a1.6 1.6 0 0 1 3.2 0v7q0 7-7 7-4 0-6-3L3 13q-1-4 2-2Z",
};
export function icon(k) {
  return (
    '<svg width="21" height="21" viewBox="0 0 24 24"><path stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" fill="' +
    (["play", "pause", "prev", "next"].includes(k) ? "currentColor" : "none") +
    '" d="' +
    paths[k] +
    '"/></svg>'
  );
}
