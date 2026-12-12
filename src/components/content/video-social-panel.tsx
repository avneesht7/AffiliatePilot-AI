"use client";

import { Badge } from "@/components/ui/primitives";
import type { VideoPlan } from "@/lib/content/schema";

const PURPOSE_LABEL = { hook: "Hook", benefit: "Key benefit", features: "Features", cta: "Call to action" } as const;

export function VideoSocialPanel({ video }: { video: VideoPlan }) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="info">9:16 vertical</Badge>
        <Badge>{video.totalDurationSeconds}s</Badge>
        <Badge>{video.brandName}</Badge>
        {video.authorizedImageUrls.length ? <Badge tone="success">{video.authorizedImageUrls.length} authorized image(s)</Badge> : <Badge tone="warning">No authorized image</Badge>}
      </div>

      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Hook</p>
        <p className="mt-1 text-lg font-semibold text-slate-900">{video.hook}</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {video.scenes.map((s) => (
          <div key={s.sceneNumber} className="flex flex-col rounded-lg border border-slate-200 bg-white p-3">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="font-semibold text-indigo-600">Scene {s.sceneNumber} · {PURPOSE_LABEL[s.purpose]}</span>
              <span>{s.durationSeconds}s</span>
            </div>
            <div className="mt-2 flex aspect-[9/16] flex-col items-center justify-center rounded-md bg-slate-900 p-3 text-center text-white">
              <p className="text-base font-bold leading-tight">{s.onScreenText}</p>
              {s.featureBullets.length > 0 && <ul className="mt-2 space-y-1 text-xs">{s.featureBullets.map((b) => <li key={b}>✓ {b}</li>)}</ul>}
              <p className="mt-auto rounded bg-black/60 px-2 py-1 text-[11px]">{s.caption}</p>
            </div>
            <p className="mt-2 text-xs text-slate-500"><span className="font-medium">Visual:</span> {s.visual}</p>
            <p className="mt-1 text-xs text-slate-700"><span className="font-medium">Narration:</span> {s.narration}</p>
          </div>
        ))}
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-4"><p className="text-sm font-semibold text-slate-900">Narration script</p><p className="mt-2 text-sm text-slate-700">{video.narrationScript}</p></div>
      <p className="text-xs text-slate-500">{video.affiliateDisclosure}</p>
    </div>
  );
}
