import {
  Camera,
  CameraResultType,
  CameraSource,
  CameraDirection,
} from "@capacitor/camera";

export const nativeIOS = true;
// Replaced at build time. A local-only build never contacts a remote API.
export function apiUrl(path) {
  if (path === "/api/tutor" && __PIANO_BACKEND__)
    return __PIANO_BACKEND__ + "/api/v1/tutor";
  const origin =
    path === "/api/tutor" && __PIANO_TUTOR_ORIGIN__
      ? __PIANO_TUTOR_ORIGIN__
      : __PIANO_API_ORIGIN__;
  return origin ? origin + path : null;
}

export const profilesUrl = __PIANO_BACKEND__
  ? __PIANO_BACKEND__ + "/api/v1/profiles"
  : null;

export async function pickPhoto(camera) {
  try {
    // Camera 8's getPhoto can deliver an in-memory JPEG. URI results would
    // leave a temporary worksheet in the app's filesystem in guest mode.
    const photo = await Camera.getPhoto({
      source: camera ? CameraSource.Camera : CameraSource.Photos,
      direction: CameraDirection.Rear,
      resultType: CameraResultType.Base64,
      correctOrientation: true,
      width: 2048,
      height: 2048,
      quality: 94,
      saveToGallery: false,
      allowEditing: false,
    });
    if (!photo.base64String) throw Error("Missing photo");
    const data = atob(photo.base64String);
    const bytes = new Uint8Array(data.length);
    for (let i = 0; i < data.length; i++) bytes[i] = data.charCodeAt(i);
    return new Blob([bytes], { type: "image/jpeg" });
  } catch (error) {
    if (/cancel/i.test(error.message)) return null;
    throw Error(
      camera
        ? "Couldn’t open the camera. Check camera access in Settings or choose a photo instead."
        : "Couldn’t open that picture. Choose a different photo or try the camera.",
    );
  }
}

// WKWebView handles capacitor:// assets on the main page. Give the worker
// local blob URLs so it does not need a custom scheme handler of its own.
export async function readerAssets(signal) {
  const urls = [];
  const release = () =>
    urls.splice(0).forEach((url) => URL.revokeObjectURL(url));
  async function asset(path, type) {
    const response = await fetch(path, { signal });
    if (!response.ok) throw Error("Missing reader asset");
    const blob = await response.blob();
    signal.throwIfAborted();
    const url = URL.createObjectURL(
      type ? blob.slice(0, blob.size, type) : blob,
    );
    urls.push(url);
    return url;
  }
  try {
    const url = await asset("./engine/worksheet.worker.js", "text/javascript");
    const modelBaseUrl = {};
    for (const file of ["segnet.onnx", "encoder.onnx", "decoder_loop.onnx"])
      modelBaseUrl[file] = await asset("./models/" + file);
    const wasm = await asset(
      "./ort/ort-wasm-simd-threaded.jsep.wasm",
      "application/wasm",
    );
    return {
      url,
      init: {
        modelBaseUrl,
        wasmPaths: { wasm },
        numThreads: 1,
        forceWasm: true,
      },
      release,
    };
  } catch (error) {
    release();
    if (signal.aborted) throw error;
    throw Error(
      "The bundled music reader couldn’t load. Reopen PianoPebble and try again.",
    );
  }
}
