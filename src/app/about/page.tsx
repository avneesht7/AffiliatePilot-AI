import type { Metadata } from "next";
import { Card, PageHeader } from "@/components/ui/primitives";
import { APP_NAME, BRAND_DOMAIN } from "@/lib/config";

export const metadata: Metadata = { title: "About Project" };

const STACK = [
  ["Next.js App Router + React + TypeScript", "Application & server API routes"],
  ["Tailwind CSS", "UI styling"],
  ["Tavily", "Product research with source URLs"],
  ["Groq", "Reasoning & structured content generation"],
  ["Zod", "Input and AI-output validation"],
  ["Creatomate (v2 renders, RenderScript)", "Real 9:16 MP4 rendering"],
  ["Vercel + GitHub", "Deployment & version control"],
];

export default function AboutPage() {
  return (
    <>
      <PageHeader
        title="About Project"
        description={`${APP_NAME} is a GTM agent that automates product research and content production for ${BRAND_DOMAIN}, an upcoming affiliate marketing site.`}
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Problem">
          <p className="text-sm text-slate-600">
            Affiliate marketers manually research products, write SEO articles and produce short-form videos. It is
            repetitive, expensive and hard to scale.
          </p>
        </Card>
        <Card title="Principles">
          <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600">
            <li>No fabricated prices, ratings, reviews or specifications.</li>
            <li>No claims of firsthand product testing.</li>
            <li>Only authorized images are used in videos.</li>
            <li>Human approval required before export.</li>
          </ul>
        </Card>
        <Card title="Technology" className="lg:col-span-2">
          <ul className="divide-y divide-slate-100">
            {STACK.map(([tech, role]) => (
              <li key={tech} className="flex flex-col py-2 text-sm sm:flex-row sm:justify-between">
                <span className="font-medium text-slate-900">{tech}</span>
                <span className="text-slate-500">{role}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
