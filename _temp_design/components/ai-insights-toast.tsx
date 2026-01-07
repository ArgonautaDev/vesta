"use client"

import { useEffect } from "react"
import { toast } from "sonner"
import { Lightbulb, TrendingUp, AlertTriangle, Sparkles } from "lucide-react"

const insights = [
  {
    type: "optimization",
    icon: Lightbulb,
    title: "Oportunidad de Optimización",
    message: "El menú 'Pasta Pesto' tiene alto margen (65%) pero pocas ventas. Considera crear una promoción.",
    color: "text-amber-400",
    bg: "bg-amber-500/10",
  },
  {
    type: "alert",
    icon: AlertTriangle,
    title: "Stock Crítico Detectado",
    message: "El inventario de Aceite de Trufa está por debajo del 25%. Reabastecimiento recomendado.",
    color: "text-orange-400",
    bg: "bg-orange-500/10",
  },
  {
    type: "success",
    icon: TrendingUp,
    title: "Tendencia Positiva",
    message: "Las ventas de hoy superan el promedio en +12.5%. Excelente desempeño operativo.",
    color: "text-emerald-400",
    bg: "bg-emerald-500/10",
  },
  {
    type: "ai",
    icon: Sparkles,
    title: "IA Insight Pro",
    message:
      "Basado en el análisis histórico, considera aumentar el precio de 'Burger Trufa' en 8% sin impactar la demanda.",
    color: "text-blue-400",
    bg: "bg-blue-500/10",
  },
]

export function AIInsightsToast() {
  useEffect(() => {
    // Mostrar el primer insight después de 3 segundos
    const initialTimeout = setTimeout(() => {
      showRandomInsight()
    }, 3000)

    // Luego mostrar insights aleatorios cada 45-60 segundos
    const interval = setInterval(
      () => {
        showRandomInsight()
      },
      Math.random() * 15000 + 45000,
    )

    return () => {
      clearTimeout(initialTimeout)
      clearInterval(interval)
    }
  }, [])

  const showRandomInsight = () => {
    const insight = insights[Math.floor(Math.random() * insights.length)]
    const Icon = insight.icon

    toast.custom(
      (t) => (
        <div
          className={`${insight.bg} border border-white/10 rounded-xl p-4 max-w-md backdrop-blur-xl shadow-2xl animate-in slide-in-from-right duration-500`}
        >
          <div className="flex items-start gap-3">
            <div className={`p-2 rounded-lg bg-black/30 ${insight.color} shrink-0`}>
              <Icon className="h-4 w-4" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[10px] font-black uppercase tracking-wider text-zinc-400 mb-1">{insight.title}</p>
              <p className="text-xs text-zinc-200 leading-relaxed">{insight.message}</p>
            </div>
            <button
              onClick={() => toast.dismiss(t)}
              className="text-zinc-500 hover:text-zinc-300 transition-colors text-xs font-bold shrink-0"
            >
              ✕
            </button>
          </div>
        </div>
      ),
      {
        duration: 8000,
        position: "top-right",
      },
    )
  }

  return null
}
