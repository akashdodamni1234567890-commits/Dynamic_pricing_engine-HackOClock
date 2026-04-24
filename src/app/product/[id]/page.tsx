"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Navbar from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import {
  ArrowLeft,
  Check,
  Sparkles,
  TrendingUp,
  TrendingDown,
  Clock,
  Package,
  BarChart3,
  DollarSign,
  Store,
} from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
} from "recharts";

interface ProductDetail {
  id: string;
  name: string;
  category: string;
  brand: string;
  keyword: string;
  current_price: number;
  cost_price: number;
  min_price: number;
  max_price: number;
  stock: number;
  profit: number;
  margin_pct: number;
}

interface Recommendation {
  id: string;
  suggested_price: number;
  reasoning: string;
  revenue_delta_weekly_inr: number;
  confidence: string;
  urgency: string;
  time_of_day_note?: string;
  bundle_suggestion?: string;
  demand_curve?: { price: number; predicted_demand: number }[];
  status: string;
  created_at: string;
}

interface Snapshot {
  comp_min: number;
  comp_avg: number;
  comp_max: number;
  sellers: { name: string; price: number }[];
  scraped_at: string;
}

export default function ProductDetailPage() {
  const params = useParams();
  const productId = params.id as string;

  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  const fetchProduct = useCallback(async () => {
    try {
      const res = await fetch(`/api/products/${productId}`);
      if (res.ok) {
        const data = await res.json();
        setProduct(data.product);
        setRecommendations(data.recommendations || []);
        setSnapshots(data.snapshots || []);
      }
    } catch (err) {
      console.error("Failed to fetch product:", err);
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    fetchProduct();
  }, [fetchProduct]);

  async function handleGenerate() {
    setGenerating(true);
    try {
      const res = await fetch(`/api/recommendations/${productId}`, {
        method: "POST",
      });
      if (res.ok) {
        toast.success("Recommendation generated!");
        fetchProduct();
      } else {
        toast.error("Failed to generate recommendation.");
      }
    } catch {
      toast.error("Network error.");
    } finally {
      setGenerating(false);
    }
  }

  async function handleAccept(recId: string) {
    try {
      const res = await fetch("/api/recommendations/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recommendationId: recId, productId }),
      });
      if (res.ok) {
        toast.success("Price updated!");
        fetchProduct();
      } else {
        toast.error("Failed to accept.");
      }
    } catch {
      toast.error("Network error.");
    }
  }

  function formatINR(n: number) {
    return "₹" + n.toLocaleString("en-IN");
  }

  if (loading) {
    return (
      <Navbar>
        <div className="space-y-6">
          <Skeleton className="h-10 w-64" />
          <div className="grid grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-28 rounded-xl" />
            ))}
          </div>
          <Skeleton className="h-72 rounded-xl" />
        </div>
      </Navbar>
    );
  }

  if (!product) {
    return (
      <Navbar>
        <div className="text-center py-20">
          <p className="text-muted-foreground">Product not found.</p>
          <Link href="/dashboard">
            <Button variant="outline" className="mt-4 gap-2">
              <ArrowLeft className="w-4 h-4" /> Back to Dashboard
            </Button>
          </Link>
        </div>
      </Navbar>
    );
  }

  const latestRec = recommendations.find((r) => r.status === "pending");
  const demandCurve = latestRec?.demand_curve || [];

  // Competitor history for chart
  const compHistory = snapshots
    .slice(0, 20)
    .reverse()
    .map((s) => ({
      time: new Date(s.scraped_at).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      }),
      min: Number(s.comp_min),
      avg: Number(s.comp_avg),
      max: Number(s.comp_max),
      your: product.current_price,
    }));

  // Revenue projection data
  const revenueProjection = Array.from({ length: 7 }, (_, i) => {
    const day = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][i];
    const baseUnits = 5 + Math.random() * 10;
    return {
      day,
      current: Math.round(product.current_price * baseUnits),
      suggested: latestRec
        ? Math.round(latestRec.suggested_price * baseUnits * 1.1)
        : Math.round(product.current_price * baseUnits),
    };
  });

  return (
    <Navbar>
      <div className="space-y-8">
        {/* Back + Header */}
        <div>
          <Link
            href="/dashboard"
            className="text-sm text-muted-foreground hover:text-foreground transition-colors inline-flex items-center gap-1 mb-3"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Dashboard
          </Link>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold">{product.name}</h1>
              <div className="flex items-center gap-2 mt-1 text-sm text-muted-foreground">
                <span>{product.category}</span>
                <span>·</span>
                <span>{product.brand}</span>
                <span>·</span>
                <span>{product.stock} in stock</span>
              </div>
            </div>
            <Button
              onClick={handleGenerate}
              disabled={generating}
              className="gap-2"
              style={{ background: "oklch(0.65 0.2 270)" }}
            >
              <Sparkles className="w-4 h-4" />
              {generating ? "Generating..." : "Get AI Recommendation"}
            </Button>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
          {[
            { label: "Current Price", value: formatINR(product.current_price), icon: DollarSign },
            { label: "Cost Price", value: formatINR(product.cost_price), icon: Package },
            { label: "Profit/Unit", value: formatINR(product.profit), icon: TrendingUp, color: "oklch(0.72 0.19 155)" },
            { label: "Margin", value: `${product.margin_pct}%`, icon: BarChart3, color: product.margin_pct >= 20 ? "oklch(0.72 0.19 155)" : product.margin_pct >= 10 ? "oklch(0.75 0.16 80)" : "oklch(0.65 0.22 25)" },
            { label: "Market Avg", value: snapshots[0] ? formatINR(Number(snapshots[0].comp_avg)) : "—", icon: Store },
            { label: "Sellers", value: snapshots[0]?.sellers?.length?.toString() || "0", icon: Store },
          ].map((stat, i) => (
            <div key={i} className="glass-card rounded-xl p-4">
              <div className="flex items-center gap-2 mb-2">
                <stat.icon className="w-4 h-4 text-muted-foreground" />
                <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                  {stat.label}
                </span>
              </div>
              <p className="text-xl font-bold" style={{ color: stat.color }}>
                {stat.value}
              </p>
            </div>
          ))}
        </div>

        {/* Latest Recommendation */}
        {latestRec && (
          <div className="glass-card rounded-xl p-6 glow-indigo">
            <div className="flex items-center gap-2 mb-4">
              <Sparkles className="w-5 h-5" style={{ color: "oklch(0.65 0.2 270)" }} />
              <h2 className="text-lg font-semibold">AI Recommendation</h2>
              <Badge variant="outline" className="ml-auto">
                {latestRec.confidence} confidence
              </Badge>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="space-y-3">
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-wider">Suggested Price</p>
                  <p className="text-3xl font-bold" style={{ color: "oklch(0.65 0.2 270)" }}>
                    {formatINR(latestRec.suggested_price)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {latestRec.revenue_delta_weekly_inr > 0 ? (
                    <TrendingUp className="w-4 h-4 price-up" />
                  ) : (
                    <TrendingDown className="w-4 h-4 price-down" />
                  )}
                  <span className={latestRec.revenue_delta_weekly_inr > 0 ? "price-up font-semibold" : "price-down font-semibold"}>
                    {latestRec.revenue_delta_weekly_inr > 0 ? "+" : ""}{formatINR(latestRec.revenue_delta_weekly_inr)}/week
                  </span>
                </div>
                <Button
                  onClick={() => handleAccept(latestRec.id)}
                  className="w-full gap-2"
                  style={{ background: "oklch(0.65 0.2 270)" }}
                >
                  <Check className="w-4 h-4" />
                  Accept Price
                </Button>
              </div>

              <div className="md:col-span-2 space-y-2">
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {latestRec.reasoning}
                </p>
                {latestRec.time_of_day_note && (
                  <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" /> {latestRec.time_of_day_note}
                  </p>
                )}
                {latestRec.bundle_suggestion && (
                  <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <Package className="w-3.5 h-3.5" /> {latestRec.bundle_suggestion}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Demand Curve */}
          <div className="glass-card rounded-xl p-6">
            <h3 className="text-sm font-semibold mb-4 flex items-center gap-2">
              <BarChart3 className="w-4 h-4" style={{ color: "oklch(0.65 0.2 270)" }} />
              Demand Curve
            </h3>
            {demandCurve.length > 0 ? (
              <ResponsiveContainer width="100%" height={240}>
                <AreaChart data={demandCurve}>
                  <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.25 0.025 261)" />
                  <XAxis
                    dataKey="price"
                    tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`}
                    stroke="oklch(0.45 0.015 261)"
                    fontSize={11}
                  />
                  <YAxis stroke="oklch(0.45 0.015 261)" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      background: "oklch(0.18 0.028 261)",
                      border: "1px solid oklch(0.28 0.025 261)",
                      borderRadius: "8px",
                      fontSize: "12px",
                    }}
                    formatter={(value: number) => [`${value.toFixed(1)} units/day`, "Demand"]}
                    labelFormatter={(label) => `Price: ₹${Number(label).toLocaleString("en-IN")}`}
                  />
                  <Area
                    type="monotone"
                    dataKey="predicted_demand"
                    stroke="oklch(0.65 0.2 270)"
                    fill="oklch(0.65 0.2 270 / 0.15)"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-60 flex items-center justify-center text-sm text-muted-foreground">
                Generate a recommendation to see demand curve
              </div>
            )}
          </div>

          {/* Competitor History */}
          <div className="glass-card rounded-xl p-6">
            <h3 className="text-sm font-semibold mb-4 flex items-center gap-2">
              <Store className="w-4 h-4" style={{ color: "oklch(0.75 0.16 80)" }} />
              Competitor Price History
            </h3>
            {compHistory.length > 1 ? (
              <ResponsiveContainer width="100%" height={240}>
                <LineChart data={compHistory}>
                  <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.25 0.025 261)" />
                  <XAxis dataKey="time" stroke="oklch(0.45 0.015 261)" fontSize={10} />
                  <YAxis stroke="oklch(0.45 0.015 261)" fontSize={11} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
                  <Tooltip
                    contentStyle={{
                      background: "oklch(0.18 0.028 261)",
                      border: "1px solid oklch(0.28 0.025 261)",
                      borderRadius: "8px",
                      fontSize: "12px",
                    }}
                    formatter={(value: number) => [formatINR(value)]}
                  />
                  <Line type="monotone" dataKey="your" stroke="oklch(0.65 0.2 270)" strokeWidth={2} dot={false} name="Your Price" />
                  <Line type="monotone" dataKey="avg" stroke="oklch(0.75 0.16 80)" strokeWidth={2} dot={false} name="Market Avg" />
                  <Line type="monotone" dataKey="min" stroke="oklch(0.72 0.19 155)" strokeWidth={1} strokeDasharray="4 4" dot={false} name="Market Min" />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-60 flex items-center justify-center text-sm text-muted-foreground">
                Scrape competitors to build history
              </div>
            )}
          </div>
        </div>

        {/* Revenue Projection */}
        <div className="glass-card rounded-xl p-6">
          <h3 className="text-sm font-semibold mb-4">
            7-Day Revenue Projection: Current vs Suggested
          </h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={revenueProjection}>
              <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.25 0.025 261)" />
              <XAxis dataKey="day" stroke="oklch(0.45 0.015 261)" fontSize={12} />
              <YAxis stroke="oklch(0.45 0.015 261)" fontSize={11} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
              <Tooltip
                contentStyle={{
                  background: "oklch(0.18 0.028 261)",
                  border: "1px solid oklch(0.28 0.025 261)",
                  borderRadius: "8px",
                  fontSize: "12px",
                }}
                formatter={(value: number) => [formatINR(value)]}
              />
              <Bar dataKey="current" fill="oklch(0.35 0.02 261)" name="Current Price" radius={[4, 4, 0, 0]} />
              <Bar dataKey="suggested" fill="oklch(0.65 0.2 270)" name="Suggested Price" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Recommendation History */}
        {recommendations.length > 0 && (
          <div className="glass-card rounded-xl p-6">
            <h3 className="text-sm font-semibold mb-4">Recommendation History</h3>
            <div className="space-y-3">
              {recommendations.map((rec) => (
                <div
                  key={rec.id}
                  className="flex items-center justify-between p-3 rounded-lg"
                  style={{ background: "oklch(0.14 0.028 261)" }}
                >
                  <div className="flex items-center gap-3">
                    <Badge
                      variant={rec.status === "accepted" ? "default" : "outline"}
                      className="text-[10px]"
                    >
                      {rec.status}
                    </Badge>
                    <span className="text-sm font-medium">
                      {formatINR(rec.suggested_price)}
                    </span>
                    <span className="text-xs text-muted-foreground hidden sm:inline">
                      {rec.reasoning?.slice(0, 80)}...
                    </span>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {new Date(rec.created_at).toLocaleDateString("en-IN", {
                      day: "2-digit",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <Separator />

        {/* Sellers */}
        {snapshots[0]?.sellers && snapshots[0].sellers.length > 0 && (
          <div className="glass-card rounded-xl p-6">
            <h3 className="text-sm font-semibold mb-4">Current Competitors</h3>
            <div className="space-y-2">
              {snapshots[0].sellers.map((seller: { name: string; price: number }, i: number) => (
                <div
                  key={i}
                  className="flex items-center justify-between p-3 rounded-lg"
                  style={{ background: "oklch(0.14 0.028 261)" }}
                >
                  <span className="text-sm">{seller.name}</span>
                  <span className="text-sm font-mono font-semibold">
                    {formatINR(seller.price)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Navbar>
  );
}
