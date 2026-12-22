import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { resolve, sep, extname } from "node:path";
import { scanAvailable, scanRoute } from "./server/scan.js";
import { pictureRoute } from "./server/picture-route.js";
import { tutorRoute } from "./server/tutor.js";
if (process.loadEnvFile) {
  try {
    process.loadEnvFile(".env");
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
  }
}
// Free-form questions are for the adult-operated local preview only.
const questions =
  (process.env.HOST || "127.0.0.1") === "127.0.0.1" &&
  process.env.PIANO_TUTOR_QUESTIONS !== "off";
const pictures = questions && process.env.PIANO_TUTOR_PICTURES !== "off";
const picture =
  pictures &&
  process.env.OPENAI_API_KEY &&
  pictureRoute({ key: process.env.OPENAI_API_KEY });
const tutor = tutorRoute({ questions, pictures });
let plans;
if (process.env.PIANO_BILLING && process.env.PIANO_BILLING !== "off") {
  const { settings, billing } = await import("./server/billing.js");
  settings(process.env);
  const { openDatabase } = await import("./server/database.js");
  const { createStripe, validate } = await import("./server/stripe.js");
  const database = await openDatabase(process.env.DATABASE_URL);
  plans = billing(
    process.env,
    database,
    createStripe(process.env.STRIPE_SECRET_KEY),
  );
  plans.validate = validate;
}
const scan = scanRoute(undefined, undefined, plans);
const root = resolve("dist");
const types = {
  ".html": "text/html; charset=utf-8",
  ".mjs": "text/javascript",
  ".js": "text/javascript",
  ".wasm": "application/wasm",
  ".md": "text/plain; charset=utf-8",
  ".onnx": "application/octet-stream",
};
createServer(async (req, res) => {
  try {
    const path = new URL(req.url, "http://localhost").pathname;
    if (
      plans &&
      path.startsWith("/api/v1/billing/checkout/") &&
      !scanAvailable()
    )
      return res.writeHead(503).end();
    if (plans && path.startsWith("/api/v1/billing/"))
      return await plans.route(req, res, path);
    if (path === "/api/scan") return await scan(req, res);
    if (path === "/api/tutor/picture" && picture)
      return await picture(req, res);
    if (path === "/api/tutor") return await tutor(req, res);
    const file = resolve(root, "." + (path === "/" ? "/index.html" : path));
    if (!file.startsWith(root + sep) || !["GET", "HEAD"].includes(req.method))
      throw Error();
    const info = await stat(file);
    if (!info.isFile()) throw Error();
    if (extname(file) === ".html") res.setHeader("Cache-Control", "no-store");
    res.writeHead(200, {
      "Content-Type": types[extname(file)] || "text/plain",
      "Content-Length": info.size,
      "Cross-Origin-Opener-Policy": "same-origin",
      "Cross-Origin-Embedder-Policy": "require-corp",
      "X-Content-Type-Options": "nosniff",
    });
    if (req.method === "HEAD") return res.end();
    const stream = createReadStream(file);
    res.on("close", () => stream.destroy());
    stream.on("error", () => res.destroy());
    stream.pipe(res);
  } catch {
    res.writeHead(404);
    res.end();
  }
}).listen(Number(process.env.PORT || 3000), process.env.HOST || "127.0.0.1");
