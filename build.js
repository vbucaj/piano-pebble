import { execFileSync } from "node:child_process";
import { prepareReader } from "./reader/prepare.js";
import { build } from "esbuild";
import { mkdir, readFile, writeFile } from "node:fs/promises";
const {
  outputFiles: [bundle],
} = await build({
  entryPoints: ["src/main.js"],
  loader: { ".bin": "binary" },
  bundle: true,
  write: false,
  format: "iife",
  target: "es2022",
});
const fontRoot = "node_modules/@fontsource-variable/nunito/";
const font = await readFile(
  fontRoot + "files/nunito-latin-wght-normal.woff2",
  "base64",
);
const license = await readFile(fontRoot + "LICENSE", "utf8");
const art = await readFile("src/pebble.svg", "base64");
const html = (await readFile("index.html", "utf8")).replaceAll(
  "src/pebble.svg",
  "data:image/svg+xml;base64," + art,
);
const css =
  "/* " +
  license +
  " */\n" +
  (await readFile("src/styles.css", "utf8")).replace(
    "nunito.woff2",
    "data:font/woff2;base64," + font,
  ) +
  (await readFile("src/sheet/style.css", "utf8"));
const result = html
  .replace(/<link[^>]*styles\.css[^>]*>/, () => "<style>" + css + "</style>")
  .replace(
    /<script[^>]*main\.js[^>]*><\/script>/,
    () => "<script>" + bundle.text + "</script>",
  );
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
