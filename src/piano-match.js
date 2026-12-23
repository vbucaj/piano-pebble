import { nativeIOS, pickPhoto } from "#platform";
import { photoCanvas } from "./photo.js";
import { previewKeyboard } from "./piano.js";
import { $ } from "./ui.js";
import { measurePiano, validLayout } from "./piano-layout.js";
const storageKey = "pianoPebble.pianoLayout";

export function setupPianoMatch(pause, redraw) {
  const dialog = $("pianoMatch"),
    preview = $("matchPreview"),
    photo = $("matchPhoto"),
    status = $("matchStatus");
  let saved,
    draft,
    revision = 0;
  try {
    const values = JSON.parse(localStorage.getItem(storageKey));
    if (validLayout(values)) saved = values;
  } catch {
    /* Storage may be disabled. Matching still works for this session. */
  }

  function edit(value) {
    draft = value;
    $("matchEditor").hidden = !draft;
    $("resetMatch").hidden = !saved;
    if (draft) {
      const count = previewKeyboard(preview, draft);
      $("matchCount").textContent =
        count +
        " keys · " +
        draft.count +
        " white and " +
        (count - draft.count) +
        " black";
      $("matchZoom").checked = !!draft.zoom;
    }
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
      status.textContent = "Finding the keys…";
      $("saveMatch").disabled = true;
      const canvas = await photoCanvas(file, 960);
      if (current !== revision) return;
      const layout = measurePiano(
        canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height),
      );
      photo.replaceChildren(canvas);
      status.textContent = "";
      edit({ ...layout, zoom: false });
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
  function apply(value) {
    saved = value;
    redraw();
    try {
      if (value) localStorage.setItem(storageKey, JSON.stringify(value));
      else localStorage.removeItem(storageKey);
    } catch {
      edit(value);
      status.textContent =
        "Applied for now. This device couldn’t save the change. Close to return to the lesson.";
      return;
    }
    dialog.close();
  }
  $("saveMatch").onclick = () =>
    apply({ ...draft, zoom: $("matchZoom").checked });
  $("resetMatch").onclick = () => apply(null);
  return () => saved;
}
