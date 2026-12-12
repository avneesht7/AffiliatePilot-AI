import type { VideoPlan } from "@/lib/content/schema";

/**
 * Build a Creatomate RenderScript (JSON) for a 9:16 product showcase — no
 * manual template required. Pure function: safe to unit test.
 * Docs: https://creatomate.com/docs/json/introduction
 */

const BRAND = { primary: "#4f46e5", accent: "#facc15", dark: "#0f172a", light: "#ffffff" };
const FONT = "Montserrat";

type El = Record<string, unknown>;

const text = (t: string, o: El = {}): El => ({
  type: "text",
  text: t,
  font_family: FONT,
  font_weight: "800",
  fill_color: BRAND.light,
  x_alignment: "50%",
  y_alignment: "50%",
  width: "86%",
  ...o,
});

/** Burned-in caption bar near the bottom (readable on mobile). */
const caption = (t: string): El =>
  text(t, {
    y: "80%",
    height: "12%",
    font_size: "4.2 vmin",
    font_weight: "600",
    background_color: "rgba(0,0,0,0.65)",
    background_x_padding: "4%",
    background_y_padding: "3%",
    background_border_radius: "25%",
    animations: [{ time: 0, duration: 0.4, type: "fade" }],
  });

const brandTag = (): El =>
  text("Recommendationwala", { y: "6%", height: "5%", font_size: "3.6 vmin", font_weight: "700", fill_color: BRAND.accent });

const disclosure = (t: string): El =>
  text(t, { y: "95%", height: "4%", width: "92%", font_size: "2.2 vmin", font_weight: "500", fill_color: "rgba(255,255,255,0.8)" });

function background(image: string | undefined, zoom: boolean): El[] {
  const bg: El[] = [{ type: "shape", path: "M 0 0 L 100 0 L 100 100 L 0 100 Z", fill_color: [{ offset: "0%", color: BRAND.dark }, { offset: "100%", color: BRAND.primary }], fill_mode: "linear", width: "100%", height: "100%", x: "50%", y: "50%" }];
  if (image) {
    bg.push({
      type: "image",
      source: image,
      fit: "contain",
      y: "42%",
      width: "84%",
      height: "48%",
      animations: zoom ? [{ easing: "linear", type: "scale", scope: "element", start_scale: "100%", end_scale: "112%", fade: false }] : [],
    });
  }
  return bg;
}

export interface RenderScriptOptions {
  width?: number;
  height?: number;
}

export function buildRenderScript(plan: VideoPlan, opts: RenderScriptOptions = {}): El {
  const images = plan.authorizedImageUrls;
  const shortDisclosure = "Affiliate disclosure: we may earn a commission from purchases.";
  let t = 0;

  const scenes = plan.scenes.map((s, i) => {
    const img = images.length ? images[i % images.length] : undefined;
    const elements: El[] = [...background(s.purpose === "features" ? undefined : img, true), brandTag()];

    if (s.purpose === "hook") {
      elements.push(text(s.onScreenText, { y: img ? "76%" : "45%", height: "18%", font_size: "8 vmin", animations: [{ time: 0, duration: 0.6, type: "text-slide", scope: "split-clip", split: "line", direction: "up" }] }));
    } else if (s.purpose === "features") {
      elements.push(text(s.onScreenText, { y: "22%", height: "12%", font_size: "6.5 vmin", fill_color: BRAND.accent }));
      s.featureBullets.forEach((b, j) => {
        elements.push(text(`✓ ${b}`, { y: `${38 + j * 12}%`, height: "10%", font_size: "5.2 vmin", font_weight: "700", x_alignment: "0%", width: "80%", animations: [{ time: 0.3 + j * 0.35, duration: 0.5, type: "slide", direction: "left", fade: true }] }));
      });
      elements.push(caption(s.caption));
    } else if (s.purpose === "cta") {
      elements.push(text(s.onScreenText, { y: img ? "72%" : "40%", height: "14%", font_size: "7 vmin", animations: [{ time: 0, duration: 0.5, type: "scale", start_scale: "70%", fade: true }] }));
      elements.push(text(plan.ctaText, { y: img ? "84%" : "56%", height: "7%", width: "70%", font_size: "4.4 vmin", fill_color: BRAND.dark, background_color: BRAND.accent, background_x_padding: "6%", background_y_padding: "3%", background_border_radius: "50%" }));
    } else {
      elements.push(text(s.onScreenText, { y: img ? "70%" : "45%", height: "12%", font_size: "7 vmin", animations: [{ time: 0, duration: 0.5, type: "fade" }] }));
      elements.push(caption(s.caption));
    }
    elements.push(disclosure(shortDisclosure));

    const comp: El = {
      type: "composition",
      track: 1,
      time: t,
      duration: s.durationSeconds,
      elements,
      // Smooth cross-fade into every scene after the first.
      ...(i > 0 ? { animations: [{ time: "start", duration: 0.5, transition: true, type: "fade" }] } : {}),
    };
    t += s.durationSeconds;
    return comp;
  });

  return {
    output_format: "mp4",
    width: opts.width ?? 1080,
    height: opts.height ?? 1920,
    frame_rate: 30,
    snapshot_time: Math.min(1.5, plan.totalDurationSeconds / 2), // poster frame for the player
    duration: plan.totalDurationSeconds,
    elements: scenes,
  };
}
