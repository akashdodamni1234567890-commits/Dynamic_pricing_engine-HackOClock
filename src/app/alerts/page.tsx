"use client";

import { useCallback, useEffect, useState } from "react";
import Navbar from "@/components/Navbar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Bell, BellOff, TrendingDown, AlertTriangle, Check, ExternalLink } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

interface Alert {
  id: string;
  product_id: string;
  alert_type: string;
  message: string;
  metadata: { comp_min?: number; comp_avg?: number; your_price?: number; drop_pct?: number };
  seen: boolean;
  created_at: string;
  products: { name: string; category: string; brand: string; current_price: number };
}

export default function AlertsPage() {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchAlerts = useCallback(async () => {
    try {
      const res = await fetch("/api/alerts");
      if (res.ok) { const data = await res.json(); setAlerts(data.alerts || []); }
    } catch (err) { console.error("Failed to fetch alerts:", err); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchAlerts(); }, [fetchAlerts]);

  async function markAllRead() {
    try {
      const res = await fetch("/api/alerts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "mark_read" }) });
      if (res.ok) { toast.success("All alerts marked as read."); fetchAlerts(); }
    } catch { toast.error("Failed to mark alerts."); }
  }

  const fmt = (n: number) => "₹" + n.toLocaleString("en-IN");

  return (
    <>
      <Navbar />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <Bell className="w-6 h-6" style={{ color: "oklch(0.65 0.2 270)" }} /> Alerts
              </h1>
              <p className="text-muted-foreground mt-1">Competitor price drops and pricing opportunities</p>
            </div>
            {alerts.length > 0 && (
              <Button variant="outline" size="sm" onClick={markAllRead} className="gap-2">
                <Check className="w-4 h-4" /> Mark All Read
              </Button>
            )}
          </div>

          {loading ? (
            <div className="space-y-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}</div>
          ) : alerts.length === 0 ? (
            <div className="glass-card rounded-xl p-12 text-center">
              <BellOff className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
              <h3 className="text-lg font-semibold">No new alerts</h3>
              <p className="text-muted-foreground mt-2">Alerts appear when competitors drop prices significantly.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {alerts.map((alert) => {
                const isUrgent = (alert.metadata.drop_pct || 0) > 10;
                return (
                  <div key={alert.id} className={`glass-card rounded-xl p-5 ${isUrgent ? "glow-red" : ""}`}
                    style={{ borderLeft: `3px solid ${isUrgent ? "oklch(0.65 0.22 25)" : "oklch(0.75 0.16 80)"}` }}>
                    <div className="flex items-start justify-between gap-4">
                      <div className="space-y-2 flex-1">
                        <div className="flex items-center gap-2">
                          {isUrgent ? <AlertTriangle className="w-4 h-4" style={{ color: "oklch(0.65 0.22 25)" }} />
                            : <TrendingDown className="w-4 h-4" style={{ color: "oklch(0.75 0.16 80)" }} />}
                          <span className="font-semibold text-sm">{alert.products?.name || "Product"}</span>
                          <Badge className="text-[10px]" variant={isUrgent ? "destructive" : "secondary"}>
                            {alert.metadata.drop_pct ? `${alert.metadata.drop_pct}% below` : alert.alert_type}
                          </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground">{alert.message}</p>
                        <div className="flex items-center gap-6 pt-1">
                          {alert.metadata.your_price && <div><p className="text-[10px] uppercase tracking-wider text-muted-foreground">Your Price</p><p className="text-sm font-semibold price-down">{fmt(alert.metadata.your_price)}</p></div>}
                          {alert.metadata.comp_min && <div><p className="text-[10px] uppercase tracking-wider text-muted-foreground">Competitor Min</p><p className="text-sm font-semibold price-up">{fmt(alert.metadata.comp_min)}</p></div>}
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        <span className="text-xs text-muted-foreground">{new Date(alert.created_at).toLocaleDateString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
                        <Link href={`/product/${alert.product_id}`}><Button variant="outline" size="sm" className="gap-1.5 text-xs"><ExternalLink className="w-3.5 h-3.5" />View</Button></Link>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </>
  );
}
