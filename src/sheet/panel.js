import { $ } from "../ui.js";
import { noteName } from "../notation.js";
import { rhythmName, staffPage } from "./staff.js";

export function setupSheet(jump) {
  const panel = $("worksheet"),
    toggle = $("sheetToggle"),
    drawing = $("sheetDrawing"),
    page = $("sheetPage");
  let song,
    pos,
    highlights,
    aspect,
    active = [],
    fraction = 0;
  function tick(value) {
    fraction = Math.max(0, Math.min(value, 1));
    if (!panel.hidden)
      $("holdFill").style.transform = "scaleX(" + fraction + ")";
  }
  function staffAspect() {
    // Guided practice shares the screen with a parent prompt. Fit the
    // entire page to the shorter space instead of shrinking fixed rows.
    const fit = document.documentElement.classList.contains("pianoMode")
      ? matchMedia("(orientation: landscape)").matches
      : $("lesson").classList.contains("together");
    return fit && page.clientHeight ? page.clientWidth / page.clientHeight : 0;
  }
  // Reflow on rotation or browser toolbar changes without restarting audio.
  function reflow() {
    if (panel.hidden || !song || pos == null || aspect === staffAspect())
      return;
    highlights = null;
    follow(pos);
  }
  // WebKit can deliver another resize when the SVG viewBox changes.
  new ResizeObserver(() => requestAnimationFrame(reflow)).observe(page);
  function draw() {
    aspect = staffAspect();
    const view = staffPage(song, aspect);
    page.setAttribute("viewBox", view.viewBox);
    drawing.innerHTML = view.html;
    // Index the whole page once. During playback only the previous and
    // current beat change, including any notes held across steps.
    highlights = song.map(() => []);
    for (const el of drawing.querySelectorAll("[data-jump],[data-from]")) {
      const { jump, from, through } = el.dataset;
      for (let i = +(jump ?? from); i <= +(jump ?? through); i++)
        highlights[i].push(el);
    }
  }
  function follow(index) {
    if (pos !== index) fraction = 0;
    pos = index;
    if (panel.hidden || !song) return;
    if (!highlights) draw();
    for (const el of active) el.classList.remove("current");
    active = highlights[pos];
    for (const el of active) el.classList.add("current");
    const { keys, bar, beat, b } = song[pos];
    const line = active.find((el) => el.dataset.jump)?.closest(".staffLine");
    $("lineLabel").textContent = line?.dataset.line
      ? "Line " + line.dataset.line
      : "";
    $("measureLabel").textContent = `Measure ${bar} · Beat ${beat}`;
    const rhythm = rhythmName(b);
    const mixed = keys.some(
      (k) => k.held || song[pos + 1]?.keys.some((n) => n.held && n.m === k.m),
    );
    const name = !keys.length
      ? "Rest"
      : mixed || !rhythm
        ? "Step"
        : rhythm + (keys.length === 1 ? " note" : " notes");
    $("durationLabel").textContent =
      name + " · " + b + (b === 1 ? " beat" : " beats");
    const pitch = $("pitchLabel");
    pitch.replaceChildren();
    for (const k of [...keys].sort((a, b) => a.m - b.m)) {
      const label = document.createElement("span");
      label.dataset.hand = k.left ? "left" : "right";
      label.textContent = (k.held ? "Hold " : "") + noteName(k.m);
      if (pitch.childNodes.length) pitch.append(" + ");
      pitch.append(label);
    }
    $("holdTrack").style.setProperty("--beats", Number.isInteger(b) ? b : 1);
    tick(fraction);
  }
  toggle.onclick = () => {
    panel.hidden = !panel.hidden;
    $("player").classList.toggle("withSheet", !panel.hidden);
    toggle.setAttribute("aria-expanded", !panel.hidden);
    toggle.title = $("sheetAction").textContent = panel.hidden
      ? "Show sheet"
      : "Hide sheet";
    follow(pos);
  };
  page.addEventListener("click", (e) => {
    const el = e.target.closest("[data-jump]");
    if (el) jump(+el.dataset.jump);
  });
  return {
    load(events) {
      song = events;
      pos = null;
      highlights = null;
      active = [];
      drawing.replaceChildren();
      if (!events) {
        if (!panel.hidden) toggle.click();
        $("lineLabel").textContent =
          $("pitchLabel").textContent =
          $("durationLabel").textContent =
          $("measureLabel").textContent =
            "";
      }
    },
    follow,
    tick,
  };
}
