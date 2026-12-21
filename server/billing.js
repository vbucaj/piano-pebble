import { familyAccess } from "./access.js";

const base = "/api/v1/billing/";
export function settings(env) {
  if (
    env.PIANO_BILLING !== "test" ||
    !env.DATABASE_URL ||
    !/^sk_test_[a-zA-Z0-9]+$/.test(env.STRIPE_SECRET_KEY || "")
  )
    throw Error(
      "Billing requires test mode, PostgreSQL and a Stripe test key.",
    );
  const origin = new URL(env.PIANO_BILLING_ORIGIN);
  if (
    origin.origin !== env.PIANO_BILLING_ORIGIN ||
    !(
      origin.protocol === "https:" ||
      (origin.protocol === "http:" &&
        ["localhost", "127.0.0.1"].includes(origin.hostname))
    )
  )
    throw Error("Use a trusted HTTPS origin or loopback.");
  const plans = ["Basic", "Plus"].map((name, i) => {
    const prefix = "PIANO_" + name.toUpperCase();
    const price = env[prefix + "_PRICE"];
    const limit = Number(env[prefix + "_SCANS"] ?? (i ? 50 : 10));
    if (
      !/^price_[a-zA-Z0-9]+$/.test(price || "") ||
      !Number.isSafeInteger(limit) ||
      limit < 1
    )
      throw Error("Set monthly test prices and positive scan limits.");
    return { name, price, limit };
  });
  if (plans[0].price === plans[1].price || plans[0].limit >= plans[1].limit)
    throw Error("Use distinct prices and a larger Plus allowance.");
  return { plans, origin: origin.origin };
}

export function billing(env, db, stripe) {
  const { plans, origin } = settings(env);
  const access = familyAccess(env.PIANO_BILLING_CODES, 20, db);
  for (const code of (env.PIANO_TUTOR_CODES || "").split(",")) {
    if (access.authenticate("Bearer " + code.trim().split(":").at(-1)))
      throw Error("Use separate parent codes for billing.");
  }
  const identify = (req) => access.authenticate(req.headers.authorization)?.id;

  async function catalog(plan) {
    const price = await stripe.prices.retrieve(plan.price);
    if (
      price.livemode !== false ||
      !price.active ||
      price.recurring?.interval !== "month" ||
      price.recurring.interval_count !== 1 ||
      price.recurring.usage_type !== "licensed" ||
      !Number.isInteger(price.unit_amount) ||
      price.unit_amount <= 0
    )
      throw Error("Expected a fixed monthly test price");
    const money = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: price.currency,
      currencyDisplay: "code",
    });
    const scale = 10 ** money.resolvedOptions().maximumFractionDigits;
    return {
      name: plan.name,
      limit: plan.limit,
      cost: money.format(price.unit_amount / scale),
    };
  }

  // Query the provider rather than trusting a redirect or browser plan.
  async function membership(customer) {
    if (!customer) return {};
    const subs = await stripe.subscriptions.list({
      customer,
      limit: 2,
      expand: ["data.latest_invoice"],
    });
    const current = subs.data.filter((s) => s.status !== "incomplete_expired");
    if (!current.length && !subs.has_more) return {};
    const blocked = { blocked: true };
    if (current.length !== 1 || subs.has_more) return blocked;
    const sub = current[0],
      item = sub.items.data[0];
    const plan = plans.find((p) => p.price === item?.price.id);
    if (
      !plan ||
      sub.customer !== customer ||
      sub.livemode !== false ||
      sub.status !== "active" ||
      sub.pause_collection ||
      sub.latest_invoice?.status !== "paid" ||
      sub.items.data.length !== 1 ||
      sub.items.has_more ||
      item.quantity !== 1
    )
      return blocked;
    const start = item.current_period_start,
      end = item.current_period_end;
    const now = Date.now() / 1000;
    if (!(
      Number.isInteger(start) &&
      Number.isInteger(end) &&
      start <= now &&
      now < end
    ))
      return blocked;
    return {
      name: plan.name,
      limit: plan.limit,
      start,
      end,
      ending: !!(sub.cancel_at_period_end || sub.cancel_at),
    };
  }
  const returnUrl = origin + "/#family-plans";
  async function checkout(family, customer, plan) {
    await catalog(plan);
    if (!customer) {
      const created = await stripe.customers.create(
        {},
        { idempotencyKey: "piano-test-family-" + family },
      );
      customer = await db.bindScanCustomer(family, created.id);
    }
    // Serialize concurrent clicks at Stripe, also across web replicas.
    // Both plans share a key for the same attempt, so they cannot race.
    const previous = (
      await stripe.checkout.sessions.list({ customer, limit: 1 })
    ).data[0];
    const sub = await membership(customer);
    if (sub.name || sub.blocked) return;
    if (previous?.status === "open")
      return previous.metadata?.tier === plan.name ? previous.url : null;
    const session = await stripe.checkout.sessions.create(
      {
        mode: "subscription",
        customer,
        line_items: [{ price: plan.price, quantity: 1 }],
        metadata: { tier: plan.name },
        success_url: returnUrl,
        cancel_url: returnUrl,
      },
      {
        idempotencyKey:
          "piano-test-checkout-" + customer + "-" + (previous?.id || "first"),
      },
    );
    return session.url;
  }

  return {
    async route(req, res, path) {
      const reply = (status, data = {}) =>
        res
          .writeHead(status, {
            "Content-Type": "application/json",
            "Cache-Control": "no-store",
          })
          .end(JSON.stringify(data));
      if (req.method !== "POST") return reply(405);
      if (req.headers.origin !== origin) return reply(403);
      const family = identify(req);
      if (!family) return reply(401);
      try {
        const customer = await db.scanCustomer(family);
        if (path === base + "status") {
          const sub = await membership(customer);
          const usage = sub.name
            ? await db.scanAllowance(family, sub)
            : { remaining: 0 };
          return reply(200, {
            ...sub,
            ...usage,
            manage: !!customer,
            plans:
              sub.name || sub.blocked
                ? []
                : await Promise.all(plans.map(catalog)),
          });
        }
        let url;
        if (path === base + "portal" && customer) {
          url = (
            await stripe.billingPortal.sessions.create({
              customer,
              return_url: returnUrl,
            })
          ).url;
        } else {
          const plan = plans.find((p) => path === base + "checkout/" + p.name);
          if (!plan) return reply(404);
          url = await checkout(family, customer, plan);
        }
        return url ? reply(200, { url }) : reply(409);
      } catch {
        return reply(503);
      }
    },
    async reserve(req) {
      const family = identify(req);
      if (!family) return { status: 401 };
      const plan = await membership(await db.scanCustomer(family));
      if (!plan.name) return { status: 402 };
      const { id } = await db.scanAllowance(family, plan, true);
      if (!id) return { status: 402 };
      return { finish: (success) => db.finishScan(id, success) };
    },
  };
}
