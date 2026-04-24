import { loadDb, saveDb } from "@/lib/db";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = loadDb();
    const alerts = data.alerts.sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 50).map((alert) => {
      const product = data.products.find((p) => p.id === alert.product_id);
      return { ...alert, products: product ? { name: product.name, category: product.category } : { name: "Unknown", category: "" } };
    });
    const unseen = alerts.filter((a) => !a.seen).length;
    return NextResponse.json({ alerts, unseen_count: unseen });
  } catch (error) {
    console.error("[API] Alerts error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const data = loadDb();
    const body = await request.json();
    if (body.action === "mark_read") {
      data.alerts.forEach((a) => (a.seen = true));
      saveDb(data);
      return NextResponse.json({ success: true });
    }
    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("[API] Alerts POST error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
