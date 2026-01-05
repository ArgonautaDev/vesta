"use client"

import { useState, useEffect } from "react"
import { toast } from "sonner"
import { DoorClosed, DoorOpen, Save, Lock, Eye, EyeOff, Copy } from "lucide-react"

import { Button } from "@/shared/components/ui/button"
import { Input } from "@/shared/components/ui/input"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card"
import { Switch } from "@/shared/components/ui/switch"
import { Label } from "@/shared/components/ui/label"
import { generalApi, settingsApi } from "@/lib/api"

export default function SettingsPage() {
  const [shopOpen, setShopOpen] = useState(true)
  const [loading, setLoading] = useState(true)
  const [systemName, setSystemName] = useState("")
  const [dbKey, setDbKey] = useState("")
  const [showDbKey, setShowDbKey] = useState(false)

  useEffect(() => {
    loadSettings()
  }, [])

  async function loadSettings() {
    try {
      const status = await generalApi.getAppSetting("SHOP_STATUS")
      // Default is OPEN if null
      setShopOpen(status !== "CLOSED")
      
      const name = await generalApi.getAppSetting("SYSTEM_NAME")
      setSystemName(name || "VESTA")

      const key = await settingsApi.getDatabaseKey()
      setDbKey(key)
    } catch (error) {
      console.error(error)
      toast.error("Error cargando configuración")
    } finally {
        setLoading(false)
    }
  }

  async function saveSystemName() {
      try {
          await generalApi.setAppSetting("SYSTEM_NAME", systemName)
          toast.success("Nombre actualizado", { description: "Recarga la página para ver cambios." })
      } catch (e) {
          toast.error("Error guardando nombre")
      }
  }

  async function toggleShop(checked: boolean) {
      // Optimistic update
      setShopOpen(checked)
      try {
          const val = checked ? "OPEN" : "CLOSED"
          await generalApi.setAppSetting("SHOP_STATUS", val)
          toast.success(checked ? "Tienda ABIERTA" : "Tienda CERRADA (Modo Cueva)")
      } catch (error) {
          console.error(error)
          toast.error("Error guardando estado")
          setShopOpen(!checked) // Revert
      }
  }

  if (loading) return <div className="p-8">Cargando...</div>

  return (
    <div className="space-y-6 pt-6 pb-12">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">Configuración</h2>
        <p className="text-muted-foreground">
          Control maestro de la aplicación.
        </p>
      </div>

      <div className="grid gap-6">
        <Card className={!shopOpen ? "border-destructive bg-destructive/5" : ""}>
            <CardHeader>
                <div className="flex items-center justify-between">
                    <div className="space-y-1">
                        <CardTitle className="flex items-center gap-2">
                             {shopOpen ? <DoorOpen className="h-5 w-5 text-green-600"/> : <DoorClosed className="h-5 w-5 text-destructive"/>}
                             Estado de la Tienda
                        </CardTitle>
                        <CardDescription>
                            El "Modo Cueva". Si cierras la tienda, no se podrán crear nuevos pedidos.
                        </CardDescription>
                    </div>
                    <Switch 
                        checked={shopOpen}
                        onCheckedChange={toggleShop}
                    />
                </div>
            </CardHeader>
            <CardContent>
                <div className="text-sm">
                    Estado actual: <strong>{shopOpen ? "ABIERTO (Operativo)" : "CERRADO (No Molestar)"}</strong>
                </div>
            </CardContent>
        </Card>

        {/* Database Security */}
        <Card>
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    <Lock className="h-5 w-5"/>
                    Seguridad de Base de Datos
                </CardTitle>
                <CardDescription>Clave de encriptación interna. Necesaria si deseas acceder al archivo .db manualmente.</CardDescription>
            </CardHeader>
            <CardContent>
                <div className="flex items-center space-x-2">
                    <div className="relative flex-1">
                        <Input 
                            readOnly 
                            type={showDbKey ? "text" : "password"} 
                            value={dbKey}
                            className="pr-10 font-mono"
                        />
                        <Button
                            variant="ghost"
                            size="icon"
                            className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                            onClick={() => setShowDbKey(!showDbKey)}
                        >
                            {showDbKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </Button>
                    </div>
                    <Button variant="outline" size="icon" onClick={() => {
                        navigator.clipboard.writeText(dbKey)
                        toast.success("Clave copiada")
                    }}>
                        <Copy className="h-4 w-4" />
                    </Button>
                </div>
            </CardContent>
        </Card>

        {/* Placeholder for future settings */}
        <Card>
            <CardHeader>
                <CardTitle>Personalización del Sistema</CardTitle>
                <CardDescription>Configura la identidad de tu Dashboard.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                <div className="grid w-full max-w-sm items-center gap-1.5">
                    <Label htmlFor="sysname">Nombre del Sistema</Label>
                    <div className="flex w-full max-w-sm items-center space-x-2">
                        <Input 
                            type="text" 
                            id="sysname" 
                            placeholder="Ej: VESTA" 
                            value={systemName}
                            onChange={(e) => setSystemName(e.target.value)}
                        />
                        <Button type="button" onClick={saveSystemName}>Guardar</Button>
                    </div>
                </div>
            </CardContent>
        </Card>
      </div>
    </div>
  )
}
