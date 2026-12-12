"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/primitives";
import { BRAND_DOMAIN } from "@/lib/config";
import type { Article } from "@/lib/content/schema";

const input = "mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20";

function Counter({ value, min, max }: { value: string; min: number; max: number }) {
  const n = value.length;
  return <Badge tone={n >= min && n <= max ? "success" : "warning"}>{n} chars (target {min}–{max})</Badge>;
}

type SeoKey = "title" | "metaTitle" | "metaDescription" | "slug" | "primaryKeyword" | "category" | "excerpt" | "imageAltText" | "ogTitle" | "ogDescription";

/** Editable SEO metadata with a search-result preview. */
export function SeoPanel({ article, onSave }: { article: Article; onSave: (patch: Partial<Article>) => void }) {
  const [v, setV] = useState(() => ({
    title: article.title, metaTitle: article.metaTitle, metaDescription: article.metaDescription, slug: article.slug,
    primaryKeyword: article.primaryKeyword, category: article.category, excerpt: article.excerpt, imageAltText: article.imageAltText,
    ogTitle: article.ogTitle, ogDescription: article.ogDescription,
    secondaryKeywords: article.secondaryKeywords.join(", "), tags: article.tags.join(", "),
  }));
  const [saved, setSaved] = useState(false);
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => { setV({ ...v, [k]: e.target.value }); setSaved(false); };
  const field = (k: SeoKey, label: string, rows = 1) => (
    <label className="block text-sm font-medium text-slate-700">
      {label}
      {rows > 1 ? <textarea rows={rows} className={input} value={v[k]} onChange={set(k)} /> : <input className={input} value={v[k]} onChange={set(k)} />}
    </label>
  );
  const split = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-4">
        {field("title", "Article title")}
        <div>{field("metaTitle", "SEO meta title")}<div className="mt-1"><Counter value={v.metaTitle} min={30} max={60} /></div></div>
        <div>{field("metaDescription", "Meta description", 3)}<div className="mt-1"><Counter value={v.metaDescription} min={120} max={160} /></div></div>
        {field("slug", "URL slug")}
        {field("primaryKeyword", "Primary keyword")}
        <label className="block text-sm font-medium text-slate-700">Secondary keywords (comma-separated)<input className={input} value={v.secondaryKeywords} onChange={set("secondaryKeywords")} /></label>
        {field("category", "Category")}
        <label className="block text-sm font-medium text-slate-700">Tags (comma-separated)<input className={input} value={v.tags} onChange={set("tags")} /></label>
        {field("excerpt", "Excerpt", 2)}
        {field("imageAltText", "Image alt text")}
        {field("ogTitle", "Open Graph title")}
        {field("ogDescription", "Open Graph description", 2)}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              onSave({ ...v, slug: v.slug.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-|-$/g, ""), secondaryKeywords: split(v.secondaryKeywords), tags: split(v.tags) });
              setSaved(true);
            }}
            className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            Save SEO metadata
          </button>
          {saved && <span className="text-sm text-emerald-700">Saved</span>}
        </div>
      </div>
      <div className="space-y-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase text-slate-500">Search preview</p>
          <p className="mt-2 truncate text-xs text-slate-600">{BRAND_DOMAIN.toLowerCase()} › {v.slug}</p>
          <p className="truncate text-lg text-[#1a0dab]">{v.metaTitle}</p>
          <p className="line-clamp-2 text-sm text-slate-600">{v.metaDescription}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase text-slate-500">Social share preview</p>
          <div className="mt-2 overflow-hidden rounded-md border border-slate-200">
            <div className="flex aspect-[1.91/1] items-center justify-center bg-slate-100 text-xs text-slate-400">{v.imageAltText || "Image"}</div>
            <div className="p-3"><p className="text-xs uppercase text-slate-500">{BRAND_DOMAIN}</p><p className="font-semibold">{v.ogTitle}</p><p className="text-sm text-slate-600">{v.ogDescription}</p></div>
          </div>
        </div>
      </div>
    </div>
  );
}
