import { execFileSync } from "node:child_process";
import { prepareReader } from "./reader/prepare.js";
import { build } from "esbuild";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { apiOrigin, packageIOS } from "./scripts/ios-build.js";

async function client(ios = false) {
  const {
    outputFiles: [bundle],
  } = await build({
    entryPoints: ["src/main.js"],
    conditions: ios ? ["piano-ios"] : [],
    define: ios
      ? {
          __PIANO_API_ORIGIN__: JSON.stringify(
            apiOrigin(process.env.PIANO_IOS_API_ORIGIN),
          ),
        }
      : {},
    loader: { ".bin": "binary" },
    bundle: true,
    write: false,
    format: "iife",
    target: "es2022",
  });
  return bundle.text;
}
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
function render(bundle, styles = css) {
  return html
    .replace(
      /<link[^>]*styles\.css[^>]*>/,
      () => "<style>" + styles + "</style>",
    )
    .replace(
      /<script[^>]*main\.js[^>]*><\/script>/,
      () => "<script>" + bundle + "</script>",
    );
}
const result = render(await client());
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
  const styles = css + (await readFile("src/platform/ios.css", "utf8"));
  const mobile = render(await client(true), styles)
    .replace("initial-scale=1", "initial-scale=1,viewport-fit=cover")
    .replace(
      "The first on-device scan downloads about 185 MB.",
      "The reader is included. Your photo stays on this iPhone.",
    )
    .replace("in this browser only", "on this iPhone only")
    .replace("Clearing site data", "Deleting PianoPebble")
    .replace("your browser’s voice service", "your iPhone’s voice service");
  await packageIOS(mobile);
}
