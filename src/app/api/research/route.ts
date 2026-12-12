import { GroqError } from "@/lib/ai/groq";
import { getServerEnv } from "@/lib/env";
import { researchProduct, ResearchInputError } from "@/lib/research/pipeline";
import { TavilyError } from "@/lib/research/tavily";
import { researchRequestSchema } from "@/lib/schemas/input";
import { checkAccess, clientIp } from "@/lib/security/access";
import { jsonError, rateLimited, readJson, RequestError } from "@/lib/security/http";
import { limiters } from "@/lib/security/rate-limit";

export const maxDuration = 120;

/**
 * Research ONE product. Batches are run sequentially by the client so each
 * product gets its own progress state and API usage stays controlled.
 */
export async function POST(request: Request) {
  const access = checkAccess(request);
  if (!access.ok) return jsonError(access.status, access.message);

  const env = getServerEnv();
  if (!env.TAVILY_API_KEY || !env.GROQ_API_KEY) {
    return jsonError(503, "Research is unavailable: TAVILY_API_KEY and GROQ_API_KEY must be configured on the server.");
  }

  let body: unknown;
  try {
    body = await readJson(request);
  } catch (err) {
    if (err instanceof RequestError) return jsonError(err.status, err.message);
    throw err;
  }
  const parsed = researchRequestSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, "Invalid request", {
      issues: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    });
  }

  // Check limits only after validation so malformed requests don't burn budget.
  const ip = limiters.researchPerIp.hit(clientIp(request));
  if (!ip.allowed) return rateLimited(ip.retryAfterSeconds);
  const daily = limiters.dailyGeneration.hit("global", env.DAILY_GENERATION_LIMIT);
  if (!daily.allowed) return rateLimited(daily.retryAfterSeconds, "Daily demo generation limit reached. Please try again tomorrow.");

  try {
    const research = await researchProduct(parsed.data.product, parsed.data.options, {
      tavilyApiKey: env.TAVILY_API_KEY,
      groqApiKey: env.GROQ_API_KEY,
      groqModel: env.GROQ_MODEL,
    });
    return Response.json({ research, remainingToday: daily.remaining });
  } catch (err) {
    if (err instanceof ResearchInputError) return jsonError(422, err.message);
    if (err instanceof TavilyError) return jsonError(502, `Research provider error: ${err.message}`);
    if (err instanceof GroqError) return jsonError(502, `AI provider error: ${err.message}`);
    console.error("[research] unexpected error", err);
    return jsonError(500, "Unexpected error while researching this product.");
  }
}
