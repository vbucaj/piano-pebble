import { randomUUID } from "node:crypto";
import { generatePicture } from "./pictures.js";
import { providerFailure, TutorError } from "./openai.js";

// Image requests have their own, stricter cost limit.
export function createPictures({
  key,
  access,
  generate = generatePicture,
  model,
}) {
  let busy = false,
    requests = [];
  // Only moderated ideas from this tutor can be redeemed. Never accept prompt
  // text from the picture endpoint or hold the original conversation here.
  const ideas = new Map();
  function offer(caption, family) {
    const id = randomUUID();
    const expiry = setTimeout(() => ideas.delete(id), 30 * 60 * 1000);
    expiry.unref();
    ideas.set(id, { caption, family });
    return { id, title: "Picture it", caption };
  }

  async function handle(req, res) {
    const fail = (status, reason) => {
      res.writeHead(status, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify({ reason }));
    };
    if (req.method !== "POST") return fail(405, "method");
    const family = access?.authenticate(req.headers.authorization);
    if (access && !family) return fail(401, "invitation");
    if (
      !access &&
      (!key ||
        !/^127\.0\.0\.1(:\d+)?$|^localhost(:\d+)?$/.test(req.headers.host) ||
        req.headers.origin !== "http://" + req.headers.host)
    )
      return fail(403, "origin");
    if (req.headers["content-type"] !== "application/json")
      return fail(415, "type");
    let idea;
    try {
      const chunks = [];
      let bytes = 0;
      for await (const chunk of req) {
        bytes += chunk.length;
        if (bytes > 256) return fail(413, "size");
        chunks.push(chunk);
      }
      const data = JSON.parse(Buffer.concat(chunks).toString());
      if (
        typeof data.scene !== "string" ||
        data.adultConfirmed !== true ||
        Object.keys(data).length !== 2
      )
        return fail(400, "scene");
      idea = ideas.get(data.scene);
      if (!idea || idea.family !== family) return fail(400, "scene");
    } catch {
      return fail(400, "scene");
    }
    requests = requests.filter((time) => Date.now() - time < 3600000);
    if (busy) return fail(429, "busy");
    if (requests.length >= 6) return fail(429, "picture_limit");

    busy = true;
    const abort = new AbortController();
    res.on("close", () => abort.abort());
    const signal = AbortSignal.any([abort.signal, AbortSignal.timeout(150000)]);
    try {
      if (access && !(await access.reserve(family, Date.now())))
        return fail(429, "family_limit");
      requests.push(Date.now());
      const response = await generate(idea.caption, { key, signal, model });
      if (!response.ok) throw await providerFailure(response);
      const encoded = (await response.json()).data?.[0]?.b64_json;
      if (typeof encoded !== "string" || encoded.length > 16000000)
        throw Error("Invalid picture");
      const image = Buffer.from(encoded, "base64");
      if (
        image.length < 24 ||
        image.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a" ||
        image.readUInt32BE(16) > 4096 ||
        image.readUInt32BE(20) > 4096
      )
        throw Error("Invalid picture");
      res.writeHead(200, {
        "Content-Type": "image/png",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      });
      res.end(image);
    } catch (error) {
      if (res.destroyed) return;
      if (error instanceof TutorError) return fail(error.status, error.reason);
      fail(502, signal.aborted ? "timeout" : "unavailable");
    } finally {
      busy = false;
    }
  }
  return { offer, handle };
}
