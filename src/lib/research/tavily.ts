import "server-only";
import { z } from "zod";

/** Minimal typed client for the Tavily Search & Extract APIs. */

const BASE = "https://api.tavily.com";

const searchResponseSchema = z.object({
  results: z
    .array(
      z.object({
        title: z.string().catch(""),
        url: z.string(),
        content: z.string().catch(""),
        score: z.number().catch(0),
      }),
    )
    .catch([]),
  images: z
    .array(
      z.union([
        z.string().transform((url) => ({ url, description: null as string | null })),
        z.object({ url: z.string(), description: z.string().nullish().transform((d) => d ?? null) }),
      ]),
    )
    .catch([]),
});
export type TavilySearchResponse = z.infer<typeof searchResponseSchema>;

const extractResponseSchema = z.object({
  results: z.array(z.object({ url: z.string(), raw_content: z.string().catch("") })).catch([]),
  failed_results: z.array(z.object({ url: z.string(), error: z.string().catch("") })).catch([]),
});
export type TavilyExtractResponse = z.infer<typeof extractResponseSchema>;

export interface TavilySearchParams {
  query: string;
  search_depth?: "basic" | "advanced";
  max_results?: number;
  chunks_per_source?: number;
  include_images?: boolean;
  include_image_descriptions?: boolean;
  include_domains?: string[];
  exclude_domains?: string[];
  country?: string;
}

export class TavilyError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
  ) {
    super(message);
  }
}

async function post(apiKey: string, path: string, body: unknown, timeoutMs: number): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
  } catch (err) {
    throw new TavilyError(`Tavily request failed: ${err instanceof Error ? err.message : "network error"}`);
  }
  if (!res.ok) {
    const hint =
      res.status === 401 ? "invalid API key" : res.status === 429 ? "rate limited" : res.status === 432 || res.status === 433 ? "plan/credit limit reached" : "request rejected";
    throw new TavilyError(`Tavily ${path} returned ${res.status} (${hint})`, res.status);
  }
  return res.json();
}

export async function tavilySearch(apiKey: string, params: TavilySearchParams): Promise<TavilySearchResponse> {
  const body = { topic: "general", ...params };
  if (!body.country) delete body.country;
  return searchResponseSchema.parse(await post(apiKey, "/search", body, 30_000));
}

export async function tavilyExtract(apiKey: string, urls: string[], query?: string): Promise<TavilyExtractResponse> {
  const body = { urls, query, extract_depth: "basic", format: "markdown", chunks_per_source: query ? 4 : undefined, timeout: 20 };
  return extractResponseSchema.parse(await post(apiKey, "/extract", body, 30_000));
}
