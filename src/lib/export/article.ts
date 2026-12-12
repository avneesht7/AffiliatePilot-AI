import type { Article, VideoPlan } from "@/lib/content/schema";

/** Pure export functions — no DOM, safe on server or client, unit-tested. */

export function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

/** Only http(s) URLs survive; everything else becomes "#". */
export function safeUrl(u: string | null | undefined): string {
  if (!u) return "#";
  try {
    const p = new URL(u);
    return p.protocol === "https:" || p.protocol === "http:" ? p.toString() : "#";
  } catch {
    return "#";
  }
}

/** Escape first, then allow only **bold** / *italic* — no raw HTML from the model can survive. */
function inlineHtml(s: string): string {
  return escapeHtml(s).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/\*([^*]+)\*/g, "<em>$1</em>");
}

function proseHtml(text: string): string {
  return text
    .trim()
    .split(/\n{2,}/)
    .map((block) => {
      const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
      if (lines.length && lines.every((l) => /^[-*•]\s+/.test(l))) {
        return `<ul>${lines.map((l) => `<li>${inlineHtml(l.replace(/^[-*•]\s+/, ""))}</li>`).join("")}</ul>`;
      }
      return `<p>${inlineHtml(lines.join(" ").replace(/^#{1,6}\s+/, ""))}</p>`;
    })
    .join("\n");
}

const mdEscapeCell = (s: string) => s.replace(/\|/g, "\\|").replace(/\n/g, " ");

export function articleToMarkdown(a: Article): string {
  const out: string[] = [
    "---",
    `title: ${JSON.stringify(a.title)}`,
    `slug: ${a.slug}`,
    `metaTitle: ${JSON.stringify(a.metaTitle)}`,
    `metaDescription: ${JSON.stringify(a.metaDescription)}`,
    `primaryKeyword: ${JSON.stringify(a.primaryKeyword)}`,
    `secondaryKeywords: ${JSON.stringify(a.secondaryKeywords)}`,
    `category: ${JSON.stringify(a.category)}`,
    `tags: ${JSON.stringify(a.tags)}`,
    `excerpt: ${JSON.stringify(a.excerpt)}`,
    `ogTitle: ${JSON.stringify(a.ogTitle)}`,
    `ogDescription: ${JSON.stringify(a.ogDescription)}`,
    `imageAlt: ${JSON.stringify(a.imageAltText)}`,
    "---",
    "",
    `> ${a.affiliateDisclosure}`,
    "",
    `# ${a.h1}`,
    "",
    a.introduction.trim(),
    "",
    "## Product overview",
    "",
    a.productOverview.trim(),
    "",
  ];
  if (a.specifications.length) {
    out.push(`## ${a.productName} specifications`, "", "| Specification | Details |", "| --- | --- |");
    for (const s of a.specifications) out.push(`| ${mdEscapeCell(s.label)} | ${mdEscapeCell(s.value)} |`);
    out.push("");
  }
  out.push("## Key features and benefits", "", ...a.featuresAndBenefits.map((f) => `- **${f.feature}:** ${f.benefit}`), "");
  out.push("## Pros and cons", "", "**Pros**", "", ...a.pros.map((p) => `- ${p}`), "", "**Cons**", "", ...a.cons.map((c) => `- ${c}`), "");
  out.push("## Who should buy it", "", "**Ideal for**", "", ...a.idealFor.map((p) => `- ${p}`), "", "**May not suit**", "", ...a.notIdealFor.map((p) => `- ${p}`), "");
  out.push("## Buying considerations", "", ...a.buyingConsiderations.flatMap((b) => [`### ${b.title}`, "", b.detail, ""]));
  if (a.alternatives.length) out.push("## Alternatives to consider", "", ...a.alternatives.map((x) => `- **${x.name}** — ${x.note}`), "");
  out.push("## Final recommendation", "", a.finalRecommendation.trim(), "");
  out.push(a.ctaText, "", a.affiliateUrl ? `[${a.ctaButtonLabel}](${safeUrl(a.affiliateUrl)})` : `**${a.ctaButtonLabel}** _(affiliate link to be added)_`, "");
  out.push("## Frequently asked questions", "", ...a.faqs.flatMap((f) => [`### ${f.question}`, "", f.answer, ""]));
  out.push("## Sources", "", ...a.sources.map((s, i) => `${i + 1}. [${s.title.replace(/[[\]]/g, "")}](${safeUrl(s.url)})${s.isOfficial ? " (official)" : ""}`), "");
  out.push(`_${a.affiliateDisclosure}_`, "");
  return out.join("\n");
}

