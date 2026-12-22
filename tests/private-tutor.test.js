import test from "node:test";
import assert from "node:assert/strict";
import { contextFor } from "../src/tutor/context.js";
import { parseExercise } from "../src/notation.js";
import { familyAccess } from "../server/access.js";
import { createTutorService } from "../server/tutor-service.js";

const first = "testing-invitation-001";
const second = "another-testing-family-002";
test("private service refuses missing secrets and invalid access controls", () => {
  for (const codes of [
    undefined,
    "",
    "123",
    first + ",",
    first + "," + first,
    "sk-proj-should-never-be-an-invite",
  ]) {
    assert.throws(
      () =>
        createTutorService({
          env: { OPENAI_API_KEY: "test", PIANO_TUTOR_CODES: codes },
        }),
      /PIANO_TUTOR_CODES/,
    );
  }
  assert.throws(
    () => createTutorService({ env: { PIANO_TUTOR_CODES: first } }),
    /OPENAI_API_KEY/,
  );
  for (const limit of [NaN, 0, 1.2, 1001])
    assert.throws(() => familyAccess(first, limit), /LIMIT/);
});
test("only listed families can use their own rolling daily allowance", () => {
  const access = familyAccess(first + "," + second, 2);
  for (const header of [
    undefined,
    first,
    "Bearer " + first + "x",
    "Bearer random",
    "Basic " + first,
  ])
    assert.equal(access.authenticate(header), undefined);
  const a = access.authenticate("Bearer " + first);
  const b = access.authenticate("Bearer " + second);
  assert.ok(access.reserve(a, 0));
  assert.ok(access.reserve(a, 500));
  assert.equal(
    access.reserve(access.authenticate("Bearer " + first), 900),
    false,
  );
  assert.ok(access.reserve(b, 1000));
  assert.equal(access.reserve(a, 86399999), false);
  assert.ok(access.reserve(a, 86400000));
  assert.equal(access.reserve(a, 86400001), false);
  assert.ok(access.reserve(a, 86400500));
});

test("database mode requires stable, unique family identifiers and supports code rotation", async () => {
  const database = {
    reserve: async (id, limit) => id === "family-1" && limit === 10,
  };
  for (const value of [
    first,
    "family:" + first + ",family:" + second,
    "BAD NAME:" + second,
  ]) {
    assert.throws(() => familyAccess(value, 10, database), /family-id/);
  }
  for (const code of [first, second]) {
    const access = familyAccess("family-1:" + code, 10, database);
    const family = access.authenticate("Bearer " + code);
    assert.equal(family.id, "family-1");
    assert.equal(await access.reserve(family), true);
    assert.equal(
      access.authenticate("Bearer " + (code === first ? second : first)),
      undefined,
    );
  }
});

test("mobile question and image gates respect origin, family and shared allowance", async (t) => {
  const code = "mobile-test-family-000111";
  const env = {
    OPENAI_API_KEY: "stub",
    PIANO_TUTOR_CODES: code + "," + second,
    PIANO_TUTOR_DAILY_LIMIT: "3",
    PIANO_TUTOR_QUESTIONS: "on",
    PIANO_TUTOR_PICTURES: "on",
  };
  let images = 0;
  const server = createTutorService({
    env,
    provider: async (_, { chat, pictures }) => {
      assert.ok(pictures);
      return {
        answer: "Try it slowly.",
        illustration: chat.question.includes("short")
          ? "A bouncing ball."
          : "A ribbon floats in one curve.",
      };
    },
    generate: async (caption) => {
      images++;
      assert.equal(caption, "A bouncing ball.");
      return Response.json({
        data: [
          {
            b64_json:
              "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIW2P4//8/AwAI/AL+O2gF1wAAAABJRU5ErkJggg==",
          },
        ],
      });
    },
  });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  t.after(() => server.close());
  const base = "http://127.0.0.1:" + server.address().port;
  const url = base + "/api/v1/tutor";
  const info = await (await fetch(url)).json();
  assert.deepEqual(info, {
    available: true,
    questions: true,
    pictures: true,
    requiresCode: true,
  });
  const headers = {
    Origin: "capacitor://localhost",
    "Content-Type": "application/json",
    Authorization: "Bearer " + code,
  };
  async function ask(question) {
    const r = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify({
        ...contextFor(parseExercise("C4 D4"), 0),
        question,
        adultConfirmed: true,
      }),
    });
    assert.equal(r.status, 200);
    return (await r.json()).scene;
  }
  const firstIdea = await ask("How do I play short notes?");
  const nextIdea = await ask("How do I play smoothly?");
  assert.notEqual(firstIdea.id, nextIdea.id);
  assert.equal(firstIdea.caption, "A bouncing ball.");
  assert.equal(nextIdea.caption, "A ribbon floats in one curve.");
  const scene = { scene: firstIdea.id, adultConfirmed: true };
  const send = (data, extra = {}) =>
    fetch(url + "/picture", {
      method: "POST",
      headers: { ...headers, ...extra },
      body: JSON.stringify(data),
    });
  assert.equal(
    (await fetch(url + "/picture", { method: "OPTIONS", headers })).status,
    204,
  );
  assert.equal((await send(scene, { Authorization: "" })).status, 401);
  assert.equal(
    (await send(scene, { Origin: "https://unknown.example" })).status,
    403,
  );
  assert.equal(
    (await send(scene, { Authorization: "Bearer " + second })).status,
    400,
  );
  for (const invalid of [
    { scene: "steadyBeat" },
    { adultConfirmed: false },
    { scene: "invalid" },
    { prompt: "private" },
    { scene: "constructor" },
  ])
    assert.equal((await send({ ...scene, ...invalid })).status, 400);
  assert.equal(images, 0);
  const result = await send(scene);
  assert.equal(result.status, 200);
  assert.equal(result.headers.get("content-type"), "image/png");
  assert.equal(result.headers.get("cache-control"), "no-store");
  assert.equal((await send(scene)).status, 429);
  assert.equal(images, 1);
});
test("default mobile backend has neither typed chat nor picture generation", async (t) => {
  const server = createTutorService({
    env: { OPENAI_API_KEY: "test", PIANO_TUTOR_CODES: first },
  });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  t.after(() => server.close());
  const base = "http://127.0.0.1:" + server.address().port;
  assert.deepEqual(await (await fetch(base + "/api/tutor")).json(), {
    available: true,
    requiresCode: true,
  });
  assert.equal(
    (await fetch(base + "/api/tutor/picture", { method: "POST" })).status,
    404,
  );
});
