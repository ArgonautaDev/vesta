"use client"

import { ColumnDef } from "@tanstack/react-table"
import { Order } from "@/features/orders/types"
import { Badge } from "@/shared/components/ui/badge"
import { format } from "date-fns"
import { MoreHorizontal, Pencil, Trash2, CheckCircle, Clock, Ban } from "lucide-react"
import { Button } from "@/shared/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from "@/shared/components/ui/dropdown-menu"

export const columns: ColumnDef<Order>[] = [
  {
    accessorKey: "id",
    header: "Orden #",
    cell: ({ row }) => <span className="font-mono">{row.original.id}</span>
  },
  {
    accessorKey: "client_name",
    header: "Cliente",
    cell: ({ row }) => row.original.client_name || <span className="text-muted-foreground italic">Mostrador</span>
  },
  {
    accessorKey: "created_at",
    header: "Fecha",
    cell: ({ row }) => {
       const date = new Date(row.getValue("created_at"))
       return <span className="text-sm">{format(date, 'dd/MM/yyyy HH:mm')}</span>
    }
  },
  {
    accessorKey: "total_amount_usd",
    header: "Total USD",
    cell: ({ row }) => <span className="font-bold text-green-700">${row.original.total_amount_usd.toFixed(2)}</span>
  },
  {
    accessorKey: "total_amount_bs",
    header: "Total BS",
    cell: ({ row }) => <span className="font-medium text-blue-700">Bs {row.original.total_amount_bs.toFixed(2)}</span>
  },
  {
    accessorKey: "exchange_rate",
    header: "Tasa",
    cell: ({ row }) => <span className="text-xs text-muted-foreground">{row.original.exchange_rate.toFixed(2)}</span>
  },
  {
    accessorKey: "status",
    header: "Estado",
    cell: ({ row }) => {
      const status = row.getValue("status") as string
      let label = status
      let variant: "default" | "secondary" | "destructive" | "outline" = "default"

      switch (status) {
          case "Pending": label = "Pendiente"; variant = "outline"; break;
          case "PaymentPending": label = "Verificando Pago"; variant = "secondary"; break;
          case "PaymentVerified": label = "Pago Verificado"; variant = "default"; break; 
          case "In Process": label = "En Cocina"; variant = "default"; break;
          case "Completed": label = "Lista"; variant = "default"; break; 
          case "Delivered": label = "Entregada"; variant = "default"; break; // Success color usually
          case "Paid": label = "Pagada"; variant = "default"; break;
          case "Cancelled": label = "Cancelada"; variant = "destructive"; break;
      }
      
      // Custom styling for Delivered/Paid? usually we just use the Variant badge props
      // Since badge variants are limited, we use "default" mostly.
      const className = status === "Delivered" ? "bg-green-600 hover:bg-green-700" 
                      : status === "PaymentVerified" ? "bg-blue-600 hover:bg-blue-700"
                      : "";

      return (
        <Badge variant={variant} className={className}>
          {label}
        </Badge>
      )
    },
  },
  {
    accessorKey: "delivery_window",
    header: "Entrega",
    cell: ({ row }) => {
        const val = row.getValue("delivery_window") as string | null
        if (!val) return <span className="text-muted-foreground">-</span>
        return (
            <Badge variant="outline" className={val === "Mañana" ? "bg-amber-50 text-amber-700 border-amber-200" : "bg-indigo-50 text-indigo-700 border-indigo-200"}>
                {val === "Mañana" ? "🌅 Mañana" : "🌇 Tarde"}
            </Badge>
        )
    }
  },
  {
    id: "actions",
    cell: ({ row, table }) => {
      const order = row.original
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const meta = table.options.meta as any

      return (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="h-8 w-8 p-0">
              <span className="sr-only">Open menu</span>
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>Acciones</DropdownMenuLabel>
            <DropdownMenuItem
              onClick={() => meta?.onEdit?.(order)}
            >
              <Pencil className="mr-2 h-4 w-4" />
              Editar Orden
            </DropdownMenuItem>
            
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>
                <CheckCircle className="mr-2 h-4 w-4" />
                Cambiar Estado
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                <DropdownMenuRadioGroup value={order.status} onValueChange={(val) => meta?.onStatusChange?.(order.id, val)}>
                  <DropdownMenuRadioItem value="Pending">Pendiente</DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="PaymentPending">Verificando Pago</DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="PaymentVerified">Pago Verificado</DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="In Process">En Cocina</DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="Completed">Lista</DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="Delivered">Entregada</DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="Paid">Pagada</DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="Cancelled">Cancelada</DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
              </DropdownMenuSubContent>
            </DropdownMenuSub>

            <DropdownMenuSeparator />
            <DropdownMenuItem
                className="text-red-600 focus:text-red-600"
                onClick={() => meta?.onDelete?.(order.id)}
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Eliminar Orden
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )
    },
  },
]
