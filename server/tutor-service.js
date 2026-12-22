// Run behind HTTPS. The mobile API does not serve static files or accept photo uploads.
import { createServer } from "node:http";
import { pathToFileURL } from "node:url";
import { pictureRoute } from "./picture-route.js";
import { tutorRoute } from "./tutor.js";
import { checkOrigin } from "./ios.js";
import { profilesRoute } from "./profiles.js";
import { defaultModel } from "./openai.js";
import { familyAccess } from "./access.js";

export function createTutorService({
  env = process.env,
  provider,
  generate,
  database,
} = {}) {
  const key = env.OPENAI_API_KEY?.trim();
  if (!key && !database) throw Error("Set OPENAI_API_KEY on the server.");
  const access = familyAccess(
    env.PIANO_TUTOR_CODES,
    Number(env.PIANO_TUTOR_DAILY_LIMIT ?? 20),
    database,
  );
  const profiles = database && profilesRoute(database, access);
  const questions = env.PIANO_TUTOR_QUESTIONS === "on";
  const pictures = questions && env.PIANO_TUTOR_PICTURES === "on";
  const picture =
    key &&
    pictures &&
    pictureRoute({
      key,
      access,
      generate,
      model: env.OPENAI_IMAGE_MODEL || undefined,
    });
  const tutor = tutorRoute({
    questions,
    pictures,
    key: key || "",
    model: env.OPENAI_MODEL || defaultModel,
    access,
    provider,
    allowIOS: true,
  });
  return createServer(
    { requestTimeout: 15000, headersTimeout: 10000 },
    async (req, res) => {
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("X-Content-Type-Options", "nosniff");
      try {
        if (req.url === "/healthz" && req.method === "GET") {
          await database?.healthy();
          return res
            .writeHead(200, { "Content-Type": "application/json" })
            .end('{"ok":true}');
        }
        if (
          req.headers.origin &&
          req.headers.origin !== "capacitor://localhost"
        )
          return res.writeHead(403).end();
        if (
          picture &&
          (req.url === "/api/tutor/picture" ||
            req.url === "/api/v1/tutor/picture")
        ) {
          if (checkOrigin(req, res, true)) await picture(req, res);
          return;
        }
        if (req.url === "/api/tutor" || req.url === "/api/v1/tutor")
          return await tutor(req, res);
        if (
          profiles &&
          (req.url === "/api/v1/profiles" ||
            req.url.startsWith("/api/v1/profiles/"))
        ) {
          if (checkOrigin(req, res, true)) await profiles(req, res, req.url);
          return;
        }
        res.writeHead(404).end();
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
  let database;
  try {
    if (process.env.DATABASE_URL) {
      const { openDatabase } = await import("./database.js");
      database = await openDatabase(process.env.DATABASE_URL);
    }
    const server = createTutorService({ database });
    server.listen(
      Number(process.env.PORT || 3010),
      process.env.HOST || "127.0.0.1",
      () => console.log("PianoPebble API is listening."),
    );
    const shutdown = () => server.close(() => database?.close());
    process.once("SIGTERM", shutdown);
    process.once("SIGINT", shutdown);
  } catch {
    console.error(
      "API startup failed. Check database connectivity, migrations, family codes and server secrets.",
    );
    await database?.close();
    process.exitCode = 1;
  }
}
