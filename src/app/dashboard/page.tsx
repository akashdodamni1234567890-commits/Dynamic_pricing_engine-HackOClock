"use client";

import { useCallback, useEffect, useState, useRef } from "react";
import Navbar from "@/components/Navbar";
import ProductCard from "@/components/ProductCard";
import MarginChart from "@/components/MarginChart";
import ComboSuggestions from "@/components/ComboSuggestions";
import ImageScanner from "@/components/ImageScanner";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  TrendingUp,
  BarChart3,
  AlertTriangle,
  RefreshCw,
  Package,
  FileDown,
  Volume2,
  PackageOpen,
} from "lucide-react";
import { toast } from "sonner";

interface Product {
  id: string; name: string; category: string; brand: string;
  current_price: number; cost_price: number; min_price: number; max_price: number;
  stock: number; units_sold?: number; image_url?: string;
  profit: number; margin_pct: number; margin_label: string;
  latest_recommendation: {
    id: string; suggested_price: number; reasoning: string; revenue_delta_weekly_inr: number;
    confidence: string; urgency: string; time_of_day_note?: string; bundle_suggestion?: string; status: string;
  } | null;
  latest_snapshot: {
    comp_min: number; comp_avg: number; comp_max: number;
    sellers: { name: string; price: number }[]; scraped_at: string;
  } | null;
}

// ─── Notification Beep Sound ─────────────────────────────
function playBeep() {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    [0, 0.15, 0.3].forEach((delay, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.value = [800, 1000, 1200][i];
      osc.type = "sine";
      gain.gain.setValueAtTime(0.4, ctx.currentTime + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + 0.15);
      osc.start(ctx.currentTime + delay);
      osc.stop(ctx.currentTime + delay + 0.15);
    });
  } catch {}
}

// ─── Voice Alert — Uses server TTS API ─────────────────
async function speak(text: string) {
  if (typeof window === "undefined") return;

  // Play beep notification first
  playBeep();

  try {
    // Call our TTS API which returns audio
    const res = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    if (!res.ok) throw new Error("TTS API failed");
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    audio.volume = 1.0;
    audio.onended = () => URL.revokeObjectURL(url);
    await audio.play();
    console.log("[Voice] Playing TTS audio");
  } catch (err) {
    console.log("[Voice] TTS failed, falling back to speechSynthesis", err);
    // Fallback to browser speech synthesis
    const synth = window.speechSynthesis;
    if (synth) {
      synth.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "en-IN"; u.rate = 0.9; u.volume = 1;
      synth.speak(u);
    }
  }
}


