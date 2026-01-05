"use client"

import { useEffect, useState } from "react"
import { Plus } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/shared/components/ui/button"
import { DataTable } from "@/shared/components/ui/data-table"
import { columns } from "./columns"
import { RecipeForm } from "./recipe-form"
import { ProductWithCost, RecipeItem } from "@/lib/types"
import { productsApi } from "@/lib/api"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter
} from "@/shared/components/ui/dialog"
import { Label } from "@/shared/components/ui/label"
import { Input } from "@/shared/components/ui/input"
import { generalApi } from "@/lib/api"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/components/ui/table"

export default function CostingPage() {
  const [data, setData] = useState<ProductWithCost[]>([])
  const [loading, setLoading] = useState(true)
  
  // Forms
  const [formOpen, setFormOpen] = useState(false)
  
  // View Details
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [selectedRecipe, setSelectedRecipe] = useState<RecipeItem[]>([])
  const [selectedProduct, setSelectedProduct] = useState<string>("")

  // Waste State
  const [wasteDialogOpen, setWasteDialogOpen] = useState(false)
  const [itemToWaste, setItemToWaste] = useState<ProductWithCost | null>(null)
  const [wasteQuantity, setWasteQuantity] = useState("")
  const [wasteReason, setWasteReason] = useState("")

  // Edit State
  const [productToEdit, setProductToEdit] = useState<ProductWithCost | null>(null)
  const [initialRecipe, setInitialRecipe] = useState<RecipeItem[] | null>(null)

  const fetchData = async () => {
    try {
      setLoading(true)
      const items = await productsApi.getAllWithCosts()
      setData(items)
    } catch (error) {
      console.error(error)
      toast.error("Error al cargar recetas")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  const handleCreate = () => {
    setProductToEdit(null)
    setInitialRecipe(null)
    setFormOpen(true)
  }

  const handleEdit = async (item: ProductWithCost) => {
      try {
          const recipe = await productsApi.getRecipe(item.id)
          setProductToEdit(item)
          setInitialRecipe(recipe)
          setFormOpen(true)
      } catch (e) {
          toast.error("Error cargando receta")
      }
  }

  const handleViewRecipe = async (item: ProductWithCost) => {
    try {
      const details = await productsApi.getRecipe(item.id)
      setSelectedRecipe(details)
      setSelectedProduct(item.name)
      setDetailsOpen(true)
    } catch (e) {
      toast.error("Error al cargar detalles")
    }
  }

  const handleDelete = async (item: ProductWithCost) => {
    if (confirm(`¿Eliminar ${item.name}?`)) {
       await productsApi.delete(item.id)
       fetchData()
       toast.success("Producto eliminado")
    }
  }

  const handleWaste = (item: ProductWithCost) => {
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
              product_id: itemToWaste.id,
              quantity: qty,
              reason: wasteReason
          })
          toast.success("Merma registrada (Ingredientes descontados)")
          setWasteDialogOpen(false)
          fetchData()
      } catch (e) {
          console.error(e)
          toast.error("Error registrando merma")
      }
  }

  return (
    <div className="p-8 space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Análisis de Costos</h2>
          <p className="text-muted-foreground">
            Crea recetas y analiza la rentabilidad de tus productos.
          </p>
        </div>
        <Button onClick={handleCreate}>
          <Plus className="mr-2 h-4 w-4" />
          Nueva Receta
        </Button>
      </div>

      <DataTable 
        columns={columns} 
        data={data} 
        options={{
          meta: {
            onViewRecipe: handleViewRecipe,
            onEdit: handleEdit,
            onDelete: handleDelete,
            onToggleActive: () => {},
            onWaste: handleWaste,
          }
        }}
      />

      <RecipeForm 
        open={formOpen} 
        onOpenChange={setFormOpen}
        onSuccess={fetchData}
        productToEdit={productToEdit}
        initialRecipe={initialRecipe}
      />

      {/* Recipe Details Dialog */}
      <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
        <DialogContent>
           <DialogHeader>
             <DialogTitle>Receta: {selectedProduct}</DialogTitle>
           </DialogHeader>
           <Table>
             <TableHeader>
               <TableRow>
                 <TableHead>Ingrediente</TableHead>
                 <TableHead className="text-right">Cantidad</TableHead>
                 <TableHead className="text-right">Costo</TableHead>
               </TableRow>
             </TableHeader>
             <TableBody>
                {selectedRecipe.map((row, i) => (
                  <TableRow key={i}>
                    <TableCell>
                        {row.ingredient_name || (
                            <span className="font-semibold text-blue-600">{row.child_product_name} (Sub-receta)</span>
                        )}
                    </TableCell>
                    <TableCell className="text-right">
                        {row.quantity_grams} {row.ingredient_name ? "g" : "u"}
                    </TableCell>
                    <TableCell className="text-right">${row.cost.toFixed(2)}</TableCell>
                  </TableRow>
                ))}
               <TableRow className="font-bold bg-muted/50">
                   <TableCell>Total</TableCell>
                   <TableCell></TableCell>
                   <TableCell className="text-right">
                      ${selectedRecipe.reduce((a, b) => a + b.cost, 0).toFixed(2)}
                   </TableCell>
               </TableRow>
             </TableBody>
           </Table>
        </DialogContent>

      </Dialog>

      <Dialog open={wasteDialogOpen} onOpenChange={setWasteDialogOpen}>
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Registrar Merma de Producto</DialogTitle>
                <DialogDescription>
                    Registra la pérdida de <strong>{itemToWaste?.name}</strong>. Se descontarán los ingredientes del inventario automáticamente.
                </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
                <div className="grid grid-cols-4 items-center gap-4">
                    <Label className="text-right">Cantidad</Label>
                    <Input 
                        type="number" 
                        value={wasteQuantity} 
                        onChange={(e) => setWasteQuantity(e.target.value)} 
                        className="col-span-3"
                        placeholder="Ej: 1"
                    />
                </div>
                 <div className="grid grid-cols-4 items-center gap-4">
                    <Label className="text-right">Razón</Label>
                    <Input 
                        value={wasteReason} 
                        onChange={(e) => setWasteReason(e.target.value)} 
                        className="col-span-3"
                        placeholder="Ej: Plato devuelto, Caída..."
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
