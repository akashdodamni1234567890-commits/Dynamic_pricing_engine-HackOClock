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
    const now = new Date();
    const dateStr = now.toLocaleString("en-IN", { dateStyle: "long", timeStyle: "short" });
    const totalProducts = data.products.length;
    const categories = [...new Set(data.products.map((p) => p.category))];
    const totalSold = data.products.reduce((a, p) => a + (p.units_sold || 0), 0);
    const totalRevenue = data.products.reduce((a, p) => a + (p.units_sold || 0) * p.current_price, 0);
    const totalProfit = data.products.reduce((a, p) => a + (p.units_sold || 0) * (p.current_price - p.cost_price), 0);
    const avgMargin = data.products.reduce((a, p) => a + ((p.current_price - p.cost_price) / p.current_price * 100), 0) / totalProducts;
    const lowStock = data.products.filter((p) => p.stock <= 5);
    const activeAlerts = data.alerts.filter((a) => !a.seen);

    // ═══════════ HEADER HELPER ═══════════
    const drawHeader = (title: string, color: [number, number, number]) => {
      doc.setFillColor(...color);
      doc.rect(0, 0, W, 18, "F");
      doc.setFontSize(14); doc.setTextColor(255, 255, 255);
      doc.text(title, 14, 12);
      doc.setFontSize(7);
      doc.text(`PriceIQ Dynamic Pricing Report | ${dateStr}`, W - 14, 12, { align: "right" });
    };

    // ═══════════ PAGE 1: EXECUTIVE SUMMARY ═══════════
    doc.setFillColor(17, 24, 39);
    doc.rect(0, 0, W, H, "F");

    // Title block
    doc.setFillColor(59, 130, 246);
    doc.rect(0, 0, W, 45, "F");
    doc.setFontSize(26); doc.setTextColor(255);
    doc.text("PriceIQ", 14, 18);
    doc.setFontSize(12);
    doc.text("Dynamic Pricing Intelligence Report", 14, 28);
    doc.setFontSize(9);
    doc.text(`Generated: ${dateStr} | ${totalProducts} Products | ${categories.length} Categories`, 14, 38);

    // KPI boxes
    doc.setFillColor(30, 41, 59);
    const kpis = [
      { label: "TOTAL REVENUE", value: fmt(totalRevenue), sub: `${totalSold} units sold` },
      { label: "TOTAL PROFIT", value: fmt(totalProfit), sub: `Avg margin: ${pct(avgMargin)}` },
      { label: "PRODUCTS", value: String(totalProducts), sub: `${categories.length} categories` },
      { label: "ACTIVE ALERTS", value: String(activeAlerts.length), sub: `${lowStock.length} low stock` },
    ];
    kpis.forEach((k, i) => {
      const x = 14 + i * 68;
      doc.setFillColor(30, 41, 59);
      doc.roundedRect(x, 52, 62, 28, 2, 2, "F");
      doc.setFontSize(7); doc.setTextColor(148, 163, 184); doc.text(k.label, x + 5, 60);
      doc.setFontSize(16); doc.setTextColor(255); doc.text(k.value, x + 5, 70);
      doc.setFontSize(7); doc.setTextColor(148, 163, 184); doc.text(k.sub, x + 5, 76);
    });

    // Executive summary in plain English
    doc.setFontSize(11); doc.setTextColor(226, 232, 240);
    doc.text("Executive Summary", 14, 92);
    doc.setDrawColor(59, 130, 246); doc.setLineWidth(0.5);
    doc.line(14, 94, 80, 94);

    doc.setFontSize(9); doc.setTextColor(203, 213, 225);
    const lines = [
      `Your store tracks ${totalProducts} utility products across ${categories.join(", ")}.`,
      `Total revenue generated: ${fmt(totalRevenue)} from ${totalSold} units sold.`,
      `Average profit margin is ${pct(avgMargin)} — ${avgMargin >= 15 ? "this is HEALTHY and sustainable." : "this needs improvement."}`,
      `${activeAlerts.length} active alerts require your attention — ${activeAlerts.filter(a => a.alert_type === "competitor_drop").length} competitor price drops detected.`,
      lowStock.length > 0 ? `⚠ ${lowStock.length} product(s) running low on stock: ${lowStock.map(p => p.name).join(", ")}.` : "✓ All products are well-stocked.",
    ];
    let y = 100;
    lines.forEach((line) => {
      const split = doc.splitTextToSize(line, W - 28);
      doc.text(split, 14, y);
      y += split.length * 5 + 2;
    });

    // Category breakdown
    doc.setFontSize(11); doc.setTextColor(226, 232, 240);
    doc.text("Category Performance", 14, y + 5);
    doc.setDrawColor(59, 130, 246);
    doc.line(14, y + 7, 80, y + 7);

    const catData = categories.map((cat) => {
      const prods = data.products.filter((p) => p.category === cat);
      const rev = prods.reduce((a, p) => a + (p.units_sold || 0) * p.current_price, 0);
      const profit = prods.reduce((a, p) => a + (p.units_sold || 0) * (p.current_price - p.cost_price), 0);
      const sold = prods.reduce((a, p) => a + (p.units_sold || 0), 0);
      return [cat, String(prods.length), String(sold), fmt(rev), fmt(profit), pct(rev > 0 ? profit / rev * 100 : 0)];
    });

    autoTable(doc, {
      startY: y + 10,
      head: [["Category", "Products", "Units Sold", "Revenue", "Profit", "Margin"]],
      body: catData,
      theme: "grid",
      headStyles: { fillColor: [59, 130, 246], textColor: 255, fontSize: 8, fontStyle: "bold" },
      bodyStyles: { fontSize: 8, textColor: [203, 213, 225], fillColor: [30, 41, 59] },
      alternateRowStyles: { fillColor: [17, 24, 39] },
      styles: { lineColor: [51, 65, 85], lineWidth: 0.1 },
      margin: { left: 14, right: 14 },
    });

    // ═══════════ PAGE 2: PRODUCT PRICING TABLE ═══════════
    doc.addPage("landscape");
    drawHeader("COMPLETE PRODUCT PRICING OVERVIEW", [59, 130, 246]);

    const tableData = data.products.sort((a, b) => a.category.localeCompare(b.category)).map((p) => {
      const snap = data.snapshots.find((s) => s.product_id === p.id);
      const margin = ((p.current_price - p.cost_price) / p.current_price * 100);
      const status = snap && p.current_price > snap.comp_avg ? "⚠ Above Avg" : snap && p.current_price <= snap.comp_min ? "★ Lowest" : "● Competitive";
      return [p.name, p.category, p.brand, fmt(p.current_price), fmt(p.cost_price), pct(margin), snap ? fmt(snap.comp_min) : "—", snap ? fmt(snap.comp_avg) : "—", String(p.stock), String(p.units_sold || 0), status];
    });

    autoTable(doc, {
      startY: 22,
      head: [["Product", "Category", "Brand", "Your Price", "Cost", "Margin", "Comp. Low", "Market Avg", "Stock", "Sold", "Status"]],
      body: tableData,
      theme: "grid",
      headStyles: { fillColor: [59, 130, 246], textColor: 255, fontSize: 7, fontStyle: "bold" },
      bodyStyles: { fontSize: 6.5 },
      alternateRowStyles: { fillColor: [245, 247, 250] },
      columnStyles: { 0: { cellWidth: 42 }, 10: { halign: "center" } },
      didParseCell: (data: any) => {
        if (data.column.index === 10 && data.section === "body") {
          const val = String(data.cell.raw);
          if (val.includes("Above")) { data.cell.styles.textColor = [220, 53, 69]; data.cell.styles.fontStyle = "bold"; }
          else if (val.includes("Lowest")) { data.cell.styles.textColor = [25, 135, 84]; data.cell.styles.fontStyle = "bold"; }
        }
        if (data.column.index === 8 && data.section === "body" && parseInt(String(data.cell.raw)) <= 5) {
          data.cell.styles.textColor = [220, 53, 69]; data.cell.styles.fontStyle = "bold";
        }
      },
      margin: { left: 10, right: 10 },
    });

    // ═══════════ PAGE 3: ACTIONABLE RECOMMENDATIONS ═══════════
    doc.addPage("landscape");
    drawHeader("ACTIONABLE RECOMMENDATIONS — WHAT YOU SHOULD DO", [25, 135, 84]);

    doc.setFontSize(9); doc.setTextColor(60, 60, 60);
    y = 24;

    // Section 1: Restock
    if (lowStock.length > 0) {
      doc.setFillColor(254, 242, 242);
      doc.roundedRect(12, y - 2, W - 24, 8 + lowStock.length * 6, 2, 2, "F");
      doc.setFontSize(10); doc.setTextColor(220, 53, 69);
      doc.text("🚨 RESTOCK IMMEDIATELY", 16, y + 4); y += 10;
      doc.setFontSize(8); doc.setTextColor(100, 100, 100);
      for (const p of lowStock) {
        const soldRate = ((p.units_sold || 0) / 30).toFixed(1);
        doc.text(`→ ${p.name}: ${p.stock} units left | Selling ~${soldRate}/day | Restock ${Math.max(20, (p.units_sold || 0))} units`, 18, y);
        y += 6;
      }
      y += 4;
    }

    // Section 2: Price adjustments
    const aboveMarket = data.products.filter((p) => {
      const snap = data.snapshots.find((s) => s.product_id === p.id);
      return snap && p.current_price > snap.comp_avg;
    });
    if (aboveMarket.length > 0) {
      doc.setFillColor(255, 251, 235);
      doc.roundedRect(12, y - 2, W - 24, 8 + Math.min(aboveMarket.length, 5) * 6, 2, 2, "F");
      doc.setFontSize(10); doc.setTextColor(245, 158, 11);
      doc.text("💰 CONSIDER REDUCING PRICE — You're above market average", 16, y + 4); y += 10;
      doc.setFontSize(8); doc.setTextColor(100, 100, 100);
      for (const p of aboveMarket.slice(0, 5)) {
        const snap = data.snapshots.find((s) => s.product_id === p.id)!;
        const suggested = Math.round(snap.comp_avg * 0.97);
        doc.text(`→ ${p.name}: Your ${fmt(p.current_price)} vs Market Avg ${fmt(snap.comp_avg)} — Consider ${fmt(suggested)} to stay competitive`, 18, y);
        y += 6;
      }
      y += 4;
    }

    // Section 3: Bundle suggestions
    const slowMovers = data.products.filter((p) => (p.units_sold || 0) < 30).sort((a, b) => (a.units_sold || 0) - (b.units_sold || 0));
    const topSeller = data.products.sort((a, b) => (b.units_sold || 0) - (a.units_sold || 0))[0];
    if (slowMovers.length > 0) {
      doc.setFillColor(239, 246, 255);
      doc.roundedRect(12, y - 2, W - 24, 8 + Math.min(slowMovers.length, 4) * 6, 2, 2, "F");
      doc.setFontSize(10); doc.setTextColor(59, 130, 246);
      doc.text("🎁 COMBO OFFERS — Bundle slow movers with fast sellers", 16, y + 4); y += 10;
      doc.setFontSize(8); doc.setTextColor(100, 100, 100);
      for (const p of slowMovers.slice(0, 4)) {
        const combo = Math.round((p.current_price + topSeller.current_price) * 0.9);
        doc.text(`→ "${p.name}" (${p.units_sold || 0} sold) + "${topSeller.name}" (${topSeller.units_sold} sold) = Bundle at ${fmt(combo)} (10% off)`, 18, y);
        y += 6;
      }
    }

    // ═══════════ PAGE 4: ALERTS ═══════════
    if (activeAlerts.length > 0) {
      doc.addPage("landscape");
      drawHeader(`ACTIVE ALERTS — ${activeAlerts.length} Items Need Attention`, [245, 158, 11]);

      autoTable(doc, {
        startY: 22,
        head: [["Product", "Type", "Details", "Your Price", "Competitor", "Impact", "Time"]],
        body: activeAlerts.map((a) => {
          const p = data.products.find((p) => p.id === a.product_id);
          return [
            p?.name || "Unknown",
            a.alert_type === "restock" ? "📦 Restock" : "📉 Price Drop",
            a.message.substring(0, 65) + "...",
            a.metadata.your_price ? fmt(a.metadata.your_price) : "—",
            a.metadata.comp_min ? fmt(a.metadata.comp_min) : "—",
            a.metadata.drop_pct ? `-${a.metadata.drop_pct}%` : `${a.metadata.stock} left`,
            new Date(a.created_at).toLocaleString("en-IN", { dateStyle: "short" }),
          ];
        }),
        theme: "grid",
        headStyles: { fillColor: [245, 158, 11], textColor: 255, fontSize: 7.5 },
        bodyStyles: { fontSize: 7 },
        columnStyles: { 2: { cellWidth: 60 } },
        margin: { left: 10, right: 10 },
      });
    }

    // ═══════════ FOOTER ON ALL PAGES ═══════════
    const pageCount = doc.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFillColor(30, 41, 59);
      doc.rect(0, H - 10, W, 10, "F");
      doc.setFontSize(7); doc.setTextColor(148, 163, 184);
      doc.text(`PriceIQ Dynamic Pricing Engine — Confidential`, 14, H - 4);
      doc.text(`Page ${i} of ${pageCount}`, W - 14, H - 4, { align: "right" });
    }

    const pdfBuffer = Buffer.from(doc.output("arraybuffer"));
    return new NextResponse(pdfBuffer, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="PriceIQ_Pricing_Report_${now.toISOString().split("T")[0]}.pdf"`,
      },
    });
  } catch (error) {
    console.error("[API] Report error:", error);
    return NextResponse.json({ error: "Failed to generate report" }, { status: 500 });
  }
}
