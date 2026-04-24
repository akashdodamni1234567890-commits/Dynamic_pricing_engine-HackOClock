"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sparkles, Gift, Loader2, Plus, ArrowRight } from "lucide-react";

interface ComboProduct {
  name: string;
  price: number;
  image_url: string;
  units_sold: number;
  category: string;
}

interface ComboSuggestion {
  bundle_name: string;
  product1: ComboProduct | null;
  product2: ComboProduct | null;
  original_total: number;
  bundle_price: number;
  savings: number;
  reasoning: string;
}

export default function ComboSuggestions() {
  const [combos, setCombos] = useState<ComboSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);

  async function fetchCombos() {
    setLoading(true);
    try {
      const res = await fetch("/api/combos");
      if (res.ok) {
        const data = await res.json();
        setCombos(data.combos || []);
      }
    } catch (e) {
      console.error("Combo fetch error:", e);
    } finally {
      setLoading(false);
      setLoaded(true);
    }
  }

  if (!loaded) {
    return (
      <div className="glass-card rounded-xl p-6" style={{ borderTop: "2px solid oklch(0.75 0.16 80 / 0.4)" }}>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-base font-semibold flex items-center gap-2">
            <Gift className="w-5 h-5" style={{ color: "oklch(0.75 0.16 80)" }} />
            AI Combo & Bundle Suggestions
          </h3>
          <Button variant="outline" size="sm" onClick={fetchCombos} disabled={loading} className="gap-2 text-xs">
            {loading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
            {loading ? "Analyzing Sales Data..." : "Generate Combos"}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          AI analyzes your sales trends and competitor prices to suggest product bundles that pair slow-moving inventory with your best sellers.
        </p>
      </div>
    );
  }

  return (
    <div className="glass-card rounded-xl p-6" style={{ borderTop: "2px solid oklch(0.75 0.16 80 / 0.4)" }}>
      <div className="flex items-center justify-between mb-5">
        <h3 className="text-base font-semibold flex items-center gap-2">
          <Gift className="w-5 h-5" style={{ color: "oklch(0.75 0.16 80)" }} />
          AI Combo Suggestions
          <span className="text-xs text-muted-foreground font-normal ml-1">
            ({combos.length} combos based on sales & competitor data)
          </span>
        </h3>
        <Button variant="outline" size="sm" onClick={fetchCombos} disabled={loading} className="gap-2 text-xs">
          {loading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
          Regenerate
        </Button>
      </div>

      {combos.length === 0 ? (
        <p className="text-xs text-muted-foreground">No combo suggestions available.</p>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {combos.map((combo, i) => (
            <div
              key={i}
              className="rounded-xl p-4 space-y-3 relative overflow-hidden"
              style={{
                background: "linear-gradient(135deg, oklch(0.18 0.03 261), oklch(0.14 0.02 261))",
                border: "1px solid oklch(0.75 0.16 80 / 0.15)",
              }}
            >
              {/* Combo Name Badge */}
              <div className="flex items-center justify-between">
                <span
                  className="text-xs font-bold px-2.5 py-1 rounded-full"
                  style={{ background: "oklch(0.75 0.16 80 / 0.15)", color: "oklch(0.75 0.16 80)" }}
                >
                  🎁 {combo.bundle_name}
                </span>
                <span
                  className="text-xs font-bold px-2 py-1 rounded-full"
                  style={{ background: "oklch(0.72 0.19 155 / 0.15)", color: "oklch(0.72 0.19 155)" }}
                >
                  Save ₹{(combo.savings || 0).toLocaleString("en-IN")}
                </span>
              </div>

              {/* Product Pair with Images */}
              <div className="flex items-center gap-3">
                {/* Product 1 (Fast Seller) */}
                <div className="flex-1 text-center space-y-2">
                  <div className="w-16 h-16 mx-auto rounded-lg bg-white/5 flex items-center justify-center overflow-hidden">
                    {combo.product1?.image_url ? (
                      <img src={combo.product1.image_url} alt={combo.product1.name} className="w-14 h-14 object-contain" onError={(e) => { (e.target as HTMLImageElement).src = ""; (e.target as HTMLImageElement).style.display = "none"; }} />
                    ) : (
                      <span className="text-2xl">📱</span>
                    )}
                  </div>
                  <div>
                    <p className="text-[10px] font-medium line-clamp-2">{combo.product1?.name || "Product 1"}</p>
                    <p className="text-[10px] text-muted-foreground">₹{(combo.product1?.price || 0).toLocaleString("en-IN")}</p>
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-green-500/10 text-green-400">{combo.product1?.units_sold || 0} sold</span>
                  </div>
                </div>

                {/* Plus Icon */}
                <div className="flex flex-col items-center gap-1">
                  <div className="w-8 h-8 rounded-full flex items-center justify-center" style={{ background: "oklch(0.75 0.16 80 / 0.15)" }}>
                    <Plus className="w-4 h-4" style={{ color: "oklch(0.75 0.16 80)" }} />
                  </div>
                </div>

                {/* Product 2 (Slow Mover) */}
                <div className="flex-1 text-center space-y-2">
                  <div className="w-16 h-16 mx-auto rounded-lg bg-white/5 flex items-center justify-center overflow-hidden">
                    {combo.product2?.image_url ? (
                      <img src={combo.product2.image_url} alt={combo.product2.name} className="w-14 h-14 object-contain" onError={(e) => { (e.target as HTMLImageElement).src = ""; (e.target as HTMLImageElement).style.display = "none"; }} />
                    ) : (
                      <span className="text-2xl">🎧</span>
                    )}
                  </div>
                  <div>
                    <p className="text-[10px] font-medium line-clamp-2">{combo.product2?.name || "Product 2"}</p>
                    <p className="text-[10px] text-muted-foreground">₹{(combo.product2?.price || 0).toLocaleString("en-IN")}</p>
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-red-500/10 text-red-400">{combo.product2?.units_sold || 0} sold</span>
                  </div>
                </div>
              </div>

              {/* Pricing */}
              <div className="flex items-center justify-center gap-4 py-2 px-3 rounded-lg" style={{ background: "oklch(0.12 0.02 261)" }}>
                <div className="text-center">
                  <p className="text-[9px] uppercase text-muted-foreground">Original</p>
                  <p className="text-sm line-through text-muted-foreground">₹{(combo.original_total || 0).toLocaleString("en-IN")}</p>
                </div>
                <ArrowRight className="w-4 h-4 text-muted-foreground" />
                <div className="text-center">
                  <p className="text-[9px] uppercase" style={{ color: "oklch(0.72 0.19 155)" }}>Combo Price</p>
                  <p className="text-lg font-bold" style={{ color: "oklch(0.72 0.19 155)" }}>₹{(combo.bundle_price || 0).toLocaleString("en-IN")}</p>
                </div>
              </div>

              {/* AI Reasoning */}
              <p className="text-[10px] text-muted-foreground leading-relaxed">{combo.reasoning}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
