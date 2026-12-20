import bytes from "../assets/salamander.bin";
import { readBank, renderAudio, leadIn } from "./render-audio.js";
const bank = readBank(bytes);
const player = document.createElement("audio");
player.preload = "auto";
player.setAttribute("playsinline", "");
document.body.append(player);
let active,
  context,
  gain,
  useWebAudio = false;
export function mute(value) {
  player.muted = value;
  if (gain) gain.gain.value = value ? 0 : 1;
}
export function silence() {
  if (!active) return;
  const previous = active;
  active = null;
  cancelAnimationFrame(previous.frame);
  clearTimeout(previous.watchdog);
  if (previous.source) {
    previous.source.onended = null;
    previous.source.stop();
    previous.source.disconnect();
  }
  if (previous.url) {
    player.onended = player.onerror = player.onpause = null;
    player.pause();
    URL.revokeObjectURL(previous.url);
  }
}

// Release the last decoded recording on sign-out or guest session end.
export function clearRecording() {
  silence();
  player.removeAttribute("src");
  player.load();
}

// A second, explicit tap can unlock Web Audio even when native playback of
// the WAV failed. Drive the hand animation from whichever clock is audible.
async function startBuffer(run, wav, ended) {
  if (!context) {
    context = new AudioContext();
    gain = context.createGain();
    gain.connect(context.destination);
    mute(player.muted);
  }
  await context.resume();
  if (active !== run) return;
  const buffer = await context.decodeAudioData(wav.buffer);
  if (active !== run) return;
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.connect(gain);
  source.onended = ended;
  const start = context.currentTime;
  source.start(start);
  run.source = source;
  run.clock = () => context.currentTime - start;
}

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
  const run = {};
  active = run;
  function blocked() {
    if (active !== run) return;
    useWebAudio = !useWebAudio && typeof AudioContext !== "undefined";
    silence();
    failed();
  }
  try {
    const { times, wav } = renderAudio(
      bank,
      events,
      beatSeconds,
      sync ? leadIn : 0,
    );
    let index = 0;
    function update() {
      if (active !== run) return;
      const now = run.clock();
      while (index < times.length - 2 && now >= times[index + 1]) index++;
      sync(index, now - times[index], times[index + 1] - times[index]);
      run.frame = requestAnimationFrame(update);
    }
    function ended() {
      if (active !== run) return;
      silence();
      finish?.(times.length - 1);
    }
    // A pending play() or a frozen media clock must not leave Pause stuck.
    function watch(last = 0) {
      run.watchdog = setTimeout(() => {
        if (active !== run) return;
        const now = run.clock?.() ?? 0;
        if (now <= last) return blocked();
        watch(now);
      }, 4000);
    }
    watch();
    let ready;
    if (useWebAudio) {
      ready = startBuffer(run, wav, ended);
    } else {
      run.url = URL.createObjectURL(new Blob([wav], { type: "audio/wav" }));
      run.clock = () => player.currentTime;
      player.src = run.url;
      player.onerror = blocked;
      player.onpause = () => {
        if (active === run && player.paused && !player.ended) interrupted?.();
      };
      player.onended = () => {
        if (player.ended) ended();
      };
      // Keep play() in the original tap handler, before any await.
      ready = player.play();
    }
    ready
      .then(() => {
        if (sync) update();
      })
      .catch(blocked);
  } catch {
    blocked();
  }
}
