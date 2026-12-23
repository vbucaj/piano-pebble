import { nativeIOS } from "#platform";
import { setupSheet } from "./sheet/panel.js";
import { setupPianoView } from "./piano-view.js";
import { setupPianoMatch } from "./piano-match.js";
import { setupProfiles } from "./profiles.js";
import { setupTutor } from "./tutor/panel.js";
import { practiceEvents } from "./tutor/context.js";
import { resetCrop } from "./crop.js";
import { $, icon } from "./ui.js";
import { books, buildLesson } from "./lessons.js";
import { passage } from "./together.js";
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

let together = true,
  turn = false,
  part;
const guided = () => together && !drill;
const sheet = setupSheet(jump);
const pianoView = setupPianoView(() => playing);
const getPianoLayout = setupPianoMatch(pause, () => {
  piano(song, book === -1, drill?.song, getPianoLayout());
  draw(pos, 1, 1, null);
});
function cueForPlayer() {
  if (muted) return "Piano muted. Tap the speaker to turn sound on.";
  if (drill) {
    if (ended) return "Nice work! Try it again or go back to the lesson.";
    const speed = $("speed").selectedOptions[0].textContent;
    return `Practice · Measure ${song[pos].bar} · Round ${drill.round} of ${drill.plan.repeats} · ${speed}`;
  }
  if (guided()) {
    if (ended) return "Ask your child which part they’d like to play again.";
    if (turn) return "Play this part on your piano at your pace.";
    return profiles.tutorName() + " pauses after each part.";
  }
  if (ended)
    return "You finished the lesson! Play it again or try it on your piano.";
  return playing
    ? "Follow the colored keys as you listen."
    : "Tap Play to listen without pauses.";
}
// Keep the live regions quiet when only the highlighted note changes.
function announce(id, text) {
  if ($(id).textContent !== text) $(id).textContent = text;
}
function updateCue() {
  announce("cue", cueForPlayer());
}
function updateFamily() {
  const active = guided();
  $("modes").hidden = !!drill;
  $("together").setAttribute("aria-pressed", together);
  $("through").setAttribute("aria-pressed", !together);
  $("loop").hidden = active;
  $("familyCue").hidden = !active;
  $("parentHelp").hidden = !active;
  $("lesson").classList.toggle("together", active);
  if (!active) return;
  if (!part || part.bar !== song[pos].bar) part = passage(song, pos);
  $("advance").hidden = !(turn || ended);
  $("familyCue").classList.toggle("yourTurn", turn);
  $("familyCue").classList.toggle("complete", ended);
  announce("partCount", ended ? "" : `Part ${part.bar} of ${song.at(-1).bar}`);
  if (ended) {
    announce("phase", "You did it! 🎉");
    announce("say", "“Which part felt easier?”");
    $("advance").textContent = "Hear full song";
  } else if (turn) {
    announce("phase", "Your turn!");
    announce(
      "say",
      part.first === 0
        ? "“Would you like me to count or just listen?”"
        : part.end === song.length
          ? "“Shall we play that again or finish for today?”"
          : "“Do you want to try it alone or together?”",
    );
    $("advance").textContent =
      part.end === song.length ? "Finish" : "Next part →";
  } else {
    announce("phase", "Try asking");
    announce("say", "“" + part.question + "”");
  }
  $("tipTitle").textContent = "Listen for";
  $("hint").textContent = part.listen;
}
function updatePlay() {
  let label = "Play";
  if (playing) label = "Pause";
  else if (ended) label = guided() ? "Practice again" : "Replay";
  else if (guided()) label = turn ? "Hear again" : "Play part";
  $("play").classList.toggle("practiceAgain", guided() && ended);
  $("play").innerHTML = icon(playing ? "pause" : "play") + label;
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
  updateFamily();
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
  silence();
  updatePlay();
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
  const stop = guided() ? part.end : song.length;
  const events = single ? [song[pos]] : song.slice(pos, stop);
  updatePlay();
  const step = beatTime / 1000 / Number($("speed").value);
  const loop = () =>
    drill ? drill.round < drill.plan.repeats : !together && repeat;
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
      const next = single ? null : pos + 1 < stop ? pos + 1 : loop() ? 0 : null;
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
      if (guided() && after >= stop) {
        turn = true;
        pos = part.first;
        show();
        sheet.tick(0);
        draw(pos, 1, 1, null);
        pause();
        return;
      }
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
  turn = false;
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
  turn = false;
  ended = false;
  playing = true;
  show();
  playFromPosition();
}
function changeMode(value) {
  if (together === value) return;
  pause();
  window.speechSynthesis?.cancel();
  together = value;
  turn = false;
  if (ended) pos = 0;
  ended = false;
  if (together) {
    pos = passage(song, pos).first;
    if ($("worksheet").hidden) $("sheetToggle").click();
  }
  show();
  draw(pos, 1, 1, null);
  updatePlay();
  profiles.sync();
}
$("through").onclick = () => changeMode(false);
$("together").onclick = () => changeMode(true);
$("advance").onclick = () => {
  if (ended) {
    changeMode(false);
    startPlayback();
  } else if (turn) {
    turn = false;
    ended = part.end === song.length;
    pos = ended ? song.length - 1 : part.end;
    show();
    draw(pos, 1, 1, null);
    pause();
    if (!ended) startPlayback();
  }
  if ($("advance").hidden) $("play").focus({ preventScroll: true });
};
$("play").onclick = () => {
  if (!playing) return startPlayback();
  pause();
  // Settle a moving hand over the highlighted keys for step-by-step study.
  draw(pos, 1, 1, null);
};
$("speed").onchange = () => {
  updateCue();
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
  sheet.load(song);
  piano(song, book === -1, drill?.song, getPianoLayout());
  $("seek").max = song.length - 1;
  const render = drill || book === -1 ? practiceStrip : renderScore;
  render(song, pos, book);
  show();
  draw(pos, 1, 1, null);
}
function endPractice() {
  if (!drill) return;
  window.speechSynthesis?.cancel();
  ({ song, pos, ended, turn } = drill);
  $("speed").value = drill.lessonSpeed;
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
function startPractice(plan, focus = pos, planId, dailyBar) {
  // A guided exercise starts at its suggested pace. Speed changes made
  // during practice should not overwrite the learner’s lesson speed.
  drill = {
    song,
    pos,
    ended,
    turn,
    plan,
    round: 1,
    lessonSpeed: $("speed").value,
  };
  $("speed").value = plan.speed === 0.5 ? ".5" : ".75";
  song = practiceEvents(song, focus, plan);
  pos = 0;
  ended = false;
  $("lesson").classList.add("practicing");
  profiles.drilling(planId, dailyBar);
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
      speed: drill?.lessonSpeed ?? $("speed").value,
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
  sheet.load(null);
  pianoView.show({ keys: [] });
  clearPiano();
  song = null;
  part = null;
  turn = false;
  together = true;
  $("familyCue").hidden = true;
  $("say").textContent = $("phase").textContent = "";
  pos = 0;
  ended = false;
  $("showScore").open = false;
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
  $("preview").src = "data:,";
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
  part = null;
  turn = false;
  ended = resume?.ended ?? false;
  $("modal").close();
  $("explain").close();
  screen(false);
  $("showScore").open = false;
  $("settings").open = false;
  window.speechSynthesis?.cancel();
  book = id;
  pos = resume?.pos ?? 0;
  if (resume) $("speed").value = resume.speed;
  beatTime = [600, 750, 640, 580, 640, 850][id] || 720;
  song = events || (id === -1 ? parseExercise(stored) : buildLesson(id));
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
  if ($("worksheet").hidden) $("sheetToggle").click();
  updatePlay();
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
function openScan({ text, events, notice }, resume) {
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
