"use client"

import { useForm, useFieldArray } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { useEffect, useState } from "react"
import { toast } from "sonner"
import { Plus, Trash2 } from "lucide-react"

import { Button } from "@/shared/components/ui/button"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/components/ui/form"
import { Label } from "@/shared/components/ui/label"
import { Input } from "@/shared/components/ui/input"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/shared/components/ui/sheet"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select"
import { ScrollArea } from "@/shared/components/ui/scroll-area"

import { Ingredient, ProductWithCost, RecipeItem } from "@/lib/types"
import { inventoryApi, productsApi } from "@/lib/api"
// ... imports
import { Calculator } from "lucide-react"
import { Badge } from "@/shared/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs"

const formSchema = z.object({
  name: z.string().min(2, "Nombre requerido"),
  price: z.coerce.number().min(0),
  tax_rate: z.coerce.number().min(0).max(100).default(0), // Percentage input (0-100)
  baseItems: z.array(z.object({
    type: z.enum(["ingredient", "product"]),
    id: z.coerce.number().min(1, "Selecciona item"),
    quantity: z.coerce.number().min(0.001),
  })), // Can be empty initially
  supplyItems: z.array(z.object({
    type: z.enum(["ingredient", "product"]),
    id: z.coerce.number().min(1, "Selecciona item"),
    quantity: z.coerce.number().min(0.001),
  })),
})

interface RecipeFormProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
  productToEdit?: ProductWithCost | null // New
  initialRecipe?: RecipeItem[] | null // New
}

