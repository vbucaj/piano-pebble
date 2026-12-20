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
