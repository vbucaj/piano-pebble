import { apiUrl } from "#platform";
import { transcribe } from "./musicxml.js";
export async function serverScan(canvas, signal, progress, code) {
  const { width, height } = canvas;
  const { data } = canvas.getContext("2d").getImageData(0, 0, width, height);
  const gray = new Uint8Array(width * height);
  for (let i = 0; i < gray.length; i++)
    gray[i] =
      (77 * data[4 * i] + 150 * data[4 * i + 1] + 29 * data[4 * i + 2] + 128) >>
      8;
  const headers = {
    "Content-Type": "application/octet-stream",
    "X-Page-Width": String(width),
    "X-Page-Height": String(height),
  };
  if (code) headers.Authorization = "Bearer " + code;
  let body = gray;
  if (typeof CompressionStream !== "undefined") {
    const stream = new Blob([gray])
      .stream()
      .pipeThrough(new CompressionStream("gzip"));
    body = await new Response(stream).blob();
    headers["X-Page-Encoding"] = "gzip";
  }
  if (signal.aborted) throw signal.reason;
  progress("Reading the photo on the PianoPebble server…");
  let response;
  try {
    const endpoint = apiUrl("/api/scan");
    if (!endpoint) throw Error("Server scans disabled");
    response = await fetch(endpoint, {
      method: "POST",
      headers,
      body,
      signal,
      redirect: "error",
    });
  } catch {
    throw Error(
      "The scan was interrupted. Check your connection and try again.",
    );
  }
  if (response.status === 401 || response.status === 402)
    throw Error(
      "No server scans available. Check your family plan or scan on this device for free.",
    );
  if (response.status === 422)
    throw Error(
      "No clear music found. Crop to one line of music and include the clefs.",
    );
  if (response.status === 429)
    throw Error("The server is reading another page. Try again in a moment.");
  if (!response.ok)
    throw Error(
      "The server couldn’t finish the scan. Try a smaller section or scan on this device.",
    );
  const { xml } = await response.json();
  return transcribe(xml);
}
