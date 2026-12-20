import assert from "node:assert/strict";
import test from "node:test";
import { gzipSync } from "node:zlib";
import { Readable } from "node:stream";
import { EventEmitter } from "node:events";
import { scanRoute } from "../server/scan.js";

const image = Buffer.alloc(200 * 100, 245);
async function send(handler, data, overrides = {}) {
  const req = Readable.from([data]);
  req.method = "POST";
  req.headers = {
    "content-type": "application/octet-stream",
    "x-page-width": "200",
    "x-page-height": "100",
    ...overrides,
  };
  const res = new EventEmitter();
  res.writeHead = (status, headers) => {
    res.status = status;
    res.headers = headers;
  };
  res.end = (str) => (res.body = JSON.parse(str));
  await handler(req, res);
  return res;
}
test("the photo endpoint accepts only a bounded, exact grayscale raster", async () => {
  let calls = 0;
  const route = scanRoute(
    async (pixels, w, h) => {
      calls++;
      assert.deepEqual(pixels, image);
      assert.equal(w, 200);
      assert.equal(h, 100);
      return "<score-partwise/>";
    },
    () => true,
  );
  const compressed = { "x-page-encoding": "gzip" };
  const result = await send(route, gzipSync(image), compressed);
  assert.equal(result.status, 200);
  assert.equal(result.headers["Cache-Control"], "no-store");
  assert.equal(result.body.xml, "<score-partwise/>");
  assert.equal((await send(route, image)).status, 200);
  assert.equal(
    (await send(route, image, { "sec-fetch-site": "cross-site" })).status,
    403,
  );
  assert.equal(
    (await send(route, image, { "content-type": "image/jpeg" })).status,
    415,
  );
  assert.equal(
    (await send(route, image, { "x-page-width": "-200" })).status,
    400,
  );
  assert.equal((await send(route, image.subarray(1))).status, 400);
  assert.equal((await send(route, Buffer.alloc(40000))).status, 413);
  assert.equal(
    (await send(route, gzipSync(Buffer.alloc(40000)), compressed)).status,
    400,
  );
  assert.equal(calls, 2);
});
test("an unavailable or busy reader does not start another scan", async () => {
  const disabled = scanRoute(
    () => assert.fail(),
    () => false,
  );
  assert.equal((await send(disabled, image)).status, 503);
  let release, started;
  const processing = new Promise((r) => {
    started = r;
  });
  const route = scanRoute(
    async () => {
      started();
      return new Promise((r) => {
        release = r;
      });
    },
    () => true,
  );
  const first = send(route, image);
  await processing;
  assert.equal((await send(route, image)).status, 429);
  release(null);
  assert.equal((await first).status, 422);
});
