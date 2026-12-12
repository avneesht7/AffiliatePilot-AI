import { afterEach, describe, expect, it, vi } from "vitest";
import type { VideoPlan } from "@/lib/content/schema";
import { createRender, getRender } from "@/lib/video/creatomate";
import { buildRenderScript } from "@/lib/video/renderscript";

afterEach(() => vi.unstubAllGlobals());

const plan: VideoPlan = {
  hook: "Meet Acme", ctaText: "Check the link for the latest price", instagramCaption: "", hashtags: [], youtubeTitle: "", youtubeDescription: "", youtubeTags: [],
  scenes: (["hook", "benefit", "features", "cta"] as const).map((purpose, i) => ({
    purpose, sceneNumber: i + 1, durationSeconds: [3, 4, 5, 3][i]!, onScreenText: `T${i}`, caption: `C${i}`, narration: "n", visual: "v",
    featureBullets: purpose === "features" ? ["A", "B"] : [],
  })),
  totalDurationSeconds: 15, brandName: "Recommendationwala", affiliateDisclosure: "d", narrationScript: "n",
  authorizedImageUrls: ["https://cdn.example.com/p.png"], generatedAt: "",
};

describe("buildRenderScript", () => {
  it("produces a 9:16 mp4 with 4 sequential scenes, transitions, brand, captions and disclosure", () => {
    const s = buildRenderScript(plan) as { width: number; height: number; duration: number; output_format: string; elements: Record<string, unknown>[] };
    expect([s.width, s.height, s.output_format, s.duration]).toEqual([1080, 1920, "mp4", 15]);
    expect(s.elements.map((e) => [e.time, e.duration])).toEqual([[0, 3], [3, 4], [7, 5], [12, 3]]);
    expect(s.elements[0]!.animations).toBeUndefined();
    expect((s.elements[1]!.animations as { transition: boolean }[])[0]!.transition).toBe(true);
    const json = JSON.stringify(s);
    expect(json).toContain("Recommendationwala");
    expect(json).toContain("commission");
    expect(json).toContain("https://cdn.example.com/p.png");
    expect(json).toContain("✓ A");
  });

  it("renders text-only scenes when no authorized image exists", () => {
    expect(JSON.stringify(buildRenderScript({ ...plan, authorizedImageUrls: [] }))).not.toContain('"type":"image"');
  });
});

describe("creatomate client", () => {
  it("posts to v2 renders with bearer auth and hides URL until success", async () => {
    const calls: [string, RequestInit][] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
      calls.push([url, init]);
      return url.endsWith("/renders")
        ? Response.json({ id: "11111111-1111-1111-1111-111111111111", status: "planned", url: "https://cdn/x.mp4" })
        : Response.json({ id: "11111111-1111-1111-1111-111111111111", status: "succeeded", url: "https://cdn/x.mp4", snapshot_url: "https://cdn/x.jpg" });
    }));
    const created = await createRender("key", { a: 1 });
    expect(calls[0]![0]).toBe("https://api.creatomate.com/v2/renders");
    expect((calls[0]![1].headers as Record<string, string>).Authorization).toBe("Bearer key");
    expect(JSON.parse(String(calls[0]![1].body))).toMatchObject({ a: 1 }); // top-level RenderScript
    expect(created.url).toBeNull(); // not ready → no URL exposed
    const done = await getRender("key", created.id);
    expect(done).toMatchObject({ status: "succeeded", url: "https://cdn/x.mp4", snapshotUrl: "https://cdn/x.jpg" });
  });

  it("surfaces failures with the provider message", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ id: "x", status: "failed", error_message: "Bad source" })));
    expect(await getRender("k", "x")).toMatchObject({ status: "failed", url: null, error: "Bad source" });
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 401 })));
    await expect(createRender("k", {})).rejects.toThrow(/401 \(invalid API key\)/);
  });
});
