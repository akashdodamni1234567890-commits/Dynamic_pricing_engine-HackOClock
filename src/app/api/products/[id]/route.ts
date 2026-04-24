import { loadDb } from "@/lib/db";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const data = loadDb();
    const product = data.products.find((p) => p.id === id);
    if (!product) return NextResponse.json({ error: "Product not found" }, { status: 404 });

    const recommendations = data.recommendations.filter((r) => r.product_id === id).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 10);
    const snapshots = data.snapshots.filter((s) => s.product_id === id).sort((a, b) => b.scraped_at.localeCompare(a.scraped_at)).slice(0, 50);

    const profit = product.current_price - product.cost_price;
    const marginPct = product.cost_price > 0 ? (profit / product.current_price) * 100 : 0;

    return NextResponse.json({
      product: { ...product, profit: Math.round(profit), margin_pct: Math.round(marginPct * 10) / 10 },
      recommendations,
      snapshots,
      salesHistory: [],
    });
  } catch (error) {
    console.error("[API] Product detail error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
