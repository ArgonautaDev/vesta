"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card"
import { Badge } from "@/shared/components/ui/badge"
import { AlertTriangle, Package2, TrendingDown, DollarSign } from "lucide-react"
import { Progress } from "@/shared/components/ui/progress"
import { Ingredient, DashboardStats } from "@/lib/types"
import Link from "next/link"

interface InventorySummaryProps {
  ingredients: Ingredient[];
  stats: DashboardStats | null;
}

export function InventorySummary({ ingredients, stats }: InventorySummaryProps) {
  // Filter items with low stock (e.g. <= min_stock)
  const lowStock = ingredients.filter(i => i.is_active && i.min_stock && i.quantity <= i.min_stock);
  // Sort by lowest percentage remaining?
  const sortedLowStock = lowStock.sort((a, b) => {
      const aPct = (a.quantity / (a.min_stock || 1));
      const bPct = (b.quantity / (b.min_stock || 1));
      return aPct - bPct;
  });

  const criticalCount = sortedLowStock.length;
  const totalValue = stats?.inventory_value || 0;

  return (
    <Card className="border border-white/5 bg-gradient-to-br from-white/[0.03] to-transparent backdrop-blur-sm overflow-hidden h-full flex flex-col">
      <CardHeader className="p-5 pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-[11px] font-black uppercase tracking-[0.25em] text-muted-foreground">
            Control de Inventario
          </CardTitle>
          <Package2 className="h-4 w-4 text-primary/60" />
        </div>
        <p className="text-xs text-muted-foreground font-medium mt-1">Valorización en tiempo real</p>
      </CardHeader>
      <CardContent className="p-5 pt-2 space-y-5 flex-1 overflow-y-auto custom-scrollbar">
        {/* Total Value Section */}
        <div className="p-4 rounded-xl bg-gradient-to-br from-primary/10 to-transparent border border-primary/20 relative overflow-hidden shrink-0">
          <div className="relative z-10">
            <div className="flex items-center gap-2 mb-1">
              <DollarSign className="h-4 w-4 text-primary" />
              <p className="text-[10px] font-black text-primary uppercase tracking-widest">Valor Total Inventario</p>
            </div>
            <h4 className="text-2xl font-black tracking-tighter text-foreground mb-1">${totalValue.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</h4>
            <div className="flex items-center gap-2 text-[10px]">
              {/* Dummy trend, assume down? Or remove trend if no history */}
               <span className="text-muted-foreground font-medium">
                Valor Actual
              </span>
            </div>
          </div>
          <div className="absolute -bottom-6 -right-6 w-24 h-24 bg-primary/10 rounded-full blur-3xl" />
        </div>

        {/* Critical Stock Section */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-destructive" />
              <span className="text-[10px] font-black text-destructive uppercase tracking-widest">Stock Crítico</span>
            </div>
            {criticalCount > 0 && 
            <Badge className="bg-destructive/20 text-destructive border-none text-[10px] h-6 px-2.5 font-black">
              {criticalCount} URGENTE
            </Badge>
            }
          </div>

          <div className="space-y-2">
            {sortedLowStock.length === 0 ? (
                <div className="text-xs text-muted-foreground italic p-2 text-center">Todo en orden</div>
            ) : sortedLowStock.slice(0, 5).map((item) => {
              const min = item.min_stock || 1;
              const percentage = Math.min((item.quantity / min) * 100, 100);
              // Urgency calculation: < 20% critical, < 50% high
              const urgency = percentage < 25 ? 'critical' : 'high';

              return (
                <div
                  key={item.id}
                  className="p-3 rounded-xl bg-card border border-white/5 hover:border-destructive/30 transition-all group"
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-sm font-black text-foreground">{item.name}</span>
                        {urgency === "critical" && (
                          <span className="h-2 w-2 rounded-full bg-destructive animate-pulse" />
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-[10px]">
                        <span className="text-muted-foreground">Stock:</span>
                        <span className="text-destructive font-black">
                          {item.quantity} {item.unit || 'g'}
                        </span>
                        <span className="text-muted-foreground">/</span>
                        <span className="text-muted-foreground">
                          {min} {item.unit || 'g'}
                        </span>
                      </div>
                    </div>
                    {/* Item Value? quantity * last_cost */}
                    <span className="text-[11px] font-black text-primary">${(item.quantity * item.price_per_gram).toFixed(1)}</span>
                  </div>
                  <Progress
                    value={percentage}
                    className="h-2 bg-muted/20"
                    indicatorClassName={
                      urgency === "critical"
                        ? "bg-destructive"
                        : "bg-secondary"
                    }
                  />
                </div>
              )
            })}
          </div>
        </div>

        {/* Action Button */}
        <Link href="/inventory" className="block">
            <button className="w-full py-3 px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition-all text-[11px] font-black text-muted-foreground hover:text-foreground uppercase tracking-widest">
            Ver Inventario Completo
            </button>
        </Link>
      </CardContent>
    </Card>
  )
}
