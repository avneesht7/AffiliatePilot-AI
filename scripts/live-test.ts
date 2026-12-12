/** Live smoke test: research → article → video plan. Prints results only, never keys. Usage: npx tsx --conditions=react-server scripts/live-test.ts "Product" */
import { loadEnvConfig } from "@next/env";
loadEnvConfig(process.cwd(), true, { info() {}, error() {} });

async function main() {
  const { getServerEnv } = await import("@/lib/env");
  const { researchProduct } = await import("@/lib/research/pipeline");
  const { generateContent } = await import("@/lib/content/generate");
  const { contentOptionsSchema } = await import("@/lib/schemas/input");
  const env = getServerEnv();
  const product = process.argv[2] ?? "JBL Flip 6";
  const options = contentOptionsSchema.parse({});
  const deps = { tavilyApiKey: env.TAVILY_API_KEY!, groqApiKey: env.GROQ_API_KEY!, groqModel: env.GROQ_MODEL };

  let t = Date.now();
  const r = await researchProduct(product, options, deps);
  console.log(`RESEARCH ${((Date.now() - t) / 1000).toFixed(1)}s status=${r.status} confidence=${r.confidence}`);
  console.log(` product: ${r.product.name} | ${r.product.brand} | ${r.product.model}`);
  console.log(` specs=${r.specifications.length} features=${r.features.length} sources=${r.sources.length} official=${r.sources.filter((s) => s.isOfficial).map((s) => s.domain).join(",")} images=${r.images.length}`);
  console.log(` sample specs: ${r.specifications.slice(0, 4).map((s) => `${s.label}=${s.value}`).join("; ")}`);
  if (r.clarification) console.log(` clarification: ${r.clarification.question} -> ${r.clarification.candidates.join(" | ")}`);
  console.log(` notes: ${r.notes.join(" / ")} | missing: ${r.missingInformation.join(" / ")}`);
  if (r.status !== "ok") return;

  t = Date.now();
  const c = await generateContent(r, options, { groqApiKey: env.GROQ_API_KEY!, groqModel: env.GROQ_MODEL });
  const a = c.article;
  console.log(`GENERATE ${((Date.now() - t) / 1000).toFixed(1)}s words=${a.wordCount}`);
  console.log(` title: ${a.title}\n metaTitle(${a.metaTitle.length}): ${a.metaTitle}\n metaDesc(${a.metaDescription.length}): ${a.metaDescription}\n slug: ${a.slug}`);
  console.log(` pros=${a.pros.length} cons=${a.cons.length} faqs=${a.faqs.length} features=${a.featuresAndBenefits.length} alts=${a.alternatives.length} specs=${a.specifications.length}`);
  console.log(` intro: ${a.introduction.slice(0, 220)}…`);
  console.log(` hook: ${c.video.hook}`);
  for (const s of c.video.scenes) console.log(`  S${s.sceneNumber} ${s.purpose} ${s.durationSeconds}s "${s.onScreenText}" ${s.featureBullets.join(" / ")}`);
  console.log(` narration(${c.video.narrationScript.split(/\s+/).length}w): ${c.video.narrationScript}`);
  console.log(` yt: ${c.video.youtubeTitle} | tags=${c.video.hashtags.slice(0, 6).join(" ")}`);
  console.log(` WARNINGS:\n  - ${c.warnings.join("\n  - ")}`);

  // Optional: --render submits ONE paid Creatomate render of the generated plan (no retry).
  if (!process.argv.includes("--render")) return;
  const { createRender, getRender } = await import("@/lib/video/creatomate");
  const { buildRenderScript } = await import("@/lib/video/renderscript");
  let rr = await createRender(env.CREATOMATE_API_KEY!, buildRenderScript(c.video), "affiliatepilot-live-test");
  console.log(`RENDER submitted id=${rr.id} status=${rr.status} textOnly=${c.video.authorizedImageUrls.length === 0}`);
  const start = Date.now();
  while (rr.status !== "succeeded" && rr.status !== "failed" && Date.now() - start < 300_000) {
    await new Promise((x) => setTimeout(x, 4000));
    rr = await getRender(env.CREATOMATE_API_KEY!, rr.id);
  }
  console.log(`RENDER final status=${rr.status} ${rr.width}x${rr.height} ${rr.duration}s url=${rr.url ?? ""} error=${rr.error ?? ""}`);
}
main().catch((e) => { console.error("FAILED:", e instanceof Error ? e.message : e); process.exit(1); });
