"use client"

import { useEffect, useState } from "react"
import { listen } from "@tauri-apps/api/event"
import { DollarSign, ShoppingBag, Package, TrendingUp, RefreshCw, AlertTriangle, Info } from "lucide-react"
import { toast } from "sonner"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs"
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/shared/components/ui/card"
import { Button } from "@/shared/components/ui/button"
import { Badge } from "@/shared/components/ui/badge"
import { ScrollArea } from "@/shared/components/ui/scroll-area"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/shared/components/ui/tooltip"
import { generalApi, inventoryApi, ordersApi } from "@/lib/api"
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/components/ui/popover"
import { Input } from "@/shared/components/ui/input"
import { Label } from "@/shared/components/ui/label"
import { Pencil } from "lucide-react"
import { Bar, BarChart, ResponsiveContainer, XAxis, YAxis, Tooltip as RechartsTooltip } from "recharts"
import { DailyClosing, DashboardStats, ExchangeRate, Ingredient, ProductEngineeringData, ProductWithCost, Order } from "@/lib/types"



function ParallelRateEditor({ rate, onUpdate }: { rate: number, onUpdate: () => void }) {
    const [open, setOpen] = useState(false)
    const [value, setValue] = useState(rate.toString())

    const handleSave = async () => {
        const val = parseFloat(value)
        if (isNaN(val) || val <= 0) {
           toast.error("Tasa inválida")
           return
        }
        try {
            await generalApi.setManualParallelRate(val)
            toast.success("Tasa Paralela actualizada")
            setOpen(false)
            onUpdate()
        } catch (e) {
            toast.error("Error guardando tasa")
        }
    }

    return (
        <div className="flex flex-col items-end">
             <span className="text-xs font-medium text-muted-foreground">Paralelo</span>
             <Popover open={open} onOpenChange={setOpen}>
                <PopoverTrigger asChild>
                    <div className="flex items-center gap-2 cursor-pointer hover:bg-muted/50 rounded px-1 -mr-1">
                        <span className="text-xl font-bold font-mono text-amber-600">{rate > 0 ? rate.toFixed(2) : "--"}</span>
                        <Pencil className="h-3 w-3 text-muted-foreground" />
                    </div>
                </PopoverTrigger>
                <PopoverContent className="w-60 p-4">
                    <div className="space-y-4">
                        <h4 className="font-medium leading-none">Actualizar Paralelo</h4>
                        <div className="grid gap-2">
                            <Label htmlFor="rate">Tasa (Bs/USD)</Label>
                            <Input 
                                id="rate" 
                                value={value} 
                                onChange={e => setValue(e.target.value)} 
                                type="number" 
                            />
                        </div>
                        <Button onClick={handleSave} className="w-full">Guardar</Button>
                    </div>
                </PopoverContent>
             </Popover>
        </div>
    )
}


