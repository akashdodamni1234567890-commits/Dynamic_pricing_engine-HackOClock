"use client";

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, Legend } from "recharts";

interface Product {
  name: string; current_price: number; cost_price: number; margin_pct: number;
  latest_snapshot?: { comp_min: number; comp_avg: number; comp_max: number } | null;
}

export default function MarginChart({ products }: { products: Product[] }) {
  // Margin data
  const marginData = products.map((p) => ({
    name: p.name.length > 18 ? p.name.substring(0, 18) + "…" : p.name,
    margin: p.margin_pct,
    color: p.margin_pct >= 20 ? "#22c55e" : p.margin_pct >= 10 ? "#eab308" : "#ef4444",
  }));

  // Price comparison data
  const priceData = products.filter((p) => p.latest_snapshot).map((p) => ({
    name: p.name.length > 15 ? p.name.substring(0, 15) + "…" : p.name,
    "Your Price": p.current_price,
    "Market Avg": p.latest_snapshot?.comp_avg || 0,
    "Competitor Low": p.latest_snapshot?.comp_min || 0,
  }));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Margin Distribution */}
      <div className="glass-card rounded-xl p-5">
        <h3 className="text-sm font-semibold mb-4 flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-green-500" /> Profit Margin by Product
        </h3>
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={marginData} layout="vertical" margin={{ left: 10, right: 20 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
            <XAxis type="number" domain={[0, 30]} tickFormatter={(v) => `${v}%`} tick={{ fill: "#888", fontSize: 11 }} />
            <YAxis type="category" dataKey="name" width={130} tick={{ fill: "#ccc", fontSize: 10 }} />
            <Tooltip
              contentStyle={{ background: "#1a1a2e", border: "1px solid #333", borderRadius: 8, fontSize: 12 }}
              formatter={(v: number) => [`${v.toFixed(1)}%`, "Margin"]}
            />
            <Bar dataKey="margin" radius={[0, 4, 4, 0]} barSize={18}>
              {marginData.map((entry, i) => (
                <Cell key={i} fill={entry.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
        <div className="flex gap-4 mt-3 text-[10px] text-muted-foreground">
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-green-500" /> ≥20% Healthy</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-yellow-500" /> 10-20% Moderate</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500" /> &lt;10% Thin</span>
        </div>
      </div>

      {/* Price Comparison */}
      <div className="glass-card rounded-xl p-5">
        <h3 className="text-sm font-semibold mb-4 flex items-center gap-2">
          <span className="w-2 h-2 rounded-full" style={{ background: "oklch(0.65 0.2 270)" }} /> Your Price vs Market
        </h3>
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={priceData} margin={{ left: 10, right: 10 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
            <XAxis dataKey="name" tick={{ fill: "#ccc", fontSize: 9 }} angle={-20} textAnchor="end" height={60} />
            <YAxis tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}K`} tick={{ fill: "#888", fontSize: 11 }} />
            <Tooltip
              contentStyle={{ background: "#1a1a2e", border: "1px solid #333", borderRadius: 8, fontSize: 12 }}
              formatter={(v: number) => [`₹${v.toLocaleString("en-IN")}`, ""]}
            />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            <Bar dataKey="Your Price" fill="#818cf8" radius={[4, 4, 0, 0]} barSize={14} />
            <Bar dataKey="Market Avg" fill="#64748b" radius={[4, 4, 0, 0]} barSize={14} />
            <Bar dataKey="Competitor Low" fill="#22c55e" radius={[4, 4, 0, 0]} barSize={14} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
