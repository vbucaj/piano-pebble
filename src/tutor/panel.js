import { apiUrl, nativeIOS } from "#platform";
import { $, icon } from "../ui.js";
import { contextFor, validAdvice } from "./context.js";
import { questionPanel, tutorMessage } from "./questions.js";
import { visualTools } from "./visuals.js";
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
  const questions = questionPanel(endpoint, stop);
  let allowQuestions = false,
    allowPictures = false;
  const buttons = [...$("topics").querySelectorAll("button")];
  $("bird").append(document.querySelector(".tip svg").cloneNode(true));
  const speech = window.speechSynthesis;
  $("listen").hidden = !speech;
  let speaking;
  function stop() {
    speaking = null;
    speech?.cancel();
    $("listen").innerHTML = icon("volume");
    $("listen").setAttribute("aria-label", "Read this tip aloud");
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
  const familySession = {
    get required() {
      return needsCode;
    },
    get code() {
      return sessionCode;
    },
    set code(value) {
      sessionCode = value;
      clearInput();
    },
  };
  function clearInput() {
    code.value = "";
    access.hidden = true;
  }
  function promptCode(message) {
    status.textContent = message;
    access.hidden = false;
    generate.disabled = false;
    generate.textContent = "Coach me";
    code.focus();
    generate.scrollIntoView({ block: "nearest" });
  }
  code.onkeydown = (e) => {
    if (e.key === "Enter") generate.click();
  };
  dialog.onclose = () => {
    $("tipVisuals").replaceChildren();
    questions.reset();
    clearInput();
    controller?.abort();
    stop();
  };
  function showAI(value) {
    clearInput();
    advice = value;
    resetSave();
    generate.hidden = true;
    status.textContent = "Here’s my tip for this part. Let’s try it slowly!";
    render();
    dialog.scrollTop = 0;
  }
  $("ask").onclick = $("parentHelp").onclick = async (event) => {
    questions.reset();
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
    $("tipVisuals").replaceChildren(visualTools(context, signal));
    $("where").textContent =
      "Measure " + context.bar + " · Beat " + context.steps[context.focus].beat;
    clearInput();
    status.textContent = "Built-in guide · Works on this device";
    generate.hidden = true;
    generate.disabled = false;
    generate.textContent = "Coach me";
    const cached = cache.get(song)?.get(pos);
    if (cached) showAI(cached);
    else {
      advice = localAdvice(context);
      render();
    }
    dialog.showModal();
    dialog.scrollTop = 0;
    if (cached && allowQuestions)
      questions.open(
        context,
        signal,
        topic === "parent",
        allowPictures,
        familySession,
      );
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
      allowQuestions = info.questions === true && (!nativeIOS || needsCode);
      allowPictures = info.pictures === true;
      if (allowQuestions)
        questions.open(
          context,
          signal,
          topic === "parent",
          allowPictures,
          familySession,
        );
      status.textContent =
        "Built-in guide · Choose Coach me to share musical details with your online AI tutor. Your photo stays here.";
      generate.textContent = "Coach me";
      generate.hidden = false;
    } catch {
      if (!nativeIOS || signal.aborted) return;
      status.textContent =
        "I couldn’t connect. We can still practice with the built-in guide.";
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
        "Ask a grown-up to unlock my tips. This practice plan shares musical details with the online AI tutor.",
      );
    if (/^sk-/i.test(invitation)) {
      clearInput();
      return promptCode("Use your family code here. Never enter an API key.");
    }
    clearInput();
    const { song, pos } = lesson;
    generate.disabled = true;
    status.textContent = "Let me look at this measure…";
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
      if (!response.ok) {
        const detail = await response.json().catch(() => ({}));
        if (signal.aborted) return;
        status.textContent = tutorMessage(detail.reason);
        generate.textContent = "Try again";
        generate.disabled = false;
        return;
      }
      const value = await response.json();
      if (signal.aborted) return;
      if (!validAdvice(value, context)) throw Error();
      sessionCode = invitation;
      $("chatCode").value = "";
      $("chatAccess").hidden = true;
      if (!cache.has(song)) cache.set(song, new Map());
      cache.get(song).set(pos, value);
      showAI(value);
    } catch {
      if (signal.aborted) return;
      status.textContent = tutorMessage();
      generate.textContent = "Try again";
      generate.disabled = false;
    }
  };
  return function clearTutor() {
    $("tipVisuals").replaceChildren();
    questions.reset();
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