export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null)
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
      setActiveOrders(o.filter(x => x.status !== 'completed' && x.status !== 'delivered'))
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

  // Intelligence Logic
  const lowStockItems = ingredients.filter(i => i.is_active && i.min_stock && i.min_stock > 0 && i.quantity <= i.min_stock)
  const chartData = [...history].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()).slice(-7)

  return (
    <div className="flex flex-col gap-6 p-8 h-full overflow-y-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
         <div>
            <h2 className="text-3xl font-bold tracking-tight">Dashboard</h2>
            <p className="text-muted-foreground">Centro de Control e Inteligencia</p>
         </div>
         <div className="flex items-center gap-4">
            {rate && (
                <div className="flex gap-4">
                    <div className="flex flex-col items-end border-r pr-4">
                        <span className="text-xs font-medium text-muted-foreground">BCV USD</span>
                        <span className="text-xl font-bold font-mono text-green-600">{rate.rate_usd.toFixed(2)}</span>
                    </div>
                    {rate.rate_eur && (
                        <div className="flex flex-col items-end border-r pr-4">
                            <span className="text-xs font-medium text-muted-foreground">BCV EUR</span>
                            <span className="text-xl font-bold font-mono text-blue-600">{rate.rate_eur.toFixed(2)}</span>
                        </div>
                    )}
                    <ParallelRateEditor rate={rate.rate_parallel || 0} onUpdate={loadData} />
                </div>
            )}
            <Button variant="outline" size="icon" onClick={loadData} disabled={loading}>
                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </Button>
         </div>
      </div>
      
      {/* Bento Grid Layout */}
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {/* Sales Today - Large Card */}
        <Card className="col-span-1 md:col-span-2 row-span-2 relative overflow-hidden">
            <div className="absolute top-0 right-0 p-4 opacity-10">
                <DollarSign className="w-32 h-32" />
            </div>
            <CardHeader>
                <CardTitle>Ventas de Hoy</CardTitle>
                <CardDescription>Resumen en tiempo real</CardDescription>
            </CardHeader>
            <CardContent>
                <div className="text-5xl font-bold tracking-tight my-4">
                    ${stats?.total_sales_today.toFixed(2) || "0.00"}
                </div>
                 <div className="text-lg text-muted-foreground font-medium">
                     ~ Bs {((stats?.total_sales_today || 0) * (rate?.rate_usd || 0)).toFixed(2)}
                 </div>
                 <Badge variant="outline" className="mt-4">
                     {stats?.pending_orders || 0} Ordenes Pendientes
                 </Badge>
            </CardContent>
        </Card>

        {/* Micro Kanban / Active Orders */}
        <Card className="col-span-1 md:col-span-1 row-span-2 flex flex-col">
             <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Ordenes Activas</CardTitle>
            </CardHeader>
            <CardContent className="flex-1 overflow-hidden p-0">
                <ScrollArea className="h-[250px] p-4 pt-0">
                     {activeOrders.length === 0 ? (
                         <div className="text-center text-xs text-muted-foreground py-8">Todo al día</div>
                     ) : (
                         <div className="space-y-2">
                             {activeOrders.map(o => (
                                 <div key={o.id} className="bg-muted/30 p-2 rounded border text-xs flex justify-between items-center">
                                     <div>
                                         <span className="font-bold">#{o.id}</span> <span className="text-muted-foreground">{o.client_name || "Mostrador"}</span>
                                     </div>
                                     <Badge variant={o.status === 'in_process' ? "secondary" : "outline"} className="text-[10px] h-5 px-1">
                                         {o.status === 'in_process' ? 'En Proc.' : 'Pendiente'}
                                     </Badge>
                                 </div>
                             ))}
                         </div>
                     )}
                </ScrollArea>
            </CardContent>
            <CardFooter className="p-2 border-t justify-center">
                <Button variant="ghost" size="sm" className="w-full text-xs h-6" asChild>
                    <a href="/orders">Ver Tabiero Completo</a>
                </Button>
            </CardFooter>
        </Card>

        {/* Key Metrics */}
         <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Valor Inventario</CardTitle>
                <Package className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
                <div className="text-2xl font-bold">${stats?.inventory_value.toFixed(2) || "0.00"}</div>
            </CardContent>
        </Card>

        <Card className={lowStockItems.length > 0 ? "border-red-500 bg-red-50 dark:bg-red-950/10" : ""}>
             <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Stock Bajo</CardTitle>
                <AlertTriangle className={`h-4 w-4 ${lowStockItems.length > 0 ? "text-red-500 animate-pulse" : "text-muted-foreground"}`} />
            </CardHeader>
            <CardContent>
                <div className={`text-2xl font-bold ${lowStockItems.length > 0 ? "text-red-600" : ""}`}>
                    {lowStockItems.length}
                </div>
            </CardContent>
        </Card>

        {/* Sales Chart */}
        <Card className="col-span-1 md:col-span-4 h-[250px]">
            <CardHeader className="pb-0">
                <CardTitle className="text-sm font-medium">Historial 7 Días</CardTitle>
            </CardHeader>
             <CardContent className="pb-4 pl-0">
                  <div className="h-[200px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartData}>
                            <XAxis dataKey="date" stroke="#888888" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(value) => new Date(value).toLocaleDateString(undefined, {weekday: 'short'})} />
                            <RechartsTooltip 
                                 cursor={{fill: 'transparent'}}
                                 content={({ active, payload }) => {
                                     if (active && payload && payload.length) {
                                         return <div className="rounded border bg-background p-2 text-xs shadow-sm font-bold">${Number(payload[0].value).toFixed(2)}</div>
                                     }
                                     return null
                                 }}
                            />
                            <Bar dataKey="total_sales_usd" fill="currentColor" radius={[4, 4, 0, 0]} className="fill-primary" />
                        </BarChart>
                      </ResponsiveContainer>
                  </div>
             </CardContent>
        </Card>

         {/* Compact BCG Matrix */}
         <Card className="col-span-1 md:col-span-4">
             <CardHeader className="pb-2">
                 <div className="flex items-center justify-between">
                    <div>
                        <CardTitle>Ingeniería de Menú (Compact)</CardTitle>
                        <CardDescription>Análisis de desempeño de productos</CardDescription>
                    </div>
                    <Badge variant="outline" className="font-mono text-xs">BCG Matrix</Badge>
                 </div>
             </CardHeader>
             <CardContent>
                <div className="relative w-full overflow-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted">
                                <th className="h-10 px-2 text-left align-middle font-medium text-muted-foreground">Producto</th>
                                <th className="h-10 px-2 text-left align-middle font-medium text-muted-foreground">Clasificación</th>
                                <th className="h-10 px-2 text-right align-middle font-medium text-muted-foreground">Ventas (Un.)</th>
                                <th className="h-10 px-2 text-right align-middle font-medium text-muted-foreground">Margen ($)</th>
                                <th className="h-10 px-2 text-right align-middle font-medium text-muted-foreground">Markup %</th>
                            </tr>
                        </thead>
                        <tbody>
                            {matrix.map(p => (
                                <TooltipProvider key={p.id}>
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <tr className="border-b transition-colors hover:bg-muted/50 data-[state=selected]:bg-muted cursor-help">
                                                <td className="p-2 align-middle font-medium">{p.name}</td>
                                                <td className="p-2 align-middle">
                                                    <Badge variant="secondary" className={
                                                        p.class === 'Star' ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300' :
                                                        p.class === 'Plowhorse' ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300' :
                                                        p.class === 'Puzzle' ? 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300' :
                                                        'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300'
                                                    }>
                                                        {p.class === 'Star' ? 'Estrella' : p.class === 'Plowhorse' ? 'Vaca' : p.class === 'Puzzle' ? 'Interrogante' : 'Perro'}
                                                    </Badge>
                                                </td>
                                                <td className="p-2 align-middle text-right">{p.unit_sales}</td>
                                                <td className="p-2 align-middle text-right">${p.contribution_margin.toFixed(2)}</td>
                                                <td className="p-2 align-middle text-right">{p.markup_percentage.toFixed(0)}%</td>
                                            </tr>
                                        </TooltipTrigger>
                                        <TooltipContent>
                                            <p className="text-xs">
                                                {p.class === 'Star' ? 'Alta Popularidad, Alta Rentabilidad (Mantener calidad)' :
                                                 p.class === 'Plowhorse' ? 'Alta Popularidad, Baja Rentabilidad (Optimizar costos)' :
                                                 p.class === 'Puzzle' ? 'Baja Popularidad, Alta Rentabilidad (Promocionar)' :
                                                 'Baja Popularidad, Baja Rentabilidad (Considerar eliminar)'}
                                            </p>
                                        </TooltipContent>
                                    </Tooltip>
                                </TooltipProvider>
                            ))}
                        </tbody>
                    </table>
                </div>
             </CardContent>
         </Card>
      </div>
    </div>
  )
}
