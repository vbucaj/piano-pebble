import { $, icon } from "./ui.js";
import { noteName } from "./notation.js";

function noteTag({ m, left, f, held }) {
  const tag = document.createElement("span");
  tag.className = "noteTag";
  const label = document.createElement("b");
  label.textContent = noteName(m);
  if (f) {
    const hand = left ? "Left" : "Right";
    tag.dataset.hand = hand.toLowerCase();
    const side = document.createElement("span");
    side.textContent = hand;
    const finger = document.createElement("strong");
    finger.textContent = f;
    tag.append(side, label, finger);
    tag.setAttribute(
      "aria-label",
      (held ? "Hold " : "Play ") +
        label.textContent +
        ", " +
        hand +
        " hand, finger " +
        f,
    );
    if (held) tag.classList.add("held");
  } else tag.append(label);
  return tag;
}

// Both layouts use the original player and audio clock. Fullscreen API
// support varies on iPhones and in embedded browsers, so the page layout
// works independently of whether the browser accepts the native request.
export function setupPianoView(isPlaying) {
  const player = $("player"),
    toggle = $("expand"),
    notes = $("nowPlaying");
  let expanded = false,
    native = false,
    timer,
    scrollY,
    step,
    audition;
  const outside = [];
  const fullscreen = () =>
    document.fullscreenElement || document.webkitFullscreenElement;
  function reveal() {
    clearTimeout(timer);
    player.classList.remove("quiet");
    if (expanded && isPlaying())
      timer = setTimeout(() => player.classList.add("quiet"), 2200);
  }
  function render() {
    if (!expanded) return;
    const keys = audition ? [{ m: +audition.dataset.midi }] : step.keys;
    notes.classList.toggle("chord", keys.length > 2);
    notes.classList.toggle("dense", keys.length > 5);
    if (!keys.length) notes.textContent = "Rest";
    else
      notes.replaceChildren(
        ...[...keys].sort((a, b) => a.m - b.m).map(noteTag),
      );
  }
  function clearAudition() {
    if (!audition) return;
    audition.classList.remove("audition");
    audition = null;
    player.classList.remove("auditioning");
    render();
  }
  function setLayout(value) {
    expanded = value;
    document.documentElement.classList.toggle("pianoMode", value);
    toggle.innerHTML = icon(value ? "shrink" : "expand");
    toggle.title = value ? "Exit full screen" : "Full screen";
    toggle.setAttribute("aria-label", toggle.title);
    if (value) {
      // Keep keyboard and assistive technology focus in the player.
      for (
        let node = player;
        node !== document.body;
        node = node.parentElement
      ) {
        for (const el of node.parentElement.children) {
          if (el !== node && !el.inert) {
            el.inert = true;
            outside.push(el);
          }
        }
      }
      render();
    } else {
      for (const el of outside.splice(0)) el.inert = false;
      notes.replaceChildren();
      clearAudition();
      window.scrollTo(0, scrollY);
    }
    toggle.focus({ preventScroll: true });
    reveal();
  }
  function leaveNative() {
    const leave = document.exitFullscreen || document.webkitExitFullscreen;
    leave?.call(document)?.catch?.(() => {});
  }
  function exit() {
    if (!expanded) return;
    setLayout(false);
    if (fullscreen() === player) leaveNative();
    native = false;
  }
  function changed() {
    if (fullscreen() === player) {
      if (!expanded) return leaveNative();
      native = true;
    } else if (native) exit();
  }
  document.addEventListener("fullscreenchange", changed);
  document.addEventListener("webkitfullscreenchange", changed);
  toggle.onclick = async () => {
    if (expanded) return exit();
    scrollY = window.scrollY;
    setLayout(true);
    const request = player.requestFullscreen || player.webkitRequestFullscreen;
    try {
      await request?.call(player);
    } catch {
      // Keep the viewport-sized layout if the browser denies fullscreen.
    }
  };
  document.addEventListener("keydown", (event) => {
    if (!expanded) return;
    if (event.key === "Escape") exit();
    else reveal();
  });
  player.addEventListener("pointerdown", reveal);
  player.addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse" && expanded) reveal();
  });
  player.addEventListener("focusin", reveal);
  return {
    exit,
    reveal,
    clearAudition,
    show(event) {
      step = event;
      clearAudition();
      render();
    },
    preview(key) {
      if (!expanded) return;
      clearAudition();
      audition = key;
      key.classList.add("audition");
      player.classList.add("auditioning");
      render();
    },
    get watching() {
      return expanded && isPlaying();
    },
    error() {
      if (expanded) notes.textContent = "Sound unavailable. Tap Play to retry.";
    },
  };
}
