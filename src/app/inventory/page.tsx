"use client"

import { useEffect, useState } from "react"
import { Plus } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/shared/components/ui/button"
import { DataTable } from "@/shared/components/ui/data-table"
import { columns } from "./columns"
import { IngredientForm } from "./ingredient-form"
import { Ingredient } from "@/lib/types"
import { inventoryApi } from "@/lib/api"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/shared/components/ui/alert-dialog"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog"
import { Label } from "@/shared/components/ui/label"
import { Input } from "@/shared/components/ui/input"
import { generalApi } from "@/lib/api"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs"

export default function InventoryPage() {
  const [data, setData] = useState<Ingredient[]>([])
  const [loading, setLoading] = useState(true)
  
  // Form State
  const [formOpen, setFormOpen] = useState(false)
  const [itemToEdit, setItemToEdit] = useState<Ingredient | null>(null)

  // Delete State
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [itemToDelete, setItemToDelete] = useState<Ingredient | null>(null)

  // Waste State
  const [wasteDialogOpen, setWasteDialogOpen] = useState(false)
  const [itemToWaste, setItemToWaste] = useState<Ingredient | null>(null)
  const [wasteQuantity, setWasteQuantity] = useState("")
  const [wasteReason, setWasteReason] = useState("")

  const fetchInventory = async () => {
    try {
      setLoading(true)
      const items = await inventoryApi.getAll()
      setData(items)
    } catch (error) {
      console.error(error)
      toast.error("Error al cargar inventario")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchInventory()
  }, [])

  const handleCreate = () => {
    setItemToEdit(null)
    setFormOpen(true)
  }

  const handleEdit = (item: Ingredient) => {
    setItemToEdit(item)
    setFormOpen(true)
  }

  const handleDeleteClick = (item: Ingredient) => {
    setItemToDelete(item)
    setDeleteDialogOpen(true)
  }

  const confirmDelete = async () => {
    if (!itemToDelete) return

    try {
      await inventoryApi.delete(itemToDelete.id)
      setData(prev => prev.filter(i => i.id !== itemToDelete.id)) // Optimistic update
      toast.success("Ingrediente eliminado")
      fetchInventory()
    } catch (error) {
      console.error(error)
      toast.error("Error al eliminar ingrediente")
    } finally {
      setDeleteDialogOpen(false)
      setItemToDelete(null)
    }
  }

  const handleToggleActive = async (item: Ingredient) => {
    try {
      await inventoryApi.toggleActive(item.id, !item.is_active)
      toast.success("Estado actualizado")
      fetchInventory()
    } catch (error) {
      console.error(error)
      toast.error("Error al actualizar estado")
    }
  }

  const handleWaste = (item: Ingredient) => {
      setItemToWaste(item)
      setWasteQuantity("")
      setWasteReason("Vencimiento")
      setWasteDialogOpen(true)
  }

  const confirmWaste = async () => {
      if (!itemToWaste || !wasteQuantity || !wasteReason) return
      
      const qty = parseFloat(wasteQuantity)
      if (isNaN(qty) || qty <= 0) {
          toast.error("Cantidad inválida")
          return
      }

      try {
          await generalApi.createWasteLog({
              ingredient_id: itemToWaste.id,
              quantity: qty,
              reason: wasteReason
          })
          toast.success("Merma registrada correctamente")
          setWasteDialogOpen(false)
          fetchInventory()
      } catch (e) {
          console.error(e)
          toast.error("Error registrando merma")
      }
  }

  return (
    <div className="p-4 md:p-8 space-y-8 w-full max-w-[100vw] overflow-x-hidden">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Inventario</h2>
          <p className="text-muted-foreground">
            Gestiona tus materias primas y costos.
          </p>
        </div>
        <Button onClick={handleCreate}>
          <Plus className="mr-2 h-4 w-4" />
          Nuevo Ingrediente
        </Button>
      </div>

      <Tabs defaultValue="all" className="w-full">
        <TabsList className="grid w-full grid-cols-3 max-w-[400px]">
          <TabsTrigger value="all">Todos</TabsTrigger>
          <TabsTrigger value="ingredient">Ingredientes</TabsTrigger>
          <TabsTrigger value="supply">Suministros</TabsTrigger>
        </TabsList>
        <TabsContent value="all" className="mt-4">
           <DataTable 
             columns={columns} 
             data={data} 
             options={{
               meta: {
                 onEdit: handleEdit,
                 onDelete: handleDeleteClick,
                 onToggleActive: handleToggleActive,
                 onWaste: handleWaste,
               }
             }}
           />
        </TabsContent>
        <TabsContent value="ingredient" className="mt-4">
           <DataTable 
             columns={columns} 
             data={data.filter(i => i.category !== 'Supply')} 
             options={{
               meta: {
                 onEdit: handleEdit,
                 onDelete: handleDeleteClick,
                 onToggleActive: handleToggleActive,
                 onWaste: handleWaste,
               }
             }}
           />
        </TabsContent>
        <TabsContent value="supply" className="mt-4">
           <DataTable 
             columns={columns} 
             data={data.filter(i => i.category === 'Supply')} 
             options={{
               meta: {
                 onEdit: handleEdit,
                 onDelete: handleDeleteClick,
                 onToggleActive: handleToggleActive,
                 onWaste: handleWaste,
               }
             }}
           />
        </TabsContent>
      </Tabs>

      <IngredientForm 
        open={formOpen} 
        onOpenChange={setFormOpen}
        itemToEdit={itemToEdit}
        onSuccess={fetchInventory}
      />

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar ingrediente?</AlertDialogTitle>
            <AlertDialogDescription>
              Eliminarás <strong>{itemToDelete?.name}</strong>. 
              Si este ingrediente se usa en recetas activas, considera desactivarlo en su lugar.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={wasteDialogOpen} onOpenChange={setWasteDialogOpen}>
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Registrar Merma</DialogTitle>
                <DialogDescription>
                    Registra la pérdida de <strong>{itemToWaste?.name}</strong>. Esto se descontará del inventario.
                </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
                <div className="grid grid-cols-4 items-center gap-4">
                    <Label className="text-right">Cantidad (g)</Label>
                    <Input 
                        type="number" 
                        value={wasteQuantity} 
                        onChange={(e) => setWasteQuantity(e.target.value)} 
                        className="col-span-3"
                        placeholder="Ej: 500"
                    />
                </div>
                 <div className="grid grid-cols-4 items-center gap-4">
                    <Label className="text-right">Razón</Label>
                    <Input 
                        value={wasteReason} 
                        onChange={(e) => setWasteReason(e.target.value)} 
                        className="col-span-3"
                        placeholder="Ej: Vencido, Contaminado..."
                    />
                </div>
            </div>
            <DialogFooter>
                <Button variant="outline" onClick={() => setWasteDialogOpen(false)}>Cancelar</Button>
                <Button onClick={confirmWaste} variant="destructive">Registrar Pérdida</Button>
            </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
