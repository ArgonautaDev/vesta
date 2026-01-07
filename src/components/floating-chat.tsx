"use client"

import { useState, useEffect } from "react"
import { MessageSquare, X } from "lucide-react"
import { Button } from "@/shared/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card"
import { Input } from "@/shared/components/ui/input"
import { ScrollArea } from "@/shared/components/ui/scroll-area"
import { wahaClient } from "@/features/whatsapp/api/wahaClient"
import { usePathname } from "next/navigation"
import { toast } from "sonner"

export function FloatingChat() {
  const pathname = usePathname()
  const [isOpen, setIsOpen] = useState(false)
  const [messages, setMessages] = useState<any[]>([])
  const [inputText, setInputText] = useState("")
  // Simple chat state - maybe last active chat or general inbox functionality?
  // For simplicity: List recent chats or just open /messages
  // User asked for "floating component... appear in all modules except /messages"
  
  // Actually, maybe it's better if this floating button just redirects to /messages or opens a mini-view?
  // Let's implement a mini-view of recent chats.

  if (pathname === "/messages") return null

  const handleOpen = () => {
     // Maybe just redirect? Or toggle mini view.
     // Let's toggle mini view.
     setIsOpen(!isOpen)
  }

  return (
    <div className="fixed bottom-6 right-6 z-50">
      {isOpen ? (
        <Card className="w-80 h-96 shadow-2xl border-white/10 flex flex-col">
          <CardHeader className="p-4 border-b border-white/5 flex flex-row items-center justify-between space-y-0">
            <CardTitle className="text-sm font-bold">Mensajes</CardTitle>
            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setIsOpen(false)}>
              <X className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent className="flex-1 p-0 flex flex-col justify-center items-center text-center p-4">
              <MessageSquare className="h-12 w-12 text-primary mb-4 opacity-50" />
              <p className="text-sm text-muted-foreground mb-4">
                  Accede a la vista completa para gestionar tus conversaciones.
              </p>
              <Button onClick={() => window.location.href = '/messages'} className="w-full bg-primary text-primary-foreground">
                  Ir a Mensajes
              </Button>
          </CardContent>
        </Card>
      ) : (
        <Button
          onClick={handleOpen}
          size="icon"
          className="h-14 w-14 rounded-full shadow-[0_0_20px_rgba(237,117,8,0.4)] bg-primary hover:bg-primary/90 text-primary-foreground border-2 border-white/10 transition-transform hover:scale-110 active:scale-95"
        >
          <MessageSquare className="h-6 w-6" />
        </Button>
      )}
    </div>
  )
}
