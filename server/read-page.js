// One bounded, short-lived process per scan. Only grayscale pixels enter via stdin.
import { scanPage } from "../dist/engine/reader.mjs";
import * as ort from "onnxruntime-node";
import { buffer } from "node:stream/consumers";
import { availableParallelism } from "node:os";

const [width, height] = process.argv.slice(2).map(Number);
const pixels = await buffer(process.stdin);
if (pixels.length !== width * height) process.exit(1);
const data = new Uint8Array(pixels.length * 3);
for (let i = 0; i < pixels.length; i++)
  data[i * 3] = data[i * 3 + 1] = data[i * 3 + 2] = pixels[i];
const sessions = {};
for (const name of ["segnet", "encoder", "decoder"]) {
  const file = name === "decoder" ? "decoder_loop" : name;
  sessions[name] = await ort.InferenceSession.create(
    "dist/models/" + file + ".onnx",
    {
      executionProviders: ["cpu"],
      intraOpNumThreads: Math.min(4, availableParallelism()),
      interOpNumThreads: 1,
    },
  );
}
try {
  const result = await scanPage(
    { data, width, height, channels: 3 },
    { ort, sessions, segnetBatchSize: 2 },
  );
  process.stdout.write(
    JSON.stringify({ xml: result.musicxml, sheet: result.diagnostics.sheet }),
  );
} catch (error) {
  process.exitCode = error.name === "HomrScanError" ? 2 : 1;
}
