import "server-only";
import { z } from "zod";

/**
 * Server-only environment access. Importing this module from a Client
 * Component fails the build (via `server-only`), so secrets never reach
 * the browser bundle.
 */

const optionalSecret = z
  .string()
  .trim()
  .transform((v) => (v.length === 0 ? undefined : v))
  .optional();

const positiveInt = (fallback: number) =>
  z.coerce.number().int().positive().catch(fallback);

const envSchema = z.object({
  GROQ_API_KEY: optionalSecret,
  GROQ_MODEL: z.string().trim().min(1).catch("openai/gpt-oss-120b"),
  TAVILY_API_KEY: optionalSecret,
  CREATOMATE_API_KEY: optionalSecret,
  DEMO_ACCESS_CODE: optionalSecret.refine(
    (v) => v === undefined || v.length >= 6,
    "DEMO_ACCESS_CODE must be at least 6 characters",
  ),
  DAILY_GENERATION_LIMIT: positiveInt(20),
  DAILY_RENDER_LIMIT: positiveInt(10),
});

export type ServerEnv = z.infer<typeof envSchema>;

/** Parse at call time (not module load) so values reflect the runtime environment. */
export function getServerEnv(): ServerEnv {
  const parsed = envSchema.safeParse({
    GROQ_API_KEY: process.env.GROQ_API_KEY,
    GROQ_MODEL: process.env.GROQ_MODEL,
    TAVILY_API_KEY: process.env.TAVILY_API_KEY,
    CREATOMATE_API_KEY: process.env.CREATOMATE_API_KEY,
    DEMO_ACCESS_CODE: process.env.DEMO_ACCESS_CODE,
    DAILY_GENERATION_LIMIT: process.env.DAILY_GENERATION_LIMIT,
    DAILY_RENDER_LIMIT: process.env.DAILY_RENDER_LIMIT,
  });
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ");
    throw new Error(`Invalid server environment configuration: ${issues}`);
  }
  return parsed.data;
}

export type IntegrationKey = "groq" | "tavily" | "creatomate" | "accessCode";

export interface IntegrationStatus {
  key: IntegrationKey;
  label: string;
  purpose: string;
  configured: boolean;
  /** Non-secret hint when a configured key has an unexpected format. */
  formatWarning?: string;
}

/** Known key prefixes — checked without ever exposing the value. */
function prefixWarning(value: string | undefined, prefix: string, provider: string): string | undefined {
  if (!value || value.startsWith(prefix)) return undefined;
  return `${provider} keys normally start with "${prefix}" — this value does not. Copy the key again from the ${provider} dashboard.`;
}

/** Booleans only — never return secret values. */
export function getIntegrationStatus(): IntegrationStatus[] {
  const env = getServerEnv();
  return [
    {
      key: "tavily",
      label: "Tavily",
      purpose: "Product research",
      configured: Boolean(env.TAVILY_API_KEY),
      formatWarning: prefixWarning(env.TAVILY_API_KEY, "tvly-", "Tavily"),
    },
    {
      key: "groq",
      label: "Groq",
      purpose: `Content generation (${env.GROQ_MODEL})`,
      configured: Boolean(env.GROQ_API_KEY),
      formatWarning: prefixWarning(env.GROQ_API_KEY, "gsk_", "Groq"),
    },
    {
      key: "creatomate",
      label: "Creatomate",
      purpose: "Vertical MP4 video rendering",
      configured: Boolean(env.CREATOMATE_API_KEY),
    },
    {
      key: "accessCode",
      label: "Demo access code",
      purpose: "Protects public generation endpoints",
      configured: Boolean(env.DEMO_ACCESS_CODE),
    },
  ];
}
