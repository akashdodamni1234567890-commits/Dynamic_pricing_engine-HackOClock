"use client";

import { useState, useRef, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Camera, Upload, Loader2, Package, AlertTriangle, CheckCircle, XCircle, ShoppingCart, RefreshCw } from "lucide-react";

interface ScanResult {
  identified_product: string;
  brand: string;
  category: string;
  estimated_price: number;
  found_in_inventory: boolean;
  matching_product: string | null;
  stock_status: string;
  stock_level: string;
  recommendation: string;
  should_restock: boolean;
  trending_score: number;
  current_price?: number;
  units_sold?: number;
  image_url?: string;
  combo_products?: { name: string; price: number; image_url: string; stock: number }[];
}

export default function ImageScanner() {
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleScan = useCallback(async (file: File) => {
    setScanning(true);
    setResult(null);

    // Show preview
    const reader = new FileReader();
    reader.onload = (e) => setPreview(e.target?.result as string);
    reader.readAsDataURL(file);

    try {
      const formData = new FormData();
      formData.append("image", file);
      const res = await fetch("/api/scan", { method: "POST", body: formData });
      if (res.ok) {
        const data = await res.json();
        setResult(data.result);
      } else {
        const err = await res.json();
        setResult({ identified_product: "Error", recommendation: err.error || "Scan failed", found_in_inventory: false, stock_level: "not_found" } as ScanResult);
      }
    } catch {
      setResult({ identified_product: "Error", recommendation: "Network error during scan", found_in_inventory: false, stock_level: "not_found" } as ScanResult);
    } finally {
      setScanning(false);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith("image/")) handleScan(file);
  }, [handleScan]);

  const statusConfig = {
    good: { icon: CheckCircle, color: "oklch(0.72 0.19 155)", bg: "oklch(0.72 0.19 155 / 0.1)", label: "In Stock" },
    moderate: { icon: AlertTriangle, color: "oklch(0.75 0.18 75)", bg: "oklch(0.75 0.18 75 / 0.1)", label: "Running Low" },
    low: { icon: AlertTriangle, color: "oklch(0.65 0.25 25)", bg: "oklch(0.65 0.25 25 / 0.1)", label: "Critical Stock" },
    out_of_stock: { icon: XCircle, color: "oklch(0.65 0.25 25)", bg: "oklch(0.65 0.25 25 / 0.1)", label: "Out of Stock" },
    not_found: { icon: Package, color: "oklch(0.65 0.2 270)", bg: "oklch(0.65 0.2 270 / 0.1)", label: "Not in Inventory" },
  };

  const reset = () => { setResult(null); setPreview(null); };

  return (
    <div className="glass-card rounded-xl p-6" style={{ borderTop: "2px solid oklch(0.65 0.2 270 / 0.4)" }}>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-base font-semibold flex items-center gap-2">
          <Camera className="w-5 h-5" style={{ color: "oklch(0.65 0.2 270)" }} />
          Product Scanner — Check Stock
        </h3>
        {result && (
          <Button variant="outline" size="sm" onClick={reset} className="gap-1 text-xs">
            <RefreshCw className="w-3 h-3" /> Scan Another
          </Button>
        )}
      </div>

      {!result && !scanning && (
        <>
          <p className="text-xs text-muted-foreground mb-4">
            Upload or drag a product image to check if it&apos;s in your inventory. AI will identify the product and show stock status.
          </p>

          {/* Drop Zone */}
          <div
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            onClick={() => fileRef.current?.click()}
            className="rounded-xl p-8 flex flex-col items-center gap-3 cursor-pointer transition-all"
            style={{
              border: `2px dashed ${dragOver ? "oklch(0.65 0.2 270)" : "oklch(0.3 0.02 270)"}`,
              background: dragOver ? "oklch(0.65 0.2 270 / 0.05)" : "oklch(0.15 0.02 270 / 0.3)",
            }}
          >
            <div className="w-14 h-14 rounded-full flex items-center justify-center" style={{ background: "oklch(0.65 0.2 270 / 0.1)" }}>
              <Upload className="w-7 h-7" style={{ color: "oklch(0.65 0.2 270)" }} />
            </div>
            <p className="text-sm font-medium">Drop a product image here or click to upload</p>
            <p className="text-[10px] text-muted-foreground">Supports JPG, PNG, WebP — AI will identify the product</p>
          </div>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleScan(file);
          }} />
        </>
      )}

      {/* Scanning State */}
      {scanning && (
        <div className="flex flex-col items-center gap-4 py-8">
          {preview && <img src={preview} alt="Scanning" className="w-24 h-24 rounded-xl object-cover" />}
          <div className="flex items-center gap-2">
            <Loader2 className="w-5 h-5 animate-spin" style={{ color: "oklch(0.65 0.2 270)" }} />
            <span className="text-sm">AI is analyzing the product image...</span>
          </div>
        </div>
      )}

      {/* Results */}
      {result && !scanning && (
        <div className="space-y-4">
          <div className="flex gap-4">
            {/* Image Preview */}
            {preview && <img src={preview} alt="Scanned" className="w-20 h-20 rounded-xl object-cover flex-shrink-0" />}
            
            {/* Product Info */}
            <div className="flex-1 min-w-0">
              <h4 className="font-semibold text-sm">{result.identified_product}</h4>
              <p className="text-xs text-muted-foreground">{result.brand} · {result.category}</p>
              {result.estimated_price && (
                <p className="text-xs mt-1">Est. Market Price: <span className="font-bold">₹{result.estimated_price.toLocaleString("en-IN")}</span></p>
              )}
              {result.current_price && (
                <p className="text-xs">Your Price: <span className="font-bold" style={{ color: "oklch(0.72 0.19 155)" }}>₹{result.current_price.toLocaleString("en-IN")}</span></p>
              )}
            </div>

            {/* Stock Badge */}
            {(() => {
              const config = statusConfig[result.stock_level as keyof typeof statusConfig] || statusConfig.not_found;
              const Icon = config.icon;
              return (
                <div className="flex flex-col items-center gap-1 flex-shrink-0 p-3 rounded-xl" style={{ background: config.bg }}>
                  <Icon className="w-6 h-6" style={{ color: config.color }} />
                  <span className="text-[10px] font-bold" style={{ color: config.color }}>{config.label}</span>
                  {result.stock_status && <span className="text-[10px]" style={{ color: config.color }}>{result.stock_status}</span>}
                </div>
              );
            })()}
          </div>

          {/* Recommendation */}
          <div className="p-3 rounded-lg" style={{ background: result.should_restock ? "oklch(0.65 0.25 25 / 0.08)" : "oklch(0.72 0.19 155 / 0.08)" }}>
            <p className="text-xs font-semibold mb-1" style={{ color: result.should_restock ? "oklch(0.65 0.25 25)" : "oklch(0.72 0.19 155)" }}>
              {result.should_restock ? "⚠️ Action Required" : result.found_in_inventory ? "✅ Status OK" : "📦 Not in Your Shop"}
            </p>
            <p className="text-xs text-muted-foreground">{result.recommendation}</p>
          </div>

          {/* Trending Score */}
          {result.trending_score && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">Trending Score:</span>
              <div className="flex gap-0.5">
                {Array.from({ length: 10 }).map((_, i) => (
                  <div
                    key={i}
                    className="w-4 h-2 rounded-sm"
                    style={{ background: i < result.trending_score ? "oklch(0.72 0.19 155)" : "oklch(0.25 0.02 270)" }}
                  />
                ))}
              </div>
              <span className="text-xs font-bold">{result.trending_score}/10</span>
            </div>
          )}

          {/* Combo Suggestions */}
          {result.combo_products && result.combo_products.length > 0 && (
            <div>
              <p className="text-xs font-semibold mb-2 flex items-center gap-1">
                <ShoppingCart className="w-3 h-3" /> Bundle With (Similar Price Range):
              </p>
              <div className="flex gap-2 overflow-x-auto">
                {result.combo_products.map((p, i) => (
                  <div key={i} className="flex items-center gap-2 p-2 rounded-lg flex-shrink-0" style={{ background: "oklch(0.18 0.02 270)", border: "1px solid oklch(0.25 0.02 270)" }}>
                    {p.image_url && <img src={p.image_url} alt={p.name} className="w-8 h-8 rounded object-cover" />}
                    <div>
                      <p className="text-[10px] font-medium line-clamp-1">{p.name}</p>
                      <p className="text-[10px] text-muted-foreground">₹{p.price.toLocaleString("en-IN")} · {p.stock} left</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
