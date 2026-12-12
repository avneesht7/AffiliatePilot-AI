/**
 * Interpret a raw product input (name or URL). Pure functions — safe to unit test.
 */

export const MARKETPLACE_DOMAINS = [
  "amazon.in", "amazon.com", "amazon.co.uk", "amazon.de", "amazon.ae", "amzn.in", "amzn.to", "amzn.eu", "a.co",
  "flipkart.com", "myntra.com", "meesho.com", "snapdeal.com", "ebay.com", "ebay.in", "walmart.com",
  "jiomart.com", "tatacliq.com", "croma.com", "reliancedigital.in", "nykaa.com", "ajio.com", "bestbuy.com",
];

/** Amazon domains are never fetched — we respect their access restrictions. */
export const AMAZON_DOMAINS = MARKETPLACE_DOMAINS.filter((d) => /amazon|amzn|^a\.co$/.test(d));

export type ParsedProductInput =
  | { kind: "name"; query: string }
  | { kind: "url"; url: string; domain: string; isAmazon: boolean; isMarketplace: boolean; slugName: string | null };

export function domainOf(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "").replace(/^m\./, "");
  } catch {
    return "";
  }
}

export function matchesDomain(domain: string, list: readonly string[]): boolean {
  return list.some((d) => domain === d || domain.endsWith(`.${d}`));
}

/** Turn "Apple-iPhone-15-128GB-Black" style slugs into readable text. */
function humanizeSlug(slug: string): string | null {
  const text = decodeURIComponent(slug)
    .replace(/[-_+]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  // Must contain letters and look like a product phrase, not an ID.
  if (text.length < 4 || !/[a-z]{2,}/i.test(text) || /^[A-Z0-9]{10}$/.test(text)) return null;
  return text.slice(0, 200);
}

/** Best-effort product name from a marketplace URL path, without fetching the page. */
export function slugNameFromUrl(url: string): string | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  const parts = u.pathname.split("/").filter(Boolean);
  // Amazon: /Product-Name/dp/ASIN  — Flipkart: /product-name/p/itmXXXX
  const markerIdx = parts.findIndex((p) => p === "dp" || p === "p" || p === "gp");
  if (markerIdx > 0) return humanizeSlug(parts[markerIdx - 1]!);
  // Generic: longest hyphenated segment
  const candidates = parts.filter((p) => p.includes("-")).sort((a, b) => b.length - a.length);
  return candidates[0] ? humanizeSlug(candidates[0]) : null;
}

export function parseProductInput(raw: string): ParsedProductInput {
  const input = raw.trim();
  if (/^https?:\/\//i.test(input)) {
    const domain = domainOf(input);
    if (domain) {
      return {
        kind: "url",
        url: input,
        domain,
        isAmazon: matchesDomain(domain, AMAZON_DOMAINS),
        isMarketplace: matchesDomain(domain, MARKETPLACE_DOMAINS),
        slugName: slugNameFromUrl(input),
      };
    }
  }
  return { kind: "name", query: input.replace(/\s+/g, " ") };
}

/** Tavily's `country` parameter accepts lowercase country names; map common inputs. */
const TAVILY_COUNTRIES: Record<string, string> = {
  india: "india", in: "india",
  "united states": "united states", usa: "united states", us: "united states",
  "united kingdom": "united kingdom", uk: "united kingdom",
  canada: "canada", australia: "australia", germany: "germany", france: "france",
  japan: "japan", singapore: "singapore", "united arab emirates": "united arab emirates", uae: "united arab emirates",
};

export function tavilyCountry(country: string | undefined): string | undefined {
  if (!country) return undefined;
  return TAVILY_COUNTRIES[country.trim().toLowerCase()];
}
