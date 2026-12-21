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
