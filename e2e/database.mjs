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
    credits: 0,
    remaining: 0,
  });
  assert.deepEqual(await two.scanAllowance(family, { ...period, limit: 3 }), {
    credits: 0,
    remaining: 2,
  });
  assert.deepEqual(await one.scanAllowance("other-" + family, period), {
    credits: 0,
    remaining: 1,
  });
  assert.deepEqual(
    await one.scanAllowance(family, { ...period, end: now - 1 }, true),
    { credits: 0, remaining: 0 },
  );
  assert.deepEqual(
    await one.scanAllowance(
      family,
      { ...period, start: Date.now() / 1000 + 60 },
      true,
    ),
    { credits: 0, remaining: 0 },
  );
  // Move the billing window beyond the completed scan, without waiting a month.
  const renewal = Date.now() / 1000 + 0.1;
  await new Promise((resolve) => setTimeout(resolve, 200));
  assert.deepEqual(
    await two.scanAllowance(family, { ...period, start: renewal }),
    { credits: 0, remaining: 1 },
  );
  // A free family may scan before ever opening checkout.
  const free = "free-" + randomUUID();
  const trial = await one.scanAllowance(free, period, true);
  assert.ok(await one.finishScan(trial.id, true));
  assert.ok(await one.bindScanCustomer(free, "cus_" + randomUUID()));
  const session = "cs_" + randomUUID();
  await one.registerPack(free, session, "price_test", 1);
  assert.equal((await two.pendingPacks(free)).length, 1);
  assert.equal((await two.scanAllowance(free, period, true)).id, undefined);
  await Promise.all(
    [one, two].map((db) => db.settlePack(free, session, "paid")),
  );
  await one.registerPack(free, session, "price_test", 100);
  assert.equal((await two.pendingPacks(free)).length, 0);
  assert.deepEqual(await one.scanAllowance(free, period), {
    credits: 0,
    remaining: 0,
    credits: 1,
  });
  const last = await Promise.all(
    [one, two].map((db) => db.scanAllowance(free, period, true)),
  );
  assert.equal(last.filter((r) => r.id).length, 1);
  await two.finishScan(last.find((r) => r.id).id, false);
  const included = await one.scanAllowance(free, { ...period, limit: 2 }, true);
  await one.finishScan(included.id, true);
  assert.deepEqual(await two.scanAllowance(free, period), {
    credits: 0,
    remaining: 0,
    credits: 1,
  });
  const paid = await two.scanAllowance(free, period, true);
  await one.finishScan(paid.id, true);
  assert.deepEqual(await one.scanAllowance(free, period), {
    credits: 0,
    remaining: 0,
    credits: 0,
  });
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
