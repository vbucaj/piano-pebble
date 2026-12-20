import { resetCrop, cropPhoto } from "./crop.js";
import { $, icon } from "./ui.js";
import { books, buildLesson } from "./lessons.js";
import { coach } from "./coach.js";
import { piano, draw } from "./piano.js";
import { renderScore } from "./score.js";
import { silence, tone as synthesize } from "./audio.js";
import { scan } from "./scanner.js";
import { parseExercise } from "./notation.js";
import { recognize, cancelScan } from "./recognizer.js";
import {
  practiceStrip,
  explain,
  setupKeyboard,
  drawPractice,
} from "./practice.js";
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
const cue =
  "Press Play to follow along, or use the arrows to go one note at a time.";
function show(hit = false) {
  $("cue").textContent = playing
    ? "Watch the colored keys and listen to the notes."
    : cue;
  let { keys, b, bar, beat, dynamic } = song[pos];
  if (!$("score").querySelector('[data-note="' + pos + '"]'))
    (book === -1 ? practiceStrip : renderScore)(song, pos, book);
  $("seek").value = pos;
  $("count").textContent = pos + 1 + " / " + song.length;
  $("step").textContent = "Measure " + bar + " · Beat " + beat;
  $("bars").value = bar;
  (book === -1 ? explain : coach)(song[pos], book);
  $("prev").disabled = !pos;
  $("next").disabled = pos === song.length - 1;
  let a = $("score").querySelectorAll("[data-note]");
  a.forEach((e) => e.classList.toggle("active", +e.dataset.note === pos));
  followScore();
  updateKeys(keys, hit, dynamic);
}
function followScore() {
  if (!$("showScore").open) return;
  let box = $("score"),
    r = box.querySelector(".active").getBoundingClientRect(),
    c = box.getBoundingClientRect();
  if (r.left < c.left || r.right > c.right)
    box.scrollLeft += r.left - c.left - c.width / 2;
}
$("showScore").ontoggle = followScore;
function updateKeys(keys, hit, dynamic) {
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
    (book === -1 ? drawPractice : draw)(
      keys,
      10 * Math.sin((q * Math.PI) / 2),
      book,
    );
    if (q < 1) frame = requestAnimationFrame(move);
  }
  if (hit) {
    frame = requestAnimationFrame(move);
    tone(
      keys,
      playing ? 0 : duration() / 1000,
      { p: 0.35, mf: 0.68, f: 1 }[dynamic],
    );
  } else (book === -1 ? drawPractice : draw)(keys, 10, book);
}
const duration = () => (song[pos].b * beatTime) / +$("speed").value;
let ended = false;
function pause() {
  playing = false;
  clearTimeout(timer);
  silence();
  $("play").innerHTML = icon("play") + (ended ? "Replay" : "Play");
  $("cue").textContent = ended
    ? "You finished the lesson! Play it again or try it on your piano."
    : cue;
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
  ended = false;
  pause();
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
}
let stored = "",
  generation = 0;
$("library").onchange = () => loadLesson(+$("library").value);
$("bars").onchange = () =>
  jump(song.findIndex((e) => e.bar === +$("bars").value));
function screen(home) {
  $("welcome").hidden = !home;
  $("lesson").hidden = home;
  $("home").hidden = home;
  $("help").hidden = !home;
  $("resume").hidden = !song;
  window.scrollTo(0, 0);
}
function loadLesson(id, events) {
  ended = false;
  $("modal").close();
  $("explain").close();
  screen(false);
  $("original").open = false;
  $("showScore").open = false;
  $("settings").open = false;
  pause();
  window.speechSynthesis?.cancel();
  book = id;
  pos = 0;
  beatTime = [600, 750, 640, 580, 640, 850][id] || 720;
  song = events || (id === -1 ? parseExercise(stored) : buildLesson(id));
  if (id === -1) setupKeyboard(song);
  else {
    $("piano").setAttribute("viewBox", "0 0 740 314");
    piano();
  }
  $("original").hidden = id !== -1 || !saved;
  $("photo").src = id === -1 && saved ? saved : "data:,";
  $("title").textContent =
    books[id]?.[0] || (saved ? "Your photo lesson" : "Your exercise");
  $("sample").textContent = id === -1 ? song.length + " steps" : "Example";
  $("edit").innerHTML = icon("edit") + "Review notes";
  $("library").value = id;
  $("bars").replaceChildren();
  for (let i = 1; i <= song.at(-1).bar; i++)
    $("bars").add(new Option("Measure " + i, i));
  $("seek").max = song.length - 1;
  const render = id === -1 ? practiceStrip : renderScore;
  render(song, pos, book);

  $("warning").hidden = id !== -1;
  $("warning").firstChild.textContent = saved
    ? "Check the scan against your photo. Finger numbers are suggestions. "
    : "Finger numbers are suggestions. ";
  show();
  $("title").focus({ preventScroll: true });
}
function openEdit(fresh) {
  pause();
  window.speechSynthesis?.cancel();
  draft = fresh ? "" : saved;
  $("preview").src = draft || "data:,";
  $("preview").hidden = !draft;
  $("error").textContent = "";
  $("statusText").textContent = fresh
    ? "Enter notes here or choose a lesson photo."
    : "Compare these steps with the student part on the page.";
  $("notes").value = fresh ? "" : stored;
  busy(false);
  $("modal")
    .querySelectorAll("details")
    .forEach((d) => (d.open = false));
  $("modal").showModal();
  $("modal").scrollTop = 0;
}
$("edit").onclick = () => openEdit(false);
$("home").onclick = () => {
  pause();
  window.speechSynthesis?.cancel();
  screen(true);
  $("add").focus({ preventScroll: true });
};
$("resume").onclick = () => {
  screen(false);
  $("play").focus({ preventScroll: true });
};
$("demo").onclick = $("helpDemo").onclick = () => loadLesson(5);
$("help").onclick = () => $("explain").showModal();
$("manual").onclick = () => {
  $("explain").close();
  openEdit(true);
};
document
  .querySelectorAll("[data-dismiss]")
  .forEach(
    (button) => (button.onclick = () => button.closest("dialog").close()),
  );
