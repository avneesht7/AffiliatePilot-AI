"use client";

import { useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/primitives";

/** Trigger a client-side file download from text. */
export function downloadText(filename: string, text: string, mime: string) {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Download a remote file (MP4) as a blob; falls back to opening it if CORS blocks the fetch. */
export async function downloadRemote(url: string, filename: string) {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error();
    const blobUrl = URL.createObjectURL(await res.blob());
    const a = document.createElement("a");
    a.href = blobUrl;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
  } catch {
    window.open(url, "_blank", "noopener,noreferrer");
  }
}

export function ActionButton({ disabled, onClick, children, title }: { disabled?: boolean; onClick: () => void | Promise<void>; children: ReactNode; title?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      disabled={disabled}
      title={title}
      onClick={async () => {
        try {
          await onClick();
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        } catch {
          /* clipboard/download blocked */
        }
      }}
      className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
    >
      {done ? "Done ✓" : children}
    </button>
  );
}

export const copy = (text: string) => navigator.clipboard.writeText(text);

/** Approval bar + gated export buttons for one asset (article or video). */
export function ApprovalBar({
  label,
  approvedAt,
  canApprove,
  cannotApproveReason,
  onApprove,
  onRevoke,
  children,
}: {
  label: string;
  approvedAt: string | null | undefined;
  canApprove: boolean;
  cannotApproveReason?: string;
  onApprove: () => void;
  onRevoke: () => void;
  children: ReactNode;
}) {
  const approved = !!approvedAt;
  return (
    <div className={`mb-4 rounded-lg border p-3 ${approved ? "border-emerald-200 bg-emerald-50" : "border-slate-200 bg-white"}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {approved ? <Badge tone="success">{label} approved</Badge> : <Badge tone="warning">{label} not approved</Badge>}
          <span className="text-xs text-slate-500">
            {approved
              ? `Approved ${new Date(approvedAt!).toLocaleString()} · editing resets approval`
              : canApprove
                ? "Review carefully, then approve to unlock exports."
                : cannotApproveReason}
          </span>
        </div>
        {approved ? (
          <button type="button" onClick={onRevoke} className="text-xs font-medium text-slate-600 hover:text-rose-600">Revoke approval</button>
        ) : (
          <button type="button" disabled={!canApprove} onClick={onApprove} className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40">
            Approve {label.toLowerCase()}
          </button>
        )}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {children}
        {!approved && <span className="text-xs text-slate-400">Exports unlock after approval. Nothing is ever published automatically.</span>}
      </div>
    </div>
  );
}
