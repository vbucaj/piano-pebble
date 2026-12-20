// PianoPebble adaptation of homr-ts 0.2.1, AGPL-3.0 with the homr app permission.
// Run from the unpacked source directory after npm install.
import { build } from "esbuild";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL(".", import.meta.url));
for (const [entry, outfile, platform] of [
  ["src/index.ts", "reader.mjs", "node"],
  ["src/worker/homrWorker.ts", "worksheet.worker.js", "browser"],
]) {
  await build({
    absWorkingDir: root,
    entryPoints: [entry],
    outfile,
    platform,
    format: "esm",
    bundle: true,
    banner: {
      js: "// PianoPebble adaptation of homr-ts 0.2.1, AGPL-3.0 with homr app permission. See NOTICE.md and source.tar.gz.",
    },
  });
}
