import { afterEach, describe, expect, it, vi } from "vitest";
import { accessCodeMatches, checkAccess } from "@/lib/security/access";
import { FixedWindowLimiter } from "@/lib/security/rate-limit";

afterEach(() => vi.unstubAllEnvs());

describe("access code", () => {
  it("compares in constant time and exactly", () => {
    expect(accessCodeMatches("demo-2026", "demo-2026")).toBe(true);
    expect(accessCodeMatches("demo-2025", "demo-2026")).toBe(false);
    expect(accessCodeMatches("", "demo-2026")).toBe(false);
  });

  it("fails closed when no code is configured", () => {
    vi.stubEnv("DEMO_ACCESS_CODE", "");
    const r = checkAccess(new Request("http://x", { headers: { "x-access-code": "anything" } }));
    expect(r).toMatchObject({ ok: false, status: 503 });
  });

  it("accepts the right header and rejects others", () => {
    vi.stubEnv("DEMO_ACCESS_CODE", "demo-2026");
    expect(checkAccess(new Request("http://x", { headers: { "x-access-code": "demo-2026" } })).ok).toBe(true);
    expect(checkAccess(new Request("http://x", { headers: { "x-access-code": "nope" } }))).toMatchObject({ status: 401 });
    expect(checkAccess(new Request("http://x"))).toMatchObject({ status: 401 });
  });
});

describe("FixedWindowLimiter", () => {
  it("blocks after the limit and resets after the window", () => {
    let t = 0;
    const l = new FixedWindowLimiter(2, 1000, () => t);
    expect(l.hit("ip").allowed).toBe(true);
    expect(l.hit("ip").allowed).toBe(true);
    const blocked = l.hit("ip");
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBe(1);
    expect(l.hit("other").allowed).toBe(true);
    t = 1001;
    expect(l.hit("ip").allowed).toBe(true);
  });

  it("honours a per-call limit override", () => {
    const l = new FixedWindowLimiter(100, 1000, () => 0);
    expect(l.hit("g", 1).allowed).toBe(true);
    expect(l.hit("g", 1).allowed).toBe(false);
  });
});
