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
  LogOut,
  MessageSquare
} from "lucide-react"

const navigation = [
  { name: "Dashboard", href: "/", icon: LayoutDashboard },
  { name: "Inventario", href: "/inventory", icon: Package },
  { name: "Productos y Recetas", href: "/costing", icon: ShoppingBag },
  { name: "Clientes", href: "/clients", icon: Users },
  { name: "Pedidos", href: "/orders", icon: ClipboardList },
  { name: "Mensajes", href: "/messages", icon: MessageSquare },
  { name: "Cierre de Caja", href: "/cierre", icon: DollarSign },
  { name: "Configuración", href: "/settings", icon: Settings },
]

interface AppSidebarProps {
  className?: string;
}

export function AppSidebar({ className }: AppSidebarProps) {
  const pathname = usePathname()

  return (
    <aside className={cn("hidden lg:flex flex-col w-20 bg-background border-r border-white/5 shrink-0 z-30 transition-all duration-300", className)}>
      <div className="h-20 flex items-center justify-center border-b border-white/5">
        <div className="h-10 w-10 bg-primary/20 rounded-xl flex items-center justify-center border border-primary/20">
          <span className="text-primary font-black text-lg italic">V</span>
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
                    "group h-12 w-12 flex items-center justify-center rounded-xl transition-all",
                    pathname === item.href
                      ? "bg-primary/20 text-primary shadow-[0_0_15px_rgba(237,117,8,0.3)]"
                      : "text-zinc-500 hover:text-foreground hover:bg-white/5",
                  )}
                >
                  <item.icon className="h-6 w-6" />
                </Link>
              </TooltipTrigger>
              <TooltipContent
                side="right"
                className="bg-primary text-primary-foreground border-none font-bold text-xs uppercase tracking-widest"
              >
                {item.name}
              </TooltipContent>
            </Tooltip>
          ))}
        </div>
      </TooltipProvider>

      <div className="p-4 border-t border-white/5 flex justify-center">
        <TooltipProvider delayDuration={0}>
          <Tooltip>
            <TooltipTrigger asChild>
              <button className="h-12 w-12 flex items-center justify-center text-zinc-500 hover:text-red-400 hover:bg-red-500/10 rounded-xl transition-all">
                <LogOut className="h-6 w-6" />
              </button>
            </TooltipTrigger>
            <TooltipContent
              side="right"
              className="bg-destructive text-destructive-foreground border-none font-bold text-xs uppercase tracking-widest"
            >
              Salir
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
    </aside>
  )
}
