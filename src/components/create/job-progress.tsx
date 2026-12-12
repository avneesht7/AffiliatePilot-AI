"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/primitives";
import { ContentWorkspace } from "@/components/content/content-workspace";
import { generateForItem, retryItem, useJobStore } from "@/lib/jobs/store";
import { type Job, type JobItem, STATUS_LABEL } from "@/lib/jobs/types";

const TONE = {
  queued: "neutral",
  researching: "info",
  researched: "info",
  writing: "info",
  generated: "success",
  needs_clarification: "warning",
  insufficient: "warning",
  error: "danger",
} as const;

export function JobProgress({ job }: { job: Job }) {
  const done = job.items.filter((i) => !["queued", "researching", "writing"].includes(i.status)).length;
  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <header className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
        <h2 className="text-sm font-semibold text-slate-900">
          {job.mode === "single" ? "Single product" : job.mode === "bulk" ? "Bulk batch" : "Roundup"} ·{" "}
          {new Date(job.createdAt).toLocaleString()}
        </h2>
        <span className="text-xs text-slate-500">
          {done}/{job.items.length} processed
        </span>
      </header>
      <ol className="divide-y divide-slate-100">
        {job.items.map((item, idx) => (
          <ItemRow key={item.id} job={job} item={item} position={idx + 1} />
        ))}
      </ol>
    </section>
  );
}

function ItemRow({ job, item, position }: { job: Job; item: JobItem; position: number }) {
  const { runningJobId } = useJobStore();
  const [openOverride, setOpenOverride] = useState<boolean | null>(null);
  const open = openOverride ?? (item.status === "generated" || item.status === "needs_clarification");
  const setOpen = (fn: (o: boolean) => boolean) => setOpenOverride(fn(open));
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(item.input);
  const busy = runningJobId !== null;
  const canRetry = !busy && (item.status === "error" || item.status === "insufficient" || item.status === "needs_clarification");

  return (
    <li className="px-5 py-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">
          {position}
        </span>
        <p className="min-w-0 flex-1 truncate text-sm font-medium text-slate-900" title={item.input}>
          {item.research?.product.name || item.input}
        </p>
        <span className="inline-flex items-center gap-2">
          {(item.status === "researching" || item.status === "writing") && (
            <span className="h-3 w-3 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" aria-hidden />
          )}
          <Badge tone={TONE[item.status]}>{STATUS_LABEL[item.status]}</Badge>
        </span>
        {item.research && (
          <button type="button" onClick={() => setOpen((o) => !o)} className="text-xs font-medium text-indigo-600 hover:text-indigo-500">
            {open ? "Hide" : item.content ? "Open workspace" : "View research"}
          </button>
        )}
      </div>

      {item.error && <p className="mt-2 text-sm text-rose-700">{item.error}</p>}

      {item.status === "needs_clarification" && item.research?.clarification && (
        <div className="mt-3 rounded-md bg-amber-50 p-3 text-sm">
          <p className="font-medium text-amber-900">{item.research.clarification.question}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {item.research.clarification.candidates.map((c) => (
              <button
                key={c}
                type="button"
                disabled={busy}
                onClick={() => retryItem(job.id, item.id, c)}
                className="rounded-full border border-amber-300 bg-white px-3 py-1 text-xs font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-50"
              >
                {c}
              </button>
            ))}
          </div>
        </div>
      )}

      {!busy && item.status === "researched" && item.research?.status === "ok" && (
        <div className="mt-3">
          <button type="button" onClick={() => generateForItem(job.id, item.id)} className="rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500">
            {item.content ? "Regenerate article & video script" : "Generate article & video script"}
          </button>
        </div>
      )}

      {canRetry && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {editing ? (
            <>
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={300}
                className="min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                aria-label="Corrected product input"
              />
              <button
                type="button"
                onClick={() => {
                  if (retryItem(job.id, item.id, draft)) setEditing(false);
                }}
                className="rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
              >
                Research again
              </button>
            </>
          ) : (
            <>
              <button type="button" onClick={() => retryItem(job.id, item.id)} className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                Retry
              </button>
              <button type="button" onClick={() => setEditing(true)} className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                Edit product & retry
              </button>
            </>
          )}
        </div>
      )}

      {open && item.research && (
        <div className="mt-4">
          <ContentWorkspace key={item.content?.article.generatedAt ?? "research"} jobId={job.id} item={item} />
        </div>
      )}
    </li>
  );
}
