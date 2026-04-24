import { loadDb } from "@/lib/db";
import Groq from "groq-sdk";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

export async function GET() {
  try {
    const data = loadDb();

    // Build product intelligence from snapshots
    const productIntel = data.products.map((p) => {
      const snap = data.snapshots.find((s) => s.product_id === p.id);
      return {
        id: p.id,
        name: p.name,
        price: p.current_price,
        cost: p.cost_price,
        stock: p.stock,
        units_sold: p.units_sold || 0,
        category: p.category,
        brand: p.brand,
        image_url: p.image_url,
        margin_pct: Math.round(((p.current_price - p.cost_price) / p.current_price) * 1000) / 10,
        comp_avg: snap?.comp_avg || p.current_price,
        comp_min: snap?.comp_min || p.current_price,
        sellers: snap?.sellers || [],
      };
    });

    // Sort by units_sold to identify fast/slow movers
    const sortedBySales = [...productIntel].sort((a, b) => b.units_sold - a.units_sold);
    const fastMovers = sortedBySales.slice(0, 4);
    const slowMovers = sortedBySales.slice(-4).reverse();

    const response = await groq.chat.completions.create({
      messages: [
        { role: "system", content: "You are an Indian retail combo offer strategist. Respond ONLY with valid JSON." },
        {
          role: "user",
          content: `Analyze sales data and suggest 3 smart combo offers that pair a slow-selling product with a fast-selling product of SIMILAR price range.

FAST SELLERS (high demand):
${fastMovers.map((p) => `- ${p.name} (₹${p.price}, ${p.units_sold} sold, comp avg ₹${p.comp_avg})`).join("\n")}

SLOW SELLERS (need a boost):
${slowMovers.map((p) => `- ${p.name} (₹${p.price}, ${p.units_sold} sold, stock: ${p.stock}, comp avg ₹${p.comp_avg})`).join("\n")}

ALL PRODUCTS:
${productIntel.map((p) => `ID:${p.id} | ${p.name} | ₹${p.price} | ${p.units_sold} sold | cat:${p.category}`).join("\n")}

Output JSON: {"combos":[{
  "bundle_name":"short catchy name",
  "product1_id":"id of fast seller",
  "product2_id":"id of slow seller", 
  "original_total":sum_of_both_prices,
  "bundle_price":discounted_price,
  "savings":discount_amount,
  "reasoning":"2-3 sentences explaining why this combo works for the shopkeeper"
}]}

CRITICAL RULES:
- Both products in a combo MUST be in a SIMILAR PRICE RANGE (within ₹200 of each other, e.g. ₹199 + ₹296, NOT ₹168 + ₹699)
- Each combo pairs a slow seller with a fast seller
- Bundle discount should be 5-10% off the combined total
- Use the exact product IDs from the list above
- Explain in reasoning why the combo makes sense commercially`,
        },
      ],
      model: "llama-3.3-70b-versatile",
      response_format: { type: "json_object" },
      temperature: 0.4,
      max_tokens: 800,
    });

    const parsed = JSON.parse(response.choices[0]?.message?.content || "{}");
    
    // Enrich combos with product details and images
    const enrichedCombos = (parsed.combos || []).map((combo: any) => {
      const p1 = productIntel.find((p) => p.id === combo.product1_id);
      const p2 = productIntel.find((p) => p.id === combo.product2_id);
      
      return {
        ...combo,
        product1: p1 ? { name: p1.name, price: p1.price, image_url: p1.image_url, units_sold: p1.units_sold, category: p1.category } : null,
        product2: p2 ? { name: p2.name, price: p2.price, image_url: p2.image_url, units_sold: p2.units_sold, category: p2.category } : null,
      };
    });

    return NextResponse.json({ combos: enrichedCombos });
  } catch (error) {
    console.error("[API] Combos error:", error);
    return NextResponse.json({ combos: [] });
  }
}
