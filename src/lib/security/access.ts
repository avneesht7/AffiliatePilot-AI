import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { getServerEnv } from "@/lib/env";

export const ACCESS_CODE_HEADER = "x-access-code";

/** Constant-time comparison (hashing first equalises lengths). */
export function accessCodeMatches(provided: string, expected: string): boolean {
  const a = createHash("sha256").update(provided).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

export type AccessCheck =
  | { ok: true }
  | { ok: false; status: 401 | 503; message: string };

/** Fails closed: if no code is configured, generation is disabled. */
export function checkAccess(request: Request): AccessCheck {
  const expected = getServerEnv().DEMO_ACCESS_CODE;
  if (!expected) {
    return { ok: false, status: 503, message: "Generation is disabled: DEMO_ACCESS_CODE is not configured on the server." };
  }
  const provided = request.headers.get(ACCESS_CODE_HEADER)?.trim() ?? "";
  if (!provided || provided.length > 200 || !accessCodeMatches(provided, expected)) {
    return { ok: false, status: 401, message: "Invalid or missing demo access code." };
  }
  return { ok: true };
}

/** Best-effort client identifier for rate limiting (Vercel sets x-forwarded-for). */
export function clientIp(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]!.trim();
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}
