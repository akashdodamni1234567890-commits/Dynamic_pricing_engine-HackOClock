import { loadDb } from "@/lib/db";
import { NextResponse } from "next/server";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

export const dynamic = "force-dynamic";

function fmt(n: number) { return "₹" + n.toLocaleString("en-IN"); }
function pct(n: number) { return n.toFixed(1) + "%"; }

export async function GET() {
  try {
    const data = loadDb();
    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const W = doc.internal.pageSize.width;
    const H = doc.internal.pageSize.height;
    const month = new Date().toLocaleString("en-IN", { month: "long", year: "numeric" });

    const sorted = [...data.products].sort((a, b) => (b.units_sold || 0) - (a.units_sold || 0));
    const totalSold = sorted.reduce((a, p) => a + (p.units_sold || 0), 0);
    const totalRevenue = sorted.reduce((a, p) => a + (p.units_sold || 0) * p.current_price, 0);
    const totalProfit = sorted.reduce((a, p) => a + (p.units_sold || 0) * (p.current_price - p.cost_price), 0);
    const categories = [...new Set(data.products.map((p) => p.category))];

    const drawHeader = (title: string, color: [number, number, number]) => {
      doc.setFillColor(...color);
      doc.rect(0, 0, W, 18, "F");
      doc.setFontSize(14); doc.setTextColor(255);
      doc.text(title, 14, 12);
      doc.setFontSize(7);
      doc.text(`${month} | PriceIQ Monthly Report`, W - 14, 12, { align: "right" });
    };

    // ═══════════ PAGE 1: MONTHLY COVER ═══════════
    doc.setFillColor(17, 24, 39);
    doc.rect(0, 0, W, H, "F");

    // Gradient header
    doc.setFillColor(99, 102, 241);
    doc.rect(0, 0, W, 50, "F");
    doc.setFillColor(79, 70, 229);
    doc.rect(0, 40, W, 10, "F");

    doc.setFontSize(28); doc.setTextColor(255);
    doc.text("Monthly Sales Report", 14, 22);
    doc.setFontSize(11);
    doc.text(month, 14, 32);
    doc.setFontSize(8);
    doc.text(`PriceIQ Dynamic Pricing Engine | ${data.products.length} Products | ${categories.length} Categories`, 14, 44);

    // Summary KPIs
    const kpis = [
      { label: "TOTAL REVENUE", value: fmt(totalRevenue), color: [34, 197, 94] },
      { label: "TOTAL PROFIT", value: fmt(totalProfit), color: [59, 130, 246] },
      { label: "UNITS SOLD", value: String(totalSold), color: [168, 85, 247] },
      { label: "AVG MARGIN", value: pct(totalProfit / totalRevenue * 100), color: [245, 158, 11] },
    ];
    kpis.forEach((k, i) => {
      const x = 14 + i * 68;
      doc.setFillColor(30, 41, 59);
      doc.roundedRect(x, 58, 62, 30, 2, 2, "F");
      doc.setDrawColor(...(k.color as [number, number, number])); doc.setLineWidth(0.8);
      doc.line(x, 58, x + 62, 58);
      doc.setFontSize(7); doc.setTextColor(148, 163, 184); doc.text(k.label, x + 5, 66);
      doc.setFontSize(18); doc.setTextColor(255); doc.text(k.value, x + 5, 78);
      doc.setFontSize(7); doc.setTextColor(148, 163, 184); doc.text("this month", x + 5, 84);
    });

    // Summary text
    doc.setFontSize(11); doc.setTextColor(226, 232, 240);
    doc.text("Monthly Highlights", 14, 100);
    doc.setDrawColor(99, 102, 241); doc.setLineWidth(0.5);
    doc.line(14, 102, 70, 102);

    doc.setFontSize(9); doc.setTextColor(203, 213, 225);
    const topProduct = sorted[0];
    const worstProduct = sorted[sorted.length - 1];
    const highlights = [
      `★ Best Seller: "${topProduct.name}" — ${topProduct.units_sold} units sold, ${fmt((topProduct.units_sold || 0) * topProduct.current_price)} revenue`,
      `▼ Slowest Mover: "${worstProduct.name}" — only ${worstProduct.units_sold || 0} units sold this month`,
      `${data.products.filter(p => p.stock <= 5).length} products need restocking urgently`,
      `${categories.length} categories tracked: ${categories.join(", ")}`,
    ];
    let y = 108;
    highlights.forEach((h) => { doc.text("  • " + h, 14, y); y += 7; });

    // ═══════════ PAGE 2: TOP SELLERS ═══════════
    doc.addPage("landscape");
    drawHeader("🏆 TOP SELLERS — Best Performing Products", [34, 197, 94]);

    const topSellers = sorted.slice(0, 10);
    autoTable(doc, {
      startY: 22,
      head: [["#", "Product", "Category", "Brand", "Price", "Units Sold", "Revenue", "Profit", "Margin", "Stock", "Verdict"]],
      body: topSellers.map((p, i) => {
        const rev = (p.units_sold || 0) * p.current_price;
        const profit = (p.units_sold || 0) * (p.current_price - p.cost_price);
        const margin = (p.current_price - p.cost_price) / p.current_price * 100;
        const verdict = p.stock <= 3 ? "🔴 RESTOCK!" : p.stock <= 8 ? "🟡 Monitor" : "🟢 Good";
        return [`#${i + 1}`, p.name, p.category, p.brand, fmt(p.current_price), String(p.units_sold || 0), fmt(rev), fmt(profit), pct(margin), String(p.stock), verdict];
      }),
      theme: "grid",
      headStyles: { fillColor: [34, 197, 94], textColor: 255, fontSize: 7 },
      bodyStyles: { fontSize: 7 },
      alternateRowStyles: { fillColor: [240, 253, 244] },
      columnStyles: { 1: { cellWidth: 40 }, 10: { halign: "center" } },
      margin: { left: 10, right: 10 },
    });

    const afterTopY = (doc as any).lastAutoTable?.finalY || 120;
    doc.setFontSize(9); doc.setTextColor(34, 197, 94);
    doc.text("Key Insight:", 14, afterTopY + 8);
    doc.setFontSize(8); doc.setTextColor(100);
    doc.text(`"${topSellers[0]?.name}" is your star product with ${topSellers[0]?.units_sold} units generating ${fmt((topSellers[0]?.units_sold || 0) * (topSellers[0]?.current_price || 0))} revenue.`, 14, afterTopY + 14);
    if (topSellers[0]?.stock <= 5) {
      doc.setTextColor(220, 53, 69);
      doc.text(`⚠ WARNING: Only ${topSellers[0]?.stock} units of your best seller remain. Restock immediately to avoid lost sales!`, 14, afterTopY + 20);
    }

    // ═══════════ PAGE 3: SLOW MOVERS + COMBOS ═══════════
    doc.addPage("landscape");
    drawHeader("📉 SLOW MOVERS — Products That Need Action", [220, 53, 69]);

    const slowMovers = [...sorted].reverse().slice(0, 8);
    autoTable(doc, {
      startY: 22,
      head: [["#", "Product", "Category", "Units Sold", "Your Price", "Market Avg", "Stock", "Action Required"]],
      body: slowMovers.map((p, i) => {
        const snap = data.snapshots.find((s) => s.product_id === p.id);
        const action = snap && p.current_price > snap.comp_avg
          ? `Lower to ${fmt(Math.round(snap.comp_avg * 0.95))}`
          : `Bundle with "${topSellers[0]?.name}"`;
        return [`#${i + 1}`, p.name, p.category, String(p.units_sold || 0), fmt(p.current_price), snap ? fmt(snap.comp_avg) : "—", String(p.stock), action];
      }),
      theme: "grid",
      headStyles: { fillColor: [220, 53, 69], textColor: 255, fontSize: 7.5 },
      bodyStyles: { fontSize: 7 },
      alternateRowStyles: { fillColor: [255, 245, 245] },
      columnStyles: { 1: { cellWidth: 40 }, 7: { cellWidth: 50 } },
      margin: { left: 10, right: 10 },
    });

    const afterSlowY = (doc as any).lastAutoTable?.finalY || 100;

    doc.setFillColor(239, 246, 255);
    doc.roundedRect(12, afterSlowY + 6, W - 24, 8 + Math.min(slowMovers.length, 3) * 7, 2, 2, "F");
    doc.setFontSize(10); doc.setTextColor(59, 130, 246);
    doc.text("💡 Suggested Combo Offers to Move Slow Inventory", 16, afterSlowY + 12);
    doc.setFontSize(8); doc.setTextColor(100);
    y = afterSlowY + 18;
    for (const p of slowMovers.slice(0, 3)) {
      const comboPrice = Math.round((p.current_price + topSellers[0].current_price) * 0.9);
      doc.text(`→ Bundle "${p.name}" + "${topSellers[0].name}" = ${fmt(comboPrice)} (10% discount) — helps clear ${p.stock} units`, 18, y);
      y += 7;
    }

    // ═══════════ PAGE 4: COMPLETE TABLE ═══════════
    doc.addPage("landscape");
    drawHeader("📊 COMPLETE MONTHLY PERFORMANCE TABLE", [99, 102, 241]);

    const fullTable = sorted.map((p, i) => {
      const rev = (p.units_sold || 0) * p.current_price;
      const profit = (p.units_sold || 0) * (p.current_price - p.cost_price);
      const margin = (p.current_price - p.cost_price) / p.current_price * 100;
      const snap = data.snapshots.find((s) => s.product_id === p.id);
      const pctOfRevenue = (rev / totalRevenue * 100);
      return [String(i + 1), p.name, p.category, p.brand, fmt(p.current_price), String(p.units_sold || 0), fmt(rev), fmt(profit), pct(margin), String(p.stock), snap ? fmt(snap.comp_avg) : "—", pct(pctOfRevenue)];
    });

    autoTable(doc, {
      startY: 22,
      head: [["#", "Product", "Category", "Brand", "Price", "Sold", "Revenue", "Profit", "Margin", "Stock", "Market", "% Rev"]],
      body: fullTable,
      theme: "grid",
      headStyles: { fillColor: [99, 102, 241], textColor: 255, fontSize: 6.5 },
      bodyStyles: { fontSize: 6 },
      alternateRowStyles: { fillColor: [245, 245, 255] },
      columnStyles: { 1: { cellWidth: 38 } },
      margin: { left: 8, right: 8 },
    });

    // Footer
    const pageCount = doc.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFillColor(30, 41, 59);
      doc.rect(0, H - 10, W, 10, "F");
      doc.setFontSize(7); doc.setTextColor(148, 163, 184);
      doc.text(`PriceIQ Monthly Report — ${month} — Confidential`, 14, H - 4);
      doc.text(`Page ${i} of ${pageCount}`, W - 14, H - 4, { align: "right" });
    }

    const pdfBuffer = Buffer.from(doc.output("arraybuffer"));
    return new NextResponse(pdfBuffer, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="PriceIQ_Monthly_${new Date().toISOString().slice(0, 7)}.pdf"`,
      },
    });
  } catch (error) {
    console.error("[API] Monthly report error:", error);
    return NextResponse.json({ error: "Failed to generate report" }, { status: 500 });
  }
}
