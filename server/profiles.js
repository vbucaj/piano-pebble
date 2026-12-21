import { parseExercise } from "../src/notation.js";
import { books, buildLesson } from "../src/lessons.js";
import { contextFor, fields, validAdvice } from "../src/tutor/context.js";

const idPattern = /^[0-9]{1,10}(?:-[0-9]{1,10}){3}$/;
const version = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/;
function check(ok) {
  if (!ok) throw Error("Invalid backup");
}
function text(s, max, empty = false) {
  check(
    typeof s === "string" &&
      (empty || s.trim().length > 0) &&
      s.length <= max &&
      !/\x00|data:image/i.test(s),
  );
  return s;
}
function collection(items, max, clean) {
  check(Array.isArray(items) && items.length <= max);
  const ids = new Set();
  return items.map((item) => {
    check(
      typeof item.id === "string" &&
        idPattern.test(item.id) &&
        !ids.has(item.id),
    );
    ids.add(item.id);
    return clean(item);
  });
}

// Rebuild the journal from allowed fields. Never persist arbitrary client
// objects, source photographs or unsaved sessions.
export function cleanProfile(input, id) {
  check(input.id === id && idPattern.test(id));
  const revision = input.revision ?? null;
  check(
    revision === null ||
      (typeof revision === "string" && version.test(revision)),
  );
  const lessons = collection(input.lessons, 100, (l) => {
    const { book, pos, bar, count, ended, speed, updated } = l;
    check(Number.isInteger(book) && book >= -1 && book < books.length);
    const notes = book === -1 ? text(l.text, 32000) : "";
    const song = book === -1 ? parseExercise(notes) : buildLesson(book);
    check(
      Number.isInteger(pos) &&
        song[pos]?.bar === bar &&
        Number.isInteger(bar) &&
        song.length === count &&
        typeof ended === "boolean" &&
        [".5", ".75", "1", "1.25"].includes(speed) &&
        Number.isSafeInteger(updated) &&
        updated >= 0,
    );
    const plans = collection(l.plans, 100, (p) => {
      check(
        Number.isInteger(p.pos) &&
          Number.isInteger(p.bar) &&
          song[p.pos]?.bar === p.bar &&
          typeof p.done === "boolean",
      );
      const a = p.advice;
      check(validAdvice(a, contextFor(song, p.pos)));
      const advice = Object.fromEntries(
        [...fields, "hand", "speed", "repeats"].map((k) => [k, a[k]]),
      );
      for (const k of fields) text(advice[k], 340);
      return { id: p.id, pos: p.pos, bar: p.bar, done: p.done, advice };
    });
    return {
      id: l.id,
      title: text(l.title, 60),
      book,
      text: notes,
      notice: text(l.notice ?? "", 1000, true),
      pos,
      bar,
      count,
      ended,
      speed,
      updated,
      plans,
    };
  });
  return { id, name: text(input.name, 24), revision, lessons };
}

export function profilesRoute(database, access) {
  return async function profiles(req, res, path) {
    const send = (status, body = {}) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(body));
    };
    const owner = access.authenticate(req.headers.authorization);
    if (!owner) return send(401);
    const family = owner.id;
    const id = path.slice("/api/v1/profiles".length);
    if (!id && req.method === "GET")
      return send(200, { profiles: await database.list(family) });
    if (!id.startsWith("/") || !idPattern.test(id.slice(1))) return send(404);
    const key = id.slice(1);
    if (req.method === "GET") {
      const profile = await database.get(family, key);
      return profile ? send(200, profile) : send(404);
    }
    if (req.method === "DELETE") {
      const match = req.headers["if-match"];
      if (
        !match ||
        !match.startsWith('"') ||
        !match.endsWith('"') ||
        !version.test(match.slice(1, -1))
      )
        return send(428);
      return send(
        (await database.remove(family, key, match.slice(1, -1))) ? 200 : 409,
      );
    }
    if (req.method !== "PUT") return send(405);
    if (req.headers["content-type"] !== "application/json") return send(415);
    let profile;
    try {
      const chunks = [];
      let bytes = 0;
      for await (const chunk of req) {
        bytes += chunk.length;
        if (bytes > 524288) return send(413);
        chunks.push(chunk);
      }
      profile = cleanProfile(JSON.parse(Buffer.concat(chunks).toString()), key);
    } catch {
      return send(400);
    }
    const { status, ...result } = await database.put(family, profile);
    send(status, result);
  };
}
