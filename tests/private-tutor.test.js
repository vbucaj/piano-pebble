import test from "node:test";
import assert from "node:assert/strict";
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
