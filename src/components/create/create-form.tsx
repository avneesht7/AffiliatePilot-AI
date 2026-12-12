"use client";

import { useState, type FormEvent } from "react";
import { CONTENT_TYPES, MAX_PRODUCTS_PER_BATCH, type ContentType, type GenerationMode } from "@/lib/config";
import { setAccessCode, startJob, useJobStore } from "@/lib/jobs/store";
import {
  ARTICLE_LENGTHS,
  type ArticleLength,
  generationRequestSchema,
  parseProductLines,
  VIDEO_DURATIONS,
} from "@/lib/schemas/input";
import { JobProgress } from "./job-progress";

const MODES: { value: GenerationMode; label: string; hint: string; disabled?: boolean }[] = [
  { value: "single", label: "Single Product", hint: "One article + one video" },
  { value: "bulk", label: "Bulk Products", hint: `Up to ${MAX_PRODUCTS_PER_BATCH}, one article + video each` },
  { value: "roundup", label: "Product Roundup", hint: "Available after the core pipeline", disabled: true },
];

const CONTENT_TYPE_LABEL: Record<ContentType, string> = {
  "buying-guide": "Buying guide",
  "product-overview": "Product overview",
  comparison: "Comparison",
  listicle: "Listicle",
};

const inputCls =
  "mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20";
const labelCls = "block text-sm font-medium text-slate-700";

