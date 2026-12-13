const PUBLISHABLE_KEY_PREFIX = "sb_publishable_";
const PUBLISHABLE_KEY_SUFFIX = /^[A-Za-z0-9_-]{20,}$/;
const BASE64URL_SEGMENT = /^[A-Za-z0-9_-]+$/;

function decodeJwtJsonSegment(segment) {
  if (!BASE64URL_SEGMENT.test(segment)) {
    throw new Error("malformed JWT segment");
  }
  const parsed = JSON.parse(
    Buffer.from(segment, "base64url").toString("utf8")
  );
  if (
    !parsed ||
    typeof parsed !== "object" ||
    Array.isArray(parsed)
  ) {
    throw new Error("malformed JWT JSON");
  }
  return parsed;
}

export function assertSupabasePublicKey(key) {
  if (typeof key !== "string" || key.length > 4096) {
    throw new Error("Staging Supabase key must be a supported public key.");
  }

  if (key.startsWith(PUBLISHABLE_KEY_PREFIX)) {
    const suffix = key.slice(PUBLISHABLE_KEY_PREFIX.length);
    if (!PUBLISHABLE_KEY_SUFFIX.test(suffix)) {
      throw new Error("Staging Supabase key must be a supported public key.");
    }
    return "publishable";
  }

  if (key.startsWith("sb_secret_")) {
    throw new Error("Secret Supabase keys are prohibited in browser config.");
  }

  const segments = key.split(".");
  if (
    segments.length !== 3 ||
    segments.some(segment => !BASE64URL_SEGMENT.test(segment))
  ) {
    throw new Error("Staging Supabase key must be a supported public key.");
  }

  let header;
  let claims;
  try {
    header = decodeJwtJsonSegment(segments[0]);
    claims = decodeJwtJsonSegment(segments[1]);
  } catch {
    throw new Error("Staging Supabase key must be a supported public key.");
  }

  if (
    typeof header.alg !== "string" ||
    !header.alg ||
    (header.typ !== undefined && typeof header.typ !== "string")
  ) {
    throw new Error("Staging Supabase key must be a supported public key.");
  }

  if (claims.role !== "anon") {
    throw new Error("Legacy browser JWT must have the exact anon role.");
  }
  return "legacy-anon";
}
