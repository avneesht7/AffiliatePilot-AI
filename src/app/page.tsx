import Link from "next/link";
import { Suspense } from "react";
import { Card, PageHeader } from "@/components/ui/primitives";
import { IntegrationStatusList, IntegrationStatusSkeleton } from "@/components/settings/integration-status";
import { BRAND_NAME, MAX_PRODUCTS_PER_BATCH } from "@/lib/config";

const PIPELINE = [
  { step: "1", title: "Research", body: "Tavily finds official specs, features and sources. Ambiguous products are flagged for clarification." },
  { step: "2", title: "Write", body: "Groq drafts an SEO article with specs table, pros/cons, FAQs and disclosure — validated with Zod." },
  { step: "3", title: "Render", body: "Creatomate renders a 9:16 MP4 from authorized images. Status is polled until the real file is ready." },
  { step: "4", title: "Review & export", body: "You edit, approve and export Markdown, HTML, JSON and MP4. Nothing is auto-published." },
];

const MODES = [
  { name: "Single Product", body: "One article + one video." },
  { name: "Bulk Products", body: `Up to ${MAX_PRODUCTS_PER_BATCH} products, one article + video each, processed sequentially.` },
  { name: "Product Roundup", body: "One comparison article + one combined video." },
];

export default function OverviewPage() {
  return (
    <>
      <PageHeader
        title="Overview"
        description={`Turn product names or URLs into researched affiliate articles and vertical videos for ${BRAND_NAME}.`}
        actions={
          <Link
            href="/create"
            className="inline-flex items-center justify-center rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500"
          >
            Create content
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {PIPELINE.map((p) => (
          <Card key={p.step}>
            <p className="text-xs font-semibold text-indigo-600">Step {p.step}</p>
            <p className="mt-1 font-semibold text-slate-900">{p.title}</p>
            <p className="mt-2 text-sm text-slate-600">{p.body}</p>
          </Card>
        ))}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card title="Generation modes">
          <ul className="space-y-3">
            {MODES.map((m) => (
              <li key={m.name}>
                <p className="text-sm font-medium text-slate-900">{m.name}</p>
                <p className="text-sm text-slate-600">{m.body}</p>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="System status" description="API credentials stay server-side; only configured/missing is shown.">
          <Suspense fallback={<IntegrationStatusSkeleton />}>
            <IntegrationStatusList />
          </Suspense>
        </Card>
      </div>
    </>
  );
}
