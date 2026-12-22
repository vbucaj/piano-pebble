import test from "node:test";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { EventEmitter } from "node:events";
import {
  contextFor,
  practiceEvents,
  validAdvice,
} from "../src/tutor/context.js";
import { localAdvice } from "../src/tutor/local.js";
import { parseExercise } from "../src/notation.js";
import { buildLesson, books } from "../src/lessons.js";
import { askOpenAI } from "../server/openai.js";
import { musicalData, tutorRoute } from "../server/tutor.js";

const ctx = contextFor(parseExercise("LC3+E4 ~LC3+F4 -:2 | G4"), 1);
const advice = localAdvice(ctx);
test("sample music and custom exercises have valid, bounded tutor data", () => {
  for (const id of books.keys()) {
    const song = buildLesson(id);
    song.forEach((e, i) => {
      const c = contextFor(song, i);
      assert.deepEqual(musicalData(c), c);
      assert.ok(validAdvice(localAdvice(c), c));
      assert.equal(c.steps[c.focus].beat, e.beat);
    });
  }
  const song = parseExercise("C4 ".repeat(50) + "| D4");
  const excerpt = contextFor(song, 31);
  assert.ok(excerpt.partial);
  assert.equal(excerpt.steps.length, 24);
  assert.equal(excerpt.steps[excerpt.focus].beat, 32);
  assert.match(advice.step, /Keep your left/);
  assert.match(localAdvice(contextFor(parseExercise("C4 -"), 1)).step, /rest/);
});
test("isolating a hand preserves rests and timing and leaves the source intact", () => {
  const song = parseExercise("C4 | LC3 ~LC3+F4 E4 - | G4");
  const before = structuredClone(song);
  const clip = practiceEvents(song, 2, { hand: "left" });
  assert.deepEqual(
    clip.map((e) => e.keys.length),
    [1, 1, 0, 0],
  );
  assert.equal(clip[1].keys[0].held, true);
  assert.deepEqual(
    clip.map((e) => e.b),
    [1, 1, 1, 1],
  );
  assert.deepEqual(song, before);
  assert.equal(
    practiceEvents(parseExercise("C4 | ~C4"), 1, { hand: "all" })[0].keys[0]
      .held,
    false,
  );
});
test("free text and photos are excluded even when sent to the server", () => {
  const dirty = structuredClone(ctx);
  dirty.name =
    dirty.photo =
    dirty.summary.text =
    dirty.steps[0].notes[0].description =
      "private";
  assert.deepEqual(musicalData(dirty), ctx);
  dirty.steps[0].notes[0].hand = "untrusted";
  assert.throws(() => musicalData(dirty));
  assert.throws(() => musicalData({ ...ctx, focus: 5 }));
  assert.throws(() =>
    musicalData({ ...ctx, steps: Array(25).fill(ctx.steps[0]) }),
  );
});
const response = (value) => ({
  status: "completed",
  output: [
    {
      type: "message",
      content: [{ type: "output_text", text: JSON.stringify(value) }],
    },
  ],
});
test("requests strict, non-stored Responses and moderates the result before display", async () => {
  const calls = [];
  const result = await askOpenAI(ctx, {
    key: "fake",
    model: "test",
    request: async (url, options) => {
      calls.push({ url, body: JSON.parse(options.body) });
      assert.equal(options.headers.Authorization, "Bearer fake");
      return Response.json(
        calls.length === 1
          ? response(advice)
          : { results: [{ flagged: false }] },
      );
    },
  });
  assert.deepEqual(result, advice);
  assert.equal(calls[0].url, "https://api.openai.com/v1/responses");
  assert.equal(calls[0].body.store, false);
  assert.equal(calls[0].body.text.format.strict, true);
  assert.equal(JSON.parse(calls[0].body.input).steps[1].notes[0].name, "C3");
  assert.equal(calls[1].url, "https://api.openai.com/v1/moderations");
});
test("unsafe, refused, incomplete or invalid tips never reach the player", async () => {
  for (const value of [
    { status: "incomplete" },
    {
      status: "completed",
      output: [{ type: "message", content: [{ type: "refusal" }] }],
    },
    response({ ...advice, speed: 10 }),
    response({ ...advice, hand: "unknown" }),
    response({ ...advice, parent: "<b>Injected</b>" }),
    response(advice),
  ]) {
    await assert.rejects(
      askOpenAI(ctx, {
        request: async (url) =>
          Response.json(
            url.endsWith("moderations")
              ? { results: [{ flagged: true }] }
              : value,
          ),
      }),
    );
  }
  assert.equal(
    validAdvice({ ...advice, hand: "left" }, contextFor(buildLesson(5), 0)),
    false,
  );
});
async function send(route, data, headers = {}) {
  const req = Readable.from([Buffer.from(JSON.stringify(data ?? {}))]);
  req.method = data ? "POST" : "GET";
  req.headers = { "content-type": "application/json", ...headers };
  const res = new EventEmitter();
  res.writeHead = (status) => (res.status = status);
  res.end = (text) => (res.data = JSON.parse(text));
  await route(req, res);
  return res;
}
test("route handles missing keys, rejects bad requests and limits calls", async () => {
  const offline = tutorRoute({ key: "" });
  assert.deepEqual((await send(offline)).data, { available: false });
  assert.equal((await send(offline, ctx)).status, 503);
  let calls = 0;
  const route = tutorRoute({
    key: "fake",
    provider: async (c) => {
      calls++;
      assert.deepEqual(c, ctx);
      return advice;
    },
  });
  assert.equal(
    (await send(route, ctx, { "sec-fetch-site": "cross-site" })).status,
    403,
  );
  assert.equal((await send(route, {})).status, 400);
  assert.equal((await send(route, { large: "a".repeat(25000) })).status, 413);
  for (let i = 0; i < 12; i++)
    assert.deepEqual((await send(route, ctx)).data, advice);
  assert.equal((await send(route, ctx)).status, 429);
  assert.equal(calls, 12);
});

