"use client"

import { cn } from "@/shared/lib/utils"
import { Card, CardContent } from "@/shared/components/ui/card"
import { Badge } from "@/shared/components/ui/badge"
import { ScrollArea } from "@/shared/components/ui/scroll-area"
import { Clock, ChefHat, CheckCircle2, MoreVertical, Timer, AlertCircle } from "lucide-react"
import { useEffect, useState } from "react"
import { Order } from "@/lib/types"

interface KanbanBoardProps {
  orders: Order[];
}

export function KanbanBoard({ orders }: KanbanBoardProps) {
  // Group orders
  const todo = orders.filter(o => o.status === 'pending');
  const preparing = orders.filter(o => o.status === 'in_process');
  const ready = orders.filter(o => o.status === 'completed' || o.status === 'delivered'); // Usually activeOrders won't have delivered/completed if filtered in page, but let's handle it.

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 h-full min-h-[400px]">
      <Column
        title="Para Preparar"
        icon={<Clock className="h-4 w-4" />}
        items={todo}
        accent="border-orange-500/20"
        bgGradient="from-orange-500/5"
      />
      <Column
        title="En Cocina"
        icon={<ChefHat className="h-4 w-4" />}
        items={preparing}
        accent="border-blue-500/20"
        bgGradient="from-blue-500/5"
      />
      <Column
        title="Listo / Despacho"
        icon={<CheckCircle2 className="h-4 w-4" />}
        items={ready}
        accent="border-primary/20"
        bgGradient="from-primary/5"
      />
    </div>
  )
}

function Column({ title, items, icon, accent, bgGradient }: any) {
  return (
    <div className={cn("flex flex-col h-full bg-card rounded-2xl border border-white/5 p-4", bgGradient)}>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-lg bg-white/5 text-muted-foreground">{icon}</div>
          <h3 className="text-[11px] font-black uppercase tracking-widest text-muted-foreground">{title}</h3>
        </div>
        <Badge className="bg-white/5 text-muted-foreground border-none text-[10px] h-6 px-2.5 font-bold">{items.length}</Badge>
      </div>

      <ScrollArea className="flex-1 -mr-2 pr-2">
        <div className="space-y-3 pb-4">
          {items.map((order: Order) => (
            <OrderCard key={order.id} order={order} accent={accent} />
          ))}
        </div>
      </ScrollArea>
    </div>
  )
}

function OrderCard({ order, accent }: { order: Order, accent: string }) {
  const [elapsed, setElapsed] = useState(0)
  
  // order.created_at is string ISO? check types. Assuming string compatible with Date.
  // In types.ts, Order has created_at: string
  const startedAt = new Date(order.created_at).getTime();

  useEffect(() => {
    const interval = setInterval(() => {
      const diff = Date.now() - startedAt
      setElapsed(Math.floor(diff / 1000))
    }, 1000)
    return () => clearInterval(interval)
  }, [startedAt])

  const minutes = Math.floor(elapsed / 60)
  const seconds = elapsed % 60
  const isOverThreshold = minutes >= 15
  const isWarning = minutes >= 10 && minutes < 15

  // Extract items description
  // Order items might be complex, let's just list names or count
  // Assuming order.items has { quantity, product_name }
  // Order type definition: items: OrderItem[]
  // OrderItem: { product_name: string, quantity: number, ... }

  return (
    <Card
      className={cn(
        "bg-background/50 border-white/5 hover:border-primary/30 transition-all cursor-pointer group relative overflow-hidden",
        accent,
        isOverThreshold && "border-red-500/30 shadow-red-500/5",
      )}
    >
      <CardContent className="p-4">
        <div className="flex justify-between items-start mb-2">
          <div className="flex items-center gap-2">
            <span className="text-sm font-black text-primary">#{order.id}</span>
            <Badge
              variant="outline"
              className="text-[10px] h-5 px-2 border-white/10 bg-white/5 text-muted-foreground uppercase font-black tracking-wide"
            >
              {order.order_type || "MESA"}
            </Badge>
          </div>
          <MoreVertical className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors" />
        </div>

        <h4 className="text-sm font-black text-foreground mb-2">{order.client_name || "Cliente"}</h4>

        <div className="space-y-1 mb-3">
          {(order.items || []).slice(0, 3).map((item, idx) => (
            <p key={idx} className="text-xs text-muted-foreground font-medium">
              • {item.quantity}x {item.product_name}
            </p>
          ))}
           {(order.items || []).length > 3 && <p className="text-[10px] text-muted-foreground">... +{(order.items || []).length - 3} más</p>}
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-white/5">
          <div className="flex items-center gap-1.5 text-[10px] font-bold text-muted-foreground">
            <Clock className="h-3 w-3" /> {new Date(order.created_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
          </div>
          <div
            className={cn(
              "flex items-center gap-1 text-[11px] font-black px-2 py-0.5 rounded-md",
              isOverThreshold && "bg-red-500/10 text-red-400",
              isWarning && "bg-yellow-500/10 text-yellow-400",
              !isWarning && !isOverThreshold && "bg-primary/10 text-primary",
            )}
          >
            <Timer className="h-3.5 w-3.5" />
            {minutes}:{seconds.toString().padStart(2, "0")}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
