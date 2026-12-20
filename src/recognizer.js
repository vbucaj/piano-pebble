import { readerAssets, nativeIOS } from "#platform";
import { transcribe } from "./musicxml.js";
let worker,
  ready = false,
  active;
export function cancelScan() {
  if (active) active(new DOMException("Cancelled", "AbortError"));
}
export function recognize(blob, progress) {
  cancelScan();
  return new Promise((resolve, reject) => {
    let timeout, assets;
    const controller = new AbortController();
    const fail = (error) => {
      if (active !== fail) return;
      clearTimeout(timeout);
      active = null;
      controller.abort();
      assets?.release?.();
      ready = false;
      worker?.terminate();
      worker = null;
      reject(error);
    };
    active = fail;
    function watch() {
      clearTimeout(timeout);
      timeout = setTimeout(
        () =>
          fail(
            Error(
              "The reader stopped responding. Try a smaller section or another scan method.",
            ),
          ),
        90000,
      );
    }
    watch();
    async function start() {
      if (!worker) assets = await readerAssets(controller.signal);
      if (active !== fail) {
        assets?.release?.();
        return;
      }
      const instance = (worker ??= new Worker(assets.url, {
        type: "module",
      }));
      const scan = () => {
        progress("Reading the music…", 0.35);
        instance.postMessage({ type: "scan", id: 1, blob, title: "" });
      };
      instance.onerror = () => fail(Error("Recognition engine unavailable."));
      instance.onmessage = ({ data: d }) => {
        if (instance !== worker || active !== fail) return;
        if (typeof d.type !== "string" || d.type === "alive") return;
        watch();
        if (d.type === "download") {
          const i = ["segnet", "encoder", "decoder"].indexOf(d.model);
          const fraction = (i + d.loaded / d.total) / 3;
          progress(
            "Loading the music reader… " + Math.round(fraction * 100) + "%",
            0.3 * fraction,
          );
        }
        if (d.type === "session") progress("Preparing the music reader…", 0.32);
        if (d.type === "ready") {
          assets?.release?.();
          ready = true;
          scan();
        }
        if (d.type === "progress")
          progress(
            d.staffs
              ? "Reading staff " + (d.staff + 1) + " of " + d.staffs + "…"
              : "Finding notes and rhythm…",
            0.35 + 0.65 * d.fraction,
          );
        if (d.type.endsWith("error"))
          return fail(
            Error(
              d.type === "scan-error"
                ? d.code === "no-noteheads" || d.code === "no-staffs"
                  ? "No clear music found. Crop to the student part and include the clefs."
                  : "This device couldn’t process the page. Try one line of music at a time."
                : nativeIOS
                  ? "The music reader couldn’t start. Try reopening PianoPebble."
                  : "The music reader couldn’t load. Check your connection or switch scan methods.",
            ),
          );
        if (d.type === "result") {
          clearTimeout(timeout);
          active = null;
          try {
            resolve(transcribe(d.musicxml, d.diagnostics?.sheet));
          } catch (e) {
            reject(e);
          }
        }
      };
      if (ready) scan();
      else
        instance.postMessage({
          type: "init",
          ...assets.init,
        });
    }
    start().catch(fail);
  });
}
