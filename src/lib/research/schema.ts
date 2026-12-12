import { z } from "zod";

/**
 * What the LLM must return when extracting facts from research sources.
 * All fields required / nullable (no optionals) so it works with strict JSON schema mode.
 */
export const researchExtractionSchema = z.object({
  status: z
    .enum(["ok", "ambiguous", "insufficient"])
    .describe("ok = exact product identified with enough facts; ambiguous = multiple distinct products/models match; insufficient = too little reliable information"),
  product: z.object({
    name: z.string().describe("Full product name as the manufacturer writes it"),
    brand: z.string().nullable(),
    model: z.string().nullable().describe("Exact model number/variant, null if not stated in sources"),
    category: z.string().nullable(),
  }),
  confidence: z.enum(["high", "medium", "low"]),
  clarification: z
    .object({
      question: z.string(),
      candidates: z.array(z.string()).describe("Distinct specific products/models the user may mean"),
    })
    .nullable()
    .describe("Required when status is ambiguous, otherwise null"),
  summary: z.string().describe("2-3 sentence neutral factual summary"),
  specifications: z.array(
    z.object({
      label: z.string(),
      value: z.string(),
      sourceIndex: z.number().int().nullable().describe("Index [n] of the source that states this spec"),
    }),
  ),
  features: z.array(z.object({ title: z.string(), detail: z.string() })),
  benefits: z.array(z.string()),
  limitations: z.array(z.string()).describe("Only limitations stated or clearly implied by sources"),
  targetAudiences: z.array(z.string()),
  alternatives: z.array(z.string()).describe("Competing product names mentioned in sources; empty if none"),
  officialSourceIndices: z.array(z.number().int()).describe("Indices of sources published by the manufacturer/brand"),
  missingInformation: z.array(z.string()).describe("Important facts that could not be verified from sources"),
});
export type ResearchExtraction = z.infer<typeof researchExtractionSchema>;

export const researchSourceSchema = z.object({
  index: z.number().int(),
  title: z.string(),
  url: z.string(),
  domain: z.string(),
  isOfficial: z.boolean(),
  snippet: z.string(),
});
export type ResearchSource = z.infer<typeof researchSourceSchema>;

export const candidateImageSchema = z.object({
  url: z.string(),
  description: z.string().nullable(),
  /** Images found online are never assumed licensed; only user-supplied images are authorized. */
  authorized: z.boolean(),
  origin: z.enum(["user", "research"]),
});
export type CandidateImage = z.infer<typeof candidateImageSchema>;

/** Final research dossier returned to the client and fed into content generation. */
export const productResearchSchema = researchExtractionSchema
  .omit({ officialSourceIndices: true })
  .extend({
    input: z.string(),
    inputKind: z.enum(["name", "url"]),
    searchQuery: z.string(),
    sources: z.array(researchSourceSchema),
    images: z.array(candidateImageSchema),
    notes: z.array(z.string()).describe("Pipeline notes shown to the reviewer"),
    researchedAt: z.string(),
  });
export type ProductResearch = z.infer<typeof productResearchSchema>;
