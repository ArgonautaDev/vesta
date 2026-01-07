"use client"

import { Sidebar } from "@/components/sidebar"
import { DashboardStats } from "@/components/dashboard-stats"
import { KanbanBoard } from "@/components/kanban-board"
import { BCGMatrix } from "@/components/bcg-matrix"
import { FloatingChat } from "@/components/floating-chat"
import { InventorySummary } from "@/components/inventory-summary"
import { CurrencyHeader } from "@/components/currency-header"
import { AIInsightsToast } from "@/components/ai-insights-toast"
import { Bell, Search, User, Menu } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Toaster } from "sonner"
import { Suspense, useState } from "react"
import { cn } from "@/lib/utils"

export default function DashboardPage() {
  const [sidebarOpen, setSidebarOpen] = useState(false)

  return (
    <div className="flex h-screen bg-[#09090b] text-zinc-100 overflow-hidden font-sans selection:bg-[#10b981] selection:text-white">
      <Toaster position="top-right" expand={false} richColors closeButton />
      <AIInsightsToast />

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/80 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <div
        className={cn(
          "fixed lg:relative inset-y-0 left-0 z-50 lg:z-30 transition-transform duration-300 lg:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <Suspense fallback={null}>
          <Sidebar />
        </Suspense>
      </div>

      <main className="flex-1 flex flex-col h-full md:overflow-hidden relative">
        {/* Header */}
        <header className="flex items-center justify-between h-14 lg:h-16 px-4 lg:px-6 border-b border-white/5 bg-[#09090b]/80 backdrop-blur-xl z-20 shrink-0">
          <div className="flex items-center gap-4 lg:gap-6 flex-1">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden h-9 w-9 text-zinc-400"
              onClick={() => setSidebarOpen(!sidebarOpen)}
            >
              <Menu className="h-5 w-5" />
            </Button>

            <div>
              <h2 className="text-base lg:text-lg font-black tracking-tight uppercase leading-none">
                Vesta <span className="text-[#10b981]">Enterprise</span>
              </h2>
              <p className="hidden lg:block text-[9px] font-bold text-zinc-500 uppercase tracking-widest leading-none mt-1">
                Panel de Control Operativo
              </p>
            </div>

            <div className="hidden lg:flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-[9px] font-black text-emerald-500 uppercase tracking-widest">WAHA IA Active</span>
            </div>

            <div className="relative w-64 xl:w-80 hidden lg:block">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
              <Input
                placeholder="Buscar pedido, mesa, item..."
                className="bg-zinc-900/50 border-white/10 pl-10 h-9 text-xs rounded-xl focus-visible:ring-[#10b981]/50 focus-visible:border-[#10b981]/50"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 lg:gap-6">
            <div className="hidden md:block">
              <CurrencyHeader />
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="icon"
                className="h-9 w-9 rounded-xl bg-white/5 border border-white/5 text-zinc-400 hover:text-white hover:bg-white/10"
              >
                <Bell className="h-4 w-4" />
              </Button>
              <div className="h-9 w-9 rounded-xl bg-[#10b981] border border-[#10b981]/20 flex items-center justify-center cursor-pointer hover:scale-105 transition-transform">
                <User className="h-4 w-4 text-black" />
              </div>
            </div>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto md:overflow-hidden p-3 lg:p-4 flex flex-col gap-3 lg:gap-4">
          {/* Grid principal de 2 columnas */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 lg:gap-4 flex-1 min-h-0">
            {/* COLUMNA IZQUIERDA: Ventas + POS */}
            <div className="flex flex-col gap-3 lg:gap-4 min-h-0">
              {/* Ventas compactas */}
              <div className="shrink-0">
                <h3 className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-500 mb-2 px-1">
                  Resumen de Ventas
                </h3>
                <DashboardStats />
              </div>

              {/* Flujo POS - ocupa el espacio restante */}
              <div className="flex-1 flex flex-col min-h-0">
                <h3 className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-500 mb-2 px-1">
                  Flujo de Pedidos en Tiempo Real
                </h3>
                <div className="flex-1 min-h-0">
                  <KanbanBoard />
                </div>
              </div>
            </div>

            {/* COLUMNA DERECHA: BCG + Stock (columna completa) */}
            <div className="flex flex-col gap-3 lg:gap-4 min-h-0">
              {/* Ingeniería de Menú BCG */}
              <div className="flex-[1.3] flex flex-col min-h-0">
                <h3 className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-500 mb-2 px-1">
                  Ingeniería de Menú & Rentabilidad
                </h3>
                <div className="flex-1 overflow-y-auto custom-scrollbar pr-1 min-h-0">
                  <BCGMatrix />
                </div>
              </div>

              {/* Control de Inventario & Stock */}
              <div className="flex-1 flex flex-col min-h-0">
                <h3 className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-500 mb-2 px-1">
                  Control de Inventario & Stock Crítico
                </h3>
                <div className="flex-1 overflow-y-auto custom-scrollbar pr-1 min-h-0">
                  <InventorySummary />
                </div>
              </div>
            </div>
          </div>
        </div>

        <FloatingChat />
      </main>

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
          background: rgba(16, 185, 129, 0.2);
        }
      `}</style>
    </div>
  )
}
