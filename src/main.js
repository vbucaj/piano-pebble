import { nativeIOS } from "#platform";
import { setupSheet } from "./sheet/panel.js";
import { setupPianoView } from "./piano-view.js";
import { setupProfiles } from "./profiles.js";
import { setupTutor } from "./tutor/panel.js";
import { practiceEvents } from "./tutor/context.js";
import { resetCrop } from "./crop.js";
import { $, icon } from "./ui.js";
import { books, buildLesson } from "./lessons.js";
import { coach } from "./coach.js";
import { leadIn } from "./render-audio.js";
import { piano, draw, beginMotion, clearPiano } from "./piano.js";
import { renderScore } from "./score.js";
import { silence, playAudio, mute, clearRecording } from "./audio.js";
import { setupPhotos } from "./photo-flow.js";
import { fitScannedRests, timingNotice } from "./scan-timing.js";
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

const sheet = setupSheet(jump);
let worksheetPhoto;
const pianoView = setupPianoView(() => playing);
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
  if (!playing && book === -1 && saved && !pos)
    return "Tap Play to hear your lesson. Tap Sheet to follow the notes above the keys.";
  return playing ? "Watch the colored keys and listen to the notes." : cue;
}
function updateCue() {
  $("cue").textContent = cueForPlayer();
}
function show() {
  updateCue();
  pianoView.show(song[pos]);
  sheet.follow(pos);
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
  if (!$("showScore").open || !song) return;
  let box = $("score"),
    r = box.querySelector(".active").getBoundingClientRect(),
    c = box.getBoundingClientRect();
  if (r.left < c.left || r.right > c.right)
    box.scrollLeft += r.left - c.left - c.width / 2;
}
$("showScore").ontoggle = followScore;
let ended = false;
function pause() {
  profiles.sync();
  playing = false;
  pianoView.clearAudition();
  pianoView.reveal();
  silence();
  $("play").innerHTML = icon("play") + (ended ? "Replay" : "Play");
  updateCue();
}
function soundError() {
  pause();
  pianoView.error();
  $("cue").textContent =
    "Sound couldn’t start. Tap Play to retry, or use the arrows to step through the lesson.";
}
function playFromPosition(single = false) {
  const start = pos;
  const events = single ? [song[pos]] : song.slice(pos);
  $("play").innerHTML =
    icon(playing ? "pause" : "play") + (playing ? "Pause" : "Play");
  const step =
    beatTime / 1000 / (drill?.plan.speed ?? Number($("speed").value));
  const loop = () => (drill ? drill.round < drill.plan.repeats : repeat);
  let restSeconds;
  beginMotion();
  playAudio(events, step, {
    sync(i, elapsed, duration) {
      const current = start + i;
      if (pos !== current) {
        pos = current;
        show();
      }
      if (!single && !song[pos].keys.length && !muted) {
        const seconds = Math.max(1, Math.ceil(duration - elapsed));
        if (seconds !== restSeconds) {
          restSeconds = seconds;
          $("cue").textContent =
            "Rest · " +
            seconds +
            (seconds === 1 ? " second" : " seconds") +
            " left";
        }
      } else restSeconds = undefined;
      const next = single
        ? null
        : pos + 1 < song.length
          ? pos + 1
          : loop()
            ? 0
            : null;
      sheet.tick(elapsed / duration);
      draw(pos, elapsed, duration, next, 1 + elapsed / leadIn);
    },
    finish(count) {
      sheet.tick(1);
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
  profiles.sync();
  show();
  playFromPosition(true);
}
function startPlayback() {
  window.speechSynthesis?.cancel();
  if (ended) {
    pos = 0;
    if (drill) drill.round = 1;
  }
  ended = false;
  playing = true;
  pianoView.reveal();
  show();
  playFromPosition();
}
$("play").onclick = () => {
  if (!playing) return startPlayback();
  pause();
  // Settle a moving hand over the highlighted keys for step-by-step study.
  draw(pos, 1, 1, null);
};
$("speed").onchange = () => {
  profiles.sync();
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
  if (!muted && !playing && !ended) {
    pianoView.clearAudition();
    playFromPosition(true);
  }
};
$("piano").onpointerdown = (e) => {
  if (pianoView.watching) return;
  const g = e.target.closest(".key");
  if (!g) return;
  pause();
  pianoView.preview(g);
  playAudio([{ keys: [{ m: +g.dataset.midi }], b: 1 }], 0.85, {
    failed: soundError,
    finish: pianoView.clearAudition,
    interrupted: pianoView.clearAudition,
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
  scanNotice = "";
$("library").onchange = () => loadLesson(+$("library").value);
$("bars").onchange = () =>
  jump(song.findIndex((e) => e.bar === +$("bars").value));
function screen(home) {
  pianoView.exit();
  profiles.screen(home);
  $("lesson").hidden = home;
  $("home").hidden = home;
  $("help").hidden = !home;
  $("resume").hidden = !song;
  window.scrollTo(0, 0);
}
function drawLesson() {
  sheet.load(song, !drill && book === -1 ? worksheetPhoto : null);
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
  profiles.drilling(null);
  $("lesson").classList.remove("practicing");
  $("leaveDrill").hidden = true;
  pause();
  drawLesson();
}
$("leaveDrill").onclick = () => {
  endPractice();
  $("ask").focus({ preventScroll: true });
};
function startPractice(plan, focus = pos, planId) {
  drill = { song, pos, ended, plan, round: 1 };
  song = practiceEvents(song, focus, plan);
  pos = 0;
  ended = false;
  $("lesson").classList.add("practicing");
  profiles.drilling(planId);
  $("leaveDrill").hidden = false;
  drawLesson();
  startPlayback();
  $("play").focus({ preventScroll: true });
  $("lesson").scrollIntoView({ block: "start" });
}
function snapshot() {
  if (!song) return null;
  const base = drill || { song, pos, ended };
  return {
    book,
    text: book === -1 ? stored : "",
    notice: book === -1 ? scanNotice : "",
    title: $("title").textContent,
    progress: {
      pos: base.pos,
      bar: base.song[base.pos].bar,
      count: base.song.length,
      ended: base.ended,
      speed: $("speed").value,
    },
  };
}
function clearLearner() {
  for (const dialog of document.querySelectorAll("dialog[open]"))
    dialog.close();
  clearTutor();
  endPractice();
  pause();
  clearRecording();
  clearPhoto();
  worksheetPhoto = null;
  sheet.load(null);
  pianoView.show({ keys: [] });
  clearPiano();
  song = null;
  pos = 0;
  ended = false;
  $("showScore").open = false;
  $("original").open = false;
  for (const id of [
    "score",
    "step",
    "side",
    "sample",
    "count",
    "section",
    "bars",
    "guide",
    "hint",
    "action",
    "title",
    "statusText",
    "error",
  ])
    $(id).replaceChildren();
  for (const id of ["camera", "file", "replacement"]) $(id).value = "";
  $("seek").value = "0";
  $("seek").max = "0";
  draft = saved = stored = scanNotice = "";
  $("photo").src = $("preview").src = "data:,";
  $("notes").value = "";
  $("library").querySelector('[value="-1"]')?.remove();
  $("library").selectedIndex = 0;
  $("speed").value = "1";
  if (repeat) $("loop").click();
  muted = false;
  volume();
  screen(true);
}
const profiles = setupProfiles({
  snapshot,
  reset: clearLearner,
  stop: pause,
  run: startPractice,
  restore(item, events) {
    if (item.book === -1) {
      draft = "";
      openScan({ text: item.text, events, notice: item.notice }, item);
    } else loadLesson(item.book, events, item);
  },
});
const clearTutor = setupTutor({
  getLesson() {
    pause();
    window.speechSynthesis?.cancel();
    return { song, pos };
  },
  practice: startPractice,
  save: profiles.save,
});
function loadLesson(id, events, resume) {
  endPractice();
  pause();
  ended = resume?.ended ?? false;
  $("modal").close();
  $("explain").close();
  screen(false);
  $("original").open = false;
  $("showScore").open = false;
  $("settings").open = false;
  window.speechSynthesis?.cancel();
  book = id;
  pos = resume?.pos ?? 0;
  if (resume) $("speed").value = resume.speed;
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
    scanNotice ||
    (saved
      ? "Check the scan against your photo. Finger numbers are suggestions. "
      : "Finger numbers are suggestions. ");
  profiles.bind();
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
  if (!fresh && scanNotice) $("statusText").textContent = scanNotice;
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
  ($("desk").hidden ? $("add") : $("another")).focus({ preventScroll: true });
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
function openScan({ text, events, notice, page }, resume) {
  if (page && draft) worksheetPhoto = { ...page, url: draft };
  else if (!draft || draft !== saved) worksheetPhoto = null;
  else if (worksheetPhoto && text !== stored) worksheetPhoto.locations = null;
  if (!$("library").querySelector('[value="-1"]'))
    $("library").add(new Option("My lesson", -1));
  stored = text;
  saved = draft;
  scanNotice = notice;
  $("notes").value = text;
  loadLesson(-1, events, resume);
}

function startEdit(repair = false) {
  const field = $("notes");
  const input = field.value.trim();
  const { text, adjusted } =
    repair || draft ? fitScannedRests(input) : { text: input, adjusted: [] };
  let events;
  try {
    events = parseExercise(text);
  } catch (e) {
    const canRepair =
      !draft && !repair && fitScannedRests(input).adjusted.length;
    $("error").textContent = canRepair
      ? "A rest is too long. Shorten it automatically or edit the playing order."
      : e.message;
    $("save").disabled = true;
    $("fixRest").hidden = !canRepair;
    $("restoreScan").hidden = !(draft && draft === saved && stored);
    if (e.token) {
      const from = field.value.indexOf(e.token);
      if (from >= 0) field.setSelectionRange(from, from + e.token.length);
    }
    $("error").focus({ preventScroll: true });
    $("error").scrollIntoView({ block: "center" });
    return;
  }
  const notice =
    text === stored && draft === saved ? scanNotice : timingNotice(adjusted);
  openScan({ text, events, notice });
  startPlayback();
}
$("save").onclick = () => startEdit();
$("fixRest").onclick = () => startEdit(true);
$("restoreScan").onclick = () => {
  $("notes").value = stored;
  startEdit();
};
$("notes").oninput = () => {
  $("save").disabled = false;
  $("fixRest").hidden = $("restoreScan").hidden = true;
  $("error").textContent = "";
};
function busy(yes) {
  $("fixRest").hidden = $("restoreScan").hidden = true;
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
const { importPhoto, clearPhoto } = setupPhotos({
  busy,
  openEdit,
  openScan,
  setPhoto(value) {
    draft = value;
    $("preview").src = value || "data:,";
    $("preview").hidden = !value;
  },
});
document.addEventListener("dragover", (e) => e.preventDefault());
document.addEventListener("drop", (e) => {
  e.preventDefault();
  if ($("account").open || $("save").disabled || !e.dataTransfer.files.length)
    return;
  pianoView.exit();
  $("tutor").close();
  endPractice();
  importPhoto(e.dataTransfer.files[0]);
});
volume();
screen(true);

if (nativeIOS) {
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && song) {
      pause();
      window.speechSynthesis?.cancel();
    }
  });
}
