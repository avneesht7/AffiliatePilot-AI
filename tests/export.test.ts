import { describe, expect, it } from "vitest";
import type { Article } from "@/lib/content/schema";
import { articleToCmsJson, articleToHtml, articleToMarkdown, safeUrl, seoMetadataText } from "@/lib/export/article";

const a: Article = {
  title: "Acme Buds Pro guide", h1: "Acme <Buds> Pro", metaTitle: "Acme Buds Pro | Guide", metaDescription: 'Desc with "quotes"', slug: "acme-buds-pro",
  primaryKeyword: "acme buds", secondaryKeywords: ["anc"], category: "Audio", tags: ["earbuds"], excerpt: "Short",
  introduction: "Intro **bold** <script>alert(1)</script>\n\n- one\n- two", productOverview: "Overview", featuresAndBenefits: [{ feature: "ANC", benefit: "Quiet" }],
  pros: ["Long battery"], cons: ["No wireless charging"], idealFor: ["Commuters"], notIdealFor: ["Audiophiles"],
  buyingConsiderations: [{ title: "Fit", detail: "Try tips" }], alternatives: [], finalRecommendation: "Good pick.",
  faqs: [{ question: "Waterproof?", answer: "IPX4 per maker." }], ctaText: "Check the latest price", ctaButtonLabel: "View deal",
  imageAltText: "Acme buds", ogTitle: "OG", ogDescription: "OGD", productName: "Acme Buds Pro",
  specifications: [{ label: "Battery | total", value: "30 h", sourceUrl: null }], affiliateUrl: "javascript:alert(1)",
  affiliateDisclosure: "We may earn a commission.", sources: [{ title: "Acme", url: "https://acme.example/x", domain: "acme.example", isOfficial: true }],
  language: "English", targetCountry: "India", contentType: "product-overview", wordCount: 800, generatedAt: "2026-12-12T00:00:00Z", model: "m",
};

describe("article exports", () => {
  it("markdown has front matter, spec table, disclosure and sources", () => {
    const md = articleToMarkdown(a);
    expect(md.startsWith("---\ntitle:")).toBe(true);
    expect(md).toContain("| Battery \\| total | 30 h |");
    expect(md).toContain("We may earn a commission.");
    expect(md).toContain("1. [Acme](https://acme.example/x) (official)");
    expect(md).not.toContain("javascript:"); // unsafe affiliate URL neutralised
  });

  it("HTML is sanitized: model text escaped, only safe links", () => {
    const html = articleToHtml(a);
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("<h1>Acme &lt;Buds&gt; Pro</h1>");
    expect(html).toContain("<strong>bold</strong>");
    expect(html).toContain("<ul><li>one</li><li>two</li></ul>");
    expect(html).toContain('content="Desc with &quot;quotes&quot;"');
    expect(html).not.toMatch(/href="javascript/i);
    expect(html).toContain('href="#"');
  });

  it("CMS JSON is a draft post with slug object and approval time", () => {
    const j = articleToCmsJson(a, "2026-12-12T01:00:00Z");
    expect(j).toMatchObject({ _type: "post", status: "draft", slug: { _type: "slug", current: "acme-buds-pro" }, meta: { approvedAt: "2026-12-12T01:00:00Z" } });
    expect(j.product.specifications).toHaveLength(1);
  });

  it("SEO text and URL guard", () => {
    expect(seoMetadataText(a)).toContain("Meta title: Acme Buds Pro | Guide");
    expect(safeUrl("data:text/html,x")).toBe("#");
    expect(safeUrl("https://ok.example/a")).toBe("https://ok.example/a");
  });
});
