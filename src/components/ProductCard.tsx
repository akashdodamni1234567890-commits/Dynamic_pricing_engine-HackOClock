"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ArrowRight,
  TrendingUp,
  TrendingDown,
  Check,
  Clock,
  Sparkles,
  ExternalLink,
  Package,
} from "lucide-react";

interface Product {
  id: string;
  name: string;
  category: string;
  brand: string;
  current_price: number;
  cost_price: number;
  stock: number;
  units_sold?: number;
  image_url?: string;
  profit: number;
  margin_pct: number;
  margin_label: string;
  latest_recommendation: {
    id: string;
    suggested_price: number;
    reasoning: string;
    revenue_delta_weekly_inr: number;
    confidence: string;
    urgency: string;
    time_of_day_note?: string;
    bundle_suggestion?: string;
    status: string;
  } | null;
  latest_snapshot: {
    comp_min: number;
    comp_avg: number;
    comp_max: number;
    sellers: { name: string; price: number }[];
    scraped_at: string;
  } | null;
}

interface ProductCardProps {
  product: Product;
  onAccept: (recommendationId: string, productId: string) => void;
  onGetRecommendation: (productId: string) => void;
}

export default function ProductCard({
  product,
  onAccept,
  onGetRecommendation,
}: ProductCardProps) {
  const rec = product.latest_recommendation;
  const snap = product.latest_snapshot;
  const isUrgent = rec?.urgency === "act_now";
  const hasRec = rec && rec.status === "pending";

  const priceDelta = hasRec ? (rec.suggested_price || 0) - (product.current_price || 0) : 0;
  const revenueDelta = hasRec ? (rec.revenue_delta_weekly_inr || 0) : 0;

  const urgencyConfig = {
    act_now: { label: "Act Now", color: "oklch(0.65 0.22 25)", bg: "oklch(0.65 0.22 25 / 0.12)" },
    soon: { label: "Soon", color: "oklch(0.75 0.16 80)", bg: "oklch(0.75 0.16 80 / 0.12)" },
    monitor: { label: "Monitor", color: "oklch(0.65 0.015 261)", bg: "oklch(0.65 0.015 261 / 0.12)" },
  };

  const urgency = urgencyConfig[(rec?.urgency as keyof typeof urgencyConfig) || "monitor"] || urgencyConfig.monitor;

  function formatINR(n: number | undefined | null) {
    if (n == null || isNaN(n)) return "—";
    return "₹" + n.toLocaleString("en-IN");
  }

  return (
    <div
      className={`product-card rounded-xl overflow-hidden ${isUrgent ? "glow-red" : ""}`}
      style={{ background: "oklch(0.16 0.028 261)" }}
    >
      {/* ═══ LARGE PRODUCT IMAGE ═══ */}
      <Link href={`/product/${product.id}`} className="block relative group">
        <div
          className="w-full h-48 flex items-center justify-center overflow-hidden relative"
          style={{ background: "linear-gradient(135deg, oklch(0.95 0.01 260), oklch(0.92 0.02 260))" }}
        >
          {product.image_url ? (
            <img
              src={product.image_url}
              alt={product.name}
              className="w-full h-full object-contain p-4 transition-transform duration-300 group-hover:scale-110"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = "none";
                (e.target as HTMLImageElement).nextElementSibling?.classList.remove("hidden");
              }}
            />
          ) : null}
          <div className={`flex flex-col items-center justify-center ${product.image_url ? "hidden" : ""}`}>
            <Package className="w-12 h-12 text-gray-400" />
            <span className="text-xs text-gray-500 mt-1">{product.brand}</span>
          </div>

          {/* Badges overlaying image */}
          <div className="absolute top-2 left-2 flex flex-col gap-1">
            {(product.units_sold || 0) > 0 && (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-green-500 text-white font-semibold shadow-lg">
                🔥 {product.units_sold} sold
              </span>
            )}
            {product.stock <= 5 && (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-500 text-white font-semibold shadow-lg">
                ⚠ Only {product.stock} left
              </span>
            )}
          </div>

          <div className="absolute top-2 right-2">
            <Badge className="text-[10px] px-2 py-0.5 shadow-lg" style={{ background: urgency.bg, color: urgency.color, backdropFilter: "blur(8px)" }}>
              {urgency.label}
            </Badge>
          </div>

          {/* Discount badge if market avg is higher */}
          {snap && product.current_price < snap.comp_avg && (
            <div className="absolute bottom-2 left-2">
              <span className="text-[10px] px-2 py-1 rounded bg-green-600 text-white font-bold shadow-lg">
                {Math.round((1 - product.current_price / snap.comp_avg) * 100)}% Below Market
              </span>
            </div>
          )}
        </div>
      </Link>

      {/* ═══ PRODUCT INFO ═══ */}
      <div className="p-4 space-y-3">
        {/* Name & Category */}
        <div>
          <Link href={`/product/${product.id}`} className="text-sm font-semibold hover:underline underline-offset-2 line-clamp-2 leading-tight">
            {product.name}
          </Link>
          <p className="text-[11px] text-muted-foreground mt-1">{product.category} · {product.brand}</p>
        </div>

        {/* Price Section */}
        <div className="flex items-end justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Your Price</p>
            <p className="text-xl font-bold tabular-nums">{formatINR(product.current_price)}</p>
          </div>
          {hasRec ? (
            <div className="text-right">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Suggested</p>
              <p className="text-lg font-bold tabular-nums" style={{ color: priceDelta < 0 ? "oklch(0.65 0.22 25)" : priceDelta > 0 ? "oklch(0.72 0.19 155)" : "inherit" }}>
                {formatINR(rec.suggested_price)}
              </p>
            </div>
          ) : (
            <div className="text-right">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Market Avg</p>
              <p className="text-lg font-bold tabular-nums text-muted-foreground">{snap ? formatINR(snap.comp_avg) : "—"}</p>
            </div>
          )}
        </div>

        {/* Margin & Stock Bar */}
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-1.5">
            <div
              className="w-1.5 h-1.5 rounded-full"
              style={{
                background: product.margin_pct >= 20 ? "oklch(0.72 0.19 155)" : product.margin_pct >= 10 ? "oklch(0.75 0.16 80)" : "oklch(0.65 0.22 25)",
              }}
            />
            <span className="text-muted-foreground">{product.margin_pct.toFixed(1)}% margin</span>
          </div>
          {hasRec && revenueDelta !== 0 && (
            <div className="flex items-center gap-1">
              {revenueDelta > 0 ? <TrendingUp className="w-3.5 h-3.5 price-up" /> : <TrendingDown className="w-3.5 h-3.5 price-down" />}
              <span className={revenueDelta > 0 ? "price-up font-semibold" : "price-down font-semibold"}>
                {revenueDelta > 0 ? "+" : ""}{formatINR(revenueDelta)}/wk
              </span>
            </div>
          )}
          <span className="text-muted-foreground">{product.stock} in stock</span>
        </div>

        {/* AI Reasoning */}
        {hasRec && (
          <div className="rounded-lg p-3 text-xs leading-relaxed" style={{ background: "oklch(0.65 0.2 270 / 0.06)", borderLeft: "2px solid oklch(0.65 0.2 270 / 0.3)" }}>
            <div className="flex items-center gap-1.5 mb-1">
              <Sparkles className="w-3 h-3" style={{ color: "oklch(0.65 0.2 270)" }} />
              <span className="font-semibold text-[10px] uppercase tracking-wider" style={{ color: "oklch(0.65 0.2 270)" }}>AI Insight</span>
              <Badge className="ml-auto text-[9px] px-1.5 py-0" variant="outline">{rec.confidence}</Badge>
            </div>
            <p className="text-muted-foreground line-clamp-2">{rec.reasoning}</p>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex items-center gap-2 pt-1">
          {hasRec ? (
            <>
              <Button size="sm" className="flex-1 gap-1.5 text-xs font-semibold h-9" style={{ background: "oklch(0.65 0.2 270)" }} onClick={() => onAccept(rec.id, product.id)}>
                <Check className="w-3.5 h-3.5" /> Accept {formatINR(rec.suggested_price)}
              </Button>
              <Button variant="outline" size="sm" className="text-xs h-9 px-3" onClick={() => onGetRecommendation(product.id)}>
                <Sparkles className="w-3.5 h-3.5" />
              </Button>
            </>
          ) : (
            <Button variant="outline" size="sm" className="flex-1 gap-1.5 text-xs h-9" onClick={() => onGetRecommendation(product.id)}>
              <Sparkles className="w-3.5 h-3.5" /> Get AI Recommendation
            </Button>
          )}
          <Link href={`/product/${product.id}`}>
            <Button variant="ghost" size="sm" className="text-xs h-9 px-2">
              <ExternalLink className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
