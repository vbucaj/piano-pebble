import { setupTutor } from "./tutor/panel.js";
import { practiceEvents } from "./tutor/context.js";
import { resetCrop } from "./crop.js";
import { $, icon } from "./ui.js";
import { books, buildLesson } from "./lessons.js";
import { coach } from "./coach.js";
import { leadIn } from "./render-audio.js";
import { piano, draw, beginMotion } from "./piano.js";
import { renderScore } from "./score.js";
import { silence, playAudio, mute } from "./audio.js";
import { setupPhotos } from "./photo-flow.js";
import { fitScannedRests } from "./scan-timing.js";
import { parseExercise } from "./notation.js";
import { practiceStrip, explain } from "./practice.js";
document
  .querySelectorAll("[data-i]")
  .forEach((e) => (e.innerHTML = icon(e.dataset.i)));
let drill,
  song,
  pos = 0,
  playing = false,
  repeat = false,
  muted = false,
  draft = "",
  saved = "";
let book = 0,
  beatTime = 700;

const cue =
  "Press Play to follow along, or use the arrows to go one note at a time.";
function cueForPlayer() {
  if (muted)
    return "Piano muted. Tap the speaker beside Play to turn sound on.";
  if (drill) {
    if (ended) return "Nice work! Try it again or go back to the lesson.";
    const speed = drill.plan.speed === 0.5 ? "Half speed" : "¾ speed";
    return `Practice · Measure ${song[pos].bar} · Round ${drill.round} of ${drill.plan.repeats} · ${speed}`;
  }
  if (ended)
    return "You finished the lesson! Play it again or try it on your piano.";
  return playing ? "Watch the colored keys and listen to the notes." : cue;
}
function updateCue() {
  $("cue").textContent = cueForPlayer();
}
function show() {
  updateCue();
  let { bar, beat } = song[pos];
  if (!$("score").querySelector('[data-note="' + pos + '"]'))
    (drill || book === -1 ? practiceStrip : renderScore)(song, pos, book);
  $("seek").value = pos;
  $("count").textContent = pos + 1 + " / " + song.length;
  $("step").textContent = "Measure " + bar + " · Beat " + beat;
  $("bars").value = bar;
  (drill || book === -1 ? explain : coach)(song[pos], book);
  $("tipTitle").textContent = drill ? "Try this" : "Parent tip";
  if (drill) $("hint").textContent = drill.plan.exercise;
  $("prev").disabled = !pos;
  $("next").disabled = pos === song.length - 1;
  let a = $("score").querySelectorAll("[data-note]");
  a.forEach((e) => e.classList.toggle("active", +e.dataset.note === pos));
  followScore();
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
let ended = false;
function pause() {
  playing = false;
  silence();
  $("play").innerHTML = icon("play") + (ended ? "Replay" : "Play");
  updateCue();
}
function soundError() {
  pause();
  $("cue").textContent =
    "Sound couldn’t start. Check your browser’s audio settings and tap Play again.";
}
function playFromPosition(single = false) {
  const start = pos;
  const events = single ? [song[pos]] : song.slice(pos);
  $("play").innerHTML =
    icon(playing ? "pause" : "play") + (playing ? "Pause" : "Play");
  const step =
    beatTime / 1000 / (drill?.plan.speed ?? Number($("speed").value));
  const loop = () => (drill ? drill.round < drill.plan.repeats : repeat);
  beginMotion();
  playAudio(events, step, {
    sync(i, elapsed, duration) {
      const current = start + i;
      if (pos !== current) {
        pos = current;
        show();
      }
      const next = single
        ? null
        : pos + 1 < song.length
          ? pos + 1
          : loop()
            ? 0
            : null;
      draw(pos, elapsed, duration, next, 1 + elapsed / leadIn);
    },
    finish(count) {
      if (single) {
        draw(pos, 1, 1, null);
        return;
      }
      const after = start + count;
      if (after >= song.length && !loop()) {
        ended = true;
        pos = song.length - 1;
        show();
        draw(pos, 1, 1, null);
        pause();
        return;
      }
      if (drill && after >= song.length) drill.round++;
      pos = after % song.length;
      show();
      playFromPosition();
    },
    failed: soundError,
    interrupted: pause,
  });
}
function jump(i) {
  ended = false;
  pause();
  window.speechSynthesis?.cancel();
  pos = i;
  show();
  playFromPosition(true);
}
$("play").onclick = () => {
  if (playing) return pause();
  window.speechSynthesis?.cancel();
  if (ended) {
    pos = 0;
    if (drill) drill.round = 1;
  }
  ended = false;
  playing = true;
  show();
  playFromPosition();
};
$("speed").onchange = () => {
  if (playing) playFromPosition();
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
  mute(muted);
  $("sound").innerHTML = icon(muted ? "mute" : "volume");
  $("sound").setAttribute("aria-pressed", String(muted));
  $("sound").title = muted ? "Turn sound on" : "Mute piano";
  $("sound").setAttribute("aria-label", $("sound").title);
}
$("sound").onclick = () => {
  muted = !muted;
  volume();
  updateCue();
  if (!muted && !playing && !ended) playFromPosition(true);
};
$("piano").onpointerdown = (e) => {
  const g = e.target.closest(".key");
  if (!g) return;
  pause();
  playAudio([{ keys: [{ m: +g.dataset.midi }], b: 1 }], 0.85, {
    failed: soundError,
  });
  g.animate([{ opacity: 0.55 }, { opacity: 1 }], 300);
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
  timingNote = "";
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
function drawLesson() {
  piano(song, book === -1, drill?.song);
  $("seek").max = song.length - 1;
  const render = drill || book === -1 ? practiceStrip : renderScore;
  render(song, pos, book);
  show();
  draw(pos, 1, 1, null);
}
function endPractice() {
  if (!drill) return;
  window.speechSynthesis?.cancel();
  ({ song, pos, ended } = drill);
  drill = null;
  $("lesson").classList.remove("practicing");
  $("leaveDrill").hidden = true;
  pause();
  drawLesson();
}
$("leaveDrill").onclick = () => {
  endPractice();
  $("ask").focus({ preventScroll: true });
};
setupTutor({
  getLesson() {
    pause();
    window.speechSynthesis?.cancel();
    return { song, pos };
  },
  practice(plan) {
    drill = { song, pos, ended, plan, round: 1 };
    song = practiceEvents(song, pos, plan);
    pos = 0;
    ended = false;
    $("lesson").classList.add("practicing");
    $("leaveDrill").hidden = false;
    drawLesson();
    $("play").click();
    $("play").focus({ preventScroll: true });
    $("lesson").scrollIntoView({ block: "start" });
  },
});
function loadLesson(id, events) {
  endPractice();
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
  $("warning").hidden = id !== -1;
  $("warning").firstChild.textContent =
    timingNote ||
    (saved
      ? "Check the scan against your photo. Finger numbers are suggestions. "
      : "Finger numbers are suggestions. ");
  drawLesson();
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
  if (!fresh && timingNote) $("statusText").textContent = timingNote;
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
  endPractice();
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
$("closeDialog").onclick = () => $("modal").close();
function commitLesson(adjusted = [], start = false) {
  const field = $("notes");
  const input = field.value.trim();
  let events;
  try {
    events = parseExercise(input);
  } catch (e) {
    $("error").textContent = e.message;
    const fix = fitScannedRests(input);
    if (fix.adjusted.length) {
      $("error").textContent =
        "A rest is too long for this measure. You can shorten it automatically or edit the playing order.";
      $("fixRest").hidden = false;
    }
    if (e.token) {
      const from = field.value.indexOf(e.token);
      if (from >= 0) field.setSelectionRange(from, from + e.token.length);
    }
    $("error").scrollIntoView({ block: "nearest" });
    return;
  }
  if (adjusted.length) {
    timingNote =
      adjusted.length === 1
        ? "We adjusted a long rest in measure " +
          adjusted[0] +
          ". Check the timing against your music. "
        : "We adjusted long rests in " +
          adjusted.length +
          " measures. Check the timing against your music. ";
  } else if (input !== stored || saved !== draft) timingNote = "";
  if (!$("library").querySelector('[value="-1"]'))
    $("library").add(new Option("My lesson", -1));
  stored = input;
  saved = draft;
  loadLesson(-1, events);
  window.scrollTo(0, 0);
  if (start) $("play").click();
}
$("save").onclick = () => commitLesson([], true);
$("fixRest").onclick = () => {
  const { text, adjusted } = fitScannedRests($("notes").value);
  $("notes").value = text;
  $("fixRest").hidden = true;
  commitLesson(adjusted, true);
};
$("notes").oninput = () => {
  $("fixRest").hidden = true;
  $("error").textContent = "";
};
function busy(yes) {
  $("fixRest").hidden = true;
  $("modalTitle").textContent = yes
    ? "Reading your music…"
    : "Review your lesson";
  $("scanOptions").hidden = true;
  $("alternative").hidden = true;
  $("retry").hidden = true;
  $("editor").hidden = yes;
  $("editorActions").hidden = yes;
  $("save").hidden = false;
  $("replace").classList.remove("primary");
  $("save").disabled = yes;
  $("notes").disabled = yes;
  $("meter").hidden = !yes;
  resetCrop(!yes && !!draft);
  $("replacement").disabled = yes;
}
const importPhoto = setupPhotos({
  busy,
  openEdit,
  commitLesson,
  setPhoto(value) {
    draft = value;
    $("preview").src = value || "data:,";
    $("preview").hidden = !value;
  },
});
document.addEventListener("dragover", (e) => e.preventDefault());
document.addEventListener("drop", (e) => {
  e.preventDefault();
  if ($("save").disabled || !e.dataTransfer.files.length) return;
  $("tutor").close();
  endPractice();
  importPhoto(e.dataTransfer.files[0]);
});
volume();
screen(true);
