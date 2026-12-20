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
      clearTimeout(timeout);
      active = null;
      ready = false;
      worker?.terminate();
      worker = null;
      reject(error);
    };
    active = fail;
    timeout = setTimeout(
      () => fail(Error("Scan timed out. Try a smaller crop.")),
      180000,
    );
    try {
      const instance = (worker ??= new Worker("./engine/homr-ts.worker.js", {
        type: "module",
      }));
      const scan = () => {
        progress("Reading the music…", 0.35);
        instance.postMessage({ type: "scan", id: 1, blob, title: "" });
      };
      instance.onerror = () => fail(Error("Recognition engine unavailable."));
      instance.onmessage = ({ data: d }) => {
        if (instance !== worker || active !== fail) return;
        if (d.type === "download") {
          const i = ["segnet", "encoder", "decoder"].indexOf(d.model);
          progress("Loading the music reader…", 0.1 * (i + d.loaded / d.total));
        }
        if (d.type === "session") progress("Preparing the music reader…", 0.32);
        if (d.type === "ready") {
          ready = true;
          scan();
        }
        if (d.type === "progress")
          progress(
            d.staffs
              ? "Reading staff " + d.staff + " of " + d.staffs + "…"
              : "Finding notes and rhythm…",
            0.35 + 0.65 * d.fraction,
          );
        if (d.type.endsWith("error"))
          return fail(
            Error(
              d.type === "scan-error"
                ? "Could not read the music."
                : "Could not load the reader.",
            ),
          );
        if (d.type === "result") {
          clearTimeout(timeout);
          active = null;
          try {
            resolve(transcribe(d.musicxml));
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
          forceWasm: false,
        });
    } catch (e) {
      fail(e);
    }
  });
}
