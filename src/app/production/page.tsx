"use client"

import { useState, useEffect, useRef } from "react"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import { Calendar as CalendarIcon, Printer, TrendingUp, Utensils } from "lucide-react"
import { toast } from "sonner"

import { cn } from "@/shared/lib/utils"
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
    CardHeader,
    CardTitle,
    CardDescription
} from "@/shared/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/components/ui/table"
import { generalApi } from "@/lib/api"
import { ProductionPlan } from "@/lib/types"

export default function ProductionPage() {
  const [date, setDate] = useState<Date | undefined>(new Date())
  const [data, setData] = useState<ProductionPlan | null>(null)
  const [loading, setLoading] = useState(false)
  const printRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (date) {
      fetchPlan(date)
    }
  }, [date])

  async function fetchPlan(selectedDate: Date) {
    try {
      setLoading(true)
      const dateStr = format(selectedDate, "yyyy-MM-dd")
      const result = await generalApi.getProductionPlan(dateStr)
      setData(result)
    } catch (error) {
      console.error(error)
      toast.error("Error cargando plan de producción")
    } finally {
      setLoading(false)
    }
  }

  const handlePrint = () => {
     window.print();
  }

  return (
    <div className="space-y-6 pt-6 pb-12">
      <div className="flex items-center justify-between no-print h-9">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Producción</h2>
          <p className="text-muted-foreground">
            Mise en place y control de batch por fecha.
          </p>
        </div>
        <div className="flex items-center gap-2">
            <Popover>
            <PopoverTrigger asChild>
                <Button
                variant={"outline"}
                className={cn(
                    "w-[240px] justify-start text-left font-normal",
                    !date && "text-muted-foreground"
                )}
                >
                <CalendarIcon className="mr-2 h-4 w-4" />
                {date ? format(date, "PPP", { locale: es }) : <span>Seleccionar fecha</span>}
                </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="end">
                <Calendar
                mode="single"
                selected={date}
                onSelect={setDate}
                initialFocus
                />
            </PopoverContent>
            </Popover>
            <Button variant="default" onClick={handlePrint}>
                <Printer className="mr-2 h-4 w-4" />
                Imprimir
            </Button>
        </div>
      </div>

      {!data && !loading && (
          <div className="text-center py-10 text-muted-foreground">
              Selecciona una fecha para ver el plan.
          </div>
      )}

      {data && (
        <div className="space-y-6 print-container" ref={printRef}>
            {/* Summary Cards */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">
                        Total Pedidos
                    </CardTitle>
                    <Utensils className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                    <div className="text-2xl font-bold">{data.total_orders}</div>
                    <p className="text-xs text-muted-foreground">
                        Pedidos confirmados para {format(new Date(data.date + "T00:00:00"), "dd/MM/yyyy")}
                    </p>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">
                        Ítems a Preparar
                    </CardTitle>
                    <TrendingUp className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                    <div className="text-2xl font-bold">{data.requirements.length}</div>
                    <p className="text-xs text-muted-foreground">
                        Ingredientes distintos requeridos
                    </p>
                    </CardContent>
                </Card>
            </div>

            <div className="grid gap-4 md:grid-cols-2 print-grid">
                 {/* Product Breakdown */}
                 <Card className="print-card">
                    <CardHeader>
                        <CardTitle>Resumen de Productos</CardTitle>
                        <CardDescription>Qué se va a vender</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Producto</TableHead>
                                    <TableHead className="text-right">Cantidad</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {Object.entries(data.items_summary).map(([name, qty]) => (
                                    <TableRow key={name}>
                                        <TableCell>{name}</TableCell>
                                        <TableCell className="text-right font-medium">{qty}</TableCell>
                                    </TableRow>
                                ))}
                                {Object.keys(data.items_summary).length === 0 && (
                                    <TableRow>
                                        <TableCell colSpan={2} className="text-center py-4 text-muted-foreground">
                                            No hay pedidos para esta fecha.
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>

                {/* Ingredient Requirements (Mise en Place) */}
                <Card className="print-card">
                    <CardHeader>
                        <CardTitle>Mise en Place (Requerimientos)</CardTitle>
                        <CardDescription>Qué sacar del inventario</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Ingrediente</TableHead>
                                    <TableHead className="text-right">Requerido</TableHead>
                                    <TableHead className="text-right">Stock Actual</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {data.requirements.map((req) => {
                                    const isLow = req.current_stock_grams < req.total_grams_needed;
                                    return (
                                        <TableRow key={req.ingredient_name}>
                                            <TableCell className="font-medium">{req.ingredient_name}</TableCell>
                                            <TableCell className="text-right font-bold text-blue-600">
                                                {req.total_grams_needed >= 1000 
                                                    ? `${(req.total_grams_needed / 1000).toFixed(2)} kg` 
                                                    : `${req.total_grams_needed} g`}
                                            </TableCell>
                                            <TableCell className={cn("text-right", isLow ? "text-red-500 font-bold" : "text-green-600")}>
                                                 {req.current_stock_grams >= 1000 
                                                    ? `${(req.current_stock_grams / 1000).toFixed(2)} kg` 
                                                    : `${req.current_stock_grams} g`}
                                            </TableCell>
                                        </TableRow>
                                    )
                                })}
                                 {data.requirements.length === 0 && (
                                    <TableRow>
                                        <TableCell colSpan={3} className="text-center py-4 text-muted-foreground">
                                            -
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>
            </div>
        </div>
      )}
      
      <style jsx global>{`
        @media print {
            .no-print { display: none !important; }
            .print-container { width: 100%; }
            .print-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
            .print-card { border: 1px solid #ddd; box-shadow: none; }
            body { -webkit-print-color-adjust: exact; }
        }
      `}</style>
    </div>
  )
}
