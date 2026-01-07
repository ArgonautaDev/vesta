"use client"

import { Card, CardContent } from "@/shared/components/ui/card"
import { DollarSign, Calendar, BarChart3 } from "lucide-react"
import { cn } from "@/shared/lib/utils"
import { DashboardStats as StatsType, DailyClosing } from "@/lib/types"

interface DashboardStatsProps {
  stats: StatsType | null;
  history: DailyClosing[];
}

export function DashboardStats({ stats, history }: DashboardStatsProps) {
  // Calculate Yesterday and Weekly sales from history
  // Assuming history is sorted or we sort it. page.tsx sorts it by date.
  // history in page.tsx: sorted by date ascending.
  // So last item is "yesterday" (or today if closed? usually history excludes today until closed).
  // Let's assume history contains past closed days.
  
  const sortedHistory = [...history].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  const yesterday = sortedHistory[0]; // Most recent closed day
  
  const weeklyTotal = history.reduce((acc, curr) => acc + curr.total_sales_usd, 0) + (stats?.total_sales_today || 0);

  const mainStats = [
    { 
        label: "Ventas Hoy", 
        value: `$${(stats?.total_sales_today || 0).toFixed(2)}`, 
        sub: "", // Could compute vs yesterday
        trend: "up", 
        icon: DollarSign, 
        color: "text-primary" 
    },
    { 
        label: "Ventas Ayer (Cierre)", 
        value: yesterday ? `$${yesterday.total_sales_usd.toFixed(2)}` : "$0.00", 
        sub: "", 
        trend: "down", 
        icon: Calendar, 
        color: "text-muted-foreground" 
    },
    {
      label: "Ventas 7 Días",
      value: `$${weeklyTotal.toFixed(2)}`,
      sub: "",
      trend: "up",
      icon: BarChart3,
      color: "text-secondary",
    },
  ]

  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {mainStats.map((stat) => (
        <Card
          key={stat.label}
          className="border border-white/5 bg-card shadow-sm overflow-hidden group hover:border-primary/20 transition-all duration-300"
        >
          <CardContent className="p-4 flex items-center gap-3">
            <div className={cn("p-2 rounded-xl bg-primary/10 border border-primary/10", stat.color)}>
              <stat.icon className="h-4 w-4" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-1 truncate">
                {stat.label}
              </p>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-lg lg:text-xl font-black tracking-tight text-foreground truncate">{stat.value}</h3>
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
