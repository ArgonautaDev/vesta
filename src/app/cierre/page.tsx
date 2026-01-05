"use client"

import { useEffect, useState } from "react"
import { toast } from "sonner"
import { DollarSign, Save, RefreshCw } from "lucide-react"

import { Button } from "@/shared/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/shared/components/ui/card"
import { Input } from "@/shared/components/ui/input"
import { Label } from "@/shared/components/ui/label"
import { Textarea } from "@/shared/components/ui/textarea"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs"
import { DailyClosing, DailySalesSummary } from "@/lib/types"
import { generalApi } from "@/lib/api"
import { FlashReportComponent } from "./flash-report"

export default function CashReconciliationPage() {
    const [summary, setSummary] = useState<DailySalesSummary | null>(null)
    const [history, setHistory] = useState<DailyClosing[]>([])
    const [loading, setLoading] = useState(false)
    const [activeTab, setActiveTab] = useState("today")

    // User inputs
    const [cashCountUSD, setCashCountUSD] = useState("")
    const [cashCountBs, setCashCountBs] = useState("")
    const [notes, setNotes] = useState("")

    const fetchSummary = async () => {
        try {
            setLoading(true)
            const [data, hist] = await Promise.all([
                generalApi.getDailySalesSummary(),
                generalApi.getDailyClosingsHistory()
            ])
            setSummary(data)
            setHistory(hist)
        } catch (e) {
            console.error(e)
            toast.error("Error al cargar datos")
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchSummary()
    }, [])

    const handleCloseDay = async () => {
        if (!confirm("¿Seguro que deseas realizar el cierre del día? Esto guardará los valores actuales.")) return

        try {
            await generalApi.closeDay({
                cash_count_usd: parseFloat(cashCountUSD) || 0,
                cash_count_bs: parseFloat(cashCountBs) || 0,
                notes
            })
            toast.success("Cierre registrado exitosamente")
            setCashCountUSD("")
            setCashCountBs("")
            setNotes("")
            fetchSummary() // Refresh history
        } catch (e) {
            console.error(e)
            toast.error("Error al realizar cierre")
        }
    }

    if (!summary) return <div className="p-8">Cargando...</div>

    // Calculate diffs
    const enteredUSD = parseFloat(cashCountUSD) || 0
    const systemCashUSD = summary.sales_by_method["Cash"] || 0

    return (
        <div className="p-8 space-y-8 max-w-4xl mx-auto">
             <div className="flex items-center justify-between">
                <div>
                     <h2 className="text-3xl font-bold tracking-tight">Cierre de Caja</h2>
                    <p className="text-muted-foreground">Conciliación y Auditoría</p>
                </div>
                 <Button variant="outline" onClick={fetchSummary} disabled={loading}>
                     <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                     Actualizar
                 </Button>
             </div>

             <Tabs value={activeTab} onValueChange={setActiveTab}>
                <TabsList className="mb-4">
                    <TabsTrigger value="today">Cierre de Hoy</TabsTrigger>
                    <TabsTrigger value="history">Historial de Cierres</TabsTrigger>
                </TabsList>

                <TabsContent value="today">
                    <div className="mb-6">
                        <FlashReportComponent />
                    </div>
                    <div className="grid md:grid-cols-2 gap-6">
                         {/* Left: System Data */}
                         <Card>
                             <CardHeader>
                                 <CardTitle>Ventas Registradas (Sistema)</CardTitle>
                                 <CardDescription>Resumen de transacciones de hoy</CardDescription>
                             </CardHeader>
                             <CardContent className="space-y-4">
                                 <div className="flex justify-between items-center text-lg font-bold p-3 bg-muted/20 rounded">
                                     <span>Total Ventas (USD eq)</span>
                                     <span>${summary.total_sales_usd.toFixed(2)}</span>
                                 </div>
                                 
                                 <div className="space-y-2">
                                     <Label className="text-muted-foreground uppercase text-xs font-bold">Por Método</Label>
                                     <div className="space-y-1">
                                         {Object.entries(summary.sales_by_method).map(([method, amount]) => (
                                             <div key={method} className="flex justify-between text-sm p-2 border-b last:border-0 hover:bg-muted/10">
                                                 <span>{method === 'Cash' ? 'Efectivo USD' : method}</span>
                                                 <span className="font-mono">${amount.toFixed(2)}</span>
                                             </div>
                                         ))}
                                         {Object.keys(summary.sales_by_method).length === 0 && (
                                             <div className="text-sm text-muted-foreground italic">Sin ventas registradas hoy</div>
                                         )}
                                     </div>
                                 </div>
                             </CardContent>
                         </Card>

                         {/* Right: User Count */}
                         <Card className="border-primary/20 shadow-md">
                             <CardHeader className="bg-primary/5">
                                 <CardTitle className="flex items-center gap-2">
                                     <DollarSign className="h-5 w-5 text-primary" />
                                     Conteo de Caja
                                 </CardTitle>
                                 <CardDescription>Ingresa el dinero contado físicamente</CardDescription>
                             </CardHeader>
                             <CardContent className="space-y-6 pt-6">
                                 <div className="grid gap-4">
                                    <div className="space-y-2">
                                        <Label>Efectivo USD ($)</Label>
                                        <Input 
                                            type="number" 
                                            placeholder="0.00" 
                                            className="text-lg font-bold"
                                            value={cashCountUSD}
                                            onChange={e => setCashCountUSD(e.target.value)}
                                        />
                                        {systemCashUSD > 0 && (
                                            <p className={`text-xs text-right ${enteredUSD < systemCashUSD ? 'text-red-500' : 'text-green-600'}`}>
                                                Sistema: ${systemCashUSD.toFixed(2)} (Diff: ${(enteredUSD - systemCashUSD).toFixed(2)})
                                            </p>
                                        )}
                                    </div>
                                    
                                    <div className="space-y-2">
                                        <Label>Efectivo Bs (Bs)</Label>
                                        <Input 
                                            type="number" 
                                            placeholder="0.00"
                                            value={cashCountBs}
                                            onChange={e => setCashCountBs(e.target.value)}
                                        />
                                    </div>

                                    <div className="space-y-2">
                                        <Label>Notas / Observaciones</Label>
                                        <Textarea 
                                            placeholder="Diferencias, gastos de caja chica, etc." 
                                            value={notes} 
                                            onChange={e => setNotes(e.target.value)}
                                        />
                                    </div>
                                 </div>

                                 <Button className="w-full" size="lg" onClick={handleCloseDay}>
                                     <Save className="mr-2 h-4 w-4" />
                                     Registrar Cierre
                                 </Button>
                             </CardContent>
                         </Card>
                     </div>
                </TabsContent>

                <TabsContent value="history">
                     <Card>
                        <CardHeader>
                            <CardTitle>Historial de Cierres</CardTitle>
                            <CardDescription>Últimos 30 cierres registrados</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="space-y-4">
                                {history.map(item => (
                                    <div key={item.id} className="flex flex-col md:flex-row justify-between items-start md:items-center p-4 border rounded hover:bg-muted/50 transition-colors">
                                        <div>
                                            <div className="font-bold text-lg">{new Date(item.created_at).toLocaleDateString()} {new Date(item.created_at).toLocaleTimeString()}</div>
                                            <div className="text-sm text-muted-foreground mt-1">
                                                Ventas: <span className="text-foreground font-semibold">${item.total_sales_usd.toFixed(2)}</span>
                                            </div>
                                            {item.notes && <div className="text-xs text-muted-foreground italic mt-2">"{item.notes}"</div>}
                                        </div>
                                        <div className="mt-2 md:mt-0 text-right">
                                            <div className="text-sm">
                                                Faltante/Sobrante: <span className={`font-bold ${item.diff_usd < -0.01 ? 'text-red-500' : 'text-green-600'}`}>${item.diff_usd.toFixed(2)}</span>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                                {history.length === 0 && <div className="text-center text-muted-foreground py-8">No hay historial disponible</div>}
                            </div>
                        </CardContent>
                     </Card>
                </TabsContent>
            </Tabs>
        </div>
    )
}
