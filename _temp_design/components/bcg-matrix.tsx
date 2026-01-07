"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import { TrendingUp, TrendingDown, AlertTriangle, Star, DollarSign } from "lucide-react"

const products = [
  {
    name: "Burger Trufa",
    margin: 72,
    sales: 450,
    markup: 3.5,
    revenue: "$12,450",
    trend: "up",
    type: "Star",
    status: "Estrella",
  },
  {
    name: "Pasta Pesto",
    margin: 65,
    sales: 120,
    markup: 2.8,
    revenue: "$3,200",
    trend: "up",
    type: "Puzzle",
    status: "Dilema",
  },
  {
    name: "Ensalada César",
    margin: 45,
    sales: 890,
    markup: 1.5,
    revenue: "$8,900",
    trend: "down",
    type: "Plowhorse",
    status: "Vaca",
  },
  {
    name: "Sopa del Día",
    margin: 20,
    sales: 45,
    markup: 1.2,
    revenue: "$450",
    trend: "down",
    type: "Dog",
    status: "Perro",
  },
]

export function BCGMatrix() {
  return (
    <Card className="border border-white/5 bg-gradient-to-br from-white/[0.03] to-transparent backdrop-blur-sm">
      <CardHeader className="p-5 pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-[10px] font-black uppercase tracking-[0.25em] text-zinc-400">
            Ingeniería de Menú (BCG)
          </CardTitle>
          <Star className="h-4 w-4 text-[#9FF12D]/40" />
        </div>
        <p className="text-[9px] text-zinc-600 font-medium mt-1">Análisis de Rentabilidad x Volumen</p>
      </CardHeader>
      <CardContent className="p-5 pt-2 space-y-5">
        <div className="grid grid-cols-2 gap-3 aspect-square w-full">
          <Quadrant
            title="DILEMAS"
            subtitle="Alto Margen / Bajas Ventas"
            color="text-orange-400"
            bgColor="bg-gradient-to-br from-orange-500/20 to-orange-500/5"
            border="border-orange-500/30"
            product={products[1]}
          />
          <Quadrant
            title="ESTRELLAS"
            subtitle="Alto Margen / Altas Ventas"
            color="text-[#9FF12D]"
            bgColor="bg-gradient-to-br from-[#9FF12D]/20 to-[#9FF12D]/5"
            border="border-[#9FF12D]/30"
            product={products[0]}
          />
          <Quadrant
            title="PERROS"
            subtitle="Bajo Margen / Bajas Ventas"
            color="text-red-400"
            bgColor="bg-gradient-to-br from-red-500/20 to-red-500/5"
            border="border-red-500/30"
            product={products[3]}
          />
          <Quadrant
            title="VACAS"
            subtitle="Bajo Margen / Altas Ventas"
            color="text-blue-400"
            bgColor="bg-gradient-to-br from-blue-500/20 to-blue-500/5"
            border="border-blue-500/30"
            product={products[2]}
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-[9px] font-black text-zinc-500 uppercase tracking-widest">Detalle Financiero</p>
            <DollarSign className="h-3 w-3 text-zinc-600" />
          </div>
          <div className="space-y-2">
            {products.map((p) => (
              <div
                key={p.name}
                className="p-3 rounded-xl bg-zinc-900/40 border border-white/5 hover:border-white/10 transition-all"
              >
                <div className="flex justify-between items-start mb-2">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-[11px] font-black text-white">{p.name}</span>
                      {p.trend === "up" ? (
                        <TrendingUp className="h-3 w-3 text-green-500" />
                      ) : (
                        <TrendingDown className="h-3 w-3 text-red-500" />
                      )}
                    </div>
                    <div className="flex gap-3 text-[9px] text-zinc-500">
                      <span>
                        Ventas: <span className="text-zinc-300 font-bold">{p.sales}</span>
                      </span>
                      <span>
                        Ingresos: <span className="text-[#9FF12D] font-bold">{p.revenue}</span>
                      </span>
                    </div>
                  </div>
                  <Badge
                    variant="outline"
                    className={cn(
                      "text-[9px] h-5 px-2 border-none font-black",
                      p.type === "Star"
                        ? "bg-[#9FF12D]/20 text-[#9FF12D]"
                        : p.type === "Puzzle"
                          ? "bg-orange-500/20 text-orange-400"
                          : p.type === "Plowhorse"
                            ? "bg-blue-500/20 text-blue-400"
                            : "bg-red-500/20 text-red-400",
                    )}
                  >
                    {p.status}
                  </Badge>
                </div>
                <div className="grid grid-cols-2 gap-3 text-[9px]">
                  <div className="flex justify-between">
                    <span className="text-zinc-600">Margen:</span>
                    <span className="text-white font-black">{p.margin}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-600">Markup:</span>
                    <span className="text-white font-black">{p.markup}x</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="p-3 rounded-xl bg-orange-500/10 border border-orange-500/20 flex items-start gap-3">
          <AlertTriangle className="h-4 w-4 text-orange-400 shrink-0 mt-0.5" />
          <div>
            <p className="text-[9px] font-black text-orange-400 uppercase tracking-wide mb-1">Acción Sugerida</p>
            <p className="text-[10px] text-zinc-300 leading-relaxed">
              Considere promocionar <span className="font-bold text-white">Pasta Pesto</span> para aumentar volumen de
              ventas y capitalizar su alto margen.
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function Quadrant({ title, subtitle, color, bgColor, border, product }: any) {
  return (
    <div
      className={cn("relative rounded-2xl border-2 p-3 flex flex-col justify-between overflow-hidden", bgColor, border)}
    >
      <div>
        <span className={cn("text-[8px] font-black tracking-widest block mb-0.5", color)}>{title}</span>
        <span className="text-[7px] text-zinc-600 font-medium block leading-tight">{subtitle}</span>
      </div>
      <div className="z-10 mt-2">
        <p className="text-[11px] font-black text-white leading-tight mb-1">{product.name}</p>
        <div className="flex items-center gap-2">
          <span className={cn("text-[10px] font-black", color)}>{product.sales}</span>
          <span className="text-[8px] text-zinc-600">ventas</span>
        </div>
        <div className="text-[8px] text-zinc-500 mt-1">
          Margen: <span className="text-white font-bold">{product.margin}%</span>
        </div>
      </div>
      <div className={cn("absolute -bottom-4 -right-4 w-16 h-16 opacity-20 blur-2xl rounded-full", bgColor)} />
    </div>
  )
}
