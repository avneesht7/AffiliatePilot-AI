import { createHash } from "node:crypto";
import { z } from "zod";
import { videoPlanSchema } from "@/lib/content/schema";
import { getServerEnv } from "@/lib/env";
import { checkAccess, clientIp } from "@/lib/security/access";
import { jsonError, rateLimited, readJson, RequestError } from "@/lib/security/http";
import { limiters } from "@/lib/security/rate-limit";
import { createRender, CreatomateError } from "@/lib/video/creatomate";
import { buildRenderScript } from "@/lib/video/renderscript";

export const maxDuration = 30;

const bodySchema = z.object({ video: videoPlanSchema });

/** Recently submitted plans → render id, to block duplicate paid renders (per instance). */
const recent = new Map<string, { id: string; at: number }>();
const DEDUPE_MS = 60 * 60 * 1000;

export async function POST(request: Request) {
  const access = checkAccess(request);
  if (!access.ok) return jsonError(access.status, access.message);
  const env = getServerEnv();
  if (!env.CREATOMATE_API_KEY) return jsonError(503, "Video rendering is unavailable: CREATOMATE_API_KEY is not configured.");

  let body: unknown;
  try {
    body = await readJson(request, 100_000);
  } catch (err) {
    if (err instanceof RequestError) return jsonError(err.status, err.message);
    throw err;
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return jsonError(400, "Invalid video plan");

  const plan = parsed.data.video;
  // Only https images supplied by the user may be rendered.
  if (plan.authorizedImageUrls.some((u) => !/^https:\/\//i.test(u))) return jsonError(400, "Authorized images must be https URLs.");

  const source = buildRenderScript(plan);
  const key = createHash("sha256").update(JSON.stringify(source)).digest("hex");
  const now = Date.now();
  for (const [k, v] of recent) if (now - v.at > DEDUPE_MS) recent.delete(k);
  const dup = recent.get(key);
  if (dup) return Response.json({ id: dup.id, status: "rendering", url: null, snapshotUrl: null, error: null, duplicate: true });

  const ip = limiters.researchPerIp.hit(clientIp(request));
  if (!ip.allowed) return rateLimited(ip.retryAfterSeconds);
  const daily = limiters.dailyRender.hit("global", env.DAILY_RENDER_LIMIT);
  if (!daily.allowed) return rateLimited(daily.retryAfterSeconds, "Daily video render limit reached. Please try again tomorrow.");

  try {
    const render = await createRender(env.CREATOMATE_API_KEY, source, "affiliatepilot");
    recent.set(key, { id: render.id, at: now });
    return Response.json(render);
  } catch (err) {
    if (err instanceof CreatomateError) return jsonError(502, err.message);
    console.error("[render] unexpected error", err);
    return jsonError(500, "Unexpected error while submitting the render.");
  }
}
