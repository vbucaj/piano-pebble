import { $ } from "./ui.js";
import { books, fingers } from "./lessons.js";
export function coach({ keys, b, dynamic, bar }, book) {
  let label = (k) =>
    k.k === "C"
      ? "middle C"
      : k.k === "g"
        ? "low G"
        : k.k === "a"
          ? "low A"
          : k.k;
  let both = keys.length === 2 && keys[0].left;
  $("side").textContent = both
    ? "Both hands"
    : keys[0].left
      ? "Left hand"
      : "Right hand";
  $("volumeCue").textContent =
    dynamic +
    " · " +
    { p: "Softly", mf: "Moderately loud", f: "Loudly" }[dynamic];
  $("action").textContent =
    keys.length === 2 ? "C and G together" : "Play " + label(keys[0]);
  $("guide").textContent =
    keys
      .map(
        (k) =>
          (k.left ? "Left " : "Right ") +
          fingers[k.f - 1] +
          " (" +
          k.f +
          ") on " +
          label(k),
      )
      .join(", ") +
    ". Hold for " +
    b +
    " beat" +
    (b > 1 ? "s" : "") +
    ".";
  $("hint").textContent =
    book === 1 && bar === 5
      ? "Switch to the left thumb. It’s the same middle C, now written just above the lower staff."
      : book === 4 && bar >= 5 && bar <= 12
        ? "Use the left hand for low A and G. The right hand takes over for the walk down from G to D."
        : book === 4 && bar === 15
          ? "Move your left middle finger to low G for the last two beats."
          : book === 2 && bar > 4
            ? "This is the repeat. Play the same notes with a lighter touch so they sound softer."
            : books[book]?.[2] ||
              "Count out loud while your child holds each note.";
}
