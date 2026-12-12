/** One-off live Creatomate check (single paid render, no retry). Prints status only. */
import { loadEnvConfig } from "@next/env";
loadEnvConfig(process.cwd(), true, { info() {}, error() {} });
async function main() {
  const { getServerEnv } = await import("@/lib/env");
  const { createRender, getRender } = await import("@/lib/video/creatomate");
  const { buildRenderScript } = await import("@/lib/video/renderscript");
  const key = getServerEnv().CREATOMATE_API_KEY!;
  const purposes = ["hook", "benefit", "features", "cta"] as const;
  const plan = {
    hook: "Pipeline test", ctaText: "Check the link for details", instagramCaption: "", hashtags: [], youtubeTitle: "", youtubeDescription: "", youtubeTags: [],
    scenes: purposes.map((purpose, i) => ({ purpose, sceneNumber: i + 1, durationSeconds: [2, 2.5, 3.5, 2][i]!, onScreenText: ["AffiliatePilot test", "Render check", "What it shows", "Pipeline OK"][i]!, caption: "RenderScript validation render", narration: "", visual: "", featureBullets: purpose === "features" ? ["Scenes", "Captions", "Transitions"] : [] })),
    totalDurationSeconds: 10, brandName: "Recommendationwala", affiliateDisclosure: "", narrationScript: "", authorizedImageUrls: [], generatedAt: "",
  };
  let r = await createRender(key, buildRenderScript(plan), "affiliatepilot-test");
  console.log("submitted", r.id, r.status);
  const start = Date.now();
  while (r.status !== "succeeded" && r.status !== "failed" && Date.now() - start < 180_000) {
    await new Promise((x) => setTimeout(x, 4000));
    r = await getRender(key, r.id);
    process.stdout.write(`${r.status} `);
  }
  console.log("\nfinal", r.status, r.url ?? "", r.error ?? "");
}
main().catch((e) => { console.error("FAILED:", e instanceof Error ? e.message : e); process.exit(1); });
