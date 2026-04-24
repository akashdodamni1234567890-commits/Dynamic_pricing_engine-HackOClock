import { loadDb, saveDb, uuid } from "@/lib/db";
import { generatePriceRecommendation } from "@/lib/groq";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: productId } = await params;
    const data = loadDb();
    const product = data.products.find((p) => p.id === productId);
    if (!product) return NextResponse.json({ error: "Product not found" }, { status: 404 });

    const latestSnap = data.snapshots.filter((s) => s.product_id === productId).sort((a, b) => b.scraped_at.localeCompare(a.scraped_at))[0];

    const competitors = latestSnap
      ? { comp_min: latestSnap.comp_min, comp_avg: latestSnap.comp_avg, comp_max: latestSnap.comp_max, sellers: latestSnap.sellers.map((s) => s.name) }
      : { comp_min: product.current_price, comp_avg: product.current_price, comp_max: product.current_price, sellers: [] };

    const recommendation = await generatePriceRecommendation(
      { name: product.name, category: product.category, brand: product.brand, currentPrice: product.current_price, costPrice: product.cost_price },
      competitors
    );

    const rec = {
      id: uuid(),
      product_id: productId,
      suggested_price: recommendation.recommendedPrice,
      reasoning: recommendation.reasoning,
      confidence: recommendation.confidenceScore >= 70 ? "high" : recommendation.confidenceScore >= 40 ? "medium" : "low",
      urgency: "soon",
      status: "pending",
      created_at: new Date().toISOString(),
    };

    data.recommendations.push(rec);
    saveDb(data);

    return NextResponse.json({ recommendation: rec, competitors });
  } catch (error) {
    console.error("[API] Recommendation error:", error);
    return NextResponse.json({ error: "Failed to generate recommendation" }, { status: 500 });
  }
}
