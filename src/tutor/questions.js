import { visualTools } from "./visuals.js";
import { noteName } from "../notation.js";
import { $ } from "../ui.js";
import { safePianoText } from "./context.js";

export function tutorMessage(reason) {
  switch (reason) {
    case "quota":
      return "My online lessons are out of credits or at their spending limit. Ask a grown-up to check billing. We can still use Practice tips.";
    case "credentials":
      return "I couldn’t sign in. Ask a grown-up to check the server key and restart the app.";
    case "access":
      return "This API project needs access to the selected model and moderation.";
    case "timeout":
      return "I need another moment. Try again or use the built-in guide.";
    case "privacy":
      return "Ask about the music without names, links or contact details.";
    case "safety":
      return "Let’s try a different question about the notes or rhythm.";
    case "family_limit":
      return "We’ve used today’s family allowance. Let’s try Practice tips.";
    case "busy":
      return "The tutor is busy. Try again in a minute.";
    default:
      return "My online tips are unavailable. Let’s keep playing with the built-in guide.";
  }
}

// Conversation belongs to one open measure. Never put typed text in a saved plan.
export function questionPanel(endpoint, stop) {
  const form = $("askForm"),
    field = $("pianoQuestion"),
    send = $("sendQuestion"),
    consent = $("askConsent"),
    adult = $("adultConfirmed"),
    log = $("conversation"),
    status = $("askStatus");
  function view(chat) {
    stop();
    form.hidden = !chat;
    $("tipView").hidden = chat;
    $("chatView").setAttribute("aria-pressed", String(chat));
    $("tipsView").setAttribute("aria-pressed", String(!chat));
    $("tutor").scrollTop = 0;
  }
  $("chatView").onclick = () => view(true);
  $("tipsView").onclick = () => view(false);
  function reset() {
    $("tutor").classList.remove("asking", "thinking");
    $("tutorViews").hidden = true;
    $("tipView").hidden = false;
    $("helloPebble").hidden = false;
    $("promptIdeas").hidden = false;
    field.oninput = null;
    adult.disabled = false;
    adult.required = false;
    form.hidden = true;
    form.onsubmit = null;
    for (const id of ["countPrompt", "fingerPrompt", "slowPrompt"])
      $(id).onclick = null;
    form.reset();
    $("chatCode").value = "";
    $("chatAccess").hidden = true;
    field.disabled = send.disabled = false;
    field.placeholder = "Why use this finger?";
    log.replaceChildren();
    log.hidden = consent.hidden = true;
    status.textContent = "";
  }
  function message(text, style) {
    const line = document.createElement("div");
    line.className = "exchange " + style;
    if (style === "reply") {
      const portrait = $("bird").firstElementChild.cloneNode(true);
      portrait.setAttribute("aria-hidden", "true");
      line.append(portrait);
    }
    line.append(document.createTextNode(text));
    log.append(line);
    return line;
  }
  function open(context, signal, parent, pictures, family) {
    let previous;
    const input = $("chatCode");
    $("chatAccess").hidden = !family.required || !!family.code;
    $("tutorViews").hidden = false;
    $("tutor").classList.add("asking");
    const { notes } = context.steps[context.focus];
    const first = notes[0];
    const subject = !first
      ? "a rest"
      : notes.length > 1
        ? "notes played together"
        : noteName(first.midi) + " in the " + first.hand + " hand";
    $("greeting").textContent =
      "Let’s work on " + subject + ". What would you like to try?";
    $("fingerLabel").textContent = first ? "Fingering" : "Rests";
    const suggest = (question) => {
      if (send.disabled) return;
      field.value = question;
      field.oninput();
      field.focus();
    };
    $("fingerPrompt").onclick = () =>
      suggest(
        first
          ? "Which fingers should I use here and why?"
          : "How long should I wait during this rest?",
      );
    $("countPrompt").onclick = () =>
      suggest("How do I count the rhythm in measure " + context.bar + "?");
    $("slowPrompt").onclick = () =>
      suggest("How can I practice this part slowly?");
    view(!parent);
    field.oninput = () => {
      consent.hidden = !!previous || !field.value.trim();
      adult.required = !consent.hidden;
      status.textContent = "";
    };
    form.onsubmit = async (event) => {
      event.preventDefault();
      if (signal.aborted || send.disabled) return;
      if (!field.value.trim()) {
        field.focus();
        return;
      }
      if (!adult.checked) {
        consent.hidden = false;
        adult.required = true;
        adult.focus();
        return;
      }
      const question = field.value.trim();
      if (!safePianoText(question)) {
        status.textContent = tutorMessage("privacy");
        return;
      }
      const invitation = family.required
        ? family.code || input.value.trim()
        : "";
      if (family.required && (!invitation || /^sk-/i.test(invitation))) {
        input.value = "";
        $("chatAccess").hidden = false;
        status.textContent =
          "Ask a grown-up for a family code. Never enter an API key.";
        input.focus();
        return;
      }
      status.textContent = "Let me think about that…";
      field.disabled = send.disabled = adult.disabled = true;
      $("tutor").classList.add("thinking");
      try {
        const res = await fetch(endpoint, {
          method: "POST",
          redirect: "error",
          credentials: "omit",
          headers: {
            "Content-Type": "application/json",
            ...(invitation ? { Authorization: "Bearer " + invitation } : {}),
          },
          body: JSON.stringify({
            ...context,
            question,
            previous,
            adultConfirmed: true,
          }),
          signal: AbortSignal.any([signal, AbortSignal.timeout(23000)]),
        });
        const data = await res.json();
        if (signal.aborted) return;
        if (res.status === 401 && family.required) {
          family.code = "";
          input.value = "";
          $("chatAccess").hidden = false;
          status.textContent =
            "That family code didn’t work. Please check it with a grown-up.";
          input.focus();
          return;
        }
        if (!res.ok || !safePianoText(data.answer, 600)) {
          status.textContent = tutorMessage(
            data.reason || (res.status === 429 ? "busy" : undefined),
          );
          return;
        }
        family.code = invitation;
        input.value = "";
        $("chatAccess").hidden = true;
        previous = { question, answer: data.answer };
        $("helloPebble").hidden = true;
        $("promptIdeas").hidden = true;
        log.hidden = false;
        message(question, "question");
        const reply = message(data.answer, "reply");
        const tools = visualTools(
          context,
          signal,
          pictures ? data.scene : null,
          { endpoint, family },
        );
        reply.append(tools);
        while (log.childElementCount > 6) log.firstElementChild.remove();
        log.scrollTop = log.scrollHeight;
        consent.hidden = true;
        field.value = "";
        field.placeholder = "Ask a follow-up…";
        status.textContent = "What else would you like to try?";
      } catch (error) {
        if (!signal.aborted)
          status.textContent = tutorMessage(
            error.name === "TimeoutError" ? "timeout" : undefined,
          );
      } finally {
        if (!signal.aborted) {
          $("tutor").classList.remove("thinking");
          field.disabled = send.disabled = adult.disabled = false;
        }
      }
    };
  }
  return { reset, open };
}
