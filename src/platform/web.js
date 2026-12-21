export const profilesUrl = null;
export const nativeIOS = false;
export const pickPhoto = null;
export const apiUrl = (path) => (location.protocol === "file:" ? null : path);

export function readerAssets() {
  return {
    url: "./engine/worksheet.worker.js",
    init: {
      modelBaseUrl: new URL("./models/", location.href).href,
      wasmPaths: new URL("./ort/", location.href).href,
      numThreads: Math.min(4, navigator.hardwareConcurrency || 1),
      forceWasm: navigator.maxTouchPoints > 0,
    },
  };
}
