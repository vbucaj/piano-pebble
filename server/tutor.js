import { checkOrigin } from "./ios.js";
import { safePianoText } from "../src/tutor/context.js";
import { TutorError, askOpenAI, defaultModel } from "./openai.js";

const within = (n, min, max) => Number.isFinite(n) && n >= min && n <= max;
const integer = (n, min, max) => Number.isInteger(n) && within(n, min, max);
function check(condition) {
  if (!condition) throw Error("Invalid musical data");
}
// Rebuild the payload so unexpected fields, page text and images cannot pass through.
export function musicalData({ summary: s, bar, focus, partial, steps }) {
  check(Array.isArray(steps) && within(steps.length, 1, 24));
  check(
    integer(bar, 1, 10000) &&
      integer(focus, 0, steps.length - 1) &&
      typeof partial === "boolean",
  );
  check(
    integer(s.measures, bar, 10000) &&
      Array.isArray(s.pitches) &&
      within(s.pitches.length, 1, 88) &&
      s.pitches.every((m) => integer(m, 21, 108)),
  );
  const summary = { measures: s.measures, pitches: s.pitches };
  for (const k of [
    "left",
    "right",
    "together",
    "rests",
    "sustained",
    "changes",
  ]) {
    check(typeof s[k] === "boolean");
    summary[k] = s[k];
  }
  return {
    summary,
    bar,
    focus,
    partial,
    steps: steps.map(({ beat, beats, notes }) => {
      check(
        within(beat, 1, 10000) &&
          within(beats, 0.03, 32) &&
          Array.isArray(notes) &&
          notes.length <= 10,
      );
      return {
        beat,
        beats,
        notes: notes.map(({ midi, finger, hand, held }) => {
          check(
            integer(midi, 21, 108) &&
              integer(finger, 1, 5) &&
              ["left", "right"].includes(hand) &&
              typeof held === "boolean",
          );
          return { midi, finger, hand, held };
        }),
      };
    }),
  };
}

export function tutorRoute({
  key = process.env.OPENAI_API_KEY,
  model = process.env.OPENAI_MODEL || defaultModel,
  provider = askOpenAI,
  access,
  questions = false,
  pictures,
  allowIOS,
} = {}) {
  const canAsk = Boolean(key && questions && (!allowIOS || access));
  // Bound spending per server even behind a reverse proxy, without retaining IPs.
  let pending = 0,
    requests = [];
  return async (req, res) => {
    if (!checkOrigin(req, res, allowIOS)) return;
    function reply(code, data = {}) {
      res.writeHead(code, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      });
      res.end(JSON.stringify(data));
    }
    if (req.method === "GET")
      return reply(200, {
        available: !!key,
        ...(canAsk ? { questions: true } : {}),
        ...(canAsk && pictures ? { pictures: true } : {}),
        ...(access ? { requiresCode: true } : {}),
      });
    if (req.method !== "POST") return reply(405);
    if (!key) return reply(503);
    const family = access?.authenticate(req.headers.authorization);
    if (access && !family) return reply(401);
    if (req.headers["content-type"] !== "application/json") return reply(415);
    let context, chat;
    try {
      let bytes = 0;
      const chunks = [];
      for await (const chunk of req) {
        bytes += chunk.length;
        if (bytes > 24576) return reply(413);
        chunks.push(chunk);
      }
      const data = JSON.parse(Buffer.concat(chunks).toString());
      context = musicalData(data);
      if (Object.hasOwn(data, "question")) {
        if (!canAsk) return reply(403);
        const { question, previous } = data;
        if (
          data.adultConfirmed !== true ||
          !safePianoText(question) ||
          (previous !== undefined &&
            (!safePianoText(previous?.question) ||
              !safePianoText(previous?.answer, 600)))
        )
          return reply(400, { reason: "privacy" });
        chat = {
          question: question.trim(),
          ...(previous
            ? {
                previous: {
                  question: previous.question,
                  answer: previous.answer,
                },
              }
            : {}),
        };
      }
    } catch {
      return reply(400);
    }
    const now = Date.now();
    requests = requests.filter((t) => t > now - 60000);
    if (pending >= 3 || requests.length >= 12) return reply(429);

    requests.push(now);
    pending++;
    const controller = new AbortController();
    res.on("close", () => controller.abort());
    const signal = AbortSignal.any([
      controller.signal,
      AbortSignal.timeout(20000),
    ]);
    try {
      if (access && !(await access.reserve(family, now)))
        return reply(429, { reason: "family_limit" });
      const advice = await provider(context, {
        key,
        model,
        signal,
        chat,
        pictures: Boolean(chat && pictures),
      });
      if (!chat) return reply(200, advice);
      const result = { answer: advice.answer };
      if (pictures && advice.illustration)
        result.scene = pictures.offer(advice.illustration, family);
      reply(200, result);
    } catch (error) {
      if (res.destroyed) return;
      if (error instanceof TutorError)
        return reply(error.status, { reason: error.reason });
      reply(502, { reason: signal.aborted ? "timeout" : "unavailable" });
    } finally {
      pending--;
    }
  };
}
