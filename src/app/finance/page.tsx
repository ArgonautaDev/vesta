"use client"

import { useEffect, useState } from "react"
import { format, startOfMonth, endOfMonth, subMonths } from "date-fns"
import { es } from "date-fns/locale"
import { Calendar as CalendarIcon, TrendingUp, TrendingDown, DollarSign, PieChart, Activity } from "lucide-react"
import { DateRange } from "react-day-picker"
import { toast } from "sonner"

import { cn, formatCurrency } from "@/shared/lib/utils"
import { Button } from "@/shared/components/ui/button"
import { Calendar } from "@/shared/components/ui/calendar"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/shared/components/ui/popover"
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from "@/shared/components/ui/card"
import { generalApi } from "@/lib/api"
import { ProfitabilityReport } from "@/lib/types"
import { Separator } from "@/shared/components/ui/separator"
import { Badge } from "@/shared/components/ui/badge"

export default function FinancePage() {
  const [date, setDate] = useState<DateRange | undefined>({
    from: startOfMonth(new Date()),
    to: endOfMonth(new Date()),
  })
  
  const [report, setReport] = useState<ProfitabilityReport | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (date?.from && date?.to) {
        fetchReport()
    }
  }, [date])

  const fetchReport = async () => {
      try {
          setLoading(true)
          if (!date?.from || !date?.to) return
          
          const start = format(date.from, "yyyy-MM-dd")
          const end = format(date.to, "yyyy-MM-dd")
          
          const data = await generalApi.getProfitabilityReport(start, end)
          setReport(data)
      } catch (error) {
          console.error(error)
          toast.error("Error al cargar reporte financiero")
      } finally {
          setLoading(false)
      }
  }

  return (
    <div className="p-8 h-full flex flex-col space-y-6 overflow-y-auto">
        <div className="flex items-center justify-between">
            <div>
                <h2 className="text-3xl font-bold tracking-tight">Finanzas & Rentabilidad</h2>
                <p className="text-muted-foreground">Estado de Resultados y Métricas Clave</p>
            </div>
            <div className="flex items-center gap-2">
                <Popover>
                    <PopoverTrigger asChild>
                    <Button
                        variant={"outline"}
                        className={cn(
                        "w-[280px] justify-start text-left font-normal",
                        !date && "text-muted-foreground"
                        )}
                    >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {date?.from ? (
                        date.to ? (
                            <>
                            {format(date.from, "LLL dd, y", { locale: es })} -{" "}
                            {format(date.to, "LLL dd, y", { locale: es })}
                            </>
                        ) : (
                            format(date.from, "LLL dd, y", { locale: es })
                        )
                        ) : (
                        <span>Seleccionar rango</span>
                        )}
                    </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="end">
                    <Calendar
                        initialFocus
                        mode="range"
                        defaultMonth={date?.from}
                        selected={date}
                        onSelect={setDate}
                        numberOfMonths={2}
                    />
                    </PopoverContent>
                </Popover>
                <Button onClick={fetchReport} disabled={loading}>
                    {loading ? "Calculando..." : "Actualizar"}
                </Button>
            </div>
        </div>

        {/* Key Metrics Grid */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
             <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Ventas Totales</CardTitle>
                    <DollarSign className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">{report ? formatCurrency(report.total_sales_usd) : "..."}</div>
                    <p className="text-xs text-muted-foreground">Ingresos brutos en periodo</p>
                </CardContent>
            </Card>
            
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Margen Bruto</CardTitle>
                    <Activity className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">{report ? `${report.gross_margin_percent.toFixed(1)}%` : "..."}</div>
                    <p className="text-xs text-muted-foreground">Rentabilidad sobre costo directo</p>
                </CardContent>
            </Card>

            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Utilidad Neta</CardTitle>
                    {report && report.net_profit_usd >= 0 ? 
                        <TrendingUp className="h-4 w-4 text-green-500" /> : 
                        <TrendingDown className="h-4 w-4 text-red-500" />
                    }
                </CardHeader>
                <CardContent>
                    <div className={`text-2xl font-bold ${report?.net_profit_usd && report.net_profit_usd < 0 ? 'text-red-500' : 'text-green-600'}`}>
                        {report ? formatCurrency(report.net_profit_usd) : "..."}
                    </div>
                    <p className="text-xs text-muted-foreground">Ganancia final estimada</p>
                </CardContent>
            </Card>

            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Punto de Equilibrio</CardTitle>
                    <PieChart className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">{report ? formatCurrency(report.break_even_point_usd) : "..."}</div>
                    <p className="text-xs text-muted-foreground">Ventas necesarias para cubrir gastos</p>
                </CardContent>
            </Card>
        </div>

        {/* Detailed Income Statement */}
        <div className="grid gap-4 md:grid-cols-1 lg:grid-cols-3">
            <Card className="lg:col-span-2">
                <CardHeader>
                    <CardTitle>Estado de Resultados (P&L)</CardTitle>
                    <CardDescription>Desglose detallado de ingresos y egresos</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    {/* Revenues */}
                    <div className="space-y-2">
                        <div className="flex justify-between items-center font-medium">
                            <span>Ingresos Operativos (Ventas)</span>
                            <span>{report ? formatCurrency(report.total_sales_usd) : "..."}</span>
                        </div>
                    </div>
                    
                    <Separator />

                    {/* Cost of Sales */}
                    <div className="space-y-2 text-muted-foreground text-sm">
                        <div className="flex justify-between items-center text-red-500/80">
                            <span>(-) Costo de Ventas (Materia Prima)</span>
                            <span>{report ? formatCurrency(report.total_cost_of_goods_usd) : "..."}</span>
                        </div>
                    </div>

                    <Separator className="my-2" />

                    {/* Gross Profit */}
                    <div className="flex justify-between items-center font-bold text-lg">
                        <span>= Utilidad Bruta</span>
                        <span>{report ? formatCurrency(report.gross_profit_usd) : "..."}</span>
                    </div>

                    <div className="py-2"></div>

                     {/* Expenses */}
                     <div className="space-y-2 text-muted-foreground text-sm">
                        <div className="flex justify-between items-center text-red-500/80">
                            <span>(-) Gastos Operativos (Fijos Estimados)</span>
                            <span>{report ? formatCurrency(report.total_expenses_usd) : "..."}</span>
                        </div>
                        <p className="text-[10px] italic">* Basado en la configuración de gastos mensuales fijos, prorratado por días.</p>
                    </div>
                    
                    <Separator className="my-2 bg-foreground/20 h-[2px]" />

                    {/* Net Profit */}
                    <div className="flex justify-between items-center font-bold text-xl text-primary">
                        <span>= Utilidad Neta</span>
                        <span>{report ? formatCurrency(report.net_profit_usd) : "..."}</span>
                    </div>
                     <div className="flex justify-end text-sm text-muted-foreground">
                        Margen Neto: {report ? report.net_margin_percent.toFixed(1) : 0}%
                    </div>
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle>Análisis</CardTitle>
                    <CardDescription>Interpretación rápida</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="rounded-lg bg-muted p-4 space-y-2">
                        <h4 className="font-semibold text-sm">Salud Financiera</h4>
                        {report && (
                            <div className="space-y-2">
                                <Badge variant={report.net_margin_percent > 15 ? "default" : report.net_margin_percent > 0 ? "secondary" : "destructive"}>
                                    {report.net_margin_percent > 15 ? "Excelente" : report.net_margin_percent > 0 ? "Regular" : "Crítico"}
                                </Badge>
                                <p className="text-xs leading-relaxed">
                                    {report.net_margin_percent > 15 
                                     ? "Tu negocio está generando un margen saludable por encima del 15%. Considera reinvertir."
                                     : report.net_margin_percent > 0
                                     ? "El negocio es rentable pero con márgenes ajustados. Revisa tus costos de materia prima."
                                     : "El negocio está operando a pérdida. Es urgente revisar precios o reducir costos fijos."}
                                </p>
                            </div>
                        )}
                    </div>
                </CardContent>
            </Card>
        </div>
    </div>
  )
}
