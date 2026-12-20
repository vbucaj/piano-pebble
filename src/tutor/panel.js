import { apiUrl } from "#platform";
import { $, icon } from "../ui.js";
import { contextFor, validAdvice } from "./context.js";
import { localAdvice } from "./local.js";

const titles = {
  intro: "What you'll learn",
  step: "How to play this step",
  parent: "How you can help",
};
const endpoint = apiUrl("/api/tutor");
const cache = new WeakMap();
const dialog = $("tutor");

export function setupTutor({ getLesson, practice, save }) {
  let lesson, context, topic, advice, controller;
  const buttons = [...$("topics").querySelectorAll("button")];
  $("bird").append(document.querySelector(".tip svg").cloneNode(true));
  const speech = window.speechSynthesis;
  $("listen").hidden = !speech;
  let speaking;
  function stop() {
    speaking = null;
    speech?.cancel();
    $("listen").innerHTML = icon("volume");
    $("listen").setAttribute("aria-label", "Read Pebble’s tip aloud");
  }
  function render() {
    stop();
    $("voiceStatus").hidden = true;
    for (const button of buttons)
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.topic === topic),
      );
    $("topicTitle").textContent = titles[topic];
    $("answer").textContent = advice[topic];
    $("pattern").hidden = topic !== "step";
    $("pattern").textContent = advice.measure;
    $("exercise").textContent = advice.exercise;
    const hands = new Set(
      context.steps.flatMap((e) => e.notes.map((n) => n.hand)),
    );
    const part =
      advice.hand === "all"
        ? hands.size > 1
          ? "Both hands"
          : hands.has("left")
            ? "Left hand"
            : hands.has("right")
              ? "Right hand"
              : "Count the rest"
        : advice.hand === "left"
          ? "Left hand"
          : "Right hand";
    $("plan").textContent =
      part +
      " · " +
      (advice.speed === 0.5 ? "Half speed" : "¾ speed") +
      " · " +
      ["", "Once", "Twice", "3 times"][advice.repeats];
  }
  for (const b of buttons)
    b.onclick = () => {
      topic = b.dataset.topic;
      render();
    };
  $("listen").onclick = () => {
    if (speaking) return stop();
    $("voiceStatus").hidden = true;
    const u = new SpeechSynthesisUtterance(
      [advice[topic], topic === "step" ? advice.measure : "", advice.exercise]
        .join(" ")
        .replaceAll(" → ", ", then ")
        .replaceAll(" + ", " and ")
        .replace(/([A-G])#(\d)/g, "$1 sharp $2")
        .replace(/([A-G])b(\d)/g, "$1 flat $2"),
    );
    u.lang = "en-US";
    u.rate = 0.9;
    $("listen").innerHTML = icon("pause");
    $("listen").setAttribute("aria-label", "Stop reading");
    speaking = u;
    u.onend = () => {
      if (speaking === u) stop();
    };
    u.onerror = () => {
      if (speaking !== u) return;
      stop();
      $("voiceStatus").hidden = false;
    };
    speech.speak(u);
  };
  $("savePlan").onclick = () => {
    stop();
    save(advice);
  };
  function resetSave() {
    $("planLabel").textContent = "Save practice plan";
    $("savePlan").disabled = false;
  }
  $("tryTask").onclick = () => {
    dialog.close();
    practice(advice);
  };
  const status = $("tutorStatus");
  const generate = $("generate");
  dialog.onclose = () => {
    controller?.abort();
    stop();
  };
  function showAI(value) {
    advice = value;
    resetSave();
    generate.hidden = true;
    status.textContent = "AI tips by OpenAI · Check the notes with a grown-up.";
    render();
  }
  $("ask").onclick = async () => {
    resetSave();
    lesson = getLesson();
    const { song, pos } = lesson;
    context = contextFor(song, pos);
    topic = pos === 0 ? "intro" : "step";
    controller = new AbortController();
    const { signal } = controller;
    $("where").textContent =
      "Measure " + context.bar + " · Beat " + context.steps[context.focus].beat;
    status.textContent = "Built-in guide · Works on this device";
    generate.hidden = true;
    generate.disabled = false;
    generate.textContent = "Get AI tips";
    const cached = cache.get(song)?.get(pos);
    if (cached) showAI(cached);
    else {
      advice = localAdvice(context);
      render();
    }
    dialog.showModal();
    dialog.scrollTop = 0;
    if (cached || !endpoint) return;
    try {
      const response = await fetch(endpoint, {
        signal: AbortSignal.any([signal, AbortSignal.timeout(3000)]),
      });
      if (response.ok && (await response.json()).available && !signal.aborted) {
        status.textContent =
          "Built-in guide · AI tips send music details to OpenAI. Your photo is excluded.";
        generate.hidden = false;
      }
    } catch {
      /* The guide works even on a static host. */
    }
  };
  generate.onclick = async () => {
    const { signal } = controller;
    const { song, pos } = lesson;
    generate.disabled = true;
    status.textContent = "Pebble is preparing your AI tips…";
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        redirect: "error",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(context),
        signal: AbortSignal.any([signal, AbortSignal.timeout(23000)]),
      });
      if (!response.ok) throw Error();
      const value = await response.json();
      if (signal.aborted) return;
      if (!validAdvice(value, context)) throw Error();
      if (!cache.has(song)) cache.set(song, new Map());
      cache.get(song).set(pos, value);
      showAI(value);
    } catch {
      if (signal.aborted) return;
      status.textContent =
        "AI tips are unavailable. You can keep practicing with the built-in guide.";
      generate.textContent = "Try AI again";
      generate.disabled = false;
    }
  };
  return function clearTutor() {
    controller?.abort();
    stop();
    if (lesson) cache.delete(lesson.song);
    lesson = context = advice = controller = null;
    for (const id of ["answer", "pattern", "exercise", "plan", "where"])
      $(id).textContent = "";
    resetSave();
  };
}
