# Piano recordings

Salamander Grand Piano by Alexander Holm, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), via [Tone.js audio](https://github.com/Tonejs/audio/tree/master/salamander). The [collection credits](https://github.com/Tonejs/audio/blob/master/salamander/README) describe the Yamaha C5 recording.

For PianoPebble, 19 samples were converted to mono at 22,050 Hz, trimmed to remove leading silence, level matched, faded and shortened to four or six seconds. The player transposes the nearest sample and applies a release envelope for each key.

The binary bank consists of consecutive records. Each contains a MIDI note and sample rate (two little-endian unsigned 16-bit numbers), a frame count (little-endian unsigned 32-bit number), and that many signed little-endian 16-bit PCM frames.
