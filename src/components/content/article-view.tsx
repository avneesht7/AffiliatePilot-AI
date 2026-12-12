import type { Article } from "@/lib/content/schema";
import { MarkdownLite } from "./markdown-lite";

const H2 = "mt-8 text-xl font-semibold text-slate-900";

/** Read-only article preview, laid out as it would appear on the site. */
export function ArticleView({ a }: { a: Article }) {
  return (
    <article className="max-w-none text-[15px] text-slate-800">
      <p className="rounded-md bg-slate-100 px-3 py-2 text-xs text-slate-600">{a.affiliateDisclosure}</p>
      <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900">{a.h1}</h1>
      <p className="mt-2 text-sm text-slate-500">{a.category} · {a.wordCount} words</p>

      <MarkdownLite text={a.introduction} />

      <h2 className={H2}>Product overview</h2>
      <MarkdownLite text={a.productOverview} />

      {a.specifications.length > 0 && (
        <>
          <h2 className={H2}>{a.productName} specifications</h2>
          <table className="mt-3 w-full overflow-hidden rounded-md border border-slate-200 text-left text-sm">
            <tbody className="divide-y divide-slate-100">
              {a.specifications.map((s, i) => (
                <tr key={`${i}-${s.label}`} className="even:bg-slate-50">
                  <th className="w-1/3 px-3 py-2 font-medium text-slate-600">{s.label}</th>
                  <td className="px-3 py-2">{s.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      <h2 className={H2}>Key features and benefits</h2>
      <ul className="mt-3 space-y-2">
        {a.featuresAndBenefits.map((f, i) => (
          <li key={i}><strong>{f.feature}:</strong> {f.benefit}</li>
        ))}
      </ul>

      <h2 className={H2}>Pros and cons</h2>
      <div className="mt-3 grid gap-4 sm:grid-cols-2">
        <div className="rounded-md border border-emerald-200 bg-emerald-50/50 p-4">
          <p className="font-semibold text-emerald-800">Pros</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">{a.pros.map((p, i) => <li key={i}>{p}</li>)}</ul>
        </div>
        <div className="rounded-md border border-rose-200 bg-rose-50/50 p-4">
          <p className="font-semibold text-rose-800">Cons</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">{a.cons.map((p, i) => <li key={i}>{p}</li>)}</ul>
        </div>
      </div>

      <h2 className={H2}>Who should buy it</h2>
      <div className="mt-3 grid gap-4 sm:grid-cols-2">
        <div><p className="font-medium">Ideal for</p><ul className="mt-1 list-disc pl-5">{a.idealFor.map((p, i) => <li key={i}>{p}</li>)}</ul></div>
        <div><p className="font-medium">May not suit</p><ul className="mt-1 list-disc pl-5">{a.notIdealFor.map((p, i) => <li key={i}>{p}</li>)}</ul></div>
      </div>

      <h2 className={H2}>Buying considerations</h2>
      {a.buyingConsiderations.map((b, i) => (
        <div key={i} className="mt-3"><p className="font-medium">{b.title}</p><p className="text-slate-700">{b.detail}</p></div>
      ))}

      {a.alternatives.length > 0 && (
        <>
          <h2 className={H2}>Alternatives to consider</h2>
          <ul className="mt-3 list-disc space-y-1 pl-5">{a.alternatives.map((x, i) => <li key={i}><strong>{x.name}</strong> — {x.note}</li>)}</ul>
        </>
      )}

      <h2 className={H2}>Final recommendation</h2>
      <MarkdownLite text={a.finalRecommendation} />

      <div className="mt-6 rounded-lg border border-indigo-200 bg-indigo-50 p-5 text-center">
        <p className="text-slate-800">{a.ctaText}</p>
        {a.affiliateUrl ? (
          <a href={a.affiliateUrl} target="_blank" rel="sponsored nofollow noopener noreferrer" className="mt-3 inline-block rounded-md bg-indigo-600 px-5 py-2 text-sm font-semibold text-white">
            {a.ctaButtonLabel}
          </a>
        ) : (
          <span className="mt-3 inline-block rounded-md bg-slate-300 px-5 py-2 text-sm font-semibold text-white" title="Add an affiliate URL">{a.ctaButtonLabel}</span>
        )}
      </div>

      <h2 className={H2}>Frequently asked questions</h2>
      {a.faqs.map((f, i) => (
        <div key={i} className="mt-3"><p className="font-medium">{f.question}</p><p className="text-slate-700">{f.answer}</p></div>
      ))}

      <h2 className={H2}>Sources</h2>
      <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm">
        {a.sources.map((s) => (
          <li key={s.url}>
            <a href={s.url} target="_blank" rel="noopener noreferrer nofollow" className="text-indigo-700 hover:underline">{s.title}</a>{" "}
            <span className="text-slate-500">({s.domain}{s.isOfficial ? ", official" : ""})</span>
          </li>
        ))}
      </ol>
      <p className="mt-6 text-xs text-slate-500">{a.affiliateDisclosure}</p>
    </article>
  );
}
