"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/shared/lib/utils"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/shared/components/ui/tooltip"
import { 
  LayoutDashboard, 
  Package, 
  Users, 
  ShoppingBag, 
  ClipboardList, 
  Settings,
  DollarSign,
  LogOut
} from "lucide-react"

const navigation = [
  { name: "Dashboard", href: "/", icon: LayoutDashboard },
  { name: "Inventario", href: "/inventory", icon: Package },
  { name: "Productos y Recetas", href: "/costing", icon: ShoppingBag },
  { name: "Clientes", href: "/clients", icon: Users },
  { name: "Pedidos", href: "/orders", icon: ClipboardList },
  { name: "Cierre de Caja", href: "/cierre", icon: DollarSign },
  { name: "Configuración", href: "/settings", icon: Settings },
]

interface AppSidebarProps {
  className?: string;
}

export function AppSidebar({ className }: AppSidebarProps) {
  const pathname = usePathname()

  return (
    <aside className={cn("hidden lg:flex flex-col w-16 bg-[#09090b] border-r border-white/5 shrink-0 z-30 transition-all duration-300 fixed inset-y-0 left-0", className)}>
      <div className="h-16 flex items-center justify-center border-b border-white/5">
        <div className="h-8 w-8 bg-[#10b981] rounded-lg flex items-center justify-center">
          <span className="text-white font-black text-sm italic">V</span>
        </div>
      </div>

      <TooltipProvider delayDuration={0}>
        <div className="flex-1 flex flex-col items-center py-6 space-y-4">
          {navigation.map((item) => (
            <Tooltip key={item.name}>
              <TooltipTrigger asChild>
                <Link
                  href={item.href}
                  className={cn(
                    "group h-10 w-10 flex items-center justify-center rounded-xl transition-all",
                    pathname === item.href
                      ? "bg-[#10b981]/10 text-[#10b981]"
                      : "text-zinc-600 hover:text-white hover:bg-white/5",
                  )}
                >
                  <item.icon className="h-5 w-5" />
                </Link>
              </TooltipTrigger>
              <TooltipContent
                side="right"
                className="bg-[#10b981] text-white border-none font-black text-[10px] uppercase tracking-widest"
              >
                {item.name}
              </TooltipContent>
            </Tooltip>
          ))}
        </div>
      </TooltipProvider>

      <div className="p-4 border-t border-white/5">
        <TooltipProvider delayDuration={0}>
          <Tooltip>
            <TooltipTrigger asChild>
              <button className="h-10 w-10 flex items-center justify-center text-zinc-600 hover:text-red-400/80 transition-all">
                <LogOut className="h-5 w-5" />
              </button>
            </TooltipTrigger>
            <TooltipContent
              side="right"
              className="bg-red-500 text-white border-none font-black text-[10px] uppercase tracking-widest"
            >
              Salir
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
    </aside>
  )
}
