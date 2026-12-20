import { $, icon } from "./ui.js";
import { books, buildLesson } from "./lessons.js";
import { coach } from "./coach.js";
import { piano, draw } from "./piano.js";
import { renderScore } from "./score.js";
import { silence, tone as synthesize } from "./audio.js";
import { guess, scan } from "./scanner.js";
function tone(...args) {
  if (!muted) synthesize(...args);
}
document
  .querySelectorAll("[data-i]")
  .forEach((e) => (e.innerHTML = icon(e.dataset.i)));
let song,
  pos = 0,
  playing = false,
  repeat = false,
  muted = false,
  timer,
  draft = "",
  saved = "";
let book = 0,
  beatTime = 700;
let frame;
function show(hit = false) {
  let { keys, b, bar, beat, dynamic } = song[pos];
  if (!$("score").querySelector('[data-note="' + pos + '"]'))
    renderScore(song, pos, book);
  $("seek").value = pos;
  $("count").textContent = pos + 1 + " / " + song.length;
  $("step").textContent = "Measure " + bar + " · Beat " + beat;
  $("bars").value = bar;
  coach(song[pos], book);
  $("prev").disabled = !pos;
  $("next").disabled = pos === song.length - 1;
  let a = $("score").querySelectorAll("[data-note]");
  a.forEach((e) => e.classList.toggle("active", +e.dataset.note === pos));
  let box = $("score"),
    r = box.querySelector(".active").getBoundingClientRect(),
    c = box.getBoundingClientRect();
  if (r.left < c.left || r.right > c.right)
    box.scrollLeft += r.left - c.left - c.width / 2;
  document.querySelectorAll(".key rect[id]").forEach((e) => {
    let active = keys.find((k) => e.id === "k" + k.m);
    e.setAttribute(
      "fill",
      active ? (active.left ? "#7ce1d3" : "#b6a5ff") : "white",
    );
    e.setAttribute("height", active ? 195 : 190);
  });
  cancelAnimationFrame(frame);
  let start = performance.now();
  function move(t) {
    let q = Math.min(1, (t - start) / 145);
    draw(keys, 10 * Math.sin((q * Math.PI) / 2), book);
    if (q < 1) frame = requestAnimationFrame(move);
  }
  if (hit) {
    frame = requestAnimationFrame(move);
    tone(
      keys.map((k) => k.m),
      duration() / 1000,
      { p: 0.35, mf: 0.68, f: 1 }[dynamic],
    );
  } else draw(keys, 10, book);
}
const duration = () => (song[pos].b * beatTime) / +$("speed").value;
let ended = false;
function pause() {
  playing = false;
  clearTimeout(timer);
  silence();
  $("play").innerHTML = icon("play") + "Play";
}
function tick() {
  show(true);
  timer = setTimeout(() => {
    if (++pos === song.length) {
      if (!repeat) {
        pos--;
        ended = true;
        pause();
        return;
      }
      pos = 0;
    }
    tick();
  }, duration());
}
function jump(i) {
  pause();
  ended = false;
  pos = i;
  show(true);
}
$("play").onclick = () => {
  if (playing) return pause();
  window.speechSynthesis?.cancel();
  if (ended) pos = 0;
  ended = false;
  playing = true;
  $("play").innerHTML = icon("pause") + "Pause";
  tick();
};
$("prev").onclick = () => jump(pos - 1);
$("next").onclick = () => jump(pos + 1);
$("score").onclick = (e) => {
  let g = e.target.closest("[data-note]");
  if (g) jump(+g.dataset.note);
};
$("seek").oninput = (e) => jump(+e.target.value);
$("loop").onclick = () => {
  $("loop").classList.toggle("on", (repeat = !repeat));
  $("loop").setAttribute("aria-pressed", repeat);
};
function volume() {
  $("sound").innerHTML = icon(muted ? "mute" : "volume");
}
$("sound").onclick = () => {
  muted = !muted;
  silence();
  volume();
};
$("piano").onpointerdown = (e) => {
  let g = e.target.closest(".key");
  if (g) {
    pause();
    tone(+g.dataset.midi, 1);
    g.animate([{ opacity: 0.55 }, { opacity: 1 }], 300);
  }
};
$("read").onclick = () => {
  pause();
  speechSynthesis.cancel();
  let u = new SpeechSynthesisUtterance(
    $("guide").textContent + " " + $("hint").textContent,
  );
  u.rate = 0.88;
  speechSynthesis.speak(u);
};
if (!window.speechSynthesis) $("read").hidden = true;
for (let [i, [title]] of books.entries()) {
  $("library").add(new Option(title, i));
  if (i < 5) $("mode").add(new Option(title, i));
}
$("mode").add(new Option("Scan a single row or enter notes", -1));
$("mode").onchange = () => {
  $("manual").hidden = +$("mode").value >= 0;
  $("error").textContent = "";
};
$("library").onchange = () =>
  loadLesson(+$("library").value, +$("library").value === -1 ? stored : "");
