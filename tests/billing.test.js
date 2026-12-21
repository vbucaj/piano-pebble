import test from "node:test";
import assert from "node:assert/strict";
import { billing, settings } from "../server/billing.js";
import { scanRoute } from "../server/scan.js";
import { createServer } from "node:http";
import { once } from "node:events";

const code = "test-parent-invitation-0987";
const env = {
  PIANO_BILLING: "test",
  DATABASE_URL: "test",
  STRIPE_SECRET_KEY: "sk_test_fixture",
  PIANO_BILLING_ORIGIN: "https://test.example",
  PIANO_BILLING_CODES: "opaque:" + code,
  PIANO_BASIC_PRICE: "price_small",
  PIANO_PLUS_PRICE: "price_large",
};
test("billing rejects production, shared secrets, invalid prices and untrusted origins", () => {
  for (const change of [
    { PIANO_BILLING: "live" },
    { STRIPE_SECRET_KEY: "sk_live_invalid" },
    { PIANO_BILLING_ORIGIN: "http://test.example" },
    { PIANO_BILLING_ORIGIN: "https://test.example/redirect" },
    { PIANO_BASIC_PRICE: "price_large" },
    { PIANO_BASIC_SCANS: "0" },
    { PIANO_PLUS_SCANS: "10" },
    { DATABASE_URL: "" },
  ])
    assert.throws(() => settings({ ...env, ...change }));
  assert.throws(() => billing({ ...env, PIANO_TUTOR_CODES: code }, {}, {}));
});

test("a parent can check out once and only paid current subscriptions permit scans", async (t) => {
  const now = Math.floor(Date.now() / 1000);
  let customer,
    session,
    subscription,
    readerCalls = 0,
    remaining = 1;
  const stripe = {
    prices: {
      retrieve: async () => ({
        active: true,
        livemode: false,
        recurring: {
          interval: "month",
          interval_count: 1,
          usage_type: "licensed",
        },
        currency: "usd",
        unit_amount: 500,
      }),
    },
    customers: {
      create: async (data, options) => {
        assert.deepEqual(data, {});
        assert.ok(options.idempotencyKey);
        return { id: "cus_opaque" };
      },
    },
    subscriptions: {
      list: async (args) => {
        assert.equal(args.customer, "cus_opaque");
        return { data: subscription ? [subscription] : [] };
      },
    },
    checkout: {
      sessions: {
        list: async () => ({ data: session ? [session] : [] }),
        create: async (data, options) => {
          assert.equal(session, undefined);
          assert.equal(data.customer, customer);
          assert.equal(data.mode, "subscription");
          assert.deepEqual(data.line_items, [
            { price: "price_small", quantity: 1 },
          ]);
          assert.ok(options.idempotencyKey);
          assert.equal(data.success_url, "https://test.example/#family-plans");
          assert.ok(!JSON.stringify(data).includes(code));
          session = {
            id: "cs_test",
            status: "open",
            metadata: data.metadata,
            url: "https://checkout.stripe.com/test",
          };
          return session;
        },
      },
    },
    billingPortal: {
      sessions: {
        create: async (data) => {
          assert.equal(data.customer, customer);
          return { url: "https://billing.stripe.com/test" };
        },
      },
    },
  };
  const db = {
    scanCustomer: async () => customer,
    bindScanCustomer: async (family, id) => {
      assert.equal(family, "opaque");
      return (customer = id);
    },
    scanAllowance: async (family, plan, reserve) => {
      assert.equal(family, "opaque");
      assert.equal(plan.limit, 10);
      return reserve && remaining
        ? { id: "slot", remaining: --remaining }
        : { remaining };
    },
    finishScan: async (id, success) => {
      assert.equal(id, "slot");
      if (!success) remaining++;
      return true;
    },
  };
  const service = billing(env, db, stripe);
  service.validate = (xml) => {
    if (xml !== "playable") throw Error();
  };
  const scan = scanRoute(
    async () => [null, "bad", "playable"][readerCalls++],
    () => true,
    service,
  );
  const server = createServer((req, res) =>
    req.url === "/api/scan" ? scan(req, res) : service.route(req, res, req.url),
  );
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const root = "http://127.0.0.1:" + server.address().port;
  const headers = {
    authorization: "Bearer " + code,
    origin: env.PIANO_BILLING_ORIGIN,
  };
  const post = (path, extra = {}) =>
    fetch(root + "/api/v1/billing/" + path, {
      method: "POST",
      headers: { ...headers, ...extra },
    });
  const upload = (auth = headers.authorization) =>
    fetch(root + "/api/scan", {
      method: "POST",
      headers: {
        authorization: auth,
        "content-type": "application/octet-stream",
        "x-page-width": "200",
        "x-page-height": "100",
      },
      body: Buffer.alloc(20000),
    });
  assert.equal((await post("status", { authorization: "" })).status, 401);
  assert.equal(
    (await post("checkout/Basic", { origin: "https://other.example" })).status,
    403,
  );
  assert.equal((await post("checkout/price_rogue")).status, 404);
  assert.equal((await post("portal")).status, 404);
  assert.deepEqual(
    (await (await post("status")).json()).plans.map((p) => p.limit),
    [10, 50],
  );
  assert.equal((await upload("")).status, 401);
  assert.equal((await upload()).status, 402);
  for (let i = 0; i < 2; i++)
    assert.equal(
      (await (await post("checkout/Basic")).json()).url,
      session.url,
    );
  assert.equal((await post("checkout/Plus")).status, 409);
  assert.equal((await upload()).status, 402);
  session.status = "complete";
  const item = {
    price: { id: "price_small" },
    quantity: 1,
    current_period_start: now - 3600,
    current_period_end: now + 3600,
  };
  const active = {
    status: "active",
    customer,
    livemode: false,
    latest_invoice: { status: "paid" },
    items: { data: [item] },
    cancel_at_period_end: true,
  };
  for (const change of [
    { status: "past_due" },
    { status: "canceled" },
    { livemode: true },
    { latest_invoice: { status: "open" } },
    { customer: "cus_other" },
    { items: { data: [{ ...item, current_period_end: now }] } },
    { items: { data: [{ ...item, price: { id: "price_fake" } }] } },
  ]) {
    subscription = { ...active, ...change };
    assert.equal((await upload()).status, 402);
  }
  assert.equal(readerCalls, 0);
  subscription = active;
  assert.equal((await post("checkout/Plus")).status, 409);
  const status = await (await post("status")).json();
  assert.equal(status.ending, true);
  assert.equal(status.remaining, 1);
  assert.equal((await post("portal")).status, 200);
  for (const expected of [422, 422, 200, 402])
    assert.equal((await upload()).status, expected);
  assert.equal(readerCalls, 3);
  stripe.subscriptions.list = async () => {
    throw Error("provider unavailable");
  };
  assert.equal((await post("status")).status, 503);
  assert.equal((await upload()).status, 503);
});
