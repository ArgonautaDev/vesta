"use client"

import { ColumnDef } from "@tanstack/react-table"
import { Ingredient } from "@/lib/types"
import { MoreHorizontal, Pencil, Trash2, Power } from "lucide-react"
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
  onEdit: (data: Ingredient) => void
  onDelete: (data: Ingredient) => void
  onToggleActive: (data: Ingredient) => void
  onWaste: (data: Ingredient) => void
}

export const columns: ColumnDef<Ingredient>[] = [
  {
    accessorKey: "name",
    header: "Ingrediente",
    enableSorting: true,
  },
  {
    accessorKey: "provider",
    header: "Proveedor",
    cell: ({ row }) => row.getValue("provider") || <span className="text-muted-foreground italic">N/A</span>
  },
  {
    accessorKey: "quantity",
    header: "Stock (g)",
    cell: ({ row }) => {
      const val = row.getValue("quantity") as number
      return <div className="font-medium">{val.toLocaleString("es-VE")} g</div>
    }
  },
  {
    accessorKey: "price_per_presentation",
    header: "Precio Presentación",
    cell: ({ row }) => {
      const val = row.getValue("price_per_presentation") as number
      const grams = row.original.presentation_grams
      return (
        <div className="flex flex-col">
          <span>${val.toFixed(2)}</span>
          <span className="text-xs text-muted-foreground">x {grams}g</span>
        </div>
      )
    }
  },
  {
    accessorKey: "price_per_gram",
    header: "Costo / g",
    cell: ({ row }) => {
      const val = row.getValue("price_per_gram") as number
      return <div className="font-mono text-xs">${val.toFixed(4)}</div>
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
            <DropdownMenuItem onClick={() => meta.onEdit(item)}>
              <Pencil className="mr-2 h-4 w-4" />
              Editar
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => meta.onToggleActive(item)}>
              <Power className="mr-2 h-4 w-4" />
              {item.is_active ? "Desactivar" : "Activar"}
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
