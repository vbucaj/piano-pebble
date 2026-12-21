// Use only the isolated Compose fixture with synthetic invitations.
import assert from "node:assert/strict";
import { randomInt } from "node:crypto";
import { parseExercise } from "../src/notation.js";
import { contextFor } from "../src/tutor/context.js";
import { localAdvice } from "../src/tutor/local.js";
export const base =
  "http://127.0.0.1:" + Number(process.env.PIANO_PORT || 33107);
export const code = "testing-invitation-001";
const other = "another-testing-family-002";
const id = "92-61-1-" + randomInt(1e9);
const origin = "capacitor://localhost";
const path = "/api/v1/profiles";
async function call(method, token, body, version, endpoint = path + "/" + id) {
  const r = await fetch(base + endpoint, {
    method,
    headers: {
      origin,
      "Content-Type": "application/json",
      ...(token ? { authorization: "Bearer " + token } : {}),
      ...(version ? { "If-Match": '"' + version + '"' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  assert.equal(r.headers.get("access-control-allow-origin"), origin);
  return r;
}
export async function testAPI() {
  const music = "LC3+E4 ~LC3+F4 -:2 | G4";
  const advice = localAdvice(contextFor(parseExercise(music), 1));
  const profile = {
    id,
    name: "Piano test",
    lessons: [
      {
        id: "1-2-3-4",
        title: "Drill",
        book: -1,
        text: music,
        notice: "",
        updated: 10,
        pos: 1,
        bar: 1,
        count: 4,
        speed: ".75",
        ended: false,
        plans: [{ id: "21-7-4-9", done: true, bar: 1, pos: 1, advice }],
      },
    ],
  };
  assert.equal((await call("GET")).status, 401);
  assert.equal((await call("GET", "unknown")).status, 401);
  assert.equal((await call("GET", code)).status, 404);
  const preflight = await call("OPTIONS");
  assert.match(preflight.headers.get("access-control-allow-methods"), /PUT/);
  assert.equal(
    (
      await call("PUT", code, {
        ...profile,
        lessons: [{ ...profile.lessons[0], pos: 7 }],
      })
    ).status,
    400,
  );
  const create = await call("PUT", code, {
    ...profile,
    photo: "private",
    lessons: [{ ...profile.lessons[0], image: "secret" }],
  });
  assert.equal(create.status, 200);
  const { revision } = await create.json();
  assert.deepEqual(await (await call("GET", code)).json(), {
    ...profile,
    revision,
  });
  assert.equal((await call("GET", other)).status, 404);
  assert.equal((await call("DELETE", other, null, revision)).status, 409);
  assert.equal((await call("PUT", code, profile)).status, 409);
  const results = await Promise.all(
    ["Mia", "Leo"].map((name) =>
      call("PUT", code, { ...profile, revision, name }),
    ),
  );
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  const next = await (await call("GET", code)).json();
  assert.ok(next.revision !== revision);
  assert.equal((await call("DELETE", code, null, revision)).status, 409);
  assert.equal((await call("DELETE", code, null, next.revision)).status, 200);
  assert.equal((await call("GET", code)).status, 404);
  console.log(
    "PostgreSQL round trip, isolation, validation, stale writes, concurrent updates and deletion passed.",
  );
}
