import { cp, readFile, writeFile } from "node:fs/promises";

// Both readers use the same pinned homr-ts pipeline. Extend its diagnostic
// output in the distributed source tree, leaving node_modules untouched.
async function extend(file, replacements) {
  const path = "dist/engine/src/" + file;
  let source = await readFile(path, "utf8");
  for (const [from, to] of replacements) {
    if (source.split(from).length !== 2)
      throw Error("Unexpected homr-ts source in " + file);
    source = source.replace(from, to);
  }
  await writeFile(
    path,
    "// Modified by PianoPebble for worksheet coordinates.\n" + source,
  );
}
export async function prepareReader() {
  const lastRow = "out.set(data.subarray(s, s + w * 3), r * w * 3)\n  }\n  ";
  await extend("pre/autocrop.ts", [
    [
      lastRow + "return { data: out, width: w, height: h }",
      lastRow +
        "return Object.assign({ data: out, width: w, height: h }, {x,y})",
    ],
  ]);
  await extend("pre/preprocess.ts", [
    [
      "return { ...filtered, staff }",
      "return Object.assign({ ...filtered, staff }, { crop: { x: Reflect.get(cropped,'x') ?? 0, y: Reflect.get(cropped,'y') ?? 0, width: cropped.width, height: cropped.height } })",
    ],
  ]);
  await extend("pipeline.ts", [
    [
      "export interface ScanDiagnostics {",
      "import { positions } from './positions'\nexport interface ScanDiagnostics {\n  sheet: ReturnType<typeof positions>",
    ],
    [
      "const detected = detectStaffs(preds)",
      "const detected = detectStaffs(preds)\n    const sheet = positions(detected.multiStaffs, pageWidth, pageHeight, Reflect.get(preds,'crop'))",
    ],
    ["diagnostics: {\n        ms,", "diagnostics: {\n        sheet, ms,"],
  ]);
  // The mobile target supplies bundled assets as temporary blob URLs.
  // Verify the same model pins and avoid duplicating local models in CacheStorage.
  await extend("worker/models.ts", [
    [
      "const url = `${baseUrl}${file}`",
      'const url = typeof baseUrl === "string" ? baseUrl + file : Reflect.get(baseUrl, file)',
    ],
    [
      "const cache = await openCache(cacheName)",
      'const cache = typeof baseUrl === "string" ? await openCache(cacheName) : null',
    ],
  ]);
  await cp("reader/positions.ts", "dist/engine/src/positions.ts");
  for (const file of ["build.mjs", "package.json"])
    await cp("reader/" + file, "dist/engine/" + file);
}
