import { z } from "zod";
import { GroqError } from "@/lib/ai/groq";
import { generateContent, GenerationInputError } from "@/lib/content/generate";
import { getServerEnv } from "@/lib/env";
import { productResearchSchema } from "@/lib/research/schema";
import { contentOptionsSchema } from "@/lib/schemas/input";
import { checkAccess, clientIp } from "@/lib/security/access";
import { jsonError, rateLimited, readJson, RequestError } from "@/lib/security/http";
import { limiters } from "@/lib/security/rate-limit";

export const maxDuration = 300;

const bodySchema = z.object({ research: productResearchSchema, options: contentOptionsSchema });

/** Generate article + video plan + social copy for one researched product. */
export async function POST(request: Request) {
  const access = checkAccess(request);
  if (!access.ok) return jsonError(access.status, access.message);

  const env = getServerEnv();
  if (!env.GROQ_API_KEY) return jsonError(503, "Content generation is unavailable: GROQ_API_KEY is not configured.");

  let body: unknown;
  try {
    body = await readJson(request, 250_000);
  } catch (err) {
    if (err instanceof RequestError) return jsonError(err.status, err.message);
    throw err;
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, "Invalid request", { issues: parsed.error.issues.slice(0, 10).map((i) => ({ path: i.path.join("."), message: i.message })) });
  }

  const ip = limiters.researchPerIp.hit(clientIp(request));
  if (!ip.allowed) return rateLimited(ip.retryAfterSeconds);

  try {
    const content = await generateContent(parsed.data.research, parsed.data.options, { groqApiKey: env.GROQ_API_KEY, groqModel: env.GROQ_MODEL });
    return Response.json(content);
  } catch (err) {
    if (err instanceof GenerationInputError) return jsonError(422, err.message);
    if (err instanceof GroqError) return jsonError(502, `AI provider error: ${err.message}`);
    console.error("[generate] unexpected error", err);
    return jsonError(500, "Unexpected error while generating content.");
  }
}
