"use client"

import { ColumnDef } from "@tanstack/react-table"
import { ProductWithCost } from "@/lib/types"
import { MoreHorizontal, Eye, Trash2 } from "lucide-react"
import { Button } from "@/shared/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu"
import { Badge } from "@/shared/components/ui/badge"

interface TableMeta {
  onViewRecipe: (data: ProductWithCost) => void
  onEdit: (data: ProductWithCost) => void // New
  onDelete: (data: ProductWithCost) => void
  onToggleActive: (data: ProductWithCost) => void
  onWaste: (data: ProductWithCost) => void
}

export const columns: ColumnDef<ProductWithCost>[] = [
  {
    accessorKey: "name",
    header: "Producto",
  },
  {
    accessorKey: "price",
    header: "Precio Venta",
    cell: ({ row }) => {
      const val = row.getValue("price") as number
      return <div className="font-medium text-green-600">${val.toFixed(2)}</div>
    }
  },
  {
    accessorKey: "total_cost",
    header: "Costo Receta",
    cell: ({ row }) => {
      const val = row.getValue("total_cost") as number
      return <div className="font-medium text-red-500">${val.toFixed(2)}</div>
    }
  },
  {
    id: "profit",
    header: "Ganancia / Margen",
    cell: ({ row }) => {
      const price = row.original.price
      const cost = row.original.total_cost
      const profit = price - cost
      const margin = price > 0 ? (profit / price) * 100 : 0
      
      return (
        <div className="flex flex-col">
          <span className={`font-bold ${profit >= 0 ? 'text-green-700' : 'text-red-700'}`}>
            ${profit.toFixed(2)}
          </span>
          <span className="text-xs text-muted-foreground">{margin.toFixed(1)}%</span>
        </div>
      )
    }
  },
  {
    accessorKey: "is_active",
    header: "Estado",
    cell: ({ row }) => {
      const active = row.getValue("is_active")
      return (
        <Badge variant={active ? "default" : "secondary"}>
          {active ? "Activo" : "Inactivo"}
        </Badge>
      )
    },
  },
  {
    id: "actions",
    cell: ({ row, table }) => {
      const item = row.original
      const meta = table.options.meta as TableMeta

      return (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="h-8 w-8 p-0">
              <span className="sr-only">Abrir menú</span>
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>Acciones</DropdownMenuLabel>
            <DropdownMenuItem onClick={() => meta.onViewRecipe(item)}>
              <Eye className="mr-2 h-4 w-4" />
              Ver Detalles
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => meta.onEdit(item)}>
              <Eye className="mr-2 h-4 w-4" /> 
              Editar
            </DropdownMenuItem>
             <DropdownMenuItem onClick={() => meta.onWaste(item)}>
              <Trash2 className="mr-2 h-4 w-4 text-orange-500" />
              Registrar Merma
            </DropdownMenuItem>
            
            <DropdownMenuSeparator />
            <DropdownMenuItem 
              onClick={() => meta.onDelete(item)} 
              className="text-destructive focus:text-destructive"
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Eliminar
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )
    },
  },
]
