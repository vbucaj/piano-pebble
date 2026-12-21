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
    assert.equal(route.request().headers().authorization, "Bearer " + token);
    if (route.request().url().endsWith("/checkout/Basic")) {
      checked = true;
      return route.fulfill({
        json: { url: "https://checkout.stripe.com/test" },
      });
    }
    assert.ok(route.request().url().endsWith("/status"));
    return route.fulfill({
      json: paid
        ? {
            name: "Basic",
            remaining: 2,
            limit: 10,
            end: 2000000000,
            manage: true,
            plans: [],
          }
        : {
            plans: [
              { name: "Basic", limit: 10, cost: "USD 5.00" },
              { name: "Plus", limit: 50, cost: "USD 12.00" },
            ],
          },
    });
  });
  await page.route("https://checkout.stripe.com/**", (route) =>
    route.fulfill({ contentType: "text/html", body: "Simulated checkout" }),
  );
  await page.goto(url);
  await page.click("#add");
  await page.click("#familyPlans summary");
  assert.ok(await page.isHidden("#serverChoice"));
  const check = async () => {
    await page.fill("#parentCode", token);
    await page.click("#checkPlan");
    await page.waitForSelector("#planActions button");
  };
  await check();
  assert.equal(await page.locator("#planActions button").count(), 2);
  assert.ok(
    await page.evaluate(
      () =>
        document.querySelector("#source").scrollWidth <=
        document.querySelector("#source").clientWidth,
    ),
  );
  if (process.env.SHOTS)
    await page.screenshot({ path: process.env.SHOTS + "/plans.png" });
  await page.locator("#planActions button").first().click();
  await page.waitForURL("https://checkout.stripe.com/test");
  assert.ok(checked);
  paid = true;
  await page.goto(url + "/#family-plans");
  await page.waitForSelector("#parentCode");
  assert.equal(await page.inputValue("#parentCode"), "");
  assert.ok(await page.isHidden("#serverChoice"));
  await check();
  assert.match(await page.textContent("#planStatus"), /2 of 10/);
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
  assert.deepEqual(errors, []);
  console.log(
    "Parent plan selection, simulated checkout, return, scan and guest isolation passed.",
  );
} finally {
  await browser.close();
}
