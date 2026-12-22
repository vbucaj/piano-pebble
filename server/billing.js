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
  const plans = [
    {
      name: "Plus",
      limit: 25,
      price: env.PIANO_PLUS_PRICE,
      mode: "subscription",
    },
  ];
  for (const limit of [10, 30, 75]) {
    const price = env["PIANO_PACK_" + limit + "_PRICE"];
    if (price)
      plans.push({ name: "Pack" + limit, limit, price, mode: "payment" });
  }
  if (
    plans.some((p) => !/^price_[a-zA-Z0-9]+$/.test(p.price || "")) ||
    new Set(plans.map((p) => p.price)).size !== plans.length
  )
    throw Error("Set distinct Stripe test prices for Plus and optional packs.");
  return { plans, origin: origin.origin };
}

export function freePeriod(date = new Date()) {
  const year = date.getUTCFullYear(),
    month = date.getUTCMonth();
  return {
    name: "Free",
    limit: 2,
    start: Date.UTC(year, month, 1) / 1000,
    end: Date.UTC(year, month + 1, 1) / 1000,
  };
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
      (plan.mode === "payment"
        ? price.type !== "one_time"
        : price.recurring?.interval !== "month" ||
          price.recurring.interval_count !== 1 ||
          price.recurring.usage_type !== "licensed") ||
      !Number.isInteger(price.unit_amount) ||
      price.unit_amount <= 0
    )
      throw Error("Expected a fixed test price");
    const money = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: price.currency,
      currencyDisplay: "code",
    });
    const scale = 10 ** money.resolvedOptions().maximumFractionDigits;
    return {
      name: plan.name,
      limit: plan.limit,
      mode: plan.mode,
      cost: money.format(price.unit_amount / scale),
    };
  }

  async function offersFor(items) {
    const prices = await Promise.allSettled(items.map(catalog));
    return {
      plans: prices.filter((p) => p.status === "fulfilled").map((p) => p.value),
      unavailable: prices.some((p) => p.status === "rejected"),
    };
  }

  // Only public descriptions are cached. Account balances and checkout
  // eligibility always come from a new authenticated request.
  let listing,
    expires = 0;
  function publicOffers() {
    if (!listing || Date.now() >= expires) {
      listing = offersFor(plans);
      expires = Date.now() + 60000;
    }
    return listing;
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
    const plan = plans.find(
      (p) => p.mode === "subscription" && p.price === item?.price.id,
    );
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
  // Register before handing out the URL, then verify payment directly.
  // Rechecking a session cannot credit it twice, even on another device.
  async function reconcile(family, customer) {
    for (const order of await db.pendingPacks(family)) {
      const session = await stripe.checkout.sessions.retrieve(
        order.session_id,
        { expand: ["line_items"] },
      );
      if (
        session.livemode !== false ||
        session.customer !== customer ||
        session.mode !== "payment" ||
        session.id !== order.session_id
      )
        throw Error("Unexpected order");
      if (session.status === "expired")
        await db.settlePack(family, session.id, "expired");
      if (session.status !== "complete" || session.payment_status !== "paid")
        continue;
      const items = session.line_items;
      if (
        items.has_more ||
        items.data.length !== 1 ||
        items.data[0].price?.id !== order.price_id ||
        items.data[0].quantity !== 1 ||
        !(session.amount_total > 0)
      )
        throw Error("Unexpected purchase");
      await db.settlePack(family, session.id, "paid");
    }
  }

  async function balance(family, customer, reserve = false) {
    if (customer) await reconcile(family, customer);
    const sub = await membership(customer);
    const period = sub.name ? sub : { ...freePeriod(), ...sub };
    const usage = await db.scanAllowance(family, period, reserve);
    return { ...period, ...usage };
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
    // All offers share a key for the same attempt, so they cannot race.
    const previous = (
      await stripe.checkout.sessions.list({ customer, limit: 1 })
    ).data[0];
    if (plan.mode === "subscription") {
      const sub = await membership(customer);
      if (sub.name || sub.blocked) return;
    }
    if (previous?.status === "open" && previous.metadata?.offer !== plan.price)
      return;
    const session =
      previous?.status === "open"
        ? previous
        : await stripe.checkout.sessions.create(
            {
              mode: plan.mode,
              customer,
              line_items: [{ price: plan.price, quantity: 1 }],
              metadata: { offer: plan.price },
              success_url: returnUrl,
              cancel_url: returnUrl,
            },
            {
              idempotencyKey:
                "piano-test-checkout-" +
                customer +
                "-" +
                (previous?.id || "first"),
            },
          );
    if (plan.mode === "payment")
      await db.registerPack(family, session.id, plan.price, plan.limit);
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
      if (req.method === "GET" && path === base + "plans")
        return reply(200, await publicOffers());
      if (req.method !== "POST") return reply(405);
      if (req.headers.origin !== origin) return reply(403);
      const family = identify(req);
      if (!family) return reply(401);
      try {
        const customer = await db.scanCustomer(family);
        if (path === base + "status") {
          const status = await balance(family, customer);
          const offers = plans.filter(
            (p) =>
              p.mode === "payment" ||
              (status.name === "Free" && !status.blocked),
          );
          return reply(200, {
            ...status,
            manage: !!customer,
            ...(await offersFor(offers)),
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
      const { id } = await balance(family, await db.scanCustomer(family), true);
      if (!id) return { status: 402 };
      return { finish: (success) => db.finishScan(id, success) };
    },
  };
}
