export const demo = "E D C D E E E2 D D D2 E G G2",
  names = "CDEFG",
  fingers = [
    "thumb",
    "index finger",
    "middle finger",
    "ring finger",
    "little finger",
  ];
export const books = [
  [
    "Best Friends",
    "C C G2 | X X X2 | C C G G | C C C2",
    "Try tapping the rhythm on your knees first. Left knee for C, right knee for G. Tap both when the notes line up.",
  ],
  [
    "Middle C March",
    "C C C2 | C C C2 | C2 C2 | C4",
    "Find the pair of black keys near the center. Keep playing the white key just to their left, even when the finger number changes.",
  ],
  [
    "A Ten-Second Song",
    "C C C C | G G G2 | C G C G | C C C2",
    "Keep your thumb on middle C and your little finger on G. The repeat sign means go back and play it softly.",
  ],
  [
    "Driving in the G Clef",
    "X2 X2 | C C G2 | X2 X2 | G G C2 | C C G G | C C G2 | X2 X2 | X4",
    "The two notes stacked like a traffic light mean press both keys at once. Listen for one clean “beep.”",
  ],
  [
    "Come See the Parade!",
    "X2 X2 | X X X2 | G C G C | G4 | C C a a | g g g2 | G F E D | E4 | C C a a | g g g2 | G F E D | C4 | X2 X2 | X X X2 | G C g g | C4",
    "The low G is in the top space of the bass staff. Find it below middle C, between the first two of three black keys.",
  ],
  [
    "Mary Had a Little Lamb",
    demo,
    "Keep the right thumb on middle C and rest one finger on each of the next four white keys.",
  ],
];
const pitch = { C: 60, D: 62, E: 64, F: 65, G: 67, g: 55, a: 57 },
  index = { C: 0, D: 1, E: 2, F: 3, G: 4, g: -3, a: -2 };
export function buildLesson(id, raw) {
  let seq = raw || books[id][1];
  if (id === 0 || id === 1 || id === 2) seq += " | " + seq;
  let time = 0;
  return seq
    .split(/\s+/)
    .filter((v) => v !== "|")
    .map((token) => {
      let bar = Math.floor(time / 4) + 1,
        b = +token[1] || 1;
      let dynamic =
        id === 1
          ? ["p", "mf", "f", "f"][(bar - 1) % 4]
          : [0, 2].includes(id) && bar > 4
            ? "p"
            : (id === 4 && bar > 4 && bar < 13) || id < 0 || id === 5
              ? "mf"
              : "f";
      let keys = (token[0] === "X" ? "CG" : token[0]).split("").map((k) => {
        let left =
          (id === 0 && k === "C") ||
          (id === 1 && bar > 4) ||
          k === "a" ||
          k === "g";
        let f =
          id === 0
            ? 3
            : id === 1
              ? Math.min(3, ((bar - 1) % 4) + 1)
              : k === "a"
                ? 1
                : k === "g"
                  ? bar === 15
                    ? 3
                    : 2
                  : index[k] + 1;
        return { k, left, f, m: pitch[k], x: 278 + index[k] * 46 };
      });
      let beat = (time % 4) + 1;
      time += b;
      return { keys, b, bar, beat, dynamic };
    });
}

export { index };
