import "server-only";
import { z } from "zod";

/** Groq chat completions (OpenAI-compatible) with Zod-validated structured output. */

const ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";

/** Models that support `response_format: json_schema` with `strict: true` on Groq. */
const STRICT_SCHEMA_MODELS = new Set(["openai/gpt-oss-120b", "openai/gpt-oss-20b"]);

export class GroqError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
    public readonly retryAfterSeconds?: number,
  ) {
    super(message);
  }
}

const UNSUPPORTED_KEYWORDS = new Set([
  "$schema", "minLength", "maxLength", "minItems", "maxItems", "pattern", "format",
  "minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum", "default", "multipleOf",
]);

/**
 * Convert JSON Schema to the strict-mode subset: every object closed and every
 * property required; validation keywords stripped (Zod re-validates afterwards).
 */
export function toStrictJsonSchema(schema: unknown): unknown {
  if (Array.isArray(schema)) return schema.map(toStrictJsonSchema);
  if (!schema || typeof schema !== "object") return schema;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(schema as Record<string, unknown>)) {
    if (UNSUPPORTED_KEYWORDS.has(k)) continue;
    out[k] = k === "properties" && v && typeof v === "object"
      ? Object.fromEntries(Object.entries(v).map(([pk, pv]) => [pk, toStrictJsonSchema(pv)]))
      : toStrictJsonSchema(v);
  }
  if (out.type === "object" && out.properties && typeof out.properties === "object") {
    out.required = Object.keys(out.properties);
    out.additionalProperties = false;
  }
  return out;
}

interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface StructuredRequest<T extends z.ZodType> {
  apiKey: string;
  model: string;
  schema: T;
  schemaName: string;
  system: string;
  user: string;
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
  /** gpt-oss reasoning budget; reasoning tokens count against maxTokens. */
  reasoningEffort?: "low" | "medium" | "high";
}

async function chat(
  apiKey: string,
  body: Record<string, unknown>,
  timeoutMs: number,
): Promise<string> {
  // Free-tier TPM limits are common: wait as instructed and retry (Groq calls are not paid renders).
  for (let attempt = 0; ; attempt++) {
    try {
      return await chatOnce(apiKey, body, timeoutMs);
    } catch (err) {
      // Strict-schema decoding occasionally fails server-side (400 "does not match the expected schema"); it is stochastic, so retry promptly.
      const schemaMiss = err instanceof GroqError && err.status === 400 && /expected schema|failed_generation/i.test(err.message);
      const wait = schemaMiss ? 0 : err instanceof GroqError && err.status === 429 ? err.retryAfterSeconds : undefined;
      if (wait === undefined || attempt >= 3 || wait > 65) throw err;
      await new Promise((r) => setTimeout(r, wait === 0 ? 500 : (wait + 1) * 1000));
    }
  }
}

async function chatOnce(
  apiKey: string,
  body: Record<string, unknown>,
  timeoutMs: number,
): Promise<string> {
  let res: Response;
  try {
    res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
  } catch (err) {
    throw new GroqError(`Groq request failed: ${err instanceof Error ? err.message : "network error"}`);
  }
  if (!res.ok) {
    let detail = "";
    try {
      const j = (await res.json()) as { error?: { message?: string } };
      detail = j.error?.message?.slice(0, 300) ?? "";
    } catch {
      /* ignore */
    }
    const header = Number(res.headers.get("retry-after"));
    const fromMsg = Number(detail.match(/try again in ([\d.]+)s/i)?.[1]);
    const retryAfter = Number.isFinite(header) && header > 0 ? header : Number.isFinite(fromMsg) ? fromMsg : res.status === 429 ? 10 : undefined;
    // Strip org identifiers / upsell links from the message.
    detail = detail.replace(/organization `[^`]+`/g, "organization").replace(/Need more tokens\?[\s\S]*/, "").trim();
    throw new GroqError(`Groq returned ${res.status}${detail ? `: ${detail}` : ""}`, res.status, retryAfter);
  }
  const json = (await res.json()) as { choices?: { message?: { content?: string | null } }[] };
  const content = json.choices?.[0]?.message?.content;
  if (!content) throw new GroqError("Groq returned an empty response");
  return content;
}

function parseJson(text: string): unknown {
  const trimmed = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/```$/, "");
  return JSON.parse(trimmed);
}

/**
 * Generate JSON matching `schema`. Uses strict JSON-schema decoding when the model
 * supports it, otherwise JSON mode. One repair attempt if validation fails.
 */
export async function generateStructured<T extends z.ZodType>(req: StructuredRequest<T>): Promise<z.infer<T>> {
  const jsonSchema = toStrictJsonSchema(z.toJSONSchema(req.schema, { target: "draft-7", unrepresentable: "any" }));
  const strict = STRICT_SCHEMA_MODELS.has(req.model);
  const messages: ChatMessage[] = [
    {
      role: "system",
      content: strict
        ? req.system
        : `${req.system}\n\nRespond ONLY with a JSON object matching this JSON Schema:\n${JSON.stringify(jsonSchema)}`,
    },
    { role: "user", content: req.user },
  ];
  const base = {
    model: req.model,
    temperature: req.temperature ?? 0.2,
    max_completion_tokens: req.maxTokens ?? 4096,
    ...(req.model.startsWith("openai/gpt-oss") ? { reasoning_effort: req.reasoningEffort ?? "low" } : {}),
    response_format: strict
      ? { type: "json_schema", json_schema: { name: req.schemaName, strict: true, schema: jsonSchema } }
      : { type: "json_object" },
  };
  const timeoutMs = req.timeoutMs ?? 60_000;

  let lastError = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    const content = await chat(req.apiKey, { ...base, messages }, timeoutMs);
    let candidate: unknown;
    try {
      candidate = parseJson(content);
    } catch {
      lastError = "Response was not valid JSON";
      messages.push({ role: "assistant", content }, { role: "user", content: "That was not valid JSON. Return only the corrected JSON object." });
      continue;
    }
    const parsed = req.schema.safeParse(candidate);
    if (parsed.success) return parsed.data;
    lastError = parsed.error.issues.slice(0, 5).map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    messages.push(
      { role: "assistant", content },
      { role: "user", content: `The JSON failed validation: ${lastError}. Return only the corrected JSON object.` },
    );
  }
  throw new GroqError(`AI output failed validation: ${lastError}`);
}
