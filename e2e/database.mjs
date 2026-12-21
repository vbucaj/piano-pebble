// Run via stdin inside the disposable API container. No secret or network
// access to OpenAI is needed. Two pools represent independent API instances.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { openDatabase } from "./server/database.js";
const open = () => openDatabase(process.env.DATABASE_URL);
const family = "test-" + randomUUID();
const [one, two] = await Promise.all([open(), open()]);
try {
  const accepted = await Promise.all(
    [one, two, one, two].map((pool) => pool.reserve(family, 2)),
  );
  assert.equal(accepted.filter(Boolean).length, 2);
  const now = Date.now() / 1000;
  const period = { start: now - 100, end: now + 100, limit: 1 };
  const customer = "cus_" + randomUUID();
  await one.bindScanCustomer(family, customer);
  assert.equal(
    await two.bindScanCustomer(family, "cus_" + randomUUID()),
    customer,
  );
  const slots = await Promise.all(
    [one, two].map((db) => db.scanAllowance(family, period, true)),
  );
  assert.equal(slots.filter((s) => s.id).length, 1);
  assert.ok(await two.finishScan(slots.find((s) => s.id).id, false));
  const retry = await one.scanAllowance(family, period, true);
  assert.ok(await one.finishScan(retry.id, true));
  assert.equal(await two.finishScan(retry.id, false), false);
  assert.deepEqual(await two.scanAllowance(family, period, true), {
    remaining: 0,
  });
  assert.deepEqual(await two.scanAllowance(family, { ...period, limit: 3 }), {
    remaining: 2,
  });
  assert.deepEqual(await one.scanAllowance("other-" + family, period), {
    remaining: 1,
  });
  assert.deepEqual(
    await one.scanAllowance(family, { ...period, end: now - 1 }, true),
    { remaining: 0 },
  );
  assert.deepEqual(
    await one.scanAllowance(
      family,
      { ...period, start: Date.now() / 1000 + 60 },
      true,
    ),
    { remaining: 0 },
  );
  // Move the billing window beyond the completed scan, without waiting a month.
  const renewal = Date.now() / 1000 + 0.1;
  await new Promise((resolve) => setTimeout(resolve, 200));
  assert.deepEqual(
    await two.scanAllowance(family, { ...period, start: renewal }),
    { remaining: 1 },
  );
  const profile = {
    id: "1-1-1-1",
    name: "Test learner",
    revision: null,
    lessons: [],
  };
  const { revision } = await one.put(family, profile);
  const restarted = await open();
  try {
    assert.equal(await restarted.reserve(family, 2), false);
    assert.deepEqual(await restarted.get(family, profile.id), {
      ...profile,
      revision,
    });
    assert.ok(await restarted.remove(family, profile.id, revision));
  } finally {
    await restarted.close();
  }
  console.log(
    "Database migrations, independent connections and shared family quota passed.",
  );
} finally {
  await one.close();
  await two.close();
}
