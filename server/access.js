import { createHash, timingSafeEqual } from "node:crypto";

const digest = (value) => createHash("sha256").update(value).digest();

// Single-instance beta. Keep only digests and counters for configured
// invitations. Random, invalid codes cannot grow the table.
export function familyAccess(value, limit = 20) {
  const codes = value?.split(",").map((s) => s.trim());
  if (
    !codes?.length ||
    codes.some(
      (code) => /^sk-/i.test(code) || !/^[A-Za-z0-9_+/=-]{20,128}$/.test(code),
    ) ||
    new Set(codes).size !== codes.length
  )
    throw Error(
      "Set PIANO_TUTOR_CODES to unique random family codes of 20–128 base64 or base64url characters.",
    );
  if (!Number.isInteger(limit) || limit < 1 || limit > 1000)
    throw Error("PIANO_TUTOR_DAILY_LIMIT must be an integer from 1 to 1000.");
  const families = codes.map((code) => ({
    hash: digest("Bearer " + code),
    usage: [],
  }));
  return {
    authenticate(header) {
      if (typeof header !== "string" || header.length > 135) return;
      const hash = digest(header);
      return families.find((family) => timingSafeEqual(family.hash, hash));
    },
    reserve(family, now) {
      family.usage = family.usage.filter((time) => time > now - 86400000);
      if (family.usage.length >= limit) return false;
      family.usage.push(now);
      return true;
    },
  };
}
