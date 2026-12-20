import { $ } from "./ui.js";
// Crop by height so families can keep the student system and leave out
// the teacher's score. Coordinates remain relative to the visible photo.
export function resetCrop(visible) {
  $("crop").hidden = !visible;
  $("topCut").value = 0;
  $("bottomCut").value = 100;
  update();
}
function update() {
  const from = +$("topCut").value,
    to = +$("bottomCut").value;
  $("preview").style.clipPath = "inset(" + from + "% 0 " + (100 - to) + "% 0)";
  $("rescan").disabled = from === 0 && to === 100;
}
$("topCut").oninput = () => {
  $("topCut").value = Math.min(+$("topCut").value, +$("bottomCut").value - 8);
  update();
};
$("bottomCut").oninput = () => {
  $("bottomCut").value = Math.max(
    +$("bottomCut").value,
    +$("topCut").value + 8,
  );
  update();
};
export function cropPhoto(im) {
  if ($("rescan").disabled) return { canvas: im, offset: 0, height: im.height };
  const canvas = document.createElement("canvas");
  const height = im.naturalHeight || im.height;
  const start = Math.round((height * +$("topCut").value) / 100);
  canvas.width = im.naturalWidth || im.width;
  canvas.height = Math.round((height * +$("bottomCut").value) / 100) - start;
  canvas.getContext("2d").drawImage(im, 0, -start);
  return { canvas, offset: start, height };
}
