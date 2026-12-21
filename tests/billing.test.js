import test from "node:test";
import assert from "node:assert/strict";
import { billing, settings, freePeriod } from "../server/billing.js";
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
  PIANO_PACK_10_PRICE: "price_pack",
  PIANO_PLUS_PRICE: "price_large",
};
test("billing rejects production, shared secrets, invalid prices and untrusted origins", () => {
  for (const change of [
    { PIANO_BILLING: "live" },
    { STRIPE_SECRET_KEY: "sk_live_invalid" },
    { PIANO_BILLING_ORIGIN: "http://test.example" },
    { PIANO_BILLING_ORIGIN: "https://test.example/redirect" },
    { PIANO_PACK_10_PRICE: "price_large" },
    { PIANO_PLUS_PRICE: "" },
    { PIANO_PACK_30_PRICE: "invalid" },
    { DATABASE_URL: "" },
  ])
    assert.throws(() => settings({ ...env, ...change }));
  assert.throws(() => billing({ ...env, PIANO_TUTOR_CODES: code }, {}, {}));
});

test("an exhausted Free account needs a verified subscription to unlock Plus scans", async (t) => {
  const now = Math.floor(Date.now() / 1000);
  let customer,
    session,
    subscription,
    readerCalls = 0,
    remaining = 1;
  const stripe = {
    prices: {
      retrieve: async (id) => ({
        type: id === "price_pack" ? "one_time" : "recurring",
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
            { price: "price_large", quantity: 1 },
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
    pendingPacks: async () => [],
    scanCustomer: async () => customer,
    bindScanCustomer: async (family, id) => {
      assert.equal(family, "opaque");
      return (customer = id);
    },
    scanAllowance: async (family, plan, reserve) => {
      assert.equal(family, "opaque");
      if (plan.name === "Free") return { remaining: 0, credits: 0 };
      assert.equal(plan.limit, 25);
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
  const listing = await fetch(root + "/api/v1/billing/plans");
  assert.equal(listing.status, 200);
  const offers = await listing.json();
  assert.deepEqual(Object.keys(offers).sort(), ["plans", "unavailable"]);
  assert.deepEqual(
    offers.plans.map((p) => p.limit),
    [25, 10],
  );
  assert.ok(
    offers.plans.every((p) => p.cost.includes("5.00") && !("price" in p)),
  );
  assert.equal(customer, undefined);
  assert.equal((await fetch(root + "/api/v1/billing/status")).status, 405);
  assert.equal((await post("status", { authorization: "" })).status, 401);
  assert.equal(
    (await post("checkout/Plus", { origin: "https://other.example" })).status,
    403,
  );
  assert.equal((await post("checkout/price_rogue")).status, 404);
  assert.equal((await post("portal")).status, 404);
  assert.deepEqual(
    (await (await post("status")).json()).plans.map((p) => p.limit),
    [25, 10],
  );
  assert.equal((await upload("")).status, 401);
  assert.equal((await upload()).status, 402);
  for (let i = 0; i < 2; i++)
    assert.equal((await (await post("checkout/Plus")).json()).url, session.url);
  assert.equal((await post("checkout/Pack10")).status, 409);
  assert.equal((await upload()).status, 402);
  session.status = "complete";
  const item = {
    price: { id: "price_large" },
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

test("Free includes two scans per UTC month, including across New Year", () => {
  const dec = freePeriod(new Date("2026-12-31T23:59:59Z"));
  const jan = freePeriod(new Date("2027-01-01T00:00:00Z"));
  assert.equal(dec.limit, 2);
  assert.equal(dec.end, jan.start);
  assert.equal(jan.end, Date.UTC(2027, 1, 1) / 1000);
});

test("pack reconciliation binds a paid session to its parent, price and quantity", async () => {
  let pending,
    granted = 0;
  const line = { price: { id: "price_pack" }, quantity: 1 };
  const session = {
    id: "cs_10",
    mode: "payment",
    livemode: false,
    customer: "cus_one",
    status: "complete",
    payment_status: "unpaid",
    amount_total: 299,
    line_items: { data: [line] },
    url: "https://checkout.stripe.com/test",
  };
  const stripe = {
    prices: {
      retrieve: async () => ({
        type: "one_time",
        active: true,
        livemode: false,
        currency: "usd",
        unit_amount: 299,
      }),
    },
    subscriptions: { list: async () => ({ data: [] }) },
    checkout: {
      sessions: {
        list: async () => ({ data: [] }),
        retrieve: async () => session,
        create: async (args) => {
          assert.equal(args.mode, "payment");
          assert.deepEqual(args.line_items, [
            { price: "price_pack", quantity: 1 },
          ]);
          return session;
        },
      },
    },
  };
  const db = {
    scanCustomer: async () => "cus_one",
    registerPack: async (family, id, price, credits) => {
      assert.equal(family, "opaque");
      assert.equal(credits, 10);
      pending = { session_id: id, price_id: price };
    },
    pendingPacks: async () => (pending ? [pending] : []),
    settlePack: async (family, id, state) => {
      assert.equal(state, "paid");
      pending = null;
      granted++;
    },
    scanAllowance: async () => ({ remaining: 2, credits: granted * 10 }),
  };
  const api = billing(env, db, stripe);
  const req = {
    method: "POST",
    headers: {
      origin: env.PIANO_BILLING_ORIGIN,
      authorization: "Bearer " + code,
    },
  };
  const res = {
    writeHead(status) {
      this.status = status;
      return this;
    },
    end(data) {
      this.data = JSON.parse(data);
    },
  };
  const call = (path) => api.route(req, res, "/api/v1/billing/" + path);
  await call("checkout/Pack10");
  assert.equal(res.status, 200);
  await call("status");
  assert.equal(res.data.credits, 0);
  session.payment_status = "paid";
  for (const [obj, key, bad] of [
    [session, "customer", "cus_other"],
    [session, "livemode", true],
    [line, "quantity", 2],
    [line.price, "id", "price_fake"],
  ]) {
    const old = obj[key];
    obj[key] = bad;
    await call("status");
    assert.equal(res.status, 503);
    assert.equal(granted, 0);
    obj[key] = old;
  }
  await call("status");
  await call("status");
  assert.equal(res.data.credits, 10);
  assert.equal(granted, 1);
});