/** Standalone, sanitized HTML document. All dynamic text is escaped; links are http(s)-only. */
export function articleToHtml(a: Article): string {
  const li = (xs: string[]) => `<ul>${xs.map((x) => `<li>${inlineHtml(x)}</li>`).join("")}</ul>`;
  const body = [
    `<p class="disclosure"><em>${escapeHtml(a.affiliateDisclosure)}</em></p>`,
    `<h1>${escapeHtml(a.h1)}</h1>`,
    proseHtml(a.introduction),
    `<h2>Product overview</h2>`,
    proseHtml(a.productOverview),
    a.specifications.length
      ? `<h2>${escapeHtml(a.productName)} specifications</h2><table><thead><tr><th>Specification</th><th>Details</th></tr></thead><tbody>${a.specifications.map((s) => `<tr><td>${escapeHtml(s.label)}</td><td>${escapeHtml(s.value)}</td></tr>`).join("")}</tbody></table>`
      : "",
    `<h2>Key features and benefits</h2><ul>${a.featuresAndBenefits.map((f) => `<li><strong>${escapeHtml(f.feature)}:</strong> ${inlineHtml(f.benefit)}</li>`).join("")}</ul>`,
    `<h2>Pros and cons</h2><h3>Pros</h3>${li(a.pros)}<h3>Cons</h3>${li(a.cons)}`,
    `<h2>Who should buy it</h2><h3>Ideal for</h3>${li(a.idealFor)}<h3>May not suit</h3>${li(a.notIdealFor)}`,
    `<h2>Buying considerations</h2>${a.buyingConsiderations.map((b) => `<h3>${escapeHtml(b.title)}</h3><p>${inlineHtml(b.detail)}</p>`).join("")}`,
    a.alternatives.length ? `<h2>Alternatives to consider</h2><ul>${a.alternatives.map((x) => `<li><strong>${escapeHtml(x.name)}</strong> — ${inlineHtml(x.note)}</li>`).join("")}</ul>` : "",
    `<h2>Final recommendation</h2>`,
    proseHtml(a.finalRecommendation),
    `<div class="cta"><p>${escapeHtml(a.ctaText)}</p>${a.affiliateUrl ? `<a href="${escapeHtml(safeUrl(a.affiliateUrl))}" rel="sponsored nofollow noopener" target="_blank">${escapeHtml(a.ctaButtonLabel)}</a>` : `<span>${escapeHtml(a.ctaButtonLabel)}</span>`}</div>`,
    `<h2>Frequently asked questions</h2>${a.faqs.map((f) => `<h3>${escapeHtml(f.question)}</h3><p>${inlineHtml(f.answer)}</p>`).join("")}`,
    `<h2>Sources</h2><ol>${a.sources.map((s) => `<li><a href="${escapeHtml(safeUrl(s.url))}" rel="nofollow noopener" target="_blank">${escapeHtml(s.title)}</a>${s.isOfficial ? " (official)" : ""}</li>`).join("")}</ol>`,
    `<p class="disclosure"><em>${escapeHtml(a.affiliateDisclosure)}</em></p>`,
  ].filter(Boolean).join("\n");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(a.metaTitle)}</title>
<meta name="description" content="${escapeHtml(a.metaDescription)}">
<meta name="keywords" content="${escapeHtml([a.primaryKeyword, ...a.secondaryKeywords].join(", "))}">
<meta property="og:title" content="${escapeHtml(a.ogTitle)}">
<meta property="og:description" content="${escapeHtml(a.ogDescription)}">
<meta property="og:type" content="article">
</head>
<body>
<article>
${body}
</article>
</body>
</html>
`;
}

/** Headless-CMS draft document (shaped for a Sanity `post`; never published automatically). */
export function articleToCmsJson(a: Article, approvedAt: string | null) {
  return {
    _type: "post",
    status: "draft",
    title: a.title,
    slug: { _type: "slug", current: a.slug },
    h1: a.h1,
    excerpt: a.excerpt,
    category: a.category,
    tags: a.tags,
    seo: {
      metaTitle: a.metaTitle,
      metaDescription: a.metaDescription,
      primaryKeyword: a.primaryKeyword,
      secondaryKeywords: a.secondaryKeywords,
      ogTitle: a.ogTitle,
      ogDescription: a.ogDescription,
    },
    mainImage: { alt: a.imageAltText },
    product: { name: a.productName, specifications: a.specifications },
    body: {
      introduction: a.introduction,
      productOverview: a.productOverview,
      featuresAndBenefits: a.featuresAndBenefits,
      pros: a.pros,
      cons: a.cons,
      idealFor: a.idealFor,
      notIdealFor: a.notIdealFor,
      buyingConsiderations: a.buyingConsiderations,
      alternatives: a.alternatives,
      finalRecommendation: a.finalRecommendation,
      faqs: a.faqs,
    },
    affiliate: { url: a.affiliateUrl, ctaText: a.ctaText, ctaButtonLabel: a.ctaButtonLabel, disclosure: a.affiliateDisclosure },
    sources: a.sources,
    meta: {
      language: a.language,
      targetCountry: a.targetCountry,
      contentType: a.contentType,
      wordCount: a.wordCount,
      generatedAt: a.generatedAt,
      model: a.model,
      approvedAt,
      generator: "AffiliatePilot AI",
    },
  };
}

export function seoMetadataText(a: Article): string {
  return [
    `Title: ${a.title}`,
    `Meta title: ${a.metaTitle}`,
    `Meta description: ${a.metaDescription}`,
    `Slug: ${a.slug}`,
    `Primary keyword: ${a.primaryKeyword}`,
    `Secondary keywords: ${a.secondaryKeywords.join(", ")}`,
    `Category: ${a.category}`,
    `Tags: ${a.tags.join(", ")}`,
    `Excerpt: ${a.excerpt}`,
    `Image alt text: ${a.imageAltText}`,
    `OG title: ${a.ogTitle}`,
    `OG description: ${a.ogDescription}`,
  ].join("\n");
}

export const instagramText = (v: VideoPlan) => `${v.instagramCaption.trim()}\n\n${v.hashtags.join(" ")}`;
export const youtubeText = (v: VideoPlan) => `${v.youtubeTitle}\n\n${v.youtubeDescription.trim()}${v.youtubeTags.length ? `\n\nTags: ${v.youtubeTags.join(", ")}` : ""}`;
