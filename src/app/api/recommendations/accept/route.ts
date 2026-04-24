import { loadDb, saveDb } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const data = loadDb();
    const body = await request.json();
    const { recommendationId, productId } = body;
    if (!recommendationId || !productId) return NextResponse.json({ error: "Missing fields" }, { status: 400 });

    const rec = data.recommendations.find((r) => r.id === recommendationId);
    if (!rec) return NextResponse.json({ error: "Recommendation not found" }, { status: 404 });

    const product = data.products.find((p) => p.id === productId);
    if (product) {
      product.current_price = rec.suggested_price;
      product.updated_at = new Date().toISOString();
    }
    rec.status = "accepted";
    saveDb(data);

    return NextResponse.json({ success: true, new_price: rec.suggested_price });
  } catch (error) {
    console.error("[API] Accept recommendation error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
