"use client"

import * as React from "react"
import {
  Calculator,
  Calendar,
  CreditCard,
  Settings,
  Smile,
  User,
  Search,
  PlusCircle,
  ShoppingBag,
  Package,
  DollarSign
} from "lucide-react"

import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/shared/components/ui/command"
import { useRouter } from "next/navigation"

export function CommandMenu() {
  const [open, setOpen] = React.useState(false)
  const router = useRouter()

  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setOpen((open) => !open)
      }
      if (e.key === "F2") {
          e.preventDefault()
          router.push("/orders")
      }
    }

    document.addEventListener("keydown", down)
    return () => document.removeEventListener("keydown", down)
  }, [router])

  const runCommand = React.useCallback((command: () => unknown) => {
    setOpen(false)
    command()
  }, [])

  return (
    <>
      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput placeholder="Escribe un comando o busca..." />
        <CommandList>
          <CommandEmpty>No se encontraron resultados.</CommandEmpty>
          <CommandGroup heading="Acciones Rápidas">
            <CommandItem onSelect={() => runCommand(() => router.push("/orders"))}>
              <PlusCircle className="mr-2 h-4 w-4" />
              <span>Nueva Orden / POS</span>
              <CommandShortcut>F2</CommandShortcut>
            </CommandItem>
            <CommandItem onSelect={() => runCommand(() => router.push("/inventory"))}>
              <Package className="mr-2 h-4 w-4" />
              <span>Ver Inventario</span>
            </CommandItem>
            <CommandItem onSelect={() => runCommand(() => router.push("/costing"))}>
              <Calculator className="mr-2 h-4 w-4" />
              <span>Calcular Costos</span>
            </CommandItem>
             <CommandItem onSelect={() => runCommand(() => router.push("/clients"))}>
              <User className="mr-2 h-4 w-4" />
              <span>Gestionar Clientes</span>
            </CommandItem>
            <CommandItem onSelect={() => runCommand(() => router.push("/cierre"))}>
              <DollarSign className="mr-2 h-4 w-4" />
              <span>Cierre de Caja</span>
            </CommandItem>
          </CommandGroup>
          <CommandSeparator />
          <CommandGroup heading="Navegación">
            <CommandItem onSelect={() => runCommand(() => router.push("/"))}>
              <ShoppingBag className="mr-2 h-4 w-4" />
              <span>Dashboard</span>
            </CommandItem>
            <CommandItem onSelect={() => runCommand(() => router.push("/settings"))}>
              <Settings className="mr-2 h-4 w-4" />
              <span>Configuración</span>
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </>
  )
}
