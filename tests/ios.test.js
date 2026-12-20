import assert from "node:assert/strict";
import test from "node:test";

import { apiOrigin } from "../scripts/ios-build.js";
import { scanRoute } from "../server/scan.js";
import { tutorRoute } from "../server/tutor.js";

test("iPhone defaults to local-only and accepts only an HTTPS API origin", () => {
  assert.equal(apiOrigin(), "");
  assert.equal(
    apiOrigin("https://piano.example.org/"),
    "https://piano.example.org",
  );
  for (const url of [
    "http://example.org",
    "https://key@example.org",
    "https://example.org/api",
    "https://example.org/?token=test",
    "https://example.org/#key",
    "no-url",
  ])
    assert.throws(() => apiOrigin(url));
});

test("iPhone API access requires opt-in and only permits the bundled origin", async (t) => {
  const before = process.env.PIANO_IOS_API;
  delete process.env.PIANO_IOS_API;
  t.after(() => {
    if (before === undefined) delete process.env.PIANO_IOS_API;
    else process.env.PIANO_IOS_API = before;
  });
  const scan = scanRoute(
    () => assert.fail(),
    () => true,
  );
  const tutor = tutorRoute({ key: "fake", provider: () => assert.fail() });
  const app = "capacitor://localhost";
  for (const route of [scan, tutor]) {
    async function request(method, origin = app) {
      const req = {
        method,
        headers: { origin, "sec-fetch-site": "cross-site" },
      };
      const headers = new Headers();
      let status;
      await route(req, {
        setHeader: (key, value) => headers.set(key, value),
        writeHead(code, more = {}) {
          status = code;
          for (const [key, value] of Object.entries(more))
            headers.set(key, value);
        },
        end() {},
      });
      return { status, headers };
    }
    delete process.env.PIANO_IOS_API;
    assert.equal((await request("OPTIONS")).status, 403);
    assert.equal((await request("POST")).status, 403);
    process.env.PIANO_IOS_API = "on";
    const preflight = await request("OPTIONS");
    assert.equal(preflight.status, 204);
    assert.match(
      preflight.headers.get("access-control-allow-headers"),
      /X-Page-Encoding/,
    );
    for (const res of [
      preflight,
      await request("GET"),
      await request("POST"),
    ]) {
      assert.equal(res.headers.get("access-control-allow-origin"), app);
      assert.equal(res.headers.get("vary"), "Origin");
    }
    assert.equal((await request("POST")).status, 415);
    for (const origin of [
      "null",
      "capacitor://localhost.example",
      "https://other.example",
    ]) {
      const denied = await request("POST", origin);
      assert.equal(denied.status, 403);
      assert.equal(denied.headers.get("access-control-allow-origin"), null);
    }
  }
});
