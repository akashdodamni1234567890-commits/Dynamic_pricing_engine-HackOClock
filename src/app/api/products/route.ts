import { loadDb } from "@/lib/db";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = loadDb();

    const enriched = data.products
      .sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name))
      .map((product) => {
        const latestSnapshot = data.snapshots
          .filter((s) => s.product_id === product.id)
          .sort((a, b) => b.scraped_at.localeCompare(a.scraped_at))[0] || null;

        const latestRec = data.recommendations
          .filter((r) => r.product_id === product.id && r.status === "pending")
          .sort((a, b) => b.created_at.localeCompare(a.created_at))[0] || null;

        const profit = product.current_price - product.cost_price;
        const marginPct = product.cost_price > 0 ? (profit / product.current_price) * 100 : 0;

        return {
          ...product,
          profit: Math.round(profit),
          margin_pct: Math.round(marginPct * 10) / 10,
          margin_label: marginPct >= 20 ? "Healthy" : marginPct >= 10 ? "Moderate" : marginPct >= 0 ? "Thin" : "Loss",
          needs_restock: product.stock <= 2,
          latest_recommendation: latestRec,
          latest_snapshot: latestSnapshot,
        };
      });

    return NextResponse.json({ products: enriched });
  } catch (error) {
    console.error("[API] Products error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
