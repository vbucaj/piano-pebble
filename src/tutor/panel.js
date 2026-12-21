import { apiUrl, nativeIOS } from "#platform";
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
  const access = $("familyAccess"),
    code = $("tutorCode");
  let needsCode = false,
    sessionCode = "",
    reconnect = false;
  function clearInput() {
    code.value = "";
    access.hidden = true;
  }
  function promptCode(message) {
    status.textContent = message;
    access.hidden = false;
    generate.disabled = false;
    generate.textContent = "Get AI tips";
    code.focus();
    generate.scrollIntoView({ block: "nearest" });
  }
  code.onkeydown = (e) => {
    if (e.key === "Enter") generate.click();
  };
  dialog.onclose = () => {
    clearInput();
    controller?.abort();
    stop();
  };
  function showAI(value) {
    clearInput();
    advice = value;
    resetSave();
    generate.hidden = true;
    status.textContent = "AI tips by OpenAI · Check the notes with a grown-up.";
    render();
    dialog.scrollTop = 0;
  }
  $("ask").onclick = $("parentHelp").onclick = async (event) => {
    resetSave();
    lesson = getLesson();
    const { song, pos } = lesson;
    context = contextFor(song, pos);
    topic =
      event.currentTarget.id === "parentHelp"
        ? "parent"
        : pos === 0
          ? "intro"
          : "step";
    controller?.abort();
    controller = new AbortController();
    const { signal } = controller;
    $("where").textContent =
      "Measure " + context.bar + " · Beat " + context.steps[context.focus].beat;
    clearInput();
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
    await connect(signal);
  };
  async function connect(signal) {
    reconnect = false;
    if (nativeIOS)
      status.textContent = "Built-in guide · Checking for AI tips…";
    try {
      const response = await fetch(endpoint, {
        redirect: "error",
        credentials: "omit",
        signal: AbortSignal.any([
          signal,
          AbortSignal.timeout(nativeIOS ? 60000 : 3000),
        ]),
      });
      if (!response.ok) throw Error();
      const info = await response.json();
      if (signal.aborted) return;
      if (!info.available) {
        status.textContent = "Built-in guide · Works on this device";
        return;
      }
      needsCode = info.requiresCode === true;
      status.textContent =
        "Built-in guide · AI tips send musical details to OpenAI. Your photo and name stay out of the request.";
      generate.textContent = "Get AI tips";
      generate.hidden = false;
    } catch {
      if (!nativeIOS || signal.aborted) return;
      status.textContent =
        "The online tutor couldn’t connect. The built-in guide still works.";
      reconnect = true;
      generate.textContent = "Reconnect";
      generate.hidden = false;
    } finally {
      if (!signal.aborted) generate.disabled = false;
    }
  }
  generate.onclick = async () => {
    const { signal } = controller;
    if (reconnect) {
      generate.disabled = true;
      return connect(signal);
    }
    const invitation = needsCode ? sessionCode || code.value.trim() : "";
    if (needsCode && !invitation)
      return promptCode(
        "A grown-up can unlock AI tips. Only musical details go to OpenAI.",
      );
    if (/^sk-/i.test(invitation)) {
      clearInput();
      return promptCode(
        "Use your family code here. Never enter an OpenAI key.",
      );
    }
    clearInput();
    const { song, pos } = lesson;
    generate.disabled = true;
    status.textContent = "Pebble is preparing your AI tips…";
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        redirect: "error",
        credentials: "omit",
        headers: {
          "Content-Type": "application/json",
          ...(invitation ? { Authorization: "Bearer " + invitation } : {}),
        },
        body: JSON.stringify(context),
        signal: AbortSignal.any([signal, AbortSignal.timeout(23000)]),
      });
      if (signal.aborted) return;
      if (response.status === 401 && needsCode) {
        sessionCode = "";
        return promptCode(
          "That family code didn’t work. Check with a grown-up and try again.",
        );
      }
      if (response.status === 429) {
        const detail = await response.json();
        if (signal.aborted) return;
        status.textContent =
          detail.reason === "family_limit"
            ? "You’ve used today’s AI tips. Keep practicing with the built-in guide."
            : "The tutor is busy. Try again in a minute.";
        generate.hidden = detail.reason === "family_limit";
        generate.disabled = false;
        return;
      }
      if (!response.ok) throw Error();
      const value = await response.json();
      if (signal.aborted) return;
      if (!validAdvice(value, context)) throw Error();
      sessionCode = invitation;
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
    clearInput();
    sessionCode = "";
    if (lesson) cache.delete(lesson.song);
    lesson = context = advice = controller = null;
    for (const id of ["answer", "pattern", "exercise", "plan", "where"])
      $(id).textContent = "";
    resetSave();
  };
}
