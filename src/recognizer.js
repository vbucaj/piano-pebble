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
    let timeout;
    const fail = (error) => {
      if (active !== fail) return;
      clearTimeout(timeout);
      active = null;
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
    try {
      const instance = (worker ??= new Worker("./engine/worksheet.worker.js", {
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
          modelBaseUrl: new URL("./models/", location.href).href,
          wasmPaths: new URL("./ort/", location.href).href,
          numThreads: Math.min(4, navigator.hardwareConcurrency || 1),
          forceWasm: navigator.maxTouchPoints > 0,
        });
    } catch (e) {
      fail(e);
    }
  });
}
