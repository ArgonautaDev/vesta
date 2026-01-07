"use client"

import { Card, CardContent } from "@/components/ui/card"
import { DollarSign, Calendar, BarChart3 } from "lucide-react"
import { cn } from "@/lib/utils"

const mainStats = [
  { label: "Ventas Hoy", value: "$1,245.80", sub: "+12.5%", trend: "up", icon: DollarSign, color: "text-[#10b981]" },
  { label: "Ventas Ayer", value: "$980.50", sub: "-2.1%", trend: "down", icon: Calendar, color: "text-blue-400" },
  {
    label: "Ventas Semana",
    value: "$8,450.00",
    sub: "+5.4%",
    trend: "up",
    icon: BarChart3,
    color: "text-purple-400",
  },
]

export function DashboardStats() {
  return (
    <div className="grid gap-2 sm:grid-cols-3">
      {mainStats.map((stat) => (
        <Card
          key={stat.label}
          className="border border-white/5 bg-[#121214] shadow-sm overflow-hidden group hover:border-[#10b981]/20 transition-all duration-300"
        >
          <CardContent className="p-2.5 flex items-center gap-2.5">
            <div className={cn("p-1.5 rounded-lg bg-white/5 border border-white/5", stat.color)}>
              <stat.icon className="h-3.5 w-3.5" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[8px] font-black uppercase tracking-widest text-zinc-500 mb-0.5 truncate">
                {stat.label}
              </p>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm lg:text-base font-black tracking-tighter text-white truncate">{stat.value}</h3>
                <span
                  className={cn(
                    "text-[8px] flex items-center font-black px-1 py-0.5 rounded-md shrink-0",
                    stat.trend === "up" ? "bg-emerald-500/10 text-emerald-500" : "bg-rose-500/10 text-rose-500",
                  )}
                >
                  {stat.sub}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
