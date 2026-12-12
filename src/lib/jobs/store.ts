"use client";

import { useSyncExternalStore } from "react";
import type { GenerationMode } from "@/lib/config";
import type { Article, GeneratedContent } from "@/lib/content/schema";
import type { ProductResearch } from "@/lib/research/schema";
import type { ContentOptions } from "@/lib/schemas/input";
import type { ItemStatus, Job, JobItem, RenderState } from "./types";

/**
 * Client-side job state (module-level external store).
 * Jobs persist in localStorage (per browser); the demo access code lives in
 * sessionStorage only and is cleared when the tab closes.
 */

const JOBS_KEY = "affiliatepilot.jobs.v1";
const ACCESS_KEY = "affiliatepilot.access";
const MAX_STORED_JOBS = 20;

interface State {
  jobs: Job[];
  accessCode: string;
  runningJobId: string | null;
}

const SERVER_STATE: State = { jobs: [], accessCode: "", runningJobId: null };
let state: State | null = null;
const listeners = new Set<() => void>();

function load(): State {
  let jobs: Job[] = [];
  let accessCode = "";
  try {
    const raw = window.localStorage.getItem(JOBS_KEY);
    if (raw) jobs = JSON.parse(raw) as Job[];
    if (!Array.isArray(jobs)) jobs = [];
  } catch {
    jobs = [];
  }
  try {
    accessCode = window.sessionStorage.getItem(ACCESS_KEY) ?? "";
  } catch {
    /* storage unavailable */
  }
  // Anything left mid-flight from a previous page load was interrupted.
  jobs = jobs.map((j) => ({
    ...j,
    items: j.items.map((i) =>
      i.status === "researching" || i.status === "queued" || i.status === "writing"
        ? { ...i, status: "error" as const, error: "Interrupted before finishing — retry this product." }
        : i.render && !i.render.id && i.render.status === "submitting"
          ? { ...i, render: { ...i.render, status: "failed" as const, error: "Interrupted while submitting. Check your Creatomate dashboard before re-rendering." } }
          : i,
    ),
  }));
  if (typeof window !== "undefined") queueMicrotask(resumePolling);
  return { jobs, accessCode, runningJobId: null };
}

function getState(): State {
  if (typeof window === "undefined") return SERVER_STATE;
  if (!state) state = load();
  return state;
}

function setState(patch: Partial<State>) {
  const prev = getState();
  state = { ...prev, ...patch };
  if (patch.jobs) {
    try {
      window.localStorage.setItem(JOBS_KEY, JSON.stringify(state.jobs.slice(0, MAX_STORED_JOBS)));
    } catch {
      /* quota or disabled — state still works in memory */
    }
  }
  if (patch.accessCode !== undefined) {
    try {
      if (patch.accessCode) window.sessionStorage.setItem(ACCESS_KEY, patch.accessCode);
      else window.sessionStorage.removeItem(ACCESS_KEY);
    } catch {
      /* ignore */
    }
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useJobStore(): State {
  return useSyncExternalStore(subscribe, getState, () => SERVER_STATE);
}

const uid = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);

function updateItem(jobId: string, itemId: string, patch: Partial<JobItem>) {
  setState({
    jobs: getState().jobs.map((j) =>
      j.id !== jobId
        ? j
        : { ...j, items: j.items.map((i) => (i.id === itemId ? { ...i, ...patch, updatedAt: new Date().toISOString() } : i)) },
    ),
  });
}

export function setAccessCode(code: string) {
  setState({ accessCode: code.trim() });
}

export function removeJob(jobId: string) {
  setState({ jobs: getState().jobs.filter((j) => j.id !== jobId) });
}

export function getJob(jobId: string): Job | undefined {
  return getState().jobs.find((j) => j.id === jobId);
}

interface ApiError {
  error?: { message?: string; issues?: { path: string; message: string }[] };
}

type StepResult = "continue" | "stop";

async function researchItem(job: Job, item: JobItem): Promise<StepResult> {
  updateItem(job.id, item.id, { status: "researching", error: undefined });
  let res: Response;
  try {
    res = await fetch("/api/research", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-access-code": getState().accessCode },
      body: JSON.stringify({ product: item.input, options: job.options }),
    });
  } catch {
    updateItem(job.id, item.id, { status: "error", error: "Network error — check your connection and retry." });
    return "continue";
  }

  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as ApiError;
    const message = body.error?.message ?? `Request failed (${res.status})`;
    updateItem(job.id, item.id, { status: "error", error: message });
    // Auth/limit errors would fail every remaining product too.
    return res.status === 401 || res.status === 429 || res.status === 503 ? "stop" : "continue";
  }

  const { research } = (await res.json()) as { research: ProductResearch };
  const status: ItemStatus =
    research.status === "ok" ? "researched" : research.status === "ambiguous" ? "needs_clarification" : "insufficient";
  updateItem(job.id, item.id, { status, research, content: undefined, edited: false, render: undefined, approval: {} });
  if (status !== "researched") return "continue";
  return generateItem(job, item.id, research);
}

