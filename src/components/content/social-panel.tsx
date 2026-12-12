"use client";

import { Badge } from "@/components/ui/primitives";
import type { VideoPlan } from "@/lib/content/schema";
import { instagramText, youtubeText } from "@/lib/export/article";
import { ActionButton, copy } from "./export-controls";

/** Instagram + YouTube Shorts copy. Copy actions are gated by video approval. */
export function SocialPanel({ video, approved }: { video: VideoPlan; approved: boolean }) {
  return (
    <div className="space-y-4">
      {!approved && (
        <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          Social copy accompanies the video. Approve the rendered video in the Video Preview tab to unlock copying.
        </p>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-slate-900">Instagram Reels</p>
            <ActionButton disabled={!approved} onClick={() => copy(instagramText(video))}>Copy caption + hashtags</ActionButton>
          </div>
          <p className="mt-3 whitespace-pre-wrap text-sm text-slate-700">{video.instagramCaption}</p>
          <div className="mt-3 flex flex-wrap gap-1">{video.hashtags.map((h) => <Badge key={h} tone="info">{h}</Badge>)}</div>
        </section>
        <section className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-slate-900">YouTube Shorts</p>
            <ActionButton disabled={!approved} onClick={() => copy(youtubeText(video))}>Copy title + description</ActionButton>
          </div>
          <p className="mt-3 text-sm font-medium text-slate-900">{video.youtubeTitle} <span className="text-xs font-normal text-slate-400">({video.youtubeTitle.length}/100)</span></p>
          <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{video.youtubeDescription}</p>
          {video.youtubeTags.length > 0 && <p className="mt-2 text-xs text-slate-500">Tags: {video.youtubeTags.join(", ")}</p>}
        </section>
      </div>
      <p className="text-xs text-slate-500">Copy-and-paste only — AffiliatePilot never posts to social platforms.</p>
    </div>
  );
}
