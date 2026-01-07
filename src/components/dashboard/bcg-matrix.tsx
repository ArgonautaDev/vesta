"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card"
import { Badge } from "@/shared/components/ui/badge"
import { cn } from "@/shared/lib/utils"
import { TrendingUp, TrendingDown, AlertTriangle, Star, DollarSign } from "lucide-react"
import { ProductEngineeringData } from "@/lib/types"

interface BCGMatrixProps {
  matrix: ProductEngineeringData[];
}

export function BCGMatrix({ matrix }: BCGMatrixProps) {
  // Sort or pick top items? The design shows 4 items in detail list.
  // Maybe show top 4 by margin or sales?
  // Or just scroll list? The component has "space-y-2".
  
  // Quadrant Data: Need to find "best" example for each quadrant to display in the big blocks?
  // product={products[0]} etc.
  // Let's find one product for each category to show in the quadrants.
  
  const star = matrix.find(p => p.class === 'Star');
  const plowhorse = matrix.find(p => p.class === 'Plowhorse');
  const puzzle = matrix.find(p => p.class === 'Puzzle');
  const dog = matrix.find(p => p.class === 'Dog');

  // Helper for status label
  const getStatusLabel = (cls: string) => {
      switch(cls) {
          case 'Star': return 'Estrella';
          case 'Plowhorse': return 'Vaca';
          case 'Puzzle': return 'Dilema';
          case 'Dog': return 'Perro';
          default: return cls;
      }
  };

  return (
    <Card className="border border-white/5 bg-gradient-to-br from-white/[0.03] to-transparent backdrop-blur-sm h-full flex flex-col">
      <CardHeader className="p-5 pb-3 shrink-0">
        <div className="flex items-center justify-between">
          <CardTitle className="text-[11px] font-black uppercase tracking-[0.25em] text-muted-foreground">
            Ingeniería de Menú (BCG)
          </CardTitle>
          <Star className="h-4 w-4 text-primary/40" />
        </div>
        <p className="text-xs text-muted-foreground font-medium mt-1">Análisis de Rentabilidad x Volumen</p>
      </CardHeader>
      <CardContent className="p-5 pt-2 space-y-5 flex-1 overflow-y-auto custom-scrollbar">
        <div className="grid grid-cols-2 gap-3 aspect-square w-full shrink-0">
          <Quadrant
            title="DILEMAS"
            subtitle="Alto Margen / Bajas Ventas"
            color="text-secondary"
            bgColor="bg-secondary/10"
            border="border-secondary/30"
            product={puzzle}
          />
          <Quadrant
            title="ESTRELLAS"
            subtitle="Alto Margen / Altas Ventas"
            color="text-primary"
            bgColor="bg-primary/10"
            border="border-primary/30"
            product={star}
          />
          <Quadrant
            title="PERROS"
            subtitle="Bajo Margen / Bajas Ventas"
            color="text-destructive"
            bgColor="bg-destructive/10"
            border="border-destructive/30"
            product={dog}
          />
          <Quadrant
            title="VACAS"
            subtitle="Bajo Margen / Altas Ventas"
            color="text-muted-foreground"
            bgColor="bg-muted/30"
            border="border-muted/30"
            product={plowhorse}
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-black text-muted-foreground uppercase tracking-widest">Detalle Financiero</p>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </div>
          <div className="space-y-2">
            {matrix.map((p) => (
              <div
                key={p.id}
                className="p-3 rounded-xl bg-card border border-white/5 hover:border-white/10 transition-all"
              >
                <div className="flex justify-between items-start mb-2">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-sm font-black text-foreground">{p.name}</span>
                      {/* Trend logic? Assuming up for stars/plowhorses for now or based on something else */}
                      {p.class === 'Star' || p.class === 'Plowhorse' ? (
                        <TrendingUp className="h-3.5 w-3.5 text-primary" />
                      ) : (
                        <TrendingDown className="h-3.5 w-3 text-destructive" />
                      )}
                    </div>
                    <div className="flex gap-3 text-[10px] text-muted-foreground">
                      <span>
                        Ventas: <span className="text-foreground font-bold">{p.unit_sales}</span>
                      </span>
                      {/* Revenue not in matrix data? Calculate unit_sales * price? No price there. Just margin. */}
                    </div>
                  </div>
                  <Badge
                    variant="outline"
                    className={cn(
                      "text-[10px] h-6 px-2.5 border-none font-black",
                      p.class === "Star"
                        ? "bg-primary/20 text-primary"
                        : p.class === "Puzzle"
                          ? "bg-secondary/20 text-secondary"
                          : p.class === "Plowhorse"
                            ? "bg-muted/20 text-muted-foreground"
                            : "bg-destructive/20 text-destructive",
                    )}
                  >
                    {getStatusLabel(p.class)}
                  </Badge>
                </div>
                <div className="grid grid-cols-2 gap-3 text-[10px]">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Margen:</span>
                    <span className="text-foreground font-black">${p.contribution_margin.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Markup:</span>
                    <span className="text-foreground font-black">{p.markup_percentage.toFixed(0)}%</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Suggestion Box - maybe dynamic based on Puzzle items? */}
        {puzzle && (
            <div className="p-3 rounded-xl bg-secondary/10 border border-secondary/20 flex items-start gap-3">
            <AlertTriangle className="h-4 w-4 text-secondary shrink-0 mt-0.5" />
            <div>
                <p className="text-[10px] font-black text-secondary uppercase tracking-wide mb-1">Acción Sugerida</p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                Considere promocionar <span className="font-bold text-foreground">{puzzle.name}</span> para aumentar volumen de
                ventas y capitalizar su alto margen.
                </p>
            </div>
            </div>
        )}
      </CardContent>
    </Card>
  )
}

function Quadrant({ title, subtitle, color, bgColor, border, product }: any) {
  if (!product) return (
      <div className={cn("relative rounded-2xl border-2 p-3 flex flex-col justify-center items-center opacity-50", bgColor, border)}>
          <span className={cn("text-[8px] font-black tracking-widest block mb-0.5", color)}>{title}</span>
           <span className="text-[7px] text-zinc-600">Sin datos</span>
      </div>
  );

  return (
    <div
      className={cn("relative rounded-2xl border-2 p-3 flex flex-col justify-between overflow-hidden", bgColor, border)}
    >
      <div>
        <span className={cn("text-[10px] font-black tracking-widest block mb-1", color)}>{title}</span>
        <span className="text-[9px] text-muted-foreground font-medium block leading-tight">{subtitle}</span>
      </div>
      <div className="z-10 mt-2">
        <p className="text-xs font-black text-foreground leading-tight mb-1 truncate">{product.name}</p>
        <div className="flex items-center gap-2">
          <span className={cn("text-xs font-black", color)}>{product.unit_sales}</span>
          <span className="text-[10px] text-muted-foreground">ventas</span>
        </div>
        <div className="text-[10px] text-muted-foreground mt-1">
          Margen: <span className="text-foreground font-bold">${product.contribution_margin.toFixed(1)}</span>
        </div>
      </div>
      <div className={cn("absolute -bottom-4 -right-4 w-16 h-16 opacity-20 blur-2xl rounded-full", bgColor)} />
    </div>
  )
}