/** Article + video/social generation from verified research. Research is kept if this fails. */
async function generateItem(job: Job, itemId: string, research: ProductResearch): Promise<StepResult> {
  updateItem(job.id, itemId, { status: "writing", error: undefined });
  let res: Response;
  try {
    res = await fetch("/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-access-code": getState().accessCode },
      body: JSON.stringify({ research, options: job.options }),
    });
  } catch {
    updateItem(job.id, itemId, { status: "researched", error: "Network error during writing — research kept, retry generation." });
    return "continue";
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as ApiError;
    updateItem(job.id, itemId, { status: "researched", error: `Writing failed: ${body.error?.message ?? res.status} (research kept).` });
    return res.status === 401 || res.status === 429 || res.status === 503 ? "stop" : "continue";
  }
  const content = (await res.json()) as GeneratedContent;
  updateItem(job.id, itemId, { status: "generated", content, edited: false, render: undefined, approval: {} });
  return "continue";
}

/** Process items one at a time (sequential to control API usage). */
async function runItems(jobId: string, itemIds: string[]) {
  setState({ runningJobId: jobId });
  try {
    for (let idx = 0; idx < itemIds.length; idx++) {
      const job = getJob(jobId);
      const item = job?.items.find((i) => i.id === itemIds[idx]);
      if (!job || !item) continue;
      const result = await researchItem(job, item);
      if (result === "stop") {
        for (const rest of itemIds.slice(idx + 1)) {
          updateItem(jobId, rest, { status: "error", error: "Skipped — fix the error above and retry." });
        }
        break;
      }
    }
  } finally {
    setState({ runningJobId: null });
  }
}

export function startJob(mode: GenerationMode, products: string[], options: ContentOptions): string | null {
  if (getState().runningJobId) return null; // prevent duplicate runs
  const now = new Date().toISOString();
  const job: Job = {
    id: uid(),
    createdAt: now,
    mode,
    options,
    items: products.map((input) => ({ id: uid(), input, status: "queued", updatedAt: now })),
  };
  setState({ jobs: [job, ...getState().jobs].slice(0, MAX_STORED_JOBS) });
  void runItems(job.id, job.items.map((i) => i.id));
  return job.id;
}

/** Re-run one product, optionally with a corrected/clarified input. */
export function retryItem(jobId: string, itemId: string, newInput?: string): boolean {
  if (getState().runningJobId) return false;
  if (newInput?.trim()) updateItem(jobId, itemId, { input: newInput.trim(), research: undefined });
  updateItem(jobId, itemId, { status: "queued", error: undefined });
  void runItems(jobId, [itemId]);
  return true;
}

/** Generate (or regenerate) content for an already-researched item. */
export function generateForItem(jobId: string, itemId: string): boolean {
  const state = getState();
  if (state.runningJobId) return false;
  const job = getJob(jobId);
  const item = job?.items.find((i) => i.id === itemId);
  if (!job || !item?.research || item.research.status !== "ok") return false;
  setState({ runningJobId: jobId });
  void generateItem(job, itemId, item.research).finally(() => setState({ runningJobId: null }));
  return true;
}

/** Apply a user edit to the generated article. Marks content as edited (approval resets in M5). */
export function updateArticle(jobId: string, itemId: string, patch: Partial<Article>) {
  const item = getJob(jobId)?.items.find((i) => i.id === itemId);
  if (!item?.content) return;
  updateItem(jobId, itemId, {
    content: { ...item.content, article: { ...item.content.article, ...patch } },
    edited: true,
    approval: { ...item.approval, article: null }, // modified after approval → must re-approve
  });
}

// ---------------- Video rendering (Milestone 4) ----------------

const POLL_MS = 4000;
const POLL_TIMEOUT_MS = 15 * 60 * 1000;
const polling = new Set<string>();
const isActive = (r?: RenderState) => !!r && r.status !== "succeeded" && r.status !== "failed";

