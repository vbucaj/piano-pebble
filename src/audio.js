let ctx;
const voices = new Map();
function release(m) {
  const gain = voices.get(m);
  if (!gain) return;
  gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.012);
  voices.delete(m);
}
export function silence() {
  for (const m of voices.keys()) release(m);
}
// Retain sustained voices when a new event starts in the other hand.
export function tone(notes, d, volume = 1) {
  ctx ??= new AudioContext();
  ctx.resume();
  const keys = [notes]
    .flat()
    .map((n) => (typeof n === "number" ? { m: n } : n));
  for (const m of voices.keys())
    if (!keys.some((k) => k.held && k.m === m)) release(m);
  for (const { m } of keys) {
    if (voices.has(m)) continue;
    const t = ctx.currentTime,
      voice = ctx.createGain();
    voices.set(m, voice);
    voice.connect(ctx.destination);
    [1, 0.42, 0.22, 0.11, 0.045, 0.025].forEach((v, i) => {
      const o = ctx.createOscillator(),
        g = ctx.createGain();
      o.frequency.value =
        440 * 2 ** ((m - 69) / 12) * (i + 1) * (1 + i * i * 0.00012);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.19 * v * volume, t + 0.009);
      g.gain.exponentialRampToValueAtTime(
        0.0001,
        t + Math.min(d || 6, 6 / (1 + i * 0.48)),
      );
      o.connect(g).connect(voice);
      o.start();
      o.stop(t + (d || 6));
    });
  }
}
