// Run behind HTTPS. This service has no static files, photo upload route,
// recognition models or dependency on the mobile build toolchain.
import { createServer } from "node:http";
import { pathToFileURL } from "node:url";
import { tutorRoute } from "./tutor.js";
import { familyAccess } from "./access.js";

export function createTutorService({ env = process.env, provider } = {}) {
  const key = env.OPENAI_API_KEY?.trim();
  if (!key) throw Error("Set OPENAI_API_KEY on the server.");
  const access = familyAccess(
    env.PIANO_TUTOR_CODES,
    Number(env.PIANO_TUTOR_DAILY_LIMIT ?? 20),
  );
  const tutor = tutorRoute({
    key,
    model: env.OPENAI_MODEL || "gpt-5.4",
    access,
    provider,
    allowIOS: true,
  });
  return createServer(
    { requestTimeout: 15000, headersTimeout: 10000 },
    async (req, res) => {
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("X-Content-Type-Options", "nosniff");
      if (req.url === "/healthz" && req.method === "GET")
        return res
          .writeHead(200, { "Content-Type": "application/json" })
          .end('{"ok":true}');
      if (req.url !== "/api/tutor") return res.writeHead(404).end();
      if (req.headers.origin && req.headers.origin !== "capacitor://localhost")
        return res.writeHead(403).end();
      try {
        await tutor(req, res);
      } catch {
        if (!res.headersSent) res.writeHead(500);
        res.end();
      }
    },
  );
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const server = createTutorService();
  server.listen(
    Number(process.env.PORT || 3010),
    process.env.HOST || "127.0.0.1",
    () => console.log("PianoPebble tutor is listening."),
  );
  process.once("SIGTERM", () => server.close());
}
