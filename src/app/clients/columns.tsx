"use client"

import { ColumnDef } from "@tanstack/react-table"
import { Client } from "@/lib/types"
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

// We use a custom interface for table meta to pass handlers
interface TableMeta {
  onEdit: (client: Client) => void
  onDelete: (client: Client) => void
  onToggleActive: (client: Client) => void
}

export const columns: ColumnDef<Client>[] = [
  {
    accessorKey: "id",
    header: "ID",
    cell: ({ row }) => <div className="w-[40px]">{row.getValue("id")}</div>,
  },
  {
    accessorKey: "name",
    header: "Nombre",
  },
  {
    accessorKey: "contact_info",
    header: "Contacto",
    cell: ({ row }) => {
      const raw = row.getValue("contact_info") as string | null
      if (!raw) return <span className="text-muted-foreground italic">Sin datos</span>
      
      // Format: 12345678@s.whatsapp.net or similar. We want the number.
      // If it looks like an ID, parse it.
      let display = raw;
      if (raw.includes('@')) {
        display = raw.split('@')[0]
      }
      
      return <div className="font-mono text-xs">{display}</div>
    }
  },
  {
    accessorKey: "tags",
    header: "Etiquetas",
    cell: ({ row }) => {
      const tags = row.getValue("tags") as string | null
      if (!tags) return null
      return (
        <div className="flex flex-wrap gap-1">
          {tags.split(',').map((tag, i) => (
            <Badge key={i} variant="outline" className="text-xs">
              {tag.trim()}
            </Badge>
          ))}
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
      const client = row.original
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
            <DropdownMenuItem onClick={() => meta.onEdit(client)}>
              <Pencil className="mr-2 h-4 w-4" />
              Editar
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => meta.onToggleActive(client)}>
              <Power className="mr-2 h-4 w-4" />
              {client.is_active ? "Desactivar" : "Activar"}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem 
              onClick={() => meta.onDelete(client)} 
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