$("bars").onchange = () =>
  jump(song.findIndex((e) => e.bar === +$("bars").value));
let custom = "",
  stored = "";
function loadLesson(id, raw = "", photo = "", start = 1) {
  pause();
  window.speechSynthesis?.cancel();
  ended = false;
  book = id;
  saved = photo;
  custom = raw;
  beatTime = [600, 750, 640, 580, 640, 850][id] || 800;
  song = buildLesson(id, raw);
  pos = Math.max(
    0,
    song.findIndex((e) => e.bar === start),
  );
  $("original").hidden = !saved;
  $("photo").src = saved || "data:,";
  $("title").textContent = books[id]?.[0] || "My piano lesson";
  $("sample").textContent =
    id === 4
      ? "Pages 50–51"
      : id === 2
        ? "Includes repeat"
        : id === 5
          ? "Sample"
          : id === -1
            ? "Custom"
            : "Student part";
  $("edit").innerHTML =
    icon("edit") + (id === -1 ? "Edit notes" : "New exercise");
  $("library").value = id;
  $("bars").replaceChildren();
  for (let i = 1; i <= song.at(-1).bar; i++)
    $("bars").add(new Option("Measure " + i, i));
  $("seek").max = song.length - 1;
  renderScore(song, pos, book);
  show();
  $("modal").close();
}
function openEdit(add) {
  pause();
  secondPage = false;
  draft = add ? "" : saved;
  $("preview").src = draft || "data:,";
  $("preview").hidden = !draft;
  $("error").textContent = "";
  $("statusText").textContent = "Photos stay on this device.";
  $("file").value = "";
  $("notes").value = add ? "" : custom;
  $("mode").value = -1;
  $("mode").onchange();
  $("modal").showModal();
}
$("edit").onclick = () => openEdit(book !== -1);
$("add").onclick = () => openEdit(true);
$("reset").onclick = () => loadLesson(5);
$("closeDialog").onclick = () => $("modal").close();
$("save").onclick = () => {
  let id = +$("mode").value;
  if (id >= 0) return loadLesson(id, "", draft, id === 4 && secondPage ? 9 : 1);
  let str = $("notes").value.trim().toUpperCase();
  if (!/^[C-G][1-4]?(\s+[C-G][1-4]?)*$/.test(str))
    return ($("error").textContent =
      "Enter notes separated by spaces, like C D E2.");
  if (!$("library").querySelector('[value="-1"]'))
    $("library").add(new Option("My piano lesson", -1));
  stored = str;
  loadLesson(-1, str, draft);
};
let secondPage = false;
$("file").onchange = async (e) => {
  let file = e.target.files[0];
  if (!file) return;
  $("statusText").textContent = "Looking for notes…";
  $("notes").value = "";
  $("save").disabled = true;
  try {
    let im = await createImageBitmap(file),
      c = document.createElement("canvas"),
      scale = Math.min(1, 1600 / Math.max(im.width, im.height));
    c.width = im.width * scale;
    c.height = im.height * scale;
    let g = c.getContext("2d");
    g.fillStyle = "white";
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(im, 0, 0, c.width, c.height);
    im.close();
    draft = c.toDataURL("image/jpeg", 0.9);
    $("preview").src = draft;
    $("preview").hidden = false;
    let match = guess(c);
    secondPage = match === 51;
    if (secondPage) match = 4;
    $("mode").value = match;
    $("mode").onchange();
    if (match >= 0) {
      $("statusText").textContent =
        "Possible match based on page layout. Confirm the title below to use the prepared student part.";
      return;
    }
    let str = scan(c);
    $("notes").value = str;
    $("statusText").textContent = str
      ? "Suggested notes below. Check each one and verify the beats before playing."
      : "Choose a prepared lesson above the notes or try a closer crop of one row.";
  } catch {
    $("statusText").textContent =
      "Could not read this image. Try a JPEG or PNG.";
  } finally {
    $("save").disabled = false;
  }
};
volume();
piano();
loadLesson(0);
