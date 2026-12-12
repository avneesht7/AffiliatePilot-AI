import type { ReactNode } from "react";
import { Badge } from "@/components/ui/primitives";
import type { ProductResearch } from "@/lib/research/schema";

const STATUS = {
  ok: { tone: "success", text: "Product identified" },
  ambiguous: { tone: "warning", text: "Ambiguous — clarification needed" },
  insufficient: { tone: "warning", text: "Insufficient information" },
} as const;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</h4>
      <div className="mt-2">{children}</div>
    </div>
  );
}

function List({ items, empty = "None found in sources." }: { items: string[]; empty?: string }) {
  if (!items.length) return <p className="text-sm text-slate-400">{empty}</p>;
  return (
    <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">
      {items.map((t, i) => (
        <li key={`${i}-${t}`}>{t}</li>
      ))}
    </ul>
  );
}

export function ResearchPanel({ research: r }: { research: ProductResearch }) {
  const s = STATUS[r.status];
  return (
    <div className="space-y-6 rounded-lg border border-slate-200 bg-slate-50/50 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-base font-semibold text-slate-900">{r.product.name}</p>
          <p className="text-xs text-slate-500">
            {[r.product.brand, r.product.model && `Model ${r.product.model}`, r.product.category].filter(Boolean).join(" · ") || "Brand/model not confirmed"}
          </p>
        </div>
        <div className="flex gap-2">
          <Badge tone={s.tone}>{s.text}</Badge>
          <Badge tone={r.confidence === "high" ? "success" : r.confidence === "medium" ? "info" : "warning"}>
            {r.confidence} confidence
          </Badge>
        </div>
      </div>

      {r.summary && <p className="text-sm text-slate-700">{r.summary}</p>}

      {(r.notes.length > 0 || r.missingInformation.length > 0) && (
        <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          {r.notes.map((n) => (
            <p key={n}>• {n}</p>
          ))}
          {r.missingInformation.length > 0 && (
            <>
              <p className="mt-2 font-medium">Missing or unverified:</p>
              <ul className="list-disc pl-5">
                {r.missingInformation.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}

      <Section title="Specifications">
        {r.specifications.length ? (
          <div className="overflow-x-auto rounded-md border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <tbody className="divide-y divide-slate-100">
                {r.specifications.map((spec, i) => (
                  <tr key={`${i}-${spec.label}`}>
                    <th className="w-1/3 px-3 py-2 font-medium text-slate-600">{spec.label}</th>
                    <td className="px-3 py-2 text-slate-900">
                      {spec.value}
                      {spec.sourceIndex !== null && r.sources[spec.sourceIndex] && (
                        <a
                          href={r.sources[spec.sourceIndex]!.url}
                          target="_blank"
                          rel="noopener noreferrer nofollow"
                          className="ml-1 align-super text-[10px] text-indigo-600"
                          title={r.sources[spec.sourceIndex]!.domain}
                        >
                          [{spec.sourceIndex + 1}]
                        </a>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-slate-400">No verified specifications.</p>
        )}
      </Section>

      <div className="grid gap-6 md:grid-cols-2">
        <Section title="Key features">
          {r.features.length ? (
            <ul className="space-y-2 text-sm">
              {r.features.map((f, i) => (
                <li key={`${i}-${f.title}`}>
                  <span className="font-medium text-slate-900">{f.title}</span>
                  <span className="text-slate-600"> — {f.detail}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-400">None found in sources.</p>
          )}
        </Section>
        <Section title="Benefits">
          <List items={r.benefits} />
        </Section>
        <Section title="Limitations">
          <List items={r.limitations} />
        </Section>
        <Section title="Target audiences">
          <List items={r.targetAudiences} />
        </Section>
        <Section title="Alternatives mentioned">
          <List items={r.alternatives} empty="No alternatives mentioned in sources." />
        </Section>
      </div>

      <Section title={`Sources (${r.sources.length})`}>
        <ol className="space-y-2 text-sm">
          {r.sources.map((src) => (
            <li key={src.url} className="flex gap-2">
              <span className="w-6 shrink-0 text-right text-slate-400">{src.index + 1}.</span>
              <div className="min-w-0">
                <a href={src.url} target="_blank" rel="noopener noreferrer nofollow" className="font-medium text-indigo-700 hover:underline">
                  {src.title}
                </a>{" "}
                <span className="text-xs text-slate-500">{src.domain}</span>{" "}
                {src.isOfficial && <Badge tone="success">Official</Badge>}
              </div>
            </li>
          ))}
        </ol>
      </Section>

      <Section title="Images">
        {r.images.length ? (
          <>
            <p className="mb-2 text-xs text-slate-500">
              Only images marked <strong>Authorized</strong> (supplied by you) will be used in videos. Images found online are shown for reference only.
            </p>
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
              {r.images.map((img) => (
                <figure key={img.url} className="overflow-hidden rounded-md border border-slate-200 bg-white">
                  {/* eslint-disable-next-line @next/next/no-img-element -- arbitrary external hosts, reference preview only */}
                  <img src={img.url} alt={img.description ?? "Candidate product image"} loading="lazy" referrerPolicy="no-referrer" className="aspect-square w-full object-contain" />
                  <figcaption className="p-1 text-center">
                    {img.authorized ? <Badge tone="success">Authorized</Badge> : <Badge>Reference only</Badge>}
                  </figcaption>
                </figure>
              ))}
            </div>
          </>
        ) : (
          <p className="text-sm text-slate-400">No images. Add an authorized image URL in the content settings for video use.</p>
        )}
      </Section>
    </div>
  );
}
