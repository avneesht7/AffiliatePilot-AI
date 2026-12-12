import { describe, expect, it } from "vitest";
import { parseProductInput, slugNameFromUrl, tavilyCountry } from "@/lib/research/product-input";
import { contentOptionsSchema, generationRequestSchema, parseProductLines, researchRequestSchema } from "@/lib/schemas/input";

describe("parseProductInput", () => {
  it("treats plain text as a product name", () => {
    expect(parseProductInput("  Sony   WH-1000XM5 ")).toEqual({ kind: "name", query: "Sony WH-1000XM5" });
  });

  it("derives a name from an Amazon URL without marking it fetchable", () => {
    const p = parseProductInput("https://www.amazon.in/Sony-WH-1000XM5-Cancelling-Headphones-Black/dp/B09XS7JWHH?ref=x");
    expect(p.kind).toBe("url");
    if (p.kind !== "url") return;
    expect(p.isAmazon).toBe(true);
    expect(p.isMarketplace).toBe(true);
    expect(p.slugName).toBe("Sony WH 1000XM5 Cancelling Headphones Black");
  });

  it("returns null slug for Amazon short links", () => {
    const p = parseProductInput("https://amzn.in/d/abc123");
    expect(p.kind === "url" && p.isAmazon).toBe(true);
    expect(p.kind === "url" && p.slugName).toBeNull();
  });

  it("parses Flipkart-style /p/ URLs", () => {
    expect(slugNameFromUrl("https://www.flipkart.com/boat-airdopes-141-bluetooth/p/itm123")).toBe("boat airdopes 141 bluetooth");
  });

  it("flags manufacturer URLs as non-marketplace", () => {
    const p = parseProductInput("https://www.sony.co.in/headphones/products/wh-1000xm5");
    expect(p.kind === "url" && !p.isMarketplace && !p.isAmazon).toBe(true);
  });
});

describe("tavilyCountry", () => {
  it("maps common names and aliases", () => {
    expect(tavilyCountry("India")).toBe("india");
    expect(tavilyCountry("USA")).toBe("united states");
    expect(tavilyCountry("Narnia")).toBeUndefined();
  });
});

describe("input schemas", () => {
  it("applies India/English defaults", () => {
    const o = contentOptionsSchema.parse({});
    expect(o).toMatchObject({ targetCountry: "India", language: "English", articleLength: "standard", videoDurationSeconds: 15, contentType: "product-overview" });
    expect(o.affiliateUrl).toBeUndefined();
  });

  it("rejects non-http(s) and localhost URLs", () => {
    expect(contentOptionsSchema.safeParse({ affiliateUrl: "javascript:alert(1)" }).success).toBe(false);
    expect(contentOptionsSchema.safeParse({ productImageUrl: "http://localhost/x.png" }).success).toBe(false);
    expect(contentOptionsSchema.safeParse({ affiliateUrl: "https://amzn.to/abc" }).success).toBe(true);
  });

  it("rejects unsupported video durations", () => {
    expect(contentOptionsSchema.safeParse({ videoDurationSeconds: 45 }).success).toBe(false);
  });

  it("enforces max 3 products and single-mode cardinality", () => {
    expect(generationRequestSchema.safeParse({ mode: "bulk", products: ["a1", "b2", "c3", "d4"], options: {} }).success).toBe(false);
    expect(generationRequestSchema.safeParse({ mode: "single", products: ["a1", "b2"], options: {} }).success).toBe(false);
    expect(generationRequestSchema.safeParse({ mode: "bulk", products: ["a1", "b2"], options: {} }).success).toBe(true);
  });

  it("requires a product in research requests", () => {
    expect(researchRequestSchema.safeParse({ product: " ", options: {} }).success).toBe(false);
  });

  it("dedupes product lines case-insensitively", () => {
    expect(parseProductLines("A\n\n a \nB\r\n")).toEqual(["A", "B"]);
  });
});