export function RecipeForm({ open, onOpenChange, onSuccess, productToEdit, initialRecipe }: RecipeFormProps) {
  const [inventory, setInventory] = useState<Ingredient[]>([])
  const [products, setProducts] = useState<ProductWithCost[]>([])
  
  // Batch Calculator State
  const [batchTarget, setBatchTarget] = useState(1)
  const [showBatch, setShowBatch] = useState(false)

  const form = useForm<any>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      price: 0,
      tax_rate: 0,
      baseItems: [{ type: "ingredient", id: 0, quantity: 0 }],
      supplyItems: [],
    },
  })

  const { fields: baseFields, append: appendBase, remove: removeBase } = useFieldArray({
    control: form.control,
    name: "baseItems",
  })

  const { fields: supplyFields, append: appendSupply, remove: removeSupply } = useFieldArray({
    control: form.control,
    name: "supplyItems",
  })

  // Watchers for calculations
  const watchedBase = form.watch("baseItems")
  const watchedSupply = form.watch("supplyItems")
  const watchedPrice = form.watch("price")
  // Tax is usually excluded from margin calc (margin on net), but let's see. 
  // Margin = (Price - Cost) / Price. Price is usually Base price (excl tax).
  // We assume 'price' input is Base Price.

  useEffect(() => {
    if (open) {
      loadData()
      if (productToEdit) {
         // Populate form
         form.setValue("name", productToEdit.name)
         form.setValue("price", productToEdit.price)
         form.setValue("tax_rate", (productToEdit.tax_rate || 0) * 100)
         
         // We need to split recipe into base vs supplies?
         // Since we don't store "is_supply" in the recipe relation, we must infer it from the Ingredient category.
         // This requires inventory to be loaded. We might need to wait for loadData.
      } else {
         form.reset({
             name: "", productToEdit: null, price: 0, tax_rate: 0, 
             baseItems: [{ type: "ingredient", id: 0, quantity: 0 }], supplyItems: [] 
         })
      }
    }
  }, [open, productToEdit])
  
  // Effect to populate items once inventory is loaded if editing
  useEffect(() => {
      if (open && productToEdit && initialRecipe && inventory.length > 0) {
          const base: any[] = []
          const supplies: any[] = []

          initialRecipe.forEach(r => {
             if (r.child_product_id) {
                 base.push({ type: "product", id: r.child_product_id, quantity: r.quantity_grams })
             } else if (r.ingredient_id) {
                 const ing = inventory.find(i => i.id === r.ingredient_id)
                 if (ing && ing.category === 'Supply') {
                     supplies.push({ type: "ingredient", id: r.ingredient_id, quantity: r.quantity_grams })
                 } else {
                     base.push({ type: "ingredient", id: r.ingredient_id, quantity: r.quantity_grams })
                 }
             }
          })
          
          form.setValue("baseItems", base)
          form.setValue("supplyItems", supplies)
      }
  }, [inventory, productToEdit, initialRecipe, open])

  const loadData = async () => {
    try {
      const [invItems, prodItems] = await Promise.all([
         inventoryApi.getAll(),
         productsApi.getAllWithCosts()
      ])
      setInventory(invItems)
      setProducts(prodItems)
    } catch (e) {
      toast.error("Error cargando datos")
    }
  }

  // Cost Logic
  const calculateCost = (items: any[]) => {
      return items?.reduce((acc: number, curr: any) => {
        if (!curr || !curr.quantity) return acc;
        if (curr.type === "ingredient") {
            const item = inventory.find(i => i.id === Number(curr.id))
            if (!item) return acc
            return acc + (item.price_per_gram * curr.quantity)
        } else {
            const item = products.find(p => p.id === Number(curr.id))
            if (!item) return acc
            return acc + (item.total_cost * curr.quantity)
        }
      }, 0) || 0
  }

  const baseCost = calculateCost(watchedBase)
  const supplyCost = calculateCost(watchedSupply)
  const totalCost = baseCost + supplyCost
  const profit = (watchedPrice || 0) - totalCost
  const margin = (watchedPrice || 0) > 0 ? (profit / watchedPrice) * 100 : 0

  const setSmartPrice = (targetMarginPercent: number) => {
      if (totalCost <= 0) return
      // Price = Cost / (1 - Margin)
      const targetPrice = totalCost / (1 - (targetMarginPercent / 100))
      form.setValue("price", parseFloat(targetPrice.toFixed(2)))
  }

  async function onSubmit(values: any) {
    try {
      // Merge items
      const allItems = [...values.baseItems, ...values.supplyItems].filter((i: any) => i.id > 0)
      
      const payload = allItems.map((i: any) => {
          if (i.type === "ingredient") {
              return { ingredient_id: i.id, quantity: i.quantity }
          } else {
              return { child_product_id: i.id, quantity: i.quantity }
          }
      })

      const requestData = {
          name: values.name,
          price: values.price,
          tax_rate: (values.tax_rate || 0) / 100, // Convert % to 0-1
          ingredients: payload
      }

      if (productToEdit) {
           await productsApi.updateRecipe({
               id: productToEdit.id,
               ...requestData
           })
           toast.success("Producto actualizado")
      } else {
           await productsApi.createRecipe(requestData)
           toast.success("Receta creada exitosamente")
      }
      
      onSuccess()
      onOpenChange(false)
    } catch (error) {
      console.error(error)
      toast.error("Error al guardar")
    }
  }

  // Render Ingredients List Helper
  const renderList = (fieldsArr: any[], removeFn: any, itemType: "base" | "supply") => (
     <div className="space-y-2">
         {fieldsArr.map((field, index) => (
           <div key={field.id} className="flex gap-2 items-center bg-muted/30 p-2 rounded">
               {/* Type - Only allow Product selection in Base, or limit Supply to Ingredients? 
                   Actually simpler is to verify. 
                   For now, 'supply' section only allows 'ingredient' type (usually), but maybe a sub-product is a supply? Unlikely.
                   Let's assume both are allowed but we filter the dropdown options. */}
               
               <div className="w-[140px]">
                 <Select 
                    value={form.watch(itemType === 'base' ? `baseItems.${index}.type` : `supplyItems.${index}.type`)}
                    onValueChange={(v) => form.setValue(itemType === 'base' ? `baseItems.${index}.type` : `supplyItems.${index}.type`, v)}
                 >
                    <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
                    <SelectContent>
                        <SelectItem value="ingredient">Insumo</SelectItem>
                        <SelectItem value="product">Sub-Receta</SelectItem>
                    </SelectContent>
                 </Select>
               </div>

               <div className="flex-1">
                 {(() => {
                    const rowType = form.watch(itemType === 'base' ? `baseItems.${index}.type` : `supplyItems.${index}.type`)
                    return (
                        <Select 
                            value={form.watch(itemType === 'base' ? `baseItems.${index}.id` : `supplyItems.${index}.id`)?.toString()}
                            onValueChange={(v) => form.setValue(itemType === 'base' ? `baseItems.${index}.id` : `supplyItems.${index}.id`, Number(v))}
                        >
                            <SelectTrigger className="h-8"><SelectValue placeholder="Selecciona..." /></SelectTrigger>
                            <SelectContent>
                                {rowType === 'ingredient' ? (
                                    inventory
                                        .filter(i => {
                                            if (itemType === 'supply') return i.category === 'Supply'
                                            // Base shows Ingredients AND any unmarked (updates compatibility)
                                            return i.category !== 'Supply' 
                                        })
                                        .map(ing => (
                                        <SelectItem key={ing.id} value={ing.id.toString()}>
                                            {ing.name} ({ing.category === 'Supply' ? 'Suministro' : 'Ingr.'}) - ${ing.price_per_gram.toFixed(4)}/g
                                        </SelectItem>
                                    ))
                                ) : (
                                    products.map(p => (
                                        <SelectItem key={p.id} value={p.id.toString()}>
                                            {p.name} (Sub-Prod) - ${p.total_cost.toFixed(2)}/u
                                        </SelectItem>
                                    ))
                                )}
                            </SelectContent>
                        </Select>
                    )
                 })()}
               </div>

               <Input 
                  type="number" 
                  className="w-20 h-8"
                  placeholder="Cant" 
                  {...form.register(itemType === 'base' ? `baseItems.${index}.quantity` : `supplyItems.${index}.quantity`)} 
               />

               <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => removeFn(index)}>
                  <Trash2 className="h-4 w-4" />
               </Button>
           </div>
         ))}
     </div>
  )

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="overflow-y-auto sm:max-w-3xl w-full">
        <SheetHeader>
          <SheetTitle>{productToEdit ? `Editar ${productToEdit.name}` : "Nueva Receta"}</SheetTitle>
          <SheetDescription>Configura ingredientes, suministros y precios.</SheetDescription>
        </SheetHeader>
        
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 py-4">
            
            {/* Main Info */}
            <div className="grid grid-cols-12 gap-4 items-end">
                <div className="col-span-8">
                    <FormField control={form.control} name="name" render={({field}) => (
                        <FormItem><FormLabel>Nombre</FormLabel><FormControl><Input {...field}/></FormControl><FormMessage/></FormItem>
                    )}/>
                </div>
                <div className="col-span-4">
                     <FormField control={form.control} name="tax_rate" render={({field}) => (
                        <FormItem><FormLabel>% IVA / Impuesto</FormLabel><FormControl><Input type="number" {...field}/></FormControl></FormItem>
                    )}/>
                </div>
            </div>

            {/* Smart Pricing */}
            <div className="p-4 border rounded-lg bg-secondary/10 space-y-4">
                <div className="flex justify-between items-center">
                    <h4 className="text-sm font-semibold">Precio y Rentabilidad</h4>
                    <div className="flex gap-2">
                        <Badge variant="outline" className="cursor-pointer hover:bg-primary/20" onClick={() => setSmartPrice(30)}>30%</Badge>
                        <Badge variant="outline" className="cursor-pointer hover:bg-primary/20" onClick={() => setSmartPrice(45)}>45%</Badge>
                        <Badge variant="outline" className="cursor-pointer hover:bg-primary/20" onClick={() => setSmartPrice(50)}>50%</Badge>
                    </div>
                </div>
                <div className="flex gap-4 items-end">
                     <FormField control={form.control} name="price" render={({field}) => (
                        <FormItem className="flex-1">
                            <FormLabel>Precio Base (Sin IVA)</FormLabel>
                            <FormControl><Input type="number" step="0.01" className="text-lg font-bold text-green-700" {...field}/></FormControl>
                        </FormItem>
                    )}/>
                    
                    <div className="flex-1 text-right text-xs space-y-1">
                        <div className="flex justify-between"><span>Costo Base:</span> <span>${baseCost.toFixed(2)}</span></div>
                        <div className="flex justify-between"><span>Suministros:</span> <span>${supplyCost.toFixed(2)}</span></div>
                        <div className="flex justify-between font-bold border-t pt-1"><span>Total Costo:</span> <span>${totalCost.toFixed(2)}</span></div>
                    </div>
                    <div className="flex-1 text-right text-xs space-y-1">
                         <div className="flex justify-between text-muted-foreground"><span>Precio + IVA:</span> <span>${((watchedPrice || 0) * (1 + (form.watch("tax_rate")||0)/100)).toFixed(2)}</span></div>
                         <div className={`flex justify-between font-bold ${margin < 30 ? "text-red-500" : "text-green-600"}`}>
                             <span>Margen:</span> <span>{margin.toFixed(1)}%</span>
                         </div>
                    </div>
                </div>
            </div>

            <Tabs defaultValue="base" className="w-full">
                <TabsList className="grid w-full grid-cols-3">
                    <TabsTrigger value="base">Ingredientes Base</TabsTrigger>
                    <TabsTrigger value="supplies">Suministros</TabsTrigger>
                    <TabsTrigger value="batch" className="data-[state=active]:bg-blue-100 data-[state=active]:text-blue-800">
                        <Calculator className="w-3 h-3 mr-2"/> Calculadora
                    </TabsTrigger>
                </TabsList>

                <TabsContent value="base" className="space-y-2 border rounded-md p-4 mt-2">
                     <div className="flex justify-between items-center mb-2">
                        <h5 className="text-sm font-medium">Receta Neta</h5>
                        <Button type="button" size="sm" variant="secondary" onClick={() => appendBase({ type: "ingredient", id: 0, quantity: 0 })}>
                            <Plus className="w-4 h-4 mr-1"/> Agregar
                        </Button>
                     </div>
                     <ScrollArea className="h-[200px] pr-4">
                        {renderList(baseFields, removeBase, "base")}
                     </ScrollArea>
                </TabsContent>

                <TabsContent value="supplies" className="space-y-2 border rounded-md p-4 mt-2">
                     <div className="flex justify-between items-center mb-2">
                        <h5 className="text-sm font-medium">Empaques y Consumibles</h5>
                        <Button type="button" size="sm" variant="secondary" onClick={() => appendSupply({ type: "ingredient", id: 0, quantity: 0 })}>
                            <Plus className="w-4 h-4 mr-1"/> Agregar
                        </Button>
                     </div>
                     <ScrollArea className="h-[200px] pr-4">
                        {renderList(supplyFields, removeSupply, "supply")}
                     </ScrollArea>
                     <p className="text-xs text-muted-foreground mt-2">
                         Estos items se descuentan del inventario al vender, se suman al costo, pero se separan visualmente.
                     </p>
                </TabsContent>

                <TabsContent value="batch" className="space-y-4 border rounded-md p-4 mt-2 bg-blue-50/30">
                     <div className="flex items-center gap-4">
                         <Label>¿Cuántas unidades vas a producir?</Label>
                         <Input 
                            type="number" 
                            className="w-32 bg-white" 
                            value={batchTarget} 
                            onChange={(e) => setBatchTarget(Number(e.target.value))} 
                         />
                     </div>
                     <div className="space-y-2">
                         <h5 className="font-semibold text-sm">Requerimientos Totales:</h5>
                         <ScrollArea className="h-[150px] bg-white rounded border p-2">
                             {[...watchedBase, ...watchedSupply].filter((x:any) => x.id > 0 && x.quantity > 0).map((item:any, idx) => {
                                 const name = item.type === 'ingredient' 
                                    ? inventory.find(i => i.id === item.id)?.name 
                                    : products.find(p => p.id === item.id)?.name;
                                 return (
                                     <div key={idx} className="flex justify-between py-1 border-b last:border-0 text-sm">
                                         <span>{name || "Item desconocido"}</span>
                                         <span className="font-mono font-bold">
                                             {(item.quantity * batchTarget).toFixed(2)} {item.type === 'ingredient' ? 'g' : 'u'}
                                         </span>
                                     </div>
                                 )
                             })}
                         </ScrollArea>
                     </div>
                </TabsContent>
            </Tabs>

            <Button type="submit" className="w-full h-12 text-lg">
               {productToEdit ? 'Guardar Cambios' : 'Crear Producto'}
            </Button>
          </form>
        </Form>
      </SheetContent>
    </Sheet>
  )
}
