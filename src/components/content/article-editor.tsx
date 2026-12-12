"use client";

import { useState } from "react";
import type { Article } from "@/lib/content/schema";

type ListKey = "pros" | "cons" | "idealFor" | "notIdealFor";
type TextKey = "h1" | "introduction" | "productOverview" | "finalRecommendation" | "ctaText" | "ctaButtonLabel";
type PairKey = "featuresAndBenefits" | "buyingConsiderations" | "faqs";

const TEXT_FIELDS: { key: TextKey; label: string; rows: number }[] = [
  { key: "h1", label: "H1 heading", rows: 1 },
  { key: "introduction", label: "Introduction", rows: 6 },
  { key: "productOverview", label: "Product overview", rows: 6 },
  { key: "finalRecommendation", label: "Final recommendation", rows: 5 },
  { key: "ctaText", label: "Call to action text", rows: 2 },
  { key: "ctaButtonLabel", label: "CTA button label", rows: 1 },
];
const LIST_FIELDS: { key: ListKey; label: string }[] = [
  { key: "pros", label: "Pros" },
  { key: "cons", label: "Cons" },
  { key: "idealFor", label: "Ideal for" },
  { key: "notIdealFor", label: "May not suit" },
];
/** Pair lists edited as "first :: second" per line. */
const PAIR_FIELDS: { key: PairKey; label: string; a: string; b: string }[] = [
  { key: "featuresAndBenefits", label: "Features & benefits (feature :: benefit)", a: "feature", b: "benefit" },
  { key: "buyingConsiderations", label: "Buying considerations (title :: detail)", a: "title", b: "detail" },
  { key: "faqs", label: "FAQs (question :: answer)", a: "question", b: "answer" },
];

const area = "mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20";

function pairsToText(items: Record<string, string>[], a: string, b: string) {
  return items.map((x) => `${x[a]} :: ${x[b]}`).join("\n");
}
function textToPairs(text: string, a: string, b: string) {
  return text.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
    const [first, ...rest] = l.split("::");
    return { [a]: first!.trim(), [b]: rest.join("::").trim() };
  });
}

/** Structured editor: saving writes back to the article and flags it as edited. */
export function ArticleEditor({ article, onSave, onCancel }: { article: Article; onSave: (patch: Partial<Article>) => void; onCancel: () => void }) {
  const [text, setText] = useState(() => Object.fromEntries(TEXT_FIELDS.map((f) => [f.key, article[f.key]])) as Record<TextKey, string>);
  const [lists, setLists] = useState(() => Object.fromEntries(LIST_FIELDS.map((f) => [f.key, article[f.key].join("\n")])) as Record<ListKey, string>);
  const [pairs, setPairs] = useState(
    () => Object.fromEntries(PAIR_FIELDS.map((f) => [f.key, pairsToText(article[f.key] as unknown as Record<string, string>[], f.a, f.b)])) as Record<PairKey, string>,
  );

  function save() {
    const patch: Record<string, unknown> = { ...text };
    for (const f of LIST_FIELDS) patch[f.key] = lists[f.key].split("\n").map((l) => l.trim()).filter(Boolean);
    for (const f of PAIR_FIELDS) patch[f.key] = textToPairs(pairs[f.key], f.a, f.b);
    onSave(patch as Partial<Article>);
  }

  return (
    <div className="space-y-4">
      {TEXT_FIELDS.map((f) => (
        <label key={f.key} className="block text-sm font-medium text-slate-700">
          {f.label}
          <textarea rows={f.rows} className={area} value={text[f.key]} onChange={(e) => setText({ ...text, [f.key]: e.target.value })} />
        </label>
      ))}
      <div className="grid gap-4 sm:grid-cols-2">
        {LIST_FIELDS.map((f) => (
          <label key={f.key} className="block text-sm font-medium text-slate-700">
            {f.label} <span className="font-normal text-slate-400">(one per line)</span>
            <textarea rows={5} className={area} value={lists[f.key]} onChange={(e) => setLists({ ...lists, [f.key]: e.target.value })} />
          </label>
        ))}
      </div>
      {PAIR_FIELDS.map((f) => (
        <label key={f.key} className="block text-sm font-medium text-slate-700">
          {f.label}
          <textarea rows={6} className={area} value={pairs[f.key]} onChange={(e) => setPairs({ ...pairs, [f.key]: e.target.value })} />
        </label>
      ))}
      <p className="text-xs text-slate-500">Specifications and sources come from verified research and are not editable here.</p>
      <div className="flex gap-2">
        <button type="button" onClick={save} className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500">Save changes</button>
        <button type="button" onClick={onCancel} className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Cancel</button>
      </div>
    </div>
  );
}
