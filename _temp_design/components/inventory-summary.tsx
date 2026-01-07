"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { AlertTriangle, Package2, TrendingDown, DollarSign } from "lucide-react"
import { Progress } from "@/components/ui/progress"

const lowStock = [
  { item: "Carne Premium", stock: 2.5, min: 10, unit: "kg", value: "$125", urgency: "critical" },
  { item: "Pan Brioche", stock: 12, min: 50, unit: "und", value: "$24", urgency: "high" },
  { item: "Aceite Trufa", stock: 0.5, min: 2, unit: "L", value: "$85", urgency: "critical" },
  { item: "Queso Parmesano", stock: 1.8, min: 5, unit: "kg", value: "$54", urgency: "medium" },
]

export function InventorySummary() {
  const totalValue = 4750
  const criticalCount = lowStock.filter((i) => i.urgency === "critical").length

  return (
    <Card className="border border-white/5 bg-gradient-to-br from-white/[0.03] to-transparent backdrop-blur-sm overflow-hidden">
      <CardHeader className="p-5 pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-[10px] font-black uppercase tracking-[0.25em] text-zinc-400">
            Control de Inventario
          </CardTitle>
          <Package2 className="h-4 w-4 text-[#9FF12D]/60" />
        </div>
        <p className="text-[9px] text-zinc-600 font-medium mt-1">Valorización en tiempo real</p>
      </CardHeader>
      <CardContent className="p-5 pt-2 space-y-5">
        {/* Total Value Section */}
        <div className="p-4 rounded-xl bg-gradient-to-br from-[#9FF12D]/10 to-transparent border border-[#9FF12D]/20 relative overflow-hidden">
          <div className="relative z-10">
            <div className="flex items-center gap-2 mb-1">
              <DollarSign className="h-4 w-4 text-[#9FF12D]" />
              <p className="text-[9px] font-black text-[#9FF12D] uppercase tracking-widest">Valor Total Inventario</p>
            </div>
            <h4 className="text-2xl font-black tracking-tighter text-white mb-1">${totalValue.toLocaleString()}</h4>
            <div className="flex items-center gap-2 text-[9px]">
              <TrendingDown className="h-3 w-3 text-orange-400" />
              <span className="text-zinc-500 font-medium">
                -12% vs. mes anterior <span className="text-orange-400 font-bold">($650 menos)</span>
              </span>
            </div>
          </div>
          <div className="absolute -bottom-6 -right-6 w-24 h-24 bg-[#9FF12D]/10 rounded-full blur-3xl" />
        </div>

        {/* Critical Stock Section */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-3.5 w-3.5 text-red-400" />
              <span className="text-[9px] font-black text-red-400 uppercase tracking-widest">Stock Crítico</span>
            </div>
            <Badge className="bg-red-500/20 text-red-400 border-none text-[9px] h-5 px-2 font-black">
              {criticalCount} URGENTE
            </Badge>
          </div>

          <div className="space-y-2">
            {lowStock.map((item) => {
              const percentage = (item.stock / item.min) * 100
              return (
                <div
                  key={item.item}
                  className="p-3 rounded-xl bg-zinc-900/40 border border-white/5 hover:border-red-500/30 transition-all group"
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[11px] font-black text-white">{item.item}</span>
                        {item.urgency === "critical" && (
                          <span className="h-1.5 w-1.5 rounded-full bg-red-500 animate-pulse" />
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-[9px]">
                        <span className="text-zinc-600">Stock:</span>
                        <span className="text-red-400 font-black">
                          {item.stock} {item.unit}
                        </span>
                        <span className="text-zinc-700">/</span>
                        <span className="text-zinc-500">
                          {item.min} {item.unit}
                        </span>
                      </div>
                    </div>
                    <span className="text-[10px] font-black text-[#9FF12D]">{item.value}</span>
                  </div>
                  <Progress
                    value={percentage}
                    className="h-1.5 bg-zinc-800"
                    indicatorClassName={
                      item.urgency === "critical"
                        ? "bg-red-500"
                        : item.urgency === "high"
                          ? "bg-orange-500"
                          : "bg-yellow-500"
                    }
                  />
                </div>
              )
            })}
          </div>
        </div>

        {/* Action Button */}
        <button className="w-full py-2.5 px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition-all text-[10px] font-black text-zinc-400 hover:text-white uppercase tracking-widest">
          Ver Inventario Completo
        </button>
      </CardContent>
    </Card>
  )
}
