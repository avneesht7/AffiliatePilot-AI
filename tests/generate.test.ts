import { afterEach, describe, expect, it, vi } from "vitest";
import { findForbiddenClaims, findUnsupportedNumbers } from "@/lib/content/consistency";
import { buildFactSheet, generateContent, sceneDurations } from "@/lib/content/generate";
import type { ArticleDraft, VideoPlanDraft } from "@/lib/content/schema";
import type { ProductResearch } from "@/lib/research/schema";
import { contentOptionsSchema } from "@/lib/schemas/input";

afterEach(() => vi.unstubAllGlobals());

const research: ProductResearch = {
  status: "ok",
  product: { name: "Acme Buds Pro", brand: "Acme", model: "AB-200", category: "Earbuds" },
  confidence: "high",
  clarification: null,
  summary: "True wireless earbuds with ANC.",
  specifications: [{ label: "Battery", value: "Up to 30 hours with case", sourceIndex: 0 }, { label: "Driver", value: "11 mm", sourceIndex: null }],
  features: [{ title: "ANC", detail: "Hybrid noise cancellation" }],
  benefits: ["Quieter commutes"],
  limitations: ["No wireless charging"],
  targetAudiences: ["Commuters"],
  alternatives: ["Rival Pods 2"],
  missingInformation: [],
  input: "Acme Buds Pro",
  inputKind: "name",
  searchQuery: "Acme Buds Pro",
  sources: [{ index: 0, title: "Acme", url: "https://acme.example/buds", domain: "acme.example", isOfficial: true, snippet: "" }],
  images: [{ url: "https://cdn.acme.example/buds.png", description: null, authorized: true, origin: "user" }],
  notes: [],
  researchedAt: "2026-12-12T00:00:00Z",
};

const words = (n: number) => Array.from({ length: n }, () => "word").join(" ");

const draft: ArticleDraft = {
  title: "Acme Buds Pro guide", h1: "Acme Buds Pro: what to know", metaTitle: "Acme Buds Pro Review Guide: Features, Battery & Who It Suits",
  metaDescription: "x".repeat(150), slug: "Acme Buds Pro!! Guide", primaryKeyword: "acme buds pro", secondaryKeywords: ["anc earbuds"],
  category: "Audio", tags: ["earbuds"], excerpt: "Short.", introduction: `Battery lasts up to 30 hours. ${words(250)}`,
  productOverview: words(250), featuresAndBenefits: [{ feature: "ANC", benefit: "Quiet" }], pros: ["Long battery"], cons: ["No wireless charging"],
  idealFor: ["Commuters"], notIdealFor: ["Audiophiles"], buyingConsiderations: [{ title: "Fit", detail: "Try sizes" }],
  alternatives: [{ name: "Rival Pods 2", note: "Similar" }, { name: "Made Up Phone", note: "hallucinated" }],
  finalRecommendation: `It offers 40 hours of playback. ${words(250)}`, faqs: [{ question: "Waterproof?", answer: "Not stated." }],
  ctaText: "Check the latest price", ctaButtonLabel: "View deal", imageAltText: "Acme Buds Pro", ogTitle: "Acme", ogDescription: "Acme buds",
};

const video: VideoPlanDraft = {
  hook: "Meet Acme Buds Pro",
  scenes: [
    { purpose: "cta", onScreenText: "Link in bio", caption: "Check the link", narration: "Check the link for the latest price.", visual: "logo", featureBullets: ["x"] },
    { purpose: "hook", onScreenText: "Acme Buds Pro", caption: "Quiet commutes", narration: "Meet Acme Buds Pro.", visual: "product", featureBullets: [] },
    { purpose: "benefit", onScreenText: "Up to 30 hours", caption: "Battery", narration: "Up to 30 hours with the case.", visual: "product", featureBullets: [] },
    { purpose: "features", onScreenText: "Why it stands out", caption: "Features", narration: "Hybrid ANC and 11 mm drivers. Only ₹1999!", visual: "card", featureBullets: ["ANC", "11 mm drivers", "Case", "extra"] },
  ],
  ctaText: "Check the link", instagramCaption: "New buds!", hashtags: ["#Acme Buds", "earbuds", "#earbuds", "#"], youtubeTitle: "Acme Buds Pro in 15s",
  youtubeDescription: "Quick look. We may earn a commission.", youtubeTags: ["acme"],
};

