const rate = 22050;
export const leadIn = 0.12;
const release = 0.15;

export function readBank(bytes) {
  const samples = [];
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let offset = 0; offset < data.byteLength;) {
    const midi = data.getUint16(offset, true),
      sr = data.getUint16(offset + 2, true),
      length = data.getUint32(offset + 4, true);
    offset += 8;
    const pcm = new Int16Array(bytes.buffer, bytes.byteOffset + offset, length);
    samples.push({ midi, sr, pcm });
    offset += 2 * length;
  }
  return samples;
}
function writeWav(mix) {
  const bytes = new Uint8Array(44 + mix.length * 2);
  const view = new DataView(bytes.buffer);
  function label(offset, s) {
    bytes.set(new TextEncoder().encode(s), offset);
  }
  label(0, "RIFF");
  view.setUint32(4, bytes.length - 8, true);
  label(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  label(36, "data");
  view.setUint32(40, mix.length * 2, true);
  for (let i = 0; i < mix.length; i++)
    view.setInt16(44 + i * 2, Math.tanh(mix[i]) * 32767, true);
  return bytes;
}
function mixVoice(mix, bank, midi, start, end, volume) {
  const sample = bank.reduce((a, b) =>
    Math.abs(midi - a.midi) < Math.abs(midi - b.midi) ? a : b,
  );
  const step = (sample.sr / rate) * 2 ** ((midi - sample.midi) / 12);
  const pcm = sample.pcm;
  const offset = Math.round(start * rate);
  const gate = Math.round((end - start) * rate);
  const tail = Math.round(release * rate);
  const count = Math.min(
    Math.floor((pcm.length - 1) / step),
    gate + tail,
    mix.length - offset,
  );
  for (let i = 0; i < count; i++) {
    const x = i * step,
      j = Math.floor(x);
    const value = pcm[j] + (pcm[j + 1] - pcm[j]) * (x - j);
    const envelope = i < gate ? 1 : (1 - (i - gate) / tail) ** 3;
    mix[offset + i] += (volume * value * envelope) / 32768;
  }
}
// Each event boundary is in media seconds. The same boundaries drive the
// animation, including rests and notes held across other notes' attacks.
export function renderAudio(bank, events, beatSeconds, preRoll = leadIn) {
  const times = [preRoll];
  // Bound memory for very long scores. The player continues with the next part.
  for (const event of events) {
    times.push(times.at(-1) + event.b * beatSeconds);
    if (times.at(-1) >= 150) break;
  }
  const count = times.length - 1;
  const mix = new Float32Array(Math.ceil((times.at(-1) + release) * rate));
  for (let i = 0; i < count; i++) {
    const { keys, dynamic } = events[i];
    const gain =
      ({ f: 1.35, mf: 1.06, p: 0.66 }[dynamic] ?? 1) /
      Math.sqrt(keys.length || 1);
    for (const key of keys) {
      if (i && key.held && events[i - 1].keys.some((k) => k.m === key.m))
        continue;
      let stop = i + 1;
      while (
        stop < count &&
        events[stop].keys.some((k) => k.m === key.m && k.held)
      )
        stop++;
      const length = times[stop] - times[i];
      mixVoice(
        mix,
        bank,
        key.m,
        times[i],
        times[stop] - Math.min(0.08, length * 0.12),
        gain,
      );
    }
  }
  return { times, wav: writeWav(mix) };
}
