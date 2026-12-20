import { $ } from "../ui.js";
import { noteName } from "../notation.js";
import { rhythmName, staffMarkup } from "./staff.js";

function photoExcerpt(locations, first, end, width, height) {
  const slice = locations.slice(first, end);
  const points = slice.flatMap((p) => p.points);
  if (!points.length) return null;
  const space = Math.max(...points.map((p) => p.space));
  const left = Math.max(0, Math.min(...points.map((p) => p.x)) - 3 * space);
  const right = Math.min(
    width,
    Math.max(...points.map((p) => p.x)) + 3 * space,
  );
  const top = Math.max(
    0,
    Math.min(...slice.map((p) => p.top), ...points.map((p) => p.y)) - 2 * space,
  );
  const bottom = Math.min(
    height,
    Math.max(...slice.map((p) => p.bottom), ...points.map((p) => p.y)) +
      2 * space,
  );
  let html = "";
  // The SVG may reveal adjacent measures on a wide screen. Make their
  // visible notes tappable too, without drawing targets on other systems.
  for (const [index, step] of locations.entries()) {
    if (step.line !== slice[0].line) continue;
    for (const p of step.points) {
      const r = p.space;
      html += `<ellipse data-jump="${index}" data-hand="${p.left ? "left" : "right"}" class="photoSpot" cx="${p.x}" cy="${p.y}" rx="${1.1 * r}" ry="${0.88 * r}" stroke-width="${0.15 * r}" ${p.held ? 'pointer-events="none"' : ""}/>`;
    }
  }
  return { viewBox: `${left} ${top} ${right - left} ${bottom - top}`, html };
}

export function setupSheet(jump) {
  const panel = $("worksheet"),
    toggle = $("sheetToggle"),
    image = $("sheetImage"),
    drawing = $("sheetDrawing"),
    page = $("sheetPage");
  let song,
    pos,
    photo,
    usePhoto,
    start,
    stop,
    fraction = 0;
  function tick(value) {
    fraction = Math.max(0, Math.min(value, 1));
    if (!panel.hidden)
      $("holdFill").style.transform = "scaleX(" + fraction + ")";
  }
  function draw() {
    const event = song[pos];
    let first = pos,
      last = pos + 1;
    const linked = usePhoto && photo?.locations;
    const same = (i) =>
      song[i]?.bar === event.bar &&
      (!linked || linked[i].line === linked[pos].line);
    while (same(first - 1)) first--;
    while (same(last)) last++;
    // Page at measure boundaries, keeping long measures legible on phones.
    first += Math.floor((pos - first) / 6) * 6;
    last = Math.min(last, first + 6);
    start = first;
    stop = last;
    const excerpt =
      linked && photoExcerpt(linked, first, last, photo.width, photo.height);
    const untracked = usePhoto && !excerpt;
    const staff = !usePhoto && staffMarkup(song, first, last);
    const view = excerpt || staff;
    image.style.display = usePhoto ? "" : "none";
    page.setAttribute(
      "viewBox",
      view?.viewBox || `0 0 ${photo.width} ${photo.height}`,
    );
    drawing.innerHTML = view?.html || "";
    $("mapNote").hidden = !untracked;
    $("sheetSource").textContent = usePhoto ? "Show staff" : "Show photo";
    page.setAttribute(
      "aria-label",
      usePhoto ? "Original worksheet" : "Practice staff",
    );
  }
  function follow(index) {
    if (pos !== index) fraction = 0;
    pos = index;
    if (panel.hidden || !song) return;
    if (start == null || pos < start || pos >= stop) draw();
    drawing
      .querySelectorAll("[data-jump]")
      .forEach((el) =>
        el.classList.toggle("current", +el.dataset.jump === pos),
      );
    drawing
      .querySelectorAll("[data-from]")
      .forEach((el) =>
        el.classList.toggle(
          "current",
          +el.dataset.from <= pos && +el.dataset.through >= pos,
        ),
      );
    const { keys, bar, beat, b } = song[pos];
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
    toggle.setAttribute("aria-pressed", !panel.hidden);
    follow(pos);
  };
  $("sheetSource").onclick = () => {
    usePhoto = !usePhoto;
    start = null;
    follow(pos);
  };
  page.addEventListener("click", (e) => {
    const el = e.target.closest("[data-jump]");
    if (el) jump(+el.dataset.jump);
  });
  return {
    load(events, source) {
      song = events;
      pos = start = null;
      photo = source;
      usePhoto = !!photo?.locations;
      $("sheetSource").hidden = !photo;
      drawing.replaceChildren();
      if (photo) {
        image.setAttribute("width", photo.width);
        image.setAttribute("height", photo.height);
        image.setAttribute("href", photo.url);
      } else image.removeAttribute("href");
      if (!events) {
        if (!panel.hidden) toggle.click();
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
