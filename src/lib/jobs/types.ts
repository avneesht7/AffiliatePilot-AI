import type { GenerationMode } from "@/lib/config";
import type { GeneratedContent } from "@/lib/content/schema";
import type { ProductResearch } from "@/lib/research/schema";
import type { ContentOptions } from "@/lib/schemas/input";

export type ItemStatus =
  | "queued"
  | "researching"
  | "researched"
  | "writing"
  | "generated"
  | "needs_clarification"
  | "insufficient"
  | "error";

export interface RenderState {
  id: string | null;
  status: "submitting" | "planned" | "waiting" | "transcribing" | "rendering" | "succeeded" | "failed";
  url: string | null;
  snapshotUrl: string | null;
  error: string | null;
  startedAt: string;
  /** Rendered without product imagery (user chose a text-based video). */
  textOnly?: boolean;
}

export interface JobItem {
  id: string;
  input: string;
  status: ItemStatus;
  research?: ProductResearch;
  content?: GeneratedContent;
  /** True once the user edits generated content. */
  edited?: boolean;
  render?: RenderState;
  /** ISO timestamps of human approval; null/undefined = not approved. Reset on any change. */
  approval?: { article?: string | null; video?: string | null };
  error?: string;
  updatedAt: string;
}

export interface Job {
  id: string;
  createdAt: string;
  mode: GenerationMode;
  options: ContentOptions;
  items: JobItem[];
}

export const STATUS_LABEL: Record<ItemStatus, string> = {
  queued: "Queued",
  researching: "Researching…",
  researched: "Research complete",
  writing: "Writing article & video script…",
  generated: "Content ready for review",
  needs_clarification: "Needs clarification",
  insufficient: "Insufficient data",
  error: "Failed",
};
