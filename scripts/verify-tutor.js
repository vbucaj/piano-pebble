import { pathToFileURL } from "node:url";
import { apiOrigin } from "./ios-build.js";
import { parseExercise } from "../src/notation.js";
import { contextFor, validAdvice } from "../src/tutor/context.js";

export async function verifyTutor(origin, code, versioned = false) {
  const headers = { Origin: "capacitor://localhost" };
  const url = origin + (versioned ? "/api/v1/tutor" : "/api/tutor");
  async function check(path, expected, options = {}) {
    const r = await fetch(path, {
      headers,
      redirect: "error",
      signal: AbortSignal.timeout(90000),
      ...options,
    });
    if (
      r.status !== expected ||
      (path === url &&
        r.headers.get("access-control-allow-origin") !== headers.Origin)
    )
      throw Error(
        "Unexpected tutor status or iPhone access settings (" + r.status + ").",
      );
    return r;
  }
  await check(origin + "/healthz", 200);
  const info = await (await check(url, 200)).json();
  if (!info.available || !info.requiresCode)
    throw Error("Private tutor not configured.");
  const preflight = await check(url, 204, {
    method: "OPTIONS",
    headers: {
      ...headers,
      "Access-Control-Request-Method": "POST",
      "Access-Control-Request-Headers": "authorization, content-type",
    },
  });
  if (
    !/authorization/i.test(
      preflight.headers.get("access-control-allow-headers"),
    )
  )
    throw Error("Missing invitation support.");
  const context = contextFor(parseExercise("C4 D4 E4:2"), 1);
  const post = {
    method: "POST",
    body: JSON.stringify(context),
    headers: { ...headers, "Content-Type": "application/json" },
  };
  await check(url, 401, post);
  if (code) {
    post.headers.Authorization = "Bearer " + code;
    const result = await (await check(url, 200, post)).json();
    if (!validAdvice(result, context))
      throw Error("The tutor returned an invalid exercise.");
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const origin = apiOrigin(
    process.env.PIANO_BACKEND_ORIGIN || process.env.PIANO_IOS_TUTOR_ORIGIN,
  );
  if (!origin)
    throw Error(
      "Set PIANO_BACKEND_ORIGIN or PIANO_IOS_TUTOR_ORIGIN to the hosted HTTPS address.",
    );
  const live = process.argv.includes("--live");
  const code = live ? process.env.PIANO_TEST_CODE : undefined;
  if (live && (!code || /^sk-/i.test(code)))
    throw Error("Set PIANO_TEST_CODE to one family code.");
  await verifyTutor(origin, code, !!process.env.PIANO_BACKEND_ORIGIN);
  console.log(
    live
      ? "Tutor returned a valid practice plan for a synthetic measure."
      : "Tutor reachable. iPhone access and family protection passed. No AI call made.",
  );
}
