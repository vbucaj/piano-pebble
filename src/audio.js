import bytes from "../assets/salamander.bin";
import { readBank, renderAudio, leadIn } from "./render-audio.js";
const bank = readBank(bytes);
const player = document.createElement("audio");
player.preload = "auto";
player.setAttribute("playsinline", "");
document.body.append(player);
let url, frame;
export function mute(value) {
  player.muted = value;
}
export function silence() {
  cancelAnimationFrame(frame);
  player.onended = player.onerror = player.onpause = null;
  player.pause();
  if (url) URL.revokeObjectURL(url);
  url = null;
}

// Play one continuous recording per passage. Native media playback uses the
// device's media channel and gives the hands an actual playback clock.
export function playAudio(
  events,
  beatSeconds,
  { sync, finish, failed, interrupted },
) {
  silence();
  try {
    if ("audioSession" in navigator) navigator.audioSession.type = "playback";
  } catch {
    /* Some browsers expose a read-only audio session. */
  }
  const { times, wav } = renderAudio(
    bank,
    events,
    beatSeconds,
    sync ? leadIn : 0,
  );
  const current = URL.createObjectURL(new Blob([wav], { type: "audio/wav" }));
  url = current;
  player.src = current;
  let index = 0;
  function update() {
    if (url !== current) return;
    const now = player.currentTime;
    while (index < times.length - 2 && now >= times[index + 1]) index++;
    sync?.(index, now - times[index], times[index + 1] - times[index]);
    frame = requestAnimationFrame(update);
  }
  function blocked() {
    if (url !== current) return;
    silence();
    failed();
  }
  player.onerror = blocked;
  player.onpause = () => {
    if (url === current && player.paused && !player.ended) interrupted?.();
  };
  player.onended = () => {
    if (url !== current || !player.ended) return;
    silence();
    finish?.(times.length - 1);
  };
  // Call play synchronously from the input handler to preserve user activation.
  player
    .play()
    .then(() => {
      if (sync) update();
    })
    .catch(blocked);
}
