import { build } from "esbuild";
import { readFile } from "node:fs/promises";
import { apiOrigin } from "./ios-build.js";
async function client(ios, env) {
  const {
    outputFiles: [bundle],
  } = await build({
    entryPoints: ["src/main.js"],
    conditions: ios ? ["piano-ios"] : [],
    define: ios
      ? {
          __PIANO_BACKEND__: JSON.stringify(
            apiOrigin(env.PIANO_BACKEND_ORIGIN),
          ),
          __PIANO_TUTOR_ORIGIN__: JSON.stringify(
            apiOrigin(env.PIANO_IOS_TUTOR_ORIGIN),
          ),
          __PIANO_API_ORIGIN__: JSON.stringify(
            apiOrigin(env.PIANO_IOS_API_ORIGIN),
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
const family = await readFile("src/together.webp", "base64");
const html = (await readFile("index.html", "utf8"))
  .replace("src/together.webp", "data:image/webp;base64," + family)
  .replaceAll("src/pebble.svg", "data:image/svg+xml;base64," + art);
const css =
  "/* " +
  license +
  " */\n" +
  (await readFile("src/styles.css", "utf8")).replace(
    "nunito.woff2",
    "data:font/woff2;base64," + font,
  ) +
  (await readFile("src/sheet/style.css", "utf8")) +
  (await readFile("src/together.css", "utf8"));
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
export async function renderClient(ios = false, env = process.env) {
  if (!ios) return render(await client(false, env));
  const styles = css + (await readFile("src/platform/ios.css", "utf8"));
  return render(await client(true, env), styles)
    .replace("initial-scale=1", "initial-scale=1,viewport-fit=cover")
    .replace(
      "The first on-device scan downloads about 185 MB.",
      "The reader is included. Your photo stays on this iPhone.",
    )
    .replace("in this browser only", "on this iPhone only")
    .replace("Clearing site data", "Deleting PianoPebble")
    .replace("your browser’s voice service", "your iPhone’s voice service");
}
