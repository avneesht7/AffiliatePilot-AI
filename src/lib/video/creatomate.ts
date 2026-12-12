import "server-only";
import { z } from "zod";

/** Creatomate REST API v2 (https://creatomate.com/docs/api/reference/create-a-render). */
const BASE = "https://api.creatomate.com/v2";

export const RENDER_STATUSES = ["planned", "waiting", "transcribing", "rendering", "succeeded", "failed"] as const;
export type RenderStatus = (typeof RENDER_STATUSES)[number];
export const TERMINAL: RenderStatus[] = ["succeeded", "failed"];

const renderSchema = z.object({
  id: z.string(),
  status: z.string(),
  url: z.string().nullish(),
  snapshot_url: z.string().nullish(),
  error_message: z.string().nullish(),
  errors: z.array(z.string()).nullish(),
  width: z.number().nullish(),
  height: z.number().nullish(),
  duration: z.number().nullish(),
});

export interface RenderInfo {
  id: string;
  status: RenderStatus;
  /** Only present when status === "succeeded". */
  url: string | null;
  snapshotUrl: string | null;
  error: string | null;
  width: number | null;
  height: number | null;
  duration: number | null;
}

export class CreatomateError extends Error {
  constructor(message: string, public readonly status?: number) {
    super(message);
  }
}

function toInfo(raw: unknown): RenderInfo {
  // v2 returns one object; tolerate an array (v1 shape) just in case.
  const r = renderSchema.parse(Array.isArray(raw) ? raw[0] : raw);
  const status = (RENDER_STATUSES as readonly string[]).includes(r.status) ? (r.status as RenderStatus) : "rendering";
  return {
    id: r.id,
    status,
    url: status === "succeeded" && r.url ? r.url : null, // never expose a URL before success
    snapshotUrl: status === "succeeded" ? (r.snapshot_url ?? null) : null,
    error: status === "failed" ? (r.error_message ?? "Render failed") : r.errors?.length ? r.errors.join("; ") : null,
    width: r.width ?? null,
    height: r.height ?? null,
    duration: r.duration ?? null,
  };
}

async function call(apiKey: string, path: string, init: RequestInit): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(30_000),
      cache: "no-store",
    });
  } catch (err) {
    throw new CreatomateError(`Creatomate request failed: ${err instanceof Error ? err.message : "network error"}`);
  }
  if (!res.ok) {
    let detail = "";
    try {
      const j = (await res.json()) as { message?: string; hint?: string };
      detail = (j.message ?? j.hint ?? "").slice(0, 300);
    } catch {
      /* ignore */
    }
    const hint = res.status === 401 ? "invalid API key" : res.status === 402 ? "insufficient credits" : res.status === 429 ? "rate limited" : "";
    throw new CreatomateError(`Creatomate returned ${res.status}${hint ? ` (${hint})` : ""}${detail ? `: ${detail}` : ""}`, res.status);
  }
  return res.json();
}

/** Submit a render. Called once per user action — never retried automatically (paid). */
export async function createRender(apiKey: string, source: Record<string, unknown>, metadata?: string): Promise<RenderInfo> {
  // Per the docs, RenderScript properties are sent at the top level of the request body.
  return toInfo(await call(apiKey, "/renders", { method: "POST", body: JSON.stringify({ ...source, metadata }) }));
}

export async function getRender(apiKey: string, id: string): Promise<RenderInfo> {
  return toInfo(await call(apiKey, `/renders/${encodeURIComponent(id)}`, { method: "GET" }));
}
