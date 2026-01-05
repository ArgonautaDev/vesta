"use client"

import { useEffect } from "react"
import { listen } from "@tauri-apps/api/event"
import { toast } from "sonner"

export function GlobalEventsListener() {
  useEffect(() => {
    // 1. Order Update / New Order
    const unlistenOrder = listen("order_update", () => {
      toast.info("Actualización de Pedidos", {
        description: "Se han detectado cambios en los pedidos.",
        action: {
          label: "Ver",
          onClick: () => window.location.href = "/orders" 
        }
      })
    })

    // 2. Human Needed (Handoff)
    const unlistenHuman = listen("human_needed", (event) => {
      // event.payload could contain phone number
      toast.error("Atención Requerida", {
        description: "Un cliente requiere asistencia humana urgente.",
        duration: 8000,
        action: {
            label: "Ir al Chat",
             onClick: () => window.location.href = "/orders" // Or specific chat view if we had one
        }
      })
    })
    
    // 3. New Message (Chat)
    // We would need to emit this event from bot.rs
    /* 
    const unlistenMsg = listen("new_message", (event) => {
        toast("Nuevo Mensaje", { description: "..." })
    })
    */

    return () => {
      unlistenOrder.then(f => f())
      unlistenHuman.then(f => f())
    }
  }, [])

  return null
}
