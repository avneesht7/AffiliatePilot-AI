/**
 * Shared, non-secret application configuration.
 * Safe to import from both server and client code.
 */

export const APP_NAME = "AffiliatePilot AI";
export const APP_TAGLINE = "Product-to-Content Agent";
export const BRAND_NAME = "Recommendationwala";
export const BRAND_DOMAIN = "Recommendationwala.com";

/** Hackathon MVP guardrail: products processed per batch, sequentially. */
export const MAX_PRODUCTS_PER_BATCH = 3;

export const GENERATION_MODES = ["single", "bulk", "roundup"] as const;
export type GenerationMode = (typeof GENERATION_MODES)[number];

export const CONTENT_TYPES = [
  "buying-guide",
  "product-overview",
  "comparison",
  "listicle",
] as const;
export type ContentType = (typeof CONTENT_TYPES)[number];

export const DEFAULTS = {
  targetCountry: "India",
  language: "English",
  articleLength: { min: 800, max: 1200 },
  videoDurationSeconds: 15,
  contentType: "product-overview" as ContentType,
  videoAspectRatio: "9:16",
} as const;

export const AFFILIATE_DISCLOSURE =
  "Disclosure: Recommendationwala may earn a commission when you buy through links on this page, at no extra cost to you.";

export const NAV_ITEMS = [
  { href: "/", label: "Overview" },
  { href: "/create", label: "Create Content" },
  { href: "/content", label: "Generated Content" },
  { href: "/settings", label: "Settings" },
  { href: "/about", label: "About Project" },
] as const;