$("newPhoto").onclick = $("add").onclick = () => {
  pause();
  window.speechSynthesis?.cancel();
  $("source").showModal();
};
$("choose").onclick = $("replace").onclick = () => $("file").click();
$("capture").onclick = () => $("camera").click();
$("closeDialog").onclick = () => $("modal").close();
$("modal").onclose = () => {
  generation++;
  cancelScan();
  busy(false);
};
function commitLesson() {
  const input = $("notes").value.trim();
  let events;
  try {
    events = parseExercise(input);
  } catch (e) {
    $("error").textContent = e.message;
    return;
  }
  if (!$("library").querySelector('[value="-1"]'))
    $("library").add(new Option("My lesson", -1));
  stored = input;
  saved = draft;
  loadLesson(-1, events);
  window.scrollTo(0, 0);
}
$("save").onclick = commitLesson;
function busy(yes) {
  $("modalTitle").textContent = yes
    ? "Reading your music…"
    : "Review your lesson";
  $("editor").hidden = yes;
  $("editorActions").hidden = yes;
  $("save").hidden = false;
  $("replace").classList.remove("primary");
  $("save").disabled = yes;
  $("notes").disabled = yes;
  $("meter").hidden = !yes;
  resetCrop(!yes && !!draft);
  $("replace").disabled = yes;
}
$("rescan").onclick = async () => {
  const ticket = generation;
  const blob = await cropPhoto();
  if (ticket === generation) importPhoto(blob);
};
function progress(message, fraction) {
  $("statusText").textContent = message;
  $("meter").value = fraction;
}
const hosted = ["http:", "https:"].includes(location.protocol);
$("downloadInfo").textContent = hosted
  ? "The first full scan downloads about 185 MB. Your photo stays on this device."
  : "Offline quick scan reads one treble row from middle C to G. Open the web app for full-page recognition.";
async function importPhoto(file) {
  if (!file) return;
  $("source").close();
  $("explain").close();
  if (!$("modal").open) openEdit(true);
  const ticket = ++generation;
  draft = "";
  $("preview").hidden = true;
  $("error").textContent = "";
  $("notes").value = "";
  busy(true);
  progress("Preparing the photo…", 0.01);
  try {
    const bitmap = await createImageBitmap(file);
    if (ticket !== generation) {
      bitmap.close();
      return;
    }
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const g = canvas.getContext("2d");
    g.fillStyle = "white";
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    draft = canvas.toDataURL("image/jpeg", 0.94);
    $("preview").src = draft;
    $("preview").hidden = false;
    let text;
    if (hosted) {
      const blob = await new Promise((resolve) =>
        canvas.toBlob(resolve, "image/png"),
      );
      if (ticket !== generation) return;
      text = await recognize(blob, progress);
    } else {
      text = scan(canvas).replace(
        /([C-G])(2?)/g,
        (_, k, b) => k + "4" + (b ? ":2" : ""),
      );
    }
    if (ticket !== generation) return;
    if (!text) throw Error("No clear notes found.");
    $("notes").value = text;
    progress("Check the notes before playing.", 1);
    if (hosted) commitLesson();
  } catch (error) {
    if (ticket !== generation || error.name === "AbortError") return;
    $("error").textContent = draft
      ? error.message
      : "Choose a JPEG or PNG image.";
  } finally {
    if (ticket === generation) {
      busy(false);
      if (!$("notes").value) {
        $("modalTitle").textContent = "Let’s try another photo";
        $("editor").hidden = true;
        $("save").hidden = true;
        $("replace").classList.add("primary");
        const readerIssue = /reader|engine|timed out/i.test(
          $("error").textContent,
        );
        if (readerIssue) $("modalTitle").textContent = "The reader isn’t ready";
        $("statusText").textContent = readerIssue
          ? "Check your connection and try again, or close this window to try a sample lesson."
          : "Move closer and make sure the whole exercise is in focus.";
      }
    }
  }
}
for (const input of [$("file"), $("camera")])
  input.onchange = () => {
    const file = input.files[0];
    input.value = "";
    importPhoto(file);
  };
document.addEventListener("dragover", (e) => e.preventDefault());
document.addEventListener("drop", (e) => {
  e.preventDefault();
  if (!$("save").disabled) importPhoto(e.dataTransfer.files[0]);
});
volume();
screen(true);