function mockGroq() {
  const bodies: Record<string, unknown>[] = [];
  vi.stubGlobal("fetch", vi.fn(async (_url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body)) as { response_format: { json_schema: { name: string } } };
    bodies.push(body);
    const payload = body.response_format.json_schema.name === "affiliate_article" ? draft : video;
    return Response.json({ choices: [{ message: { content: JSON.stringify(payload) } }] });
  }));
  return bodies;
}

const deps = { groqApiKey: "k", groqModel: "openai/gpt-oss-120b", now: () => new Date("2026-12-12T00:00:00Z") };

describe("generateContent", () => {
  it("builds article + video from one fact sheet and attaches verified data", async () => {
    const bodies = mockGroq();
    const out = await generateContent(research, contentOptionsSchema.parse({ affiliateUrl: "https://amzn.to/x" }), deps);

    // Specs/sources copied from research, not model output.
    expect(out.article.specifications).toEqual([
      { label: "Battery", value: "Up to 30 hours with case", sourceUrl: "https://acme.example/buds" },
      { label: "Driver", value: "11 mm", sourceUrl: null },
    ]);
    expect(out.article.sources[0]!.url).toBe("https://acme.example/buds");
    expect(out.article.slug).toBe("acme-buds-pro-guide");
    expect(out.article.alternatives.map((a) => a.name)).toEqual(["Rival Pods 2"]); // hallucinated alternative dropped
    expect(out.article.affiliateDisclosure).toMatch(/commission/);

    // Video: 4 ordered scenes, durations sum to target, bullets capped, disclosure added.
    expect(out.video.scenes.map((s) => s.purpose)).toEqual(["hook", "benefit", "features", "cta"]);
    expect(out.video.scenes.reduce((a, s) => a + s.durationSeconds, 0)).toBe(15);
    expect(out.video.scenes[2]!.featureBullets).toHaveLength(3);
    expect(out.video.scenes[3]!.featureBullets).toEqual([]);
    expect(out.video.instagramCaption).toMatch(/commission/);
    expect(out.video.hashtags).toEqual(["#AcmeBuds", "#earbuds"]);
    expect(out.video.authorizedImageUrls).toEqual(["https://cdn.acme.example/buds.png"]);

    // Consistency checker caught invented "40" hours and the ₹ price.
    expect(out.warnings.join("\n")).toMatch(/Article contains numbers not found in research: 40/);
    expect(out.warnings.join("\n")).toMatch(/₹1999|price/);

    // Both prompts share the same verified fact sheet; video prompt includes article claims.
    const users = bodies.map((b) => ((b as { messages: { content: string }[] }).messages[1]!.content));
    expect(users[0]).toContain(buildFactSheet(research));
    expect(users[1]).toContain(buildFactSheet(research));
    expect(users[1]).toContain("ARTICLE CLAIMS");
  });

  it("refuses to write from ambiguous or empty research", async () => {
    mockGroq();
    await expect(generateContent({ ...research, status: "ambiguous" }, contentOptionsSchema.parse({}), deps)).rejects.toThrow(/Research must be complete/);
    await expect(generateContent({ ...research, specifications: [], features: [] }, contentOptionsSchema.parse({}), deps)).rejects.toThrow(/no verified/);
  });
});

describe("helpers", () => {
  it("sceneDurations sums to total", () => {
    for (const t of [10, 15, 20, 30]) expect(sceneDurations(t).reduce((a, b) => a + b, 0)).toBe(t);
  });
  it("flags unsupported numbers but allows known ones", () => {
    expect(findUnsupportedNumbers(["30 hours, 1,200 mAh, 3 modes"], "battery 30 hours 1200 mah")).toEqual([]);
    expect(findUnsupportedNumbers(["45 hours"], "30 hours")).toEqual(["45"]);
  });
  it("detects prices, ratings and testing claims", () => {
    expect(findForbiddenClaims(["Rs. 2999 only", "rated 4.5/5", "we tested it"]).length).toBe(3);
    expect(findForbiddenClaims(["Check the latest price"]).length).toBe(0);
  });
});