test("questions require explicit capability, confirmation and bounded text", async () => {
  const data = {
    ...ctx,
    question: "How do I count this?",
    adultConfirmed: true,
  };
  let calls = 0;
  const provider = async (music, { chat }) => {
    calls++;
    assert.deepEqual(music, ctx);
    assert.deepEqual(chat, {
      question: data.question,
      previous: { question: "Why?", answer: "Count two." },
    });
    return { answer: "Tap twice." };
  };
  const route = tutorRoute({ key: "test", provider, questions: true });
  assert.equal(
    (await send(tutorRoute({ key: "test", provider }), data)).status,
    403,
  );
  assert.equal((await send(route)).data.questions, true);
  for (const dirty of [
    { question: "" },
    { question: "a".repeat(241) },
    { question: "My name is David" },
    { question: "me@example.com" },
    { question: "sk-fake" },
    { previous: { question: "Why?", answer: "https://bad.com" } },
    { adultConfirmed: false },
  ]) {
    assert.equal((await send(route, { ...data, ...dirty })).status, 400);
  }
  assert.equal(calls, 0);
  const result = await send(route, {
    ...data,
    name: "private",
    previous: { question: "Why?", answer: "Count two.", photo: "private" },
  });
  assert.equal(calls, 1);
  assert.deepEqual(result.data, { answer: "Tap twice." });
});
test("screen question and reply, rejecting unsafe inputs before generation", async () => {
  const chat = { question: "Why use my thumb?" };
  for (const flag of [0, 2, -1]) {
    const paths = [];
    const request = async (url, options) => {
      const body = JSON.parse(options.body);
      const path = url.split("/").pop();
      paths.push(path);
      if (path === "moderations")
        return Response.json({
          results: [{ flagged: flag === paths.length - 1 }],
        });
      assert.equal(body.store, false);
      assert.equal(JSON.parse(body.input).question, chat.question);
      return Response.json(response({ answer: "Try C with your thumb." }));
    };
    const reply = askOpenAI(ctx, { chat, request });
    if (flag === -1) {
      const result = await reply;
      assert.equal(result.answer, "Try C with your thumb.");
      assert.equal(result.illustration, undefined);
    } else await assert.rejects(reply, { reason: "safety" });
    assert.deepEqual(
      paths,
      flag === 0
        ? ["moderations"]
        : ["moderations", "responses", "moderations"],
    );
  }
});
test("map provider failures to safe categories without forwarding error messages", async () => {
  for (const [status, code, reason] of [
    [429, "credit_balance_exhausted", "quota"],
    [429, "rate_limit_exceeded", "busy"],
    [401, "invalid_api_key", "credentials"],
    [403, "denied", "access"],
    [500, "unknown", "unavailable"],
  ]) {
    const route = tutorRoute({
      key: "stub",
      provider: (context, options) =>
        askOpenAI(context, {
          ...options,
          request: async () =>
            Response.json(
              { error: { code, message: "sensitive" } },
              { status },
            ),
        }),
    });
    const result = await send(route, ctx);
    assert.deepEqual(result.data, { reason });
  }
});

test("only a screened illustration specific to this reply is offered", async () => {
  const answer = "Count aloud while the music pauses.";
  const scene = "A quiet train waits while the station clock keeps ticking.";
  for (const [illustration, flagged, expected] of [
    [scene, false, scene],
    [scene, true, undefined],
    [scene, undefined, undefined],
    ["My name is Alex", false, undefined],
    ["", false, undefined],
    ["x".repeat(321), false, undefined],
  ]) {
    const request = async (url, { body }) => {
      const data = JSON.parse(body);
      if (url.endsWith("/moderations")) {
        if (Array.isArray(data.input)) {
          assert.deepEqual(data.input, [answer, scene]);
          return Response.json({ results: [{ flagged: false }, { flagged }] });
        }
        return Response.json({ results: [{ flagged: false }] });
      }
      assert.deepEqual(data.text.format.schema.properties.illustration, {
        type: "string",
      });
      assert.doesNotMatch(
        data.instructions,
        /steadyBeat|stepping stones|songbird/i,
      );
      return Response.json(response({ answer, illustration }));
    };
    const result = await askOpenAI(ctx, {
      pictures: true,
      chat: { question: "How long is this rest?" },
      request,
    });
    assert.equal(result.answer, answer);
    assert.equal(result.illustration, expected);
  }
});

test("image requests illustrate the selected explanation without a fixed subject", async () => {
  const { generatePicture } = await import("../server/pictures.js");
  const calls = [];
  const request = async (url, options) =>
    calls.push({ url, body: JSON.parse(options.body) });
  const ideas = [
    "One kite traces a continuous curve.",
    "Raindrops bounce off a drum in short bursts.",
  ];
  for (const idea of ideas)
    await generatePicture(idea, { key: "test", request });
  assert.equal(calls.length, 2);
  for (const [i, call] of calls.entries()) {
    assert.equal(call.body.n, 1);
    assert.ok(call.body.prompt.includes(ideas[i]));
    assert.ok(!call.body.prompt.includes(ideas[1 - i]));
    assert.doesNotMatch(
      call.body.prompt,
      /stepping stones|songbird|headphones/i,
    );
  }
  assert.equal(calls[0].url, "https://api.openai.com/v1/images/generations");
});
