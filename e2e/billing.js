// Run against a local web build. Intercept every billing request before Stripe.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
try {
  const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e));
  const url = "http://127.0.0.1:" + (process.env.PORT || 3000);
  const token = "fake-sandbox-parent-123456789";
  let paid = false,
    scans = 0,
    checked = false;
  await page.route("**/api/scan", (route) => {
    if (route.request().method() === "GET")
      return route.fulfill({ json: { available: true, billing: true } });
    assert.equal(route.request().headers().authorization, "Bearer " + token);
    scans++;
    return route.fulfill({
      json: {
        xml: "<score-partwise><part><measure><note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration></note></measure></part></score-partwise>",
      },
    });
  });
  await page.route("**/api/v1/billing/**", (route) => {
    if (route.request().url().endsWith("/plans")) {
      assert.equal(route.request().method(), "GET");
      assert.equal(route.request().headers().authorization, undefined);
      return route.fulfill({
        json: {
          plans: [
            { name: "Plus", mode: "subscription", limit: 25, cost: "USD 4.99" },
            { name: "Pack10", mode: "payment", limit: 10, cost: "USD 2.99" },
          ],
        },
      });
    }
    assert.equal(route.request().headers().authorization, "Bearer " + token);
    if (route.request().url().endsWith("/checkout/Plus")) {
      checked = true;
      return route.fulfill({
        json: { url: "https://checkout.stripe.com/test" },
      });
    }
    assert.ok(route.request().url().endsWith("/status"));
    return route.fulfill({
      json: paid
        ? {
            name: "Plus",
            credits: 0,
            remaining: 2,
            limit: 25,
            end: 2000000000,
            manage: true,
            plans: [],
          }
        : {
            name: "Free",
            remaining: 2,
            limit: 2,
            credits: 0,
            end: 2000000000,
            plans: [
              {
                name: "Plus",
                mode: "subscription",
                limit: 25,
                cost: "USD 4.99",
              },
              { name: "Pack10", mode: "payment", limit: 10, cost: "USD 2.99" },
            ],
          },
    });
  });
  await page.route("https://checkout.stripe.com/**", (route) =>
    route.fulfill({ contentType: "text/html", body: "Simulated checkout" }),
  );
  await page.goto(url);
  const summary = page.locator("#welcome .planSummary");
  await summary
    .filter({ hasText: "Plus includes 25 for USD 4.99/month" })
    .waitFor();
  assert.match(await summary.textContent(), /2 server scans/);
  assert.equal(scans, 0);
  await summary.click();
  await page.waitForSelector("#planActions .packs");
  assert.ok(await page.isHidden("#capture"));
  assert.equal(checked, false);
  await page.keyboard.press("Escape");
  await page.click("#browsePlans");
  await page.waitForSelector("#planActions .packs");
  assert.ok(await page.isHidden("#capture"));
  assert.match(await page.textContent("#planActions"), /4.99\/month/);
  await page.getByRole("button", { name: "Choose Plus" }).click();
  assert.equal(
    await page.evaluate(() => document.activeElement.id),
    "parentCode",
  );
  assert.equal(checked, false);
  await page.keyboard.press("Escape");
  await page.click("#add");
  assert.ok(await page.isVisible("#capture"));
  await page.click("#familyPlans summary");
  assert.ok(await page.isHidden("#serverChoice"));
  const check = async () => {
    await page.waitForSelector("#planActions .tier");
    await page.fill("#parentCode", token);
    await page.click("#checkPlan");
    await page.waitForSelector("#planActions .currentPlan");
  };
  await check();
  assert.equal(await page.locator("#planActions .packs button").count(), 1);
  assert.match(await page.textContent("#planActions"), /2.99 once/);
  assert.match(await page.textContent("#planStatus"), /Free · 2 of 2/);
  assert.ok(await page.isVisible("#serverChoice"));
  assert.ok(
    await page.evaluate(
      () =>
        document.querySelector("#source").scrollWidth <=
        document.querySelector("#source").clientWidth,
    ),
  );
  if (process.env.SHOTS)
    await page.screenshot({ path: process.env.SHOTS + "/plans.png" });
  await page.getByRole("button", { name: "Choose Plus" }).click();
  await page.waitForURL("https://checkout.stripe.com/test");
  assert.ok(checked);
  paid = true;
  await page.goto(url + "/#family-plans");
  await page.waitForSelector("#parentCode");
  assert.equal(await page.inputValue("#parentCode"), "");
  assert.ok(await page.isHidden("#serverChoice"));
  await check();
  assert.match(await page.textContent("#planStatus"), /2 of 25/);
  await page.keyboard.press("Escape");
  await page.click("#add");
  await page.click("#familyPlans summary");
  await check();
  await page.check("#serverMode");
  await page.setInputFiles(
    "#file",
    fileURLToPath(new URL("./dancing-kites.png", import.meta.url)),
  );
  await page.waitForSelector("#worksheet");
  assert.equal(scans, 1);
  assert.deepEqual(
    await page.evaluate(() => [localStorage.length, sessionStorage.length]),
    [0, 0],
  );
  await page.click("#keep");
  for (const label of ["Maya", "Morning song"]) {
    await page.fill("#entry", label);
    await page.click("#confirmEntry");
  }
  await page.click("#home");
  await page.waitForSelector("#today button");
  await page.click("#desk .planSummary");
  await page.waitForSelector("#planActions .packs");
  assert.ok(await page.isHidden("#capture"));
  await page.keyboard.press("Escape");
  if (process.env.SHOTS)
    await page.screenshot({ path: process.env.SHOTS + "/today.png" });
  await page.click("#today button");
  await page.click("#completePlan");
  await page.click("#home");
  await page.reload();
  assert.match(await page.textContent("#today"), /1 of the last 7 days/);
  assert.match(await page.textContent("#today"), /You practiced today/);
  await page.route("**/api/v1/billing/plans", (route) =>
    route.fulfill({ status: 503 }),
  );
  await page.reload();
  await page.waitForSelector("#desk .planSummary");
  assert.doesNotMatch(await page.textContent("#desk .planSummary"), /4.99/);
  await page.route("**/api/scan", (route) =>
    route.fulfill({ json: { available: true, billing: false } }),
  );
  await page.reload();
  await page.waitForSelector("#today");
  assert.equal(await page.locator(".planSummary").count(), 0);
  assert.ok(await page.isHidden("#browsePlans"));
  assert.deepEqual(errors, []);
  console.log(
    "Parent plan selection, simulated checkout, return, scan and guest isolation passed.",
  );
} finally {
  await browser.close();
}
