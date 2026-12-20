import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

export function apiOrigin(value = "") {
  if (!value) return "";
  const url = new URL(value);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  )
    throw Error(
      "The iPhone server address must be an HTTPS origin without credentials, path, query or fragment.",
    );
  return url.origin;
}

export async function packageIOS(html) {
  // Use an allowlist. Never copy the server reader, Node, environment
  // files, unused models, or browser development files into the app.
  const pins = JSON.parse(
    await readFile(
      "node_modules/@qbm5/homr-ts/src/worker/modelPins.json",
      "utf8",
    ),
  );
  const files = [
    "engine/worksheet.worker.js",
    "engine/NOTICE.md",
    "engine/source.tar.gz",
    "engine/LICENSE",
    "engine/LICENSE_EXCEPTION.md",
    "engine/licenses",
    "models/MODELS-NOTICE.txt",
    "ort/ort-wasm-simd-threaded.jsep.wasm",
    "heic.js",
    "heic-license.txt",
  ];
  for (const name of ["segnet.onnx", "encoder.onnx", "decoder_loop.onnx"]) {
    const path = "models/" + name;
    const bytes = await readFile("dist/" + path).catch(() => {
      throw Error("Run npm run models before building for iPhone.");
    });
    if (createHash("sha256").update(bytes).digest("hex") !== pins[name].sha256)
      throw Error("Invalid model " + name + ". Run npm run models.");
    files.push(path);
  }
  await mkdir("ios-web", { recursive: true });
  for (const file of files)
    await cp("dist/" + file, "ios-web/" + file, { recursive: true });
  await writeFile("ios-web/index.html", html);
}
