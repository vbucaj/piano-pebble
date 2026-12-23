import { nativeIOS, pickPhoto } from "#platform";
import { photoCanvas } from "./photo.js";
import { previewKeyboard } from "./piano.js";
import { $ } from "./ui.js";

const storageKey = "pianoPebble.pianoColors";
const fields = ["caseColor", "whiteColor", "blackColor"];
const hex = (rgb) =>
  "#" + rgb.map((n) => Math.round(n).toString(16).padStart(2, "0")).join("");
const brightness = ([r, g, b]) => 0.3 * r + 0.6 * g + 0.1 * b;

function sample(canvas) {
  const { width, height } = canvas;
  const { data } = canvas.getContext("2d").getImageData(0, 0, width, height);
  const pixel = (x, y) => {
    const i = 4 * (Math.floor(y * height) * width + Math.floor(x * width));
    return [data[i], data[i + 1], data[i + 2]];
  };
  // Find a horizontal strip with repeated dark/light transitions. Ignore
  // extreme shadows and glare by taking percentiles within that strip.
  function row(y) {
    return Array.from({ length: 201 }, (_, i) => pixel(0.1 + i * 0.004, y));
  }
  const order = (a, b) => brightness(a) - brightness(b);
  let best = 0,
    keys;
  for (let i = 4; i <= 16; i++) {
    const line = row(i / 20);
    const sorted = [...line].sort(order);
    const dark = sorted[24],
      light = sorted[155];
    const contrast = order(light, dark);
    const mid = (brightness(light) + brightness(dark)) / 2;
    let transitions = 0,
      high = false;
    for (const rgb of line) {
      if (high ? brightness(rgb) < mid - 15 : brightness(rgb) > mid + 15) {
        transitions++;
        high = !high;
      }
    }
    const score = contrast * Math.min(12, transitions);
    if (transitions >= 4 && contrast > 45 && score > best) {
      keys = [light, dark];
      best = score;
    }
  }
  if (!keys)
    throw Error(
      "We couldn’t find the keys. Try a closer, well-lit photo with the keys running left to right.",
    );
  const body = row(0.12).sort(order)[100];
  return [body, ...keys].map(hex);
}

function paint(svg, colors) {
  // Retain enough contrast for the note names even in a dimly lit photo.
  function tone(color, min, max, shade = 1) {
    if (!color) return "";
    const rgb = color
      .slice(1)
      .match(/../g)
      .map((pair) => parseInt(pair, 16));
    const level = brightness(rgb);
    const target = Math.max(min, Math.min(level, max));
    const end = level < target ? 255 : 0;
    const mix = target === level ? 0 : (target - level) / (end - level);
    return hex(rgb.map((v) => (v + (end - v) * mix) * shade));
  }
  const [body, white, black] = colors || [];
  for (const [name, value] of Object.entries({
    "--case": body || "",
    "--light": tone(white, 210, 255),
    "--light-top": tone(white, 210, 255, 0.88),
    "--light-edge": tone(white, 210, 255, 0.74),
    "--dark": tone(black, 24, 90),
    "--dark-top": tone(black, 24, 90, 0.65),
    "--dark-edge": tone(black, 24, 90, 0.42),
  }))
    svg.style.setProperty(name, value);
  svg.classList.toggle("matched", !!colors);
}

export function setupPianoMatch(pause) {
  const dialog = $("pianoMatch"),
    preview = $("matchPreview"),
    photo = $("matchPhoto"),
    status = $("matchStatus");
  let saved,
    revision = 0;
  try {
    const values = JSON.parse(localStorage.getItem(storageKey));
    if (
      Array.isArray(values) &&
      values.length === 3 &&
      values.every(
        (value) => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value),
      )
    ) {
      saved = values;
      paint($("piano"), saved);
    }
  } catch {
    /* Storage may be disabled. Matching still works for this session. */
  }

  const draft = () => fields.map((id) => $(id).value);
  function update() {
    paint(preview, draft());
  }
  for (const id of fields) $(id).oninput = update;
  function edit(colors) {
    $("matchEditor").hidden = !colors;
    $("resetMatch").hidden = !saved;
    $("matchHint").hidden = !photo.childElementCount;
    if (!colors) return;
    fields.forEach((id, i) => ($(id).value = colors[i]));
    preview.innerHTML = previewKeyboard();
    update();
  }
  function openMatch() {
    pause();
    edit(saved);
    dialog.showModal();
  }
  $("pianoLook").onclick = openMatch;
  $("pianoShortcut").onclick = openMatch;
  dialog.onclose = () => {
    revision++;
    $("saveMatch").disabled = false;
    photo.replaceChildren();
    preview.replaceChildren();
    status.textContent = "";
    for (const id of ["matchCamera", "matchFile"]) $(id).value = "";
  };

  async function load(input) {
    const current = ++revision;
    const selected = input.files[0];
    status.textContent = "";
    try {
      const file = nativeIOS
        ? await pickPhoto(input.id === "matchCamera")
        : selected;
      if (!file || current !== revision) return;
      status.textContent = "Matching colors…";
      $("saveMatch").disabled = true;
      const canvas = await photoCanvas(file, 960);
      if (current !== revision) return;
      const colors = sample(canvas);
      canvas.onclick = (event) => {
        const rect = canvas.getBoundingClientRect();
        const x = Math.floor(
          ((event.clientX - rect.left) * canvas.width) / rect.width,
        );
        const y = Math.floor(
          ((event.clientY - rect.top) * canvas.height) / rect.height,
        );
        const pixel = canvas.getContext("2d").getImageData(x, y, 1, 1);
        $("caseColor").value = hex([...pixel.data.slice(0, 3)]);
        update();
      };
      photo.replaceChildren(canvas);
      status.textContent = "";
      edit(colors);
    } catch (error) {
      if (current === revision) status.textContent = error.message;
    } finally {
      if (current === revision) $("saveMatch").disabled = false;
      if (input.files[0] === selected) input.value = "";
    }
  }
  for (const id of ["matchCamera", "matchFile"]) {
    const input = $(id);
    if (nativeIOS) {
      const button = document.createElement("button");
      const label = input.parentElement;
      input.hidden = true;
      button.append(...label.childNodes);
      label.replaceWith(button);
      button.onclick = () => load(input);
    } else input.onchange = () => load(input);
  }
  function apply(colors) {
    saved = colors;
    paint($("piano"), colors);
    try {
      if (colors) localStorage.setItem(storageKey, JSON.stringify(colors));
      else localStorage.removeItem(storageKey);
    } catch {
      edit(colors);
      status.textContent =
        "Applied for now. This device couldn’t save the change. Close to return to the lesson.";
      return;
    }
    dialog.close();
  }
  $("saveMatch").onclick = () => apply(draft());
  $("resetMatch").onclick = () => apply(null);
}
