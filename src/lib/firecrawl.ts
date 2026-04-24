import Groq from "groq-sdk";

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

// Track if Firecrawl is reachable — skip it entirely if it failed recently
let firecrawlDown = false;
let firecrawlDownSince = 0;
const FIRECRAWL_COOLDOWN_MS = 5 * 60 * 1000; // 5 min cooldown after failure

interface CompetitorData {
  comp_min: number;
  comp_avg: number;
  comp_max: number;
  sellers: { name: string; price: number }[];
  source: "ai_estimate" | "firecrawl";
}

export async function scrapeCompetitorPrices(
  keyword: string,
  minPrice: number,
  maxPrice: number
): Promise<CompetitorData | null> {
  // Try Firecrawl only if it hasn't failed recently
  if (!firecrawlDown || Date.now() - firecrawlDownSince > FIRECRAWL_COOLDOWN_MS) {
    const firecrawlResult = await tryFirecrawl(keyword, minPrice, maxPrice);
    if (firecrawlResult) {
      firecrawlDown = false;
      return firecrawlResult;
    }
  }

  // Fallback: Groq AI estimation (fast, ~1-2s)
  return await aiEstimate(keyword, minPrice, maxPrice);
}

async function tryFirecrawl(keyword: string, minPrice: number, maxPrice: number): Promise<CompetitorData | null> {
  const apiKey = process.env.FIRECRAWL_API_KEY;
  if (!apiKey) return null;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000); // 3s timeout

    const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(keyword + " price india")}&tbm=shop`;
    const response = await fetch("https://api.firecrawl.dev/v1/scrape", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        url: searchUrl, formats: ["extract"],
        extract: {
          schema: { type: "object", properties: { products: { type: "array", items: { type: "object", properties: { price: { type: "number" }, seller: { type: "string" } }, required: ["price", "seller"] } } }, required: ["products"] },
          prompt: `Extract product prices in INR between ₹${minPrice * 0.5} and ₹${maxPrice * 2}`,
        },
      }),
      signal: controller.signal,
    });

    clearTimeout(timeout);
    if (!response.ok) { firecrawlDown = true; firecrawlDownSince = Date.now(); return null; }

    const data = await response.json();
    const extracted = data?.data?.extract?.products;
    if (!extracted?.length) return null;

    const valid = extracted.filter((p: any) => p.price && p.price >= minPrice * 0.5 && p.price <= maxPrice * 2);
    if (!valid.length) return null;

    const prices = valid.map((p: any) => p.price);
    return {
      comp_min: Math.min(...prices), comp_avg: Math.round(prices.reduce((a: number, b: number) => a + b, 0) / prices.length), comp_max: Math.max(...prices),
      sellers: valid.slice(0, 5).map((p: any) => ({ name: p.seller || "Unknown", price: p.price })),
      source: "firecrawl",
    };
  } catch {
    firecrawlDown = true;
    firecrawlDownSince = Date.now();
    return null;
  }
}

async function aiEstimate(keyword: string, minPrice: number, maxPrice: number): Promise<CompetitorData | null> {
  try {
    const response = await groq.chat.completions.create({
      messages: [
        { role: "system", content: "You are an Indian e-commerce pricing expert. Respond ONLY with valid JSON." },
        { role: "user", content: `For "${keyword}" in India (2026), estimate competitor prices from Flipkart, Amazon India, Croma, Reliance Digital, Vijay Sales. Range: ₹${minPrice}-₹${maxPrice}. Output: {"sellers":[{"name":"store","price":number}],"comp_min":number,"comp_avg":number,"comp_max":number}. Give 3-5 sellers.` },
      ],
      model: "llama-3.3-70b-versatile",
      response_format: { type: "json_object" },
      temperature: 0.3,
      max_tokens: 250,
    });

    const parsed = JSON.parse(response.choices[0]?.message?.content || "{}");
    if (!parsed.comp_min) return null;
    return { comp_min: parsed.comp_min, comp_avg: parsed.comp_avg, comp_max: parsed.comp_max, sellers: parsed.sellers || [], source: "ai_estimate" };
  } catch (error) {
    console.error(`[AI Estimate] Error for ${keyword}:`, error);
    return null;
  }
}
