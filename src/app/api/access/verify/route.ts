import { checkAccess, clientIp } from "@/lib/security/access";
import { jsonError, rateLimited } from "@/lib/security/http";
import { limiters } from "@/lib/security/rate-limit";

/** Lets the UI confirm an access code before starting a run. */
export async function POST(request: Request) {
  const rl = limiters.accessVerifyPerIp.hit(clientIp(request));
  if (!rl.allowed) return rateLimited(rl.retryAfterSeconds, "Too many access-code attempts. Try again later.");

  const access = checkAccess(request);
  if (!access.ok) return jsonError(access.status, access.message);
  return Response.json({ ok: true });
}
