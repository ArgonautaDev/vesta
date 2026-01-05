"use client"

import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { useEffect } from "react"
import { toast } from "sonner"

import { Button } from "@/shared/components/ui/button"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  FormDescription, // Added
} from "@/shared/components/ui/form"
import { Input } from "@/shared/components/ui/input"
import { Ingredient, IngredientFormData } from "@/lib/types"
import { inventoryApi } from "@/lib/api" // Added inventoryApi
// ... imports
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/shared/components/ui/sheet"

const formSchema = z.object({
  name: z.string().min(2, "El nombre es requerido"),
  category: z.enum(["Ingredient", "Supply"]).default("Ingredient"),
  quantity: z.coerce.number().min(0, "Debe ser positivo"),
  price_per_presentation: z.coerce.number().min(0, "Debe ser positivo"),
  presentation_grams: z.coerce.number().min(1, "Debe ser al menos 1g"),
  provider: z.string().optional(),
  min_stock: z.coerce.number().min(0).optional(),
  perishable_cap: z.coerce.number().min(0).optional().nullable(),
})

interface IngredientFormProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  itemToEdit?: Ingredient | null
  onSuccess: () => void
}

export function IngredientForm({ open, onOpenChange, itemToEdit, onSuccess }: IngredientFormProps) {
  const form = useForm<any>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      category: "Ingredient",
      quantity: 0,
      price_per_presentation: 0,
      presentation_grams: 1000,
      provider: "",
      min_stock: 0,
      perishable_cap: null,
    },
  })

  useEffect(() => {
    if (itemToEdit) {
      form.reset({
        name: itemToEdit.name,
        category: itemToEdit.category || "Ingredient",
        quantity: itemToEdit.quantity,
        price_per_presentation: itemToEdit.price_per_presentation,
        presentation_grams: itemToEdit.presentation_grams,
        provider: itemToEdit.provider || "",
        min_stock: itemToEdit.min_stock || 0,
        perishable_cap: itemToEdit.perishable_cap || null,
      })
    } else {
      form.reset({
        name: "",
        category: "Ingredient",
        quantity: 0,
        price_per_presentation: 0,
        presentation_grams: 1000,
        provider: "",
        min_stock: 0,
        perishable_cap: null,
      })
    }
  }, [itemToEdit, form])

  async function onSubmit(values: z.infer<typeof formSchema>) {
    try {
      if (itemToEdit) {
        await inventoryApi.update(itemToEdit.id, values)
        toast.success("Ingrediente actualizado")
      } else {
        await inventoryApi.create(values)
        toast.success("Ingrediente creado")
      }
      onSuccess()
      onOpenChange(false)
    } catch (error) {
      console.error(error)
      toast.error("Error al guardar ingrediente")
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="overflow-y-auto w-full sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{itemToEdit ? "Editar Item" : "Nuevo Item"}</SheetTitle>
          <SheetDescription>
            Registra materia prima o suministros.
          </SheetDescription>
        </SheetHeader>
        <div className="py-4">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nombre</FormLabel>
                    <FormControl>
                      <Input placeholder="Ej: Harina / Bolsa" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="category"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Categoría</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Selecciona categoría" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="Ingredient">Ingrediente (Comestible)</SelectItem>
                        <SelectItem value="Supply">Suministro (Empaque/Otro)</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="quantity"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Stock Actual</FormLabel>
                      <FormControl>
                        <Input type="number" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                 <FormField
                  control={form.control}
                  name="provider"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Proveedor</FormLabel>
                      <FormControl>
                        <Input placeholder="Ej: Macro" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="min_stock"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Stock Mínimo</FormLabel>
                      <FormControl>
                        <Input type="number" placeholder="Alerta" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                 <FormField
                  control={form.control}
                  name="perishable_cap"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-destructive">Límite Estricto (Cap)</FormLabel>
                      <FormControl>
                        <Input 
                            type="number" 
                            placeholder="Infinito" 
                            {...field} 
                            value={field.value ?? ""} 
                            onChange={(e) => {
                                const val = e.target.value === "" ? null : Number(e.target.value);
                                field.onChange(val);
                            }}
                        />
                      </FormControl>
                      <FormDescription className="text-xs">Bloquea venta si stock &lt; 0</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="space-y-4 border rounded-lg p-3 bg-muted/20">
                <h4 className="text-sm font-medium">Costos y Presentación</h4>
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="price_per_presentation"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Precio Compra ($)</FormLabel>
                        <FormControl>
                          <Input type="number" step="0.01" {...field} />
                        </FormControl>
                        <FormDescription className="text-xs">Costo del paquete</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="presentation_grams"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Contenido</FormLabel>
                        <FormControl>
                          <Input type="number" {...field} />
                        </FormControl>
                        <FormDescription className="text-xs">Unidades/Gramos por pqte</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>

              <div className="flex justify-end pt-4">
                <Button type="submit">Guardar</Button>
              </div>
            </form>
          </Form>
        </div>
      </SheetContent>
    </Sheet>
  )
}
