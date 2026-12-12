import { connection } from "next/server";
import { getIntegrationStatus } from "@/lib/env";

/** Liveness + configuration check. Reports booleans only, never secret values. */
export async function GET() {
  await connection(); // read env at request time, not build time
  try {
    const integrations = getIntegrationStatus();
    return Response.json({
      status: "ok",
      integrations: Object.fromEntries(
        integrations.map((i) => [i.key, i.configured]),
      ),
      formatWarnings: integrations.filter((i) => i.formatWarning).map((i) => i.key),
      ready: integrations.every((i) => i.configured && !i.formatWarning),
    });
  } catch (err) {
    return Response.json(
      {
        status: "error",
        message: err instanceof Error ? err.message : "Configuration error",
      },
      { status: 500 },
    );
  }
}