export function CreateForm() {
  const { accessCode, runningJobId, jobs } = useJobStore();
  const [mode, setMode] = useState<GenerationMode>("single");
  const [single, setSingle] = useState("");
  const [bulk, setBulk] = useState("");
  const [affiliateUrl, setAffiliateUrl] = useState("");
  const [targetAudience, setTargetAudience] = useState("");
  const [targetCountry, setTargetCountry] = useState("India");
  const [language, setLanguage] = useState("English");
  const [articleLength, setArticleLength] = useState<ArticleLength>("standard");
  const [videoDuration, setVideoDuration] = useState(15);
  const [productImageUrl, setProductImageUrl] = useState("");
  const [contentType, setContentType] = useState<ContentType>("product-overview");
  const [errors, setErrors] = useState<string[]>([]);
  const [currentJobId, setCurrentJobId] = useState<string | null>(null);

  const bulkLines = parseProductLines(bulk);
  const running = runningJobId !== null;

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (running) return;
    const products = mode === "single" ? [single.trim()].filter(Boolean) : bulkLines;
    const issues: string[] = [];
    if (!accessCode) issues.push("Enter the demo access code.");
    const parsed = generationRequestSchema.safeParse({
      mode,
      products,
      options: {
        affiliateUrl,
        targetAudience,
        targetCountry,
        language,
        articleLength,
        videoDurationSeconds: videoDuration,
        productImageUrl,
        contentType,
      },
    });
    if (!parsed.success) {
      for (const i of parsed.error.issues) {
        const field = i.path.at(-1);
        issues.push(field && field !== "products" ? `${String(field)}: ${i.message}` : i.message);
      }
    }
    setErrors(issues);
    if (issues.length || !parsed.success) return;
    const jobId = startJob(parsed.data.mode, parsed.data.products, parsed.data.options);
    if (jobId) setCurrentJobId(jobId);
  }

  const currentJob = currentJobId ? jobs.find((j) => j.id === currentJobId) : undefined;

  return (
    <div className="space-y-6">
      <form onSubmit={onSubmit} className="space-y-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm" noValidate>
        <fieldset>
          <legend className={labelCls}>Generation mode</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            {MODES.map((m) => (
              <label
                key={m.value}
                className={`flex cursor-pointer flex-col rounded-lg border p-3 text-sm ${
                  m.disabled
                    ? "cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400"
                    : mode === m.value
                      ? "border-indigo-500 bg-indigo-50 ring-1 ring-indigo-500"
                      : "border-slate-200 hover:border-slate-300"
                }`}
              >
                <input
                  type="radio"
                  name="mode"
                  value={m.value}
                  checked={mode === m.value}
                  disabled={m.disabled}
                  onChange={() => setMode(m.value)}
                  className="sr-only"
                />
                <span className="font-medium">{m.label}</span>
                <span className="text-xs text-slate-500">{m.hint}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {mode === "single" ? (
          <div>
            <label htmlFor="single" className={labelCls}>
              Product name or URL <span className="text-rose-600">*</span>
            </label>
            <input
              id="single"
              className={inputCls}
              placeholder="e.g. Sony WH-1000XM5 or https://www.example.com/product"
              value={single}
              onChange={(e) => setSingle(e.target.value)}
              maxLength={300}
            />
          </div>
        ) : (
          <div>
            <div className="flex items-baseline justify-between">
              <label htmlFor="bulk" className={labelCls}>
                Products — one per line <span className="text-rose-600">*</span>
              </label>
              <span className={`text-xs ${bulkLines.length > MAX_PRODUCTS_PER_BATCH ? "text-rose-600" : "text-slate-500"}`}>
                {bulkLines.length}/{MAX_PRODUCTS_PER_BATCH}
              </span>
            </div>
            <textarea
              id="bulk"
              rows={4}
              className={inputCls}
              placeholder={"Sony WH-1000XM5\nBoAt Airdopes 141\nhttps://www.example.com/product"}
              value={bulk}
              onChange={(e) => setBulk(e.target.value)}
            />
          </div>
        )}

        <details className="group rounded-lg border border-slate-200 p-4">
          <summary className="cursor-pointer text-sm font-medium text-slate-700">Optional content settings</summary>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="aff" className={labelCls}>Affiliate URL</label>
              <input id="aff" className={inputCls} placeholder="https://…" value={affiliateUrl} onChange={(e) => setAffiliateUrl(e.target.value)} />
            </div>
            <div>
              <label htmlFor="img" className={labelCls}>Authorized product image URL</label>
              <input id="img" className={inputCls} placeholder="https://… (you have rights to use)" value={productImageUrl} onChange={(e) => setProductImageUrl(e.target.value)} />
            </div>
            <div>
              <label htmlFor="aud" className={labelCls}>Target audience</label>
              <input id="aud" className={inputCls} placeholder="e.g. college students, frequent travellers" value={targetAudience} onChange={(e) => setTargetAudience(e.target.value)} maxLength={200} />
            </div>
            <div>
              <label htmlFor="ctype" className={labelCls}>Content type</label>
              <select id="ctype" className={inputCls} value={contentType} onChange={(e) => setContentType(e.target.value as ContentType)}>
                {CONTENT_TYPES.map((c) => (
                  <option key={c} value={c}>{CONTENT_TYPE_LABEL[c]}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="country" className={labelCls}>Target country</label>
              <input id="country" className={inputCls} value={targetCountry} onChange={(e) => setTargetCountry(e.target.value)} maxLength={60} />
            </div>
            <div>
              <label htmlFor="lang" className={labelCls}>Content language</label>
              <input id="lang" className={inputCls} value={language} onChange={(e) => setLanguage(e.target.value)} maxLength={40} />
            </div>
            <div>
              <label htmlFor="len" className={labelCls}>Article length</label>
              <select id="len" className={inputCls} value={articleLength} onChange={(e) => setArticleLength(e.target.value as ArticleLength)}>
                {Object.entries(ARTICLE_LENGTHS).map(([k, v]) => (
                  <option key={k} value={k}>{v.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="dur" className={labelCls}>Video duration</label>
              <select id="dur" className={inputCls} value={videoDuration} onChange={(e) => setVideoDuration(Number(e.target.value))}>
                {VIDEO_DURATIONS.map((d) => (
                  <option key={d} value={d}>{d} seconds</option>
                ))}
              </select>
            </div>
          </div>
        </details>

        <div className="flex flex-col gap-4 border-t border-slate-100 pt-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="sm:w-64">
            <label htmlFor="code" className={labelCls}>
              Demo access code <span className="text-rose-600">*</span>
            </label>
            <input
              id="code"
              type="password"
              autoComplete="off"
              className={inputCls}
              value={accessCode}
              onChange={(e) => setAccessCode(e.target.value)}
            />
          </div>
          <button
            type="submit"
            disabled={running}
            className="inline-flex items-center justify-center rounded-md bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {running ? "Generating…" : "Generate Content"}
          </button>
        </div>

        {errors.length > 0 && (
          <ul role="alert" className="list-disc space-y-1 rounded-md bg-rose-50 p-3 pl-8 text-sm text-rose-700">
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        )}
        <p className="text-xs text-slate-500">
          Research → article → video script &amp; social copy. Render the MP4 from the Video &amp; social tab.
        </p>
      </form>

      {currentJob && <JobProgress job={currentJob} />}
    </div>
  );
}
