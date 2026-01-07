"use client"

import { useEffect, useState } from "react"
import { listen } from "@tauri-apps/api/event"
import { toast } from "sonner"
import { Button } from "@/shared/components/ui/button"
import { Input } from "@/shared/components/ui/input"
import { Bell, Search, User } from "lucide-react"

import { generalApi, inventoryApi, ordersApi } from "@/lib/api"
import { DailyClosing, DashboardStats as StatsType, ExchangeRate, Ingredient, ProductEngineeringData, Order } from "@/lib/types"

import { DashboardStats } from "@/components/dashboard/dashboard-stats"
import { KanbanBoard } from "@/components/dashboard/kanban-board"
import { BCGMatrix } from "@/components/dashboard/bcg-matrix"
import { InventorySummary } from "@/components/dashboard/inventory-summary"
import { CurrencyHeader } from "@/components/dashboard/currency-header"
// FloatingChat is in layout.tsx, skipping here to avoid duplication.

import Image from "next/image"

export default function DashboardPage() {
  const [stats, setStats] = useState<StatsType | null>(null)
  const [rate, setRate] = useState<ExchangeRate | null>(null)
  const [ingredients, setIngredients] = useState<Ingredient[]>([])
  const [matrix, setMatrix] = useState<ProductEngineeringData[]>([])
  const [history, setHistory] = useState<DailyClosing[]>([])
  const [activeOrders, setActiveOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(false)

  const loadData = async () => {
    try {
      setLoading(true)
      const [s, r, i, m, h, o] = await Promise.all([
          generalApi.getDashboardStats(),
          generalApi.getExchangeRate(),
          inventoryApi.getAll(),
          generalApi.getMenuEngineeringReport(),
          generalApi.getDailyClosingsHistory(),
          ordersApi.getAll()
      ])
      setStats(s)
      setRate(r)
      setIngredients(i.filter(x => x.is_active))
      setMatrix(m)
      setHistory(h)
      // Include all non-cancelled orders to populate Kanban
      setActiveOrders(o.filter(x => x.status !== 'cancelled')) 
    } catch(e) {
      console.error(e)
      toast.error("Error actualizando dashboard")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()

    const unlisten = listen("order_update", () => {
        loadData()
    })

    return () => {
        unlisten.then(f => f())
    }
  }, [])

  return (
    <div className="flex flex-col min-h-full bg-background text-foreground font-sans selection:bg-primary selection:text-primary-foreground">
      {/* Header */}
      <header className="flex items-center justify-between h-16 lg:h-20 px-4 lg:px-8 border-b border-border bg-background/80 backdrop-blur-xl z-20 shrink-0 sticky top-0">
        <div className="flex items-center gap-4 lg:gap-6 flex-1">
          <div className="flex items-center gap-3">
            <Image 
              src="/logo.png" 
              alt="Vesta Logo" 
              width={120} 
              height={40} 
              className="h-8 lg:h-10 w-auto object-contain"
              priority
            />
          </div>

          <div className="hidden lg:flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20">
            <span className="h-2 w-2 rounded-full bg-primary animate-pulse" />
            <span className="text-[10px] font-black text-primary uppercase tracking-widest">WAHA IA Active</span>
          </div>

          <div className="relative w-64 xl:w-96 hidden lg:block">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar pedido, mesa, item..."
              className="bg-secondary/10 border-border pl-10 h-10 text-sm rounded-xl focus-visible:ring-primary/50 focus-visible:border-primary/50 placeholder:text-muted-foreground/50"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 lg:gap-6">
          <div className="hidden md:block">
            <CurrencyHeader rate={rate} onUpdate={loadData} loading={loading} />
          </div>

          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="h-10 w-10 rounded-xl bg-secondary/10 border border-border text-muted-foreground hover:text-foreground hover:bg-secondary/20"
            >
              <Bell className="h-5 w-5" />
            </Button>
            <div className="h-10 w-10 rounded-xl bg-primary border border-primary/20 flex items-center justify-center cursor-pointer hover:scale-105 transition-transform shadow-[0_0_15px_rgba(237,117,8,0.4)]">
              <User className="h-5 w-5 text-primary-foreground" />
            </div>
          </div>
        </div>
      </header>

      <div className="flex-1 p-4 lg:p-6 flex flex-col gap-4 lg:gap-6">
        {/* Grid principal de 2 columnas con mejor espaciado */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-6 flex-1 min-h-0">
          {/* COLUMNA IZQUIERDA: Ventas + POS */}
          <div className="flex flex-col gap-4 lg:gap-6 min-h-0">
            {/* Ventas compactas */}
            <div className="shrink-0 space-y-3">
              <h3 className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground px-1">
                Resumen de Ventas
              </h3>
              <DashboardStats stats={stats} history={history} />
            </div>

            {/* Flujo POS - ocupa el espacio restante */}
            <div className="flex-1 flex flex-col min-h-0 space-y-3">
              <h3 className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground px-1">
                Flujo de Pedidos en Tiempo Real
              </h3>
              <div className="flex-1 min-h-0">
                <KanbanBoard orders={activeOrders} />
              </div>
            </div>
          </div>

          {/* COLUMNA DERECHA: BCG + Stock (columna completa) */}
          <div className="flex flex-col gap-4 lg:gap-6 min-h-0">
            {/* Ingeniería de Menú BCG */}
            <div className="flex-[1.3] flex flex-col min-h-0 space-y-3">
              <h3 className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground px-1">
                Ingeniería de Menú & Rentabilidad
              </h3>
              <div className="flex-1 overflow-y-auto custom-scrollbar pr-2 min-h-0">
                <BCGMatrix matrix={matrix} />
              </div>
            </div>

            {/* Control de Inventario & Stock */}
            <div className="flex-1 flex flex-col min-h-0 space-y-3">
              <h3 className="text-[11px] font-black uppercase tracking-[0.2em] text-muted-foreground px-1">
                Control de Inventario & Stock Crítico
              </h3>
              <div className="flex-1 overflow-y-auto custom-scrollbar pr-2 min-h-0">
                <InventorySummary ingredients={ingredients} stats={stats} />
              </div>
            </div>
          </div>
        </div>
      </div>
      
      <style jsx global>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(255, 255, 255, 0.05);
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(237, 117, 8, 0.3);
        }
      `}</style>
    </div>
  )
}
