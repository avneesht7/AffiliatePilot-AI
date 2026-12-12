import { connection } from "next/server";
import { Badge } from "@/components/ui/primitives";
import { getIntegrationStatus } from "@/lib/env";

/** Server Component: reads env at request time and renders booleans only. */
export async function IntegrationStatusList() {
  await connection();

  let integrations;
  try {
    integrations = getIntegrationStatus();
  } catch (err) {
    return (
      <p className="rounded-md bg-rose-50 p-3 text-sm text-rose-700">
        {err instanceof Error ? err.message : "Configuration error"}
      </p>
    );
  }

  return (
    <ul className="divide-y divide-slate-100">
      {integrations.map((i) => (
        <li key={i.key} className="flex items-center justify-between gap-4 py-3">
          <div>
            <p className="text-sm font-medium text-slate-900">{i.label}</p>
            <p className="text-xs text-slate-500">{i.purpose}</p>
            {i.formatWarning && <p className="mt-1 text-xs text-rose-700">{i.formatWarning}</p>}
          </div>
          {!i.configured ? <Badge tone="warning">Missing</Badge> : i.formatWarning ? <Badge tone="danger">Check key</Badge> : <Badge tone="success">Configured</Badge>}
        </li>
      ))}
    </ul>
  );
}

export function IntegrationStatusSkeleton() {
  return (
    <ul className="divide-y divide-slate-100" aria-busy="true">
      {[0, 1, 2, 3].map((n) => (
        <li key={n} className="flex items-center justify-between py-3">
          <div className="h-8 w-48 animate-pulse rounded bg-slate-100" />
          <div className="h-5 w-20 animate-pulse rounded-full bg-slate-100" />
        </li>
      ))}
    </ul>
  );
}
