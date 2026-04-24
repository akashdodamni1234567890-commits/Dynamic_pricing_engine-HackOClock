import { loadDb, saveDb, uuid } from "@/lib/db";
import { scrapeCompetitorPrices } from "@/lib/firecrawl";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(_request: NextRequest) {
  try {
    const data = loadDb();
    if (!data.products.length) {
      return NextResponse.json({ error: "No products found" }, { status: 404 });
    }

    let alertsCreated = 0;
    const results: { productId: string; name: string; status: string; data?: Record<string, unknown> }[] = [];

    // Scrape in parallel batches of 5
    const BATCH_SIZE = 5;
    for (let i = 0; i < data.products.length; i += BATCH_SIZE) {
      const batch = data.products.slice(i, i + BATCH_SIZE);

      const batchResults = await Promise.allSettled(
        batch.map(async (product) => {
          const scraped = await scrapeCompetitorPrices(product.keyword, product.min_price, product.max_price);
          return { product, scraped };
        })
      );

      for (const result of batchResults) {
        if (result.status === "rejected") {
          results.push({ productId: "?", name: "?", status: "error" });
          continue;
        }

        const { product, scraped } = result.value;
        if (!scraped) {
          results.push({ productId: product.id, name: product.name, status: "skipped" });
          continue;
        }

        data.snapshots.push({
          id: uuid(), product_id: product.id,
          comp_min: scraped.comp_min, comp_avg: scraped.comp_avg, comp_max: scraped.comp_max,
          sellers: scraped.sellers, source: scraped.source, scraped_at: new Date().toISOString(),
        });

        const dropPct = ((product.current_price - scraped.comp_min) / product.current_price) * 100;
        if (dropPct > 5) {
          data.alerts.push({
            id: uuid(), product_id: product.id, alert_type: "competitor_drop",
            message: `Competitor price for ${product.name} dropped to ₹${scraped.comp_min.toLocaleString("en-IN")} (${dropPct.toFixed(1)}% below your ₹${product.current_price.toLocaleString("en-IN")})`,
            metadata: { comp_min: scraped.comp_min, comp_avg: scraped.comp_avg, your_price: product.current_price, drop_pct: Math.round(dropPct * 10) / 10 },
            seen: false, created_at: new Date().toISOString(),
          });
          alertsCreated++;
        }

        results.push({
          productId: product.id, name: product.name, status: "success",
          data: { comp_min: scraped.comp_min, comp_avg: scraped.comp_avg, comp_max: scraped.comp_max, sellers_count: scraped.sellers.length },
        });
      }
    }
    // Generate restock alerts for low-stock products
    for (const product of data.products) {
      if (product.stock <= 2) {
        const hasRecentRestock = data.alerts.some(
          (a) => a.product_id === product.id && a.alert_type === "restock" && Date.now() - new Date(a.created_at).getTime() < 3600000
        );
        if (!hasRecentRestock) {
          data.alerts.push({
            id: uuid(), product_id: product.id, alert_type: "restock",
            message: `${product.name} has only ${product.stock} unit(s) left — restock urgently!`,
            metadata: { stock: product.stock, units_sold: product.units_sold || 0 },
            seen: false, created_at: new Date().toISOString(),
          });
          alertsCreated++;
        }
      }
    }

    saveDb(data);

    return NextResponse.json({
      success: true,
      scraped: results.filter((r) => r.status === "success").length,
      skipped: results.filter((r) => r.status === "skipped").length,
      errors: results.filter((r) => r.status === "error").length,
      alerts_created: alertsCreated,
      total: data.products.length,
      results,
    });
  } catch (error) {
    console.error("[API] Scrape trigger error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
