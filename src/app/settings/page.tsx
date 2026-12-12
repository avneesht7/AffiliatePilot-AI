import type { Metadata } from "next";
import { Suspense } from "react";
import { Card, PageHeader } from "@/components/ui/primitives";
import { IntegrationStatusList, IntegrationStatusSkeleton } from "@/components/settings/integration-status";
import { MAX_PRODUCTS_PER_BATCH } from "@/lib/config";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <>
      <PageHeader
        title="Settings"
        description="Integrations are configured through server environment variables (.env.local locally, Vercel project settings in production)."
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Integrations">
          <Suspense fallback={<IntegrationStatusSkeleton />}>
            <IntegrationStatusList />
          </Suspense>
        </Card>
        <Card title="Guardrails">
          <ul className="list-disc space-y-2 pl-5 text-sm text-slate-600">
            <li>Maximum {MAX_PRODUCTS_PER_BATCH} products per batch, processed sequentially.</li>
            <li>Generation endpoints require a server-validated demo access code.</li>
            <li>Video renders are never retried automatically and duplicate requests are blocked.</li>
            <li>API keys are never sent to the browser.</li>
            <li>Nothing is published to external platforms automatically.</li>
          </ul>
        </Card>
      </div>
    </>
  );
}
