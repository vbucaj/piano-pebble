let ctx, voice;
export function silence() {
  if (voice) {
    voice.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.012);
    voice = null;
  }
}
export function tone(notes, d, volume = 1) {
  silence();
  ctx ??= new AudioContext();
  ctx.resume();
  let t = ctx.currentTime;
  voice = ctx.createGain();
  voice.connect(ctx.destination);
  for (let m of [notes].flat())
    [1, 0.42, 0.22, 0.11, 0.045, 0.025].forEach((v, i) => {
      let o = ctx.createOscillator(),
        g = ctx.createGain();
      o.frequency.value =
        440 * 2 ** ((m - 69) / 12) * (i + 1) * (1 + i * i * 0.00012);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.21 * v * volume, t + 0.009);
      g.gain.exponentialRampToValueAtTime(
        0.0001,
        t + Math.min(d * 0.96, 4 / (1 + i * 0.48)),
      );
      o.connect(g).connect(voice);
      o.start();
      o.stop(t + d);
    });
}
