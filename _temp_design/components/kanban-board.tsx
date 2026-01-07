"use client"

import { cn } from "@/lib/utils"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Clock, ChefHat, CheckCircle2, MoreVertical, Timer, AlertCircle } from "lucide-react"
import { useEffect, useState } from "react"

const initialOrders = {
  todo: [
    {
      id: "105",
      customer: "Carlos R.",
      items: ["2x Burger Trufa", "1x Papas Fritas"],
      time: "18:30",
      startedAt: Date.now() - 2 * 60 * 1000,
      priority: "HIGH",
      type: "DELIVERY",
    },
    {
      id: "106",
      customer: "Elena M.",
      items: ["1x Pizza Napolitana", "1x Soda"],
      time: "18:32",
      startedAt: Date.now(),
      priority: "MEDIUM",
      type: "MESA 4",
    },
  ],
  preparing: [
    {
      id: "104",
      customer: "Juan P.",
      items: ["1x Pasta Carbonara", "1x Ensalada César"],
      time: "18:20",
      startedAt: Date.now() - 12 * 60 * 1000,
      priority: "MEDIUM",
      type: "MESA 12",
    },
  ],
  ready: [
    {
      id: "103",
      customer: "Sofía V.",
      items: ["1x Ensalada Quinoa", "1x Jugo Naranja"],
      time: "18:15",
      startedAt: Date.now() - 17 * 60 * 1000,
      priority: "LOW",
      type: "TAKE AWAY",
    },
  ],
}

export function KanbanBoard() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 h-full">
      <Column
        title="Para Preparar"
        icon={<Clock className="h-4 w-4" />}
        items={initialOrders.todo}
        accent="border-orange-500/20"
        bgGradient="from-orange-500/5"
      />
      <Column
        title="En Cocina"
        icon={<ChefHat className="h-4 w-4" />}
        items={initialOrders.preparing}
        accent="border-blue-500/20"
        bgGradient="from-blue-500/5"
      />
      <Column
        title="Listo / Despacho"
        icon={<CheckCircle2 className="h-4 w-4" />}
        items={initialOrders.ready}
        accent="border-[#9FF12D]/20"
        bgGradient="from-[#9FF12D]/5"
      />
    </div>
  )
}

function Column({ title, items, icon, accent, bgGradient }: any) {
  return (
    <div className={cn("flex flex-col h-full bg-zinc-900/30 rounded-2xl border border-white/5 p-4", bgGradient)}>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-white/5 text-zinc-400">{icon}</div>
          <h3 className="text-[9px] font-black uppercase tracking-widest text-zinc-500">{title}</h3>
        </div>
        <Badge className="bg-white/5 text-zinc-400 border-none text-[9px] h-5 px-2 font-black">{items.length}</Badge>
      </div>

      <ScrollArea className="flex-1 -mr-2 pr-2">
        <div className="space-y-3 pb-4">
          {items.map((order: any) => (
            <OrderCard key={order.id} order={order} accent={accent} />
          ))}
        </div>
      </ScrollArea>
    </div>
  )
}

function OrderCard({ order, accent }: any) {
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => {
    const interval = setInterval(() => {
      const diff = Date.now() - order.startedAt
      setElapsed(Math.floor(diff / 1000))
    }, 1000)
    return () => clearInterval(interval)
  }, [order.startedAt])

  const minutes = Math.floor(elapsed / 60)
  const seconds = elapsed % 60
  const isOverThreshold = minutes >= 15
  const isWarning = minutes >= 10 && minutes < 15

  return (
    <Card
      className={cn(
        "bg-[#111113] border-white/5 hover:border-[#10b981]/30 transition-all cursor-pointer group relative overflow-hidden",
        accent,
        isOverThreshold && "border-red-500/30 shadow-red-500/5",
      )}
    >
      <CardContent className="p-4">
        <div className="flex justify-between items-start mb-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-black text-[#10b981]">#{order.id}</span>
            <Badge
              variant="outline"
              className="text-[9px] h-5 px-2 border-zinc-700 bg-zinc-800/50 text-zinc-400 uppercase font-black tracking-wide"
            >
              {order.type}
            </Badge>
            {order.priority === "HIGH" && <AlertCircle className="h-3.5 w-3.5 text-red-500 animate-pulse" />}
          </div>
          <MoreVertical className="h-4 w-4 text-zinc-600 group-hover:text-zinc-300 transition-colors" />
        </div>

        <h4 className="text-[13px] font-black text-white mb-1.5">{order.customer}</h4>

        <div className="space-y-0.5 mb-3">
          {order.items.map((item: string, idx: number) => (
            <p key={idx} className="text-[10px] text-zinc-500 font-medium">
              • {item}
            </p>
          ))}
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-white/5">
          <div className="flex items-center gap-1.5 text-[9px] font-bold text-zinc-600">
            <Clock className="h-3 w-3" /> {order.time}
          </div>
          <div
            className={cn(
              "flex items-center gap-1 text-[10px] font-black px-1.5 py-0.5 rounded-md",
              isOverThreshold && "bg-red-500/10 text-red-400",
              isWarning && "bg-yellow-500/10 text-yellow-400",
              !isWarning && !isOverThreshold && "bg-emerald-500/10 text-emerald-500",
            )}
          >
            <Timer className="h-3 w-3" />
            {minutes}:{seconds.toString().padStart(2, "0")}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
