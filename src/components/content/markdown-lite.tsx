import type { ReactNode } from "react";

/**
 * Minimal, safe Markdown renderer for generated prose: paragraphs, bullet lists,
 * **bold** and *italic*. Everything is rendered as React text (no innerHTML).
 */
function inline(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((p, i) =>
    p.startsWith("**") && p.endsWith("**") ? <strong key={i}>{p.slice(2, -2)}</strong>
    : p.startsWith("*") && p.endsWith("*") && p.length > 2 ? <em key={i}>{p.slice(1, -1)}</em>
    : p,
  );
}

export function MarkdownLite({ text }: { text: string }) {
  const blocks = text.trim().split(/\n{2,}/);
  return (
    <>
      {blocks.map((block, i) => {
        const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
        if (lines.length && lines.every((l) => /^[-*•]\s+/.test(l))) {
          return (
            <ul key={i} className="my-3 list-disc space-y-1 pl-6">
              {lines.map((l, j) => <li key={j}>{inline(l.replace(/^[-*•]\s+/, ""))}</li>)}
            </ul>
          );
        }
        const heading = lines[0]?.match(/^#{1,4}\s+(.*)/);
        if (heading && lines.length === 1) return <h4 key={i} className="mt-4 font-semibold">{heading[1]}</h4>;
        return <p key={i} className="my-3 leading-7">{inline(lines.join(" "))}</p>;
      })}
    </>
  );
}
