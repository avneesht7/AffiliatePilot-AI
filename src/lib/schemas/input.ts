import { z } from "zod";
import { CONTENT_TYPES, DEFAULTS, GENERATION_MODES, MAX_PRODUCTS_PER_BATCH } from "@/lib/config";

/** Shared (client + server) validation for user input. */

const httpUrl = z
  .url({ protocol: /^https?$/, hostname: z.regexes.domain, error: "Enter a valid http(s) URL" })
  .max(2048);

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : undefined));

const optionalUrl = z
  .union([z.literal(""), httpUrl])
  .optional()
  .transform((v) => (v ? v : undefined));

export const ARTICLE_LENGTHS = {
  short: { label: "Short (500–800 words)", min: 500, max: 800 },
  standard: { label: `Standard (${DEFAULTS.articleLength.min}–${DEFAULTS.articleLength.max} words)`, min: 800, max: 1200 },
  long: { label: "Long (1,200–1,800 words)", min: 1200, max: 1800 },
} as const;
export type ArticleLength = keyof typeof ARTICLE_LENGTHS;

export const VIDEO_DURATIONS = [10, 15, 20, 30] as const;

export const productInputSchema = z
  .string()
  .trim()
  .min(2, "Enter a product name or URL")
  .max(300, "Keep each product under 300 characters");

export const contentOptionsSchema = z.object({
  affiliateUrl: optionalUrl,
  targetAudience: optionalText(200),
  targetCountry: z.string().trim().max(60).optional().transform((v) => v || DEFAULTS.targetCountry),
  language: z.string().trim().max(40).optional().transform((v) => v || DEFAULTS.language),
  articleLength: z.enum(["short", "standard", "long"]).default("standard"),
  videoDurationSeconds: z.coerce
    .number()
    .refine((n) => (VIDEO_DURATIONS as readonly number[]).includes(n), "Unsupported video duration")
    .default(DEFAULTS.videoDurationSeconds),
  productImageUrl: optionalUrl,
  contentType: z.enum(CONTENT_TYPES).default(DEFAULTS.contentType),
});
export type ContentOptions = z.output<typeof contentOptionsSchema>;
export type ContentOptionsInput = z.input<typeof contentOptionsSchema>;

export const generationRequestSchema = z
  .object({
    mode: z.enum(GENERATION_MODES),
    products: z.array(productInputSchema).min(1, "Enter at least one product name or URL").max(MAX_PRODUCTS_PER_BATCH, `Maximum ${MAX_PRODUCTS_PER_BATCH} products per batch`),
    options: contentOptionsSchema,
  })
  .superRefine((v, ctx) => {
    if (v.mode === "single" && v.products.length > 1) {
      ctx.addIssue({ code: "custom", path: ["products"], message: "Single mode takes exactly one product" });
    }
    if (v.mode === "roundup" && v.products.length < 2) {
      ctx.addIssue({ code: "custom", path: ["products"], message: "Roundup needs at least two products" });
    }
  });

/** Body for POST /api/research — one product per request (client runs batches sequentially). */
export const researchRequestSchema = z.object({
  product: productInputSchema,
  options: contentOptionsSchema,
});
export type ResearchRequest = z.input<typeof researchRequestSchema>;

/** Split a textarea into product lines, dropping blanks and duplicates. */
export function parseProductLines(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    const key = line.toLowerCase();
    if (line && !seen.has(key)) {
      seen.add(key);
      out.push(line);
    }
  }
  return out;
}
