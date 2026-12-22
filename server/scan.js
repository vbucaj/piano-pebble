import { checkOrigin } from "./ios.js";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { gunzip } from "node:zlib";
import { promisify } from "node:util";
const decompress = promisify(gunzip);
const assets = [
  "engine/reader.mjs",
  "models/segnet.onnx",
  "models/encoder.onnx",
  "models/decoder_loop.onnx",
];
export function scanAvailable() {
  return (
    process.env.PIANO_SERVER_SCAN !== "off" &&
    assets.every((f) => existsSync("dist/" + f))
  );
}

function readPage(pixels, width, height, signal) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      ["server/read-page.js", String(width), String(height)],
      {
        env: { PATH: process.env.PATH },
        stdio: ["pipe", "pipe", "ignore"],
        signal,
        killSignal: "SIGKILL",
      },
    );
    let result = "";
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk) => {
      result += chunk;
      if (result.length > 2_000_000) child.kill("SIGKILL");
    });
    child.on("error", reject);
    child.stdin.on("error", () => {
      /* An early exit is handled by close. */
    });
    child.stdin.end(pixels);
    child.on("close", (code) => {
      if (code === 2) return resolve(null);
      if (code !== 0) return reject(Error("Reader unavailable"));
      try {
        const scan = JSON.parse(result);
        if (!scan.xml?.includes("<score-partwise")) throw Error("Invalid scan");
        resolve(scan);
      } catch (e) {
        reject(e);
      }
    });
  });
}

// The client sends a bounded grayscale raster, with no original file or EXIF.
// No uploads are written to disk, logged, or sent to other services.
export function scanRoute(reader = readPage, enabled = scanAvailable, billing) {
  let running = false;
  return async (req, res) => {
    if (!checkOrigin(req, res)) return;
    function send(status, body = {}) {
      if (res.destroyed) return;
      res.writeHead(status, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      });
      res.end(JSON.stringify(body));
    }
    if (req.method === "GET")
      return send(200, {
        available: enabled(),
        ...(billing ? { billing: true } : {}),
      });
    if (req.method !== "POST") return send(405);
    if (!enabled()) return send(503);
    if (req.headers["content-type"] !== "application/octet-stream")
      return send(415);
    const width = Number(req.headers["x-page-width"]),
      height = Number(req.headers["x-page-height"]);
    if (
      !Number.isInteger(width) ||
      !Number.isInteger(height) ||
      width < 140 ||
      height < 48 ||
      width > 2400 ||
      height > 2400 ||
      height > width * 2.5
    )
      return send(400);
    const size = width * height;
    if (Number(req.headers["content-length"]) > size + 8192) return send(413);
    if (running) return send(429);
    const chunks = [];
    let total = 0;
    try {
      for await (const chunk of req) {
        total += chunk.length;
        if (total > size + 8192) return send(413);
        chunks.push(chunk);
      }
    } catch {
      return send(400);
    }
    if (running) return send(429);
    running = true;
    const controller = new AbortController();
    let slot;
    const timer = setTimeout(() => controller.abort(), 90000);
    res.once("close", () => controller.abort());
    try {
      let pixels = Buffer.concat(chunks);
      if (req.headers["x-page-encoding"] === "gzip") {
        try {
          pixels = await decompress(pixels, { maxOutputLength: size });
        } catch {
          return send(400);
        }
      }
      if (pixels.length !== size) return send(400);
      if (billing) {
        slot = await billing.reserve(req);
        if (slot.status) return send(slot.status);
        if (controller.signal.aborted) return send(504);
      }
      const scan = await reader(pixels, width, height, controller.signal);
      if (!scan) return send(422);
      const result = typeof scan === "string" ? { xml: scan } : scan;
      if (slot) {
        try {
          billing.validate(result.xml);
        } catch {
          return send(422);
        }
        if (controller.signal.aborted) return send(504);
        if (!(await slot.finish(true))) return send(503);
        slot = null;
      }
      send(200, result);
    } catch {
      send(controller.signal.aborted ? 504 : 503);
    } finally {
      clearTimeout(timer);
      // A database outage leaves a short-lived reservation, never a debit.
      if (slot?.finish) await slot.finish(false).catch(() => {});
      running = false;
    }
  };
}
