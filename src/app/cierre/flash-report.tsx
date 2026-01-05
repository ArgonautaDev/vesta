"use client"

import { useState, useEffect } from "react"
import { generalApi } from "@/lib/api"
import { DailyFlashReport } from "@/lib/types"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/shared/components/ui/card"
import { format } from "date-fns"
import { TrendingUp, TrendingDown, DollarSign, Activity } from "lucide-react"

export function FlashReportComponent() {
    const [report, setReport] = useState<DailyFlashReport | null>(null)
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        loadReport()
    }, [])

    async function loadReport() {
        try {
            const today = new Date().toISOString().split('T')[0]
            const data = await generalApi.getDailyFlashReport(today)
            setReport(data)
        } catch (error) {
            console.error("Failed to load flash report", error)
        } finally {
            setLoading(false)
        }
    }

    if (loading) return <div className="text-muted-foreground">Cargando reporte...</div>
    if (!report) return <div className="text-red-500">Error cargando reporte</div>

    const margin = report.total_sales_usd > 0 
        ? ((report.gross_profit_usd / report.total_sales_usd) * 100).toFixed(1) 
        : "0"

    return (
        <Card className="bg-slate-900 text-white border-slate-800">
            <CardHeader className="pb-2">
                <CardTitle className="text-xl flex items-center gap-2">
                    <Activity className="h-5 w-5 text-emerald-400" />
                    Flash Report ({format(new Date(), 'dd/MM')})
                </CardTitle>
                <CardDescription className="text-slate-400">
                    Resumen en tiempo real
                </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4">
                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                        <p className="text-sm text-slate-400">Ventas Brut</p>
                        <p className="text-2xl font-bold text-emerald-400">
                            ${report.total_sales_usd.toFixed(2)}
                        </p>
                    </div>
                    <div className="space-y-1">
                        <p className="text-sm text-slate-400">Pedidos</p>
                        <p className="text-2xl font-bold">
                            {report.order_count}
                        </p>
                    </div>
                </div>
                
                <div className="pt-4 border-t border-slate-800 space-y-1">
                     <div className="flex justify-between text-sm">
                        <span className="text-slate-400">Costo Estimado (COGS)</span>
                        <span className="text-red-300">-${report.total_cost_usd.toFixed(2)}</span>
                     </div>
                     <div className="flex justify-between text-lg font-bold pt-2">
                        <span>Ganancia Bruta</span>
                        <span className="text-emerald-400">${report.gross_profit_usd.toFixed(2)}</span>
                     </div>
                     <div className="flex justify-between text-xs text-slate-500">
                        <span>Margen</span>
                        <span>{margin}%</span>
                     </div>
                </div>
            </CardContent>
        </Card>
    )
}
