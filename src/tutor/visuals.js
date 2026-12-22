import { noteName, whiteIndex } from "../notation.js";
import { fingers } from "../lessons.js";
import { icon } from "../ui.js";

function el(tag, cls, text) {
  const node = document.createElement(tag);
  node.className = cls;
  if (text) node.textContent = text;
  return node;
}
function action(label, symbol, click) {
  const button = el("button", "visualAction");
  button.type = "button";
  button.innerHTML = icon(symbol);
  button.append(label);
  button.onclick = click;
  return button;
}

function openGuide(title, signal) {
  const dialog = el("dialog", "musicGuide");
  dialog.setAttribute("aria-label", title);
  const header = el("div", "row");
  const close = el("button", "icon", "✕");
  close.setAttribute("aria-label", "Back to tutor");
  close.onclick = () => dialog.close();
  header.append(el("h2", "", title), close);
  dialog.append(header);
  document.body.append(dialog);
  dialog.showModal();
  const dismiss = () => dialog.close();
  signal.addEventListener("abort", dismiss, { once: true });
  dialog.onclose = () => {
    signal.removeEventListener("abort", dismiss);
    dialog.remove();
  };
  return dialog;
}

const pitches = Array.from({ length: 88 }, (_, i) => 21 + i);

const beats = (b) => b + (b === 1 ? " beat" : " beats");

// Keep a stable octave around the phrase. Wide chords scroll instead of shrinking
// the keys until the finger numbers become unreadable.
function keyboard(context, step) {
  const viewport = el("div", "keyViewport");
  const board = el("div", "illustratedKeys");
  board.setAttribute("aria-hidden", "true");
  const positions = context.steps.flatMap((s) =>
    s.notes.map((n) => whiteIndex(n.midi)),
  );
  const low = positions.length ? Math.min(...positions) : 0;
  const high = positions.length ? Math.max(...positions) : 7;
  const start = Math.max(
    whiteIndex(21),
    Math.min(whiteIndex(108) - 7, Math.floor(low / 7) * 7),
  );
  const end = Math.min(whiteIndex(108), Math.max(start + 7, Math.ceil(high)));
  const count = end - start + 1;
  board.style.minWidth = count * 33 + "px";
  for (const midi of pitches) {
    const index = whiteIndex(midi);
    if (index < start || index > end) continue;
    const black = !Number.isInteger(index);
    const key = el("span", black ? "darkKey" : "lightKey");
    const size = black ? 0.68 : 1;
    key.style.left = (100 * (index - start + (1 - size) / 2)) / count + "%";
    key.style.width = (100 * size) / count + "%";
    const note = step.notes.find((n) => n.midi === midi);
    if (note) {
      key.classList.add(note.hand + "Key");
      key.append(el("b", "", String(note.finger)));
      if (note.held) key.classList.add("heldKey");
    }
    if (!black) key.append(el("small", "", noteName(midi)));
    board.append(key);
  }
  viewport.append(board);
  return viewport;
}

function scoreGuide(context, signal) {
  const dialog = openGuide(
    "Measure " + context.bar + (context.partial ? " · excerpt" : ""),
    signal,
  );
  const controls = el("div", "row stepControls");
  const before = action("", "prev", () => select(index - 1));
  before.setAttribute("aria-label", "Previous step");
  const after = action("", "next", () => select(index + 1));
  after.setAttribute("aria-label", "Next step");
  const count = el("b", "");
  controls.append(before, count, after);
  const detail = el("div", "stepDetail");
  detail.setAttribute("aria-live", "polite");
  const track = el("div", "beatTrack");
  const steps = context.steps;
  let index = context.focus;
  const segments = steps.map((step, i) => {
    const item = el(
      "button",
      step.notes.length ? "beatBlock" : "beatBlock silentBeat",
    );
    item.type = "button";
    item.style.flexGrow = step.beats;
    item.style.minWidth = Math.max(62, Math.min(180, step.beats * 48)) + "px";
    item.append(
      el("b", "", step.notes.length ? String(step.beat) : "Rest"),
      el("small", "", beats(step.beats)),
    );
    item.setAttribute(
      "aria-label",
      "Beat " +
        step.beat +
        ", " +
        (step.notes.length ? "" : "rest, ") +
        beats(step.beats),
    );
    item.onclick = () => select(i);
    track.append(item);
    return item;
  });
  const label = el(
    "div",
    "beatCaption",
    "Tap a step · Finger numbers are suggestions",
  );
  dialog.append(controls, detail, label, track);
  function select(i) {
    index = i;
    const step = steps[i];
    count.textContent = "Beat " + step.beat + " · " + beats(step.beats);
    before.disabled = i === 0;
    after.disabled = i === steps.length - 1;
    const keys = keyboard(context, step);
    const actions = el("div", "fingerList");
    if (!step.notes.length)
      actions.append(el("b", "", "Rest · Keep counting quietly."));
    for (const n of step.notes) {
      const description = el("span", "fingerTag " + n.hand + "Tag");
      description.append(
        el("b", "", String(n.finger)),
        (n.held ? "Hold " : "") +
          noteName(n.midi) +
          " · " +
          n.hand +
          " " +
          fingers[n.finger - 1],
      );
      actions.append(description);
    }
    detail.replaceChildren(keys, actions);
    const first = keys.querySelector(".leftKey,.rightKey");
    if (first) keys.scrollLeft = first.offsetLeft - keys.clientWidth / 2;
    segments.forEach((s, j) => s.setAttribute("aria-pressed", String(j === i)));
    track.scrollLeft =
      segments[i].offsetLeft +
      segments[i].offsetWidth / 2 -
      track.clientWidth / 2;
  }
  select(index);
}