function setRender(jobId: string, itemId: string, render: RenderState) {
  updateItem(jobId, itemId, { render });
}

/** Submit one paid render. Never retried automatically; blocked while one is active. */
export async function startRender(jobId: string, itemId: string, opts: { textOnly?: boolean } = {}): Promise<void> {
  const item = getJob(jobId)?.items.find((i) => i.id === itemId);
  if (!item?.content || isActive(item.render)) return;
  const hasImage = item.content.video.authorizedImageUrls.length > 0;
  if (!hasImage && !opts.textOnly) return; // require an image or an explicit text-only choice
  const textOnly = !hasImage;
  const startedAt = new Date().toISOString();
  updateItem(jobId, itemId, { approval: { ...item.approval, video: null } });
  setRender(jobId, itemId, { id: null, status: "submitting", url: null, snapshotUrl: null, error: null, startedAt, textOnly });
  try {
    const res = await fetch("/api/render", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-access-code": getState().accessCode },
      body: JSON.stringify({ video: item.content.video }),
    });
    const body = (await res.json().catch(() => ({}))) as ApiError & { id?: string; status?: RenderState["status"] };
    if (!res.ok || !body.id) throw new Error(body.error?.message ?? `Render request failed (${res.status})`);
    setRender(jobId, itemId, { id: body.id, status: body.status ?? "planned", url: null, snapshotUrl: null, error: null, startedAt, textOnly });
    void pollRender(jobId, itemId);
  } catch (err) {
    setRender(jobId, itemId, { id: null, status: "failed", url: null, snapshotUrl: null, error: err instanceof Error ? err.message : "Render failed", startedAt, textOnly });
  }
}

async function pollRender(jobId: string, itemId: string) {
  const key = `${jobId}:${itemId}`;
  if (polling.has(key)) return;
  polling.add(key);
  try {
    for (;;) {
      await new Promise((r) => setTimeout(r, POLL_MS));
      const render = getJob(jobId)?.items.find((i) => i.id === itemId)?.render;
      if (!render?.id || !isActive(render)) return;
      if (Date.now() - Date.parse(render.startedAt) > POLL_TIMEOUT_MS) {
        setRender(jobId, itemId, { ...render, status: "failed", error: "Timed out waiting for the render. Check your Creatomate dashboard before re-rendering." });
        return;
      }
      try {
        const res = await fetch(`/api/render/${render.id}`, { headers: { "x-access-code": getState().accessCode } });
        const body = (await res.json().catch(() => ({}))) as ApiError & Partial<RenderState>;
        if (!res.ok) {
          if (res.status === 401 || res.status === 404) {
            setRender(jobId, itemId, { ...render, status: "failed", error: body.error?.message ?? `Status check failed (${res.status})` });
            return;
          }
          continue; // transient: keep polling (status checks are free)
        }
        setRender(jobId, itemId, { ...render, status: body.status ?? render.status, url: body.url ?? null, snapshotUrl: body.snapshotUrl ?? null, error: body.error ?? null });
      } catch {
        /* network blip — keep polling */
      }
    }
  } finally {
    polling.delete(key);
  }
}

/** After a reload, keep polling renders that were still in progress. */
function resumePolling() {
  for (const j of getState().jobs) for (const i of j.items) if (i.render?.id && isActive(i.render)) void pollRender(j.id, i.id);
}

/** Set (or clear) the user-authorized product image used in the video. */
export function setAuthorizedImage(jobId: string, itemId: string, url: string | null) {
  const item = getJob(jobId)?.items.find((i) => i.id === itemId);
  if (!item?.content) return;
  updateItem(jobId, itemId, {
    content: { ...item.content, video: { ...item.content.video, authorizedImageUrls: url ? [url] : [] } },
    approval: { ...item.approval, video: null },
  });
}

/** Human approval. Video can only be approved once a real MP4 has rendered successfully. */
export function setApproval(jobId: string, itemId: string, kind: "article" | "video", approved: boolean): boolean {
  const item = getJob(jobId)?.items.find((i) => i.id === itemId);
  if (!item?.content) return false;
  if (approved && kind === "video" && !(item.render?.status === "succeeded" && item.render.url)) return false;
  updateItem(jobId, itemId, { approval: { ...item.approval, [kind]: approved ? new Date().toISOString() : null } });
  return true;
}
