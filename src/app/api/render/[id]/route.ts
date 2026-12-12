import { getServerEnv } from "@/lib/env";
import { checkAccess } from "@/lib/security/access";
import { jsonError } from "@/lib/security/http";
import { CreatomateError, getRender } from "@/lib/video/creatomate";

/** Protected status endpoint polled by the client. */
export async function GET(request: Request, ctx: RouteContext<"/api/render/[id]">) {
  const access = checkAccess(request);
  if (!access.ok) return jsonError(access.status, access.message);
  const env = getServerEnv();
  if (!env.CREATOMATE_API_KEY) return jsonError(503, "CREATOMATE_API_KEY is not configured.");

  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return jsonError(400, "Invalid render id");
  try {
    return Response.json(await getRender(env.CREATOMATE_API_KEY, id));
  } catch (err) {
    if (err instanceof CreatomateError) return jsonError(err.status === 404 ? 404 : 502, err.message);
    return jsonError(500, "Unexpected error while checking render status.");
  }
}
