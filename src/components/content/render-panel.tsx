"use client";

import { useState } from "react";
import { z } from "zod";
import { Badge } from "@/components/ui/primitives";
import { setAuthorizedImage, startRender } from "@/lib/jobs/store";
import type { JobItem } from "@/lib/jobs/types";

const LABEL: Record<string, string> = {
  submitting: "Submitting render…",
  planned: "Queued at Creatomate…",
  waiting: "Waiting for assets…",
  transcribing: "Preparing…",
  rendering: "Rendering MP4…",
  succeeded: "MP4 ready",
  failed: "Render failed",
};

const imageUrl = z.url({ protocol: /^https$/, hostname: z.regexes.domain });
const btn = "rounded-md px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50";

export function RenderPanel({ jobId, item }: { jobId: string; item: JobItem }) {
  const r = item.render;
  const images = item.content?.video.authorizedImageUrls ?? [];
  const hasImage = images.length > 0;
  const active = !!r && r.status !== "succeeded" && r.status !== "failed";
  const ready = r?.status === "succeeded" && !!r.url;
  const [draft, setDraft] = useState("");
  const [imgError, setImgError] = useState("");

  function render(textOnly: boolean) {
    if (r && !window.confirm("Submit another paid render? This uses additional Creatomate credits.")) return;
    void startRender(jobId, item.id, { textOnly });
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-slate-900">Vertical MP4 · 9:16 (Creatomate)</p>
          <p className="text-xs text-slate-500">Each render uses paid credits and is never retried automatically.</p>
        </div>
        {r && (
          <span className="inline-flex items-center gap-2">
            {active && <span className="h-3 w-3 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" aria-hidden />}
            {r.textOnly && <Badge tone="warning">Text-based video</Badge>}
            <Badge tone={ready ? "success" : r.status === "failed" ? "danger" : "info"}>{LABEL[r.status]}</Badge>
          </span>
        )}
      </div>

      {/* Authorized imagery */}
      <div className="mt-4 rounded-md border border-slate-200 bg-slate-50 p-3">
        {hasImage ? (
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- user-supplied external image preview */}
            <img src={images[0]} alt="Authorized product image" referrerPolicy="no-referrer" className="h-16 w-16 rounded border border-slate-200 bg-white object-contain" />
            <div className="flex-1 text-sm">
              <Badge tone="success">Authorized image</Badge>
              <p className="mt-1 truncate text-xs text-slate-500" title={images[0]}>{images[0]}</p>
            </div>
            <button type="button" disabled={active} onClick={() => setAuthorizedImage(jobId, item.id, null)} className="text-xs text-slate-500 hover:text-rose-600 disabled:opacity-40">
              Remove
            </button>
          </div>
        ) : (
          <>
            <p className="text-sm font-medium text-amber-900">No authorized product image</p>
            <p className="text-xs text-slate-600">Add an image URL you have the rights to use, or render a clearly labelled text-based video.</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <input
                value={draft}
                onChange={(e) => { setDraft(e.target.value); setImgError(""); }}
                placeholder="https://… authorized product image"
                aria-label="Authorized product image URL"
                className="min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              />
              <button
                type="button"
                onClick={() => {
                  const p = imageUrl.safeParse(draft.trim());
                  if (!p.success) return setImgError("Enter a valid https image URL.");
                  setAuthorizedImage(jobId, item.id, p.data);
                  setDraft("");
                }}
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Use image
              </button>
            </div>
            {imgError && <p className="mt-1 text-xs text-rose-700">{imgError}</p>}
          </>
        )}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {hasImage ? (
          <button type="button" disabled={active} onClick={() => render(false)} className={`${btn} bg-indigo-600 text-white hover:bg-indigo-500`}>
            {r ? "Render again" : "Render video"}
          </button>
        ) : (
          <button type="button" disabled={active} onClick={() => render(true)} className={`${btn} border border-amber-400 bg-amber-50 text-amber-900 hover:bg-amber-100`}>
            Render text-based video (no product image)
          </button>
        )}
      </div>

      {r?.error && <p className="mt-3 text-sm text-rose-700">{r.error}</p>}
      {r?.id && active && <p className="mt-2 text-xs text-slate-500">Render ID {r.id} · checking status every few seconds…</p>}

      {ready && (
        <div className="mt-4 flex flex-col items-start gap-3 sm:flex-row">
          <video src={r.url!} poster={r.snapshotUrl ?? undefined} controls playsInline className="aspect-[9/16] w-56 rounded-lg bg-black" />
          <div className="space-y-2">
            <p className="text-xs text-slate-600">Watch the full video, then approve it above to unlock the MP4 download.</p>
            <p className="text-xs text-slate-500">Render ID {r.id}</p>
            <p className="text-xs text-slate-500">Creatomate hosts the file for up to 30 days — download it to keep it.</p>
          </div>
        </div>
      )}
    </div>
  );
}
