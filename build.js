import { execFileSync } from "node:child_process";
import { prepareReader } from "./reader/prepare.js";
import { renderClient } from "./scripts/client.js";
import { mkdir, writeFile } from "node:fs/promises";
import { packageIOS } from "./scripts/ios-build.js";

const result = await renderClient();
await mkdir("dist", { recursive: true });
await writeFile("dist/PianoPebble.html", result);
import { cp, readdir } from "node:fs/promises";
await writeFile("dist/index.html", result);
await cp("node_modules/@qbm5/homr-ts/dist", "dist/engine", { recursive: true });
await cp("node_modules/@qbm5/homr-ts/src", "dist/engine/src", {
  recursive: true,
});
const ort = "node_modules/onnxruntime-web/dist/";
for (const file of await readdir(ort))
  if (/^ort-wasm-simd-threaded(\.jsep)?\.(mjs|wasm)$/.test(file))
    await cp(ort + file, "dist/ort/" + file);

// Load HEIF support only for photos the native decoder cannot open.
await cp("node_modules/heic-to/dist/csp/heic-to.js", "dist/heic.js");
await cp("node_modules/heic-to/LICENSE", "dist/heic-license.txt");
await prepareReader();
await import("./dist/engine/build.mjs");
execFileSync(
  "tar",
  [
    "-czf",
    "source.tar.gz",
    "src",
    "build.mjs",
    "package.json",
    "LICENSE",
    "LICENSE_EXCEPTION.md",
    "NOTICE.md",
    "licenses",
  ],
  { cwd: "dist/engine", stdio: "inherit" },
);

if (process.argv.includes("--ios")) {
  await packageIOS(await renderClient(true));
}
