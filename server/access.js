import { createHash, timingSafeEqual } from "node:crypto";

const digest = (value) => createHash("sha256").update(value).digest();

// A stable family ID lets a parent rotate a code without losing their library.
export function familyAccess(value, limit = 20, database) {
  const entries = (value || "").split(",").map((s) => s.trim().split(":"));
  const codes = entries.map((entry) => entry.at(-1));
  const ids = entries.map((entry) => (entry.length === 2 ? entry[0] : null));
  if (
    entries.some((e) => e.length > 2) ||
    ids.some((id) => id !== null && !/^[a-z0-9_-]{1,64}$/.test(id)) ||
    (database && ids.includes(null)) ||
    new Set(ids.filter(Boolean)).size !== ids.filter(Boolean).length
  )
    throw Error(
      "Use unique family-id:code pairs in PIANO_TUTOR_CODES for PostgreSQL.",
    );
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
  const families = codes.map((code, i) => ({
    id: ids[i],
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
      if (database) return database.reserve(family.id, limit);
      family.usage = family.usage.filter((time) => time > now - 86400000);
      if (family.usage.length >= limit) return false;
      family.usage.push(now);
      return true;
    },
  };
}
