import type { ProductResearch } from "@/lib/research/schema";

/** All verified fact text from research, lower-cased, for claim checking. */
export function factCorpus(r: ProductResearch): string {
  return [
    r.product.name, r.product.model ?? "", r.summary,
    ...r.specifications.map((s) => `${s.label} ${s.value}`),
    ...r.features.map((f) => `${f.title} ${f.detail}`),
    ...r.benefits, ...r.limitations, ...r.alternatives,
  ].join(" \n ").toLowerCase();
}

/** Numbers (optionally with decimals) that carry factual weight, e.g. "30", "6.1", "1,200". */
const NUMBER = /\d+(?:[.,]\d+)*/g;

function normalizeNum(n: string): string {
  return n.replace(/,/g, "");
}

/**
 * Return numeric claims in `texts` that never appear in the verified corpus.
 * Catches invented specs ("40-hour battery" when research says 30).
 */
export function findUnsupportedNumbers(texts: string[], corpus: string, allow: string[] = []): string[] {
  const known = new Set((corpus.match(NUMBER) ?? []).map(normalizeNum));
  for (const a of allow) known.add(normalizeNum(a));
  const bad = new Set<string>();
  for (const t of texts) {
    for (const m of t.match(NUMBER) ?? []) {
      const n = normalizeNum(m);
      // Ignore tiny ordinals/counts (1-5), years and the scene/list scaffolding.
      if (/^[0-5]$/.test(n) || /^(19|20)\d\d$/.test(n)) continue;
      if (!known.has(n)) bad.add(m);
    }
  }
  return [...bad];
}

/** Phrases that must never appear (pricing, ratings, firsthand testing). */
const FORBIDDEN = [
  /₹\s?\d|rs\.?\s?\d|\$\s?\d|inr\s?\d/i,
  /\b\d(\.\d)?\s?(\/|out of)\s?(5|10)\b/i,
  /\b(we|i) (tested|have tested|used it for|reviewed it)\b/i,
  /\bhands-on\b/i,
  /\bin our testing\b/i,
];

export function findForbiddenClaims(texts: string[]): string[] {
  const hits: string[] = [];
  for (const t of texts) {
    for (const re of FORBIDDEN) {
      const m = t.match(re);
      if (m) hits.push(m[0]);
    }
  }
  return [...new Set(hits)];
}

export function countWords(texts: string[]): number {
  return texts.join(" ").split(/\s+/).filter((w) => /\w/.test(w)).length;
}