export default function DashboardPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [scraping, setScraping] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const prevSnapshotsRef = useRef<Record<string, number>>({});

  const fetchProducts = useCallback(async () => {
    try {
      const res = await fetch("/api/products");
      if (res.ok) {
        const data = await res.json();
        setProducts(data.products || []);
      }
    } catch (err) {
      console.error("Failed to fetch products:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchProducts(); }, [fetchProducts]);

  // ─── Scrape with Voice Alerts ──────────────────────
  async function handleScrape() {
    setScraping(true);
    toast.info("Scraping competitor prices...");
    try {
      const res = await fetch("/api/scrape/trigger", { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        toast.success(`Scraped ${data.scraped}/${data.total} products. ${data.alerts_created} alerts created.`);

        // Voice alerts for price changes
        if (voiceEnabled && data.results) {
          const voiceAlerts: string[] = [];

          for (const r of data.results) {
            if (r.status === "success" && r.data) {
              const product = products.find((p) => p.id === r.productId);
              if (!product) continue;

              const prevAvg = prevSnapshotsRef.current[r.productId];
              const newAvg = r.data.comp_avg as number;

              if (prevAvg && Math.abs(newAvg - prevAvg) > prevAvg * 0.03) {
                const direction = newAvg < prevAvg ? "decreased" : "increased";
                voiceAlerts.push(`Alert! Competitor has ${direction} ${product.name.split(" ").slice(0, 3).join(" ")} price to rupees ${Math.round(newAvg).toLocaleString("en-IN")}`);
              }

              prevSnapshotsRef.current[r.productId] = newAvg;
            }
          }

          // Check restock
          const restockItems = products.filter((p) => p.stock <= 2);
          for (const p of restockItems) {
            voiceAlerts.push(`Warning! Only ${p.stock} units of ${p.name.split(" ").slice(0, 3).join(" ")} remaining. Please restock.`);
          }

          if (voiceAlerts.length > 0) {
            speak(voiceAlerts.join(". . . "));
          } else {
            speak(`Scraping complete. ${data.scraped} products updated successfully.`);
          }
        }

        fetchProducts();
      } else {
        toast.error("Scrape failed. Check your API keys.");
      }
    } catch {
      toast.error("Network error during scrape.");
    } finally {
      setScraping(false);
    }
  }

  async function handleAccept(recommendationId: string, productId: string) {
    try {
      const res = await fetch("/api/recommendations/accept", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recommendationId, productId }),
      });
      if (res.ok) {
        toast.success("Price updated!");
        if (voiceEnabled) speak("Price updated successfully.");
        fetchProducts();
      } else { toast.error("Failed to update price."); }
    } catch { toast.error("Network error."); }
  }

  async function handleGetRecommendation(productId: string) {
    toast.info("Generating AI recommendation...");
    try {
      const res = await fetch(`/api/recommendations/${productId}`, { method: "POST" });
      if (res.ok) {
        toast.success("Recommendation generated!");
        if (voiceEnabled) speak("AI recommendation generated successfully.");
        fetchProducts();
      } else { toast.error("Failed to generate recommendation."); }
    } catch { toast.error("Network error."); }
  }

  // KPI calculations
  const urgentCount = products.filter((p) => p.latest_recommendation?.urgency === "act_now").length;
  const canRaise = products.filter((p) => p.latest_recommendation && p.latest_recommendation.suggested_price > p.current_price).length;
  const avgMargin = products.length > 0 ? products.reduce((a, p) => a + p.margin_pct, 0) / products.length : 0;
  const lowStockCount = products.filter((p) => p.stock <= 2).length;
  const totalSold = products.reduce((a, p) => a + (p.units_sold || 0), 0);

  return (
    <>
      <Navbar />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="space-y-8">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
              <p className="text-muted-foreground mt-1">
                {products.length} products tracked · {totalSold} units sold · AI-powered pricing
              </p>
            </div>
            <div className="flex gap-2 flex-wrap">
              <Button
                variant={voiceEnabled ? "default" : "outline"} size="sm"
                onClick={() => {
                  const next = !voiceEnabled;
                  setVoiceEnabled(next);
                  toast.info(next ? "🔊 Voice alerts ON" : "🔇 Voice alerts OFF");
                  if (next) speak("Voice alerts are now enabled.");
                }}
                className="gap-2" style={voiceEnabled ? { background: "oklch(0.65 0.2 270)" } : {}}
              >
                <Volume2 className="w-4 h-4" />
                {voiceEnabled ? "🔊 Voice ON" : "🔇 Voice OFF"}
              </Button>
              <Button variant="outline" size="sm" className="gap-2" onClick={async () => {
                toast.info("Generating Pricing Report...");
                try {
                  const res = await fetch("/api/report");
                  const blob = await res.blob();
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a"); a.href = url; a.download = "PriceIQ_Pricing_Report.pdf"; a.click();
                  URL.revokeObjectURL(url);
                  toast.success("Report downloaded!");
                } catch { toast.error("Failed to download report"); }
              }}>
                <FileDown className="w-4 h-4" /> Pricing Report
              </Button>
              <Button variant="outline" size="sm" className="gap-2" onClick={async () => {
                toast.info("Generating Monthly Report...");
                try {
                  const res = await fetch("/api/report/monthly");
                  const blob = await res.blob();
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a"); a.href = url; a.download = "PriceIQ_Monthly_Report.pdf"; a.click();
                  URL.revokeObjectURL(url);
                  toast.success("Monthly report downloaded!");
                } catch { toast.error("Failed to download report"); }
              }}>
                <BarChart3 className="w-4 h-4" /> Monthly Report
              </Button>
              <Button variant="outline" size="sm" onClick={handleScrape} disabled={scraping} className="gap-2">
                <RefreshCw className={`w-4 h-4 ${scraping ? "animate-spin" : ""}`} />
                {scraping ? "Scraping..." : "Scrape Competitors"}
              </Button>
            </div>
          </div>

          {/* KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            {[
              { label: "Products", value: products.length, icon: Package, color: "oklch(0.65 0.2 270)", sub: `${new Set(products.map((p) => p.category)).size} categories` },
              { label: "Total Sold", value: totalSold, icon: TrendingUp, color: "oklch(0.72 0.19 155)", sub: "Units this period" },
              { label: "Avg Margin", value: `${avgMargin.toFixed(1)}%`, icon: BarChart3, color: "oklch(0.65 0.2 270)", sub: avgMargin >= 15 ? "Healthy" : "Needs attention" },
              { label: "Can Raise", value: canRaise, icon: TrendingUp, color: "oklch(0.72 0.19 155)", sub: "Revenue opportunity" },
              { label: "Low Stock", value: lowStockCount, icon: PackageOpen, color: lowStockCount > 0 ? "oklch(0.65 0.22 25)" : "oklch(0.72 0.19 155)", sub: lowStockCount > 0 ? "Restock needed!" : "All stocked" },
            ].map((kpi, i) => (
              <div key={i} className="glass-card rounded-xl p-5 relative overflow-hidden">
                <div className="absolute top-0 left-0 right-0 h-0.5" style={{ background: kpi.color }} />
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold">{kpi.label}</p>
                    <p className="text-3xl font-bold mt-2" style={{ color: kpi.color }}>{kpi.value}</p>
                    <p className="text-xs text-muted-foreground mt-1.5">{kpi.sub}</p>
                  </div>
                  <kpi.icon className="w-5 h-5 mt-1" style={{ color: kpi.color, opacity: 0.5 }} />
                </div>
              </div>
            ))}
          </div>

          {/* Restock Warning Banner */}
          {lowStockCount > 0 && (
            <div className="glass-card rounded-xl p-4 flex items-center gap-3" style={{ borderLeft: "3px solid oklch(0.65 0.22 25)" }}>
              <PackageOpen className="w-5 h-5 flex-shrink-0" style={{ color: "oklch(0.65 0.22 25)" }} />
              <div>
                <span className="font-semibold" style={{ color: "oklch(0.65 0.22 25)" }}>
                  ⚠ {lowStockCount} product{lowStockCount > 1 ? "s" : ""} running low on stock:
                </span>
                <span className="text-sm text-muted-foreground ml-2">
                  {products.filter((p) => p.stock <= 2).map((p) => `${p.name} (${p.stock} left)`).join(" · ")}
                </span>
              </div>
            </div>
          )}

          {/* Charts */}
          {!loading && products.length > 0 && <MarginChart products={products} />}

          {/* Product Scanner */}
          <ImageScanner />

          {/* Combo Suggestions */}
          <ComboSuggestions />

          {/* Product Cards Grid */}
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-72 rounded-xl" />)}
            </div>
          ) : products.length === 0 ? (
            <div className="glass-card rounded-xl p-12 text-center">
              <Package className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
              <h3 className="text-lg font-semibold">No products yet</h3>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {products.map((product) => (
                <ProductCard key={product.id} product={product} onAccept={handleAccept} onGetRecommendation={handleGetRecommendation} />
              ))}
            </div>
          )}
        </div>
      </main>
    </>
  );
}
