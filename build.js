import { build } from "esbuild";
import { mkdir, readFile, writeFile } from "node:fs/promises";
const {
  outputFiles: [bundle],
} = await build({
  entryPoints: ["src/main.js"],
  bundle: true,
  write: false,
  format: "iife",
  target: "es2022",
});
const html = await readFile("index.html", "utf8");
const css = await readFile("src/styles.css", "utf8");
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