const pictureCache = new WeakMap();
async function requestPicture(scene, signal, { endpoint, family }) {
  const response = await fetch(endpoint + "/picture", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(family.code ? { Authorization: "Bearer " + family.code } : {}),
    },
    credentials: "omit",
    redirect: "error",
    signal: AbortSignal.any([signal, AbortSignal.timeout(155000)]),
    body: JSON.stringify({ scene: scene.id, adultConfirmed: true }),
  });
  if (!response.ok) {
    const { reason } = await response.json();
    throw Error(reason);
  }
  if (response.headers.get("content-type") !== "image/png") throw Error();
  const blob = await response.blob();
  signal.throwIfAborted();
  const url = URL.createObjectURL(blob);
  signal.addEventListener("abort", () => URL.revokeObjectURL(url), {
    once: true,
  });
  return url;
}
function pictureGuide(scene, signal, connection) {
  const dialog = openGuide(scene.title, signal);
  const caption = el("p", "sceneCaption", scene.caption);
  const art = el("div", "sceneArt");
  const prompt = el("div", "picturePrompt");
  const status = el("small", "pictureStatus");
  status.setAttribute("role", "status");
  dialog.append(caption, art, prompt, status);
  if (!pictureCache.has(signal)) pictureCache.set(signal, new Map());
  const cache = pictureCache.get(signal);
  async function display() {
    prompt.hidden = true;
    status.textContent = "I’m drawing a picture for you…";
    try {
      const url = await cache.get(scene.id);
      if (signal.aborted || !dialog.open) return;
      const image = el("img", "sceneImage");
      image.alt = scene.caption;
      image.src = url;
      await image.decode();
      if (signal.aborted || !dialog.open) return;
      art.replaceChildren(image);
      status.textContent = "An AI illustration to help you imagine the music.";
    } catch (error) {
      cache.delete(scene.id);
      if (signal.aborted || !dialog.open) return;
      const messages = {
        scene: "This idea has expired. Ask me again for a fresh picture idea.",
        quota: "Picture credits have run out. Ask a grown-up to check billing.",
        access: "This account doesn’t have access to the image model.",
        picture_limit: "We’ve reached the hourly picture limit.",
        invitation: "Check your family code by asking a new question.",
        family_limit: "Your family has reached today’s limit.",
        busy: "Another picture is in progress. Try again shortly.",
      };
      status.textContent = Object.hasOwn(messages, error.message)
        ? messages[error.message]
        : "I couldn’t finish this picture. You can still see the keys.";
      prompt.hidden = error.message === "scene";
      adult.checked = false;
      create.disabled = true;
    }
  }
  const confirm = el("label", "pictureCheck");
  const adult = el("input", "");
  adult.type = "checkbox";
  confirm.append(
    adult,
    "I’m an adult. Create one AI picture. Extra charges may apply.",
  );
  const create = action("Create picture", "spark", () => {
    if (!adult.checked || cache.has(scene.id)) return;
    cache.set(scene.id, requestPicture(scene, signal, connection));
    display();
  });
  create.className = "primary";
  create.disabled = true;
  adult.onchange = () => (create.disabled = !adult.checked);
  prompt.append(
    el(
      "small",
      "",
      "I’ll draw the idea above. Check it for personal details before you continue.",
    ),
    confirm,
    create,
  );
  if (cache.has(scene.id)) display();
}

export function visualTools(context, signal, scene, connection) {
  const tools = el("div", "visualTools");
  tools.append(
    action("See the music", "music", () => scoreGuide(context, signal)),
  );
  if (scene)
    tools.append(
      action("Picture it", "spark", () =>
        pictureGuide(scene, signal, connection),
      ),
    );
  return tools;
}
