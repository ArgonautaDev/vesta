"use client"

import { useState } from "react"
import { MessageSquare, X, Send, Phone, Video, MoreVertical, Search, Circle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { cn } from "@/lib/utils"

const conversations = [
  {
    id: 1,
    name: "Carlos Ramírez",
    avatar: "/man.jpg",
    lastMessage: "¿Cuánto demora el pedido?",
    time: "18:45",
    unread: 2,
    online: true,
    orderId: "#105",
  },
  {
    id: 2,
    name: "Ana García",
    avatar: "/diverse-woman-portrait.png",
    lastMessage: "Gracias, todo perfecto",
    time: "18:32",
    unread: 0,
    online: false,
    orderId: "#103",
  },
  {
    id: 3,
    name: "Juan Pérez",
    avatar: "/diverse-group-friends.png",
    lastMessage: "¿Tienen menú vegano?",
    time: "18:20",
    unread: 1,
    online: true,
    orderId: "#104",
  },
]

const messages = [
  { id: 1, sender: "customer", text: "Hola, ¿cuánto tarda el envío del pedido #105?", time: "18:43" },
  { id: 2, sender: "staff", text: "Hola Carlos, tu pedido está en cocina.", time: "18:44" },
  { id: 3, sender: "staff", text: "Saldrá para entrega en aproximadamente 10 minutos.", time: "18:44" },
  { id: 4, sender: "customer", text: "Perfecto, gracias", time: "18:45" },
]

export function FloatingChat() {
  const [isOpen, setIsOpen] = useState(false)
  const [activeChat, setActiveChat] = useState(conversations[0])
  const [view, setView] = useState<"list" | "chat">("list")

  const totalUnread = conversations.reduce((acc, conv) => acc + conv.unread, 0)

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-4">
      {isOpen && (
        <Card className="w-[400px] h-[600px] shadow-2xl border-white/10 bg-[#0D0D0D]/95 backdrop-blur-2xl overflow-hidden animate-in slide-in-from-bottom-5">
          {view === "list" ? (
            <>
              {/* Chat List Header */}
              <CardHeader className="p-4 border-b border-white/5 bg-zinc-900/50 backdrop-blur-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-black text-white">Mensajes CRM</h3>
                    <p className="text-[10px] text-zinc-500 font-medium">{totalUnread} conversaciones activas</p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-zinc-400 hover:text-white"
                    onClick={() => setIsOpen(false)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
                {/* Search Bar */}
                <div className="relative mt-3">
                  <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-zinc-500" />
                  <Input
                    placeholder="Buscar conversación..."
                    className="h-9 pl-9 bg-white/5 border-white/10 text-xs placeholder:text-zinc-600 focus-visible:ring-[#10b981]/50"
                  />
                </div>
              </CardHeader>
              {/* Conversations List */}
              <CardContent className="p-0">
                <ScrollArea className="h-[505px]">
                  {conversations.map((conv) => (
                    <div
                      key={conv.id}
                      className="flex items-center gap-3 p-4 border-b border-white/5 hover:bg-white/5 cursor-pointer transition-all group"
                      onClick={() => {
                        setActiveChat(conv)
                        setView("chat")
                      }}
                    >
                      <div className="relative">
                        <Avatar className="h-12 w-12 border-2 border-white/10">
                          <AvatarImage src={conv.avatar || "/placeholder.svg"} />
                          <AvatarFallback className="bg-[#10b981]/20 text-[#10b981] font-black text-sm">
                            {conv.name[0]}
                          </AvatarFallback>
                        </Avatar>
                        {conv.online && (
                          <Circle className="absolute bottom-0 right-0 h-3.5 w-3.5 fill-green-500 text-green-500 border-2 border-[#0D0D0D]" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-1">
                          <h4 className="text-sm font-black text-white truncate">{conv.name}</h4>
                          <span className="text-[10px] text-zinc-500 font-medium">{conv.time}</span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[11px] text-zinc-500 truncate flex-1">{conv.lastMessage}</p>
                          {conv.unread > 0 && (
                            <Badge className="h-5 min-w-[20px] px-1.5 bg-[#10b981] text-black border-none text-[10px] font-black">
                              {conv.unread}
                            </Badge>
                          )}
                        </div>
                        <Badge
                          variant="outline"
                          className="mt-1.5 text-[9px] h-4 px-1.5 border-zinc-700 bg-zinc-800/50 text-zinc-400"
                        >
                          Pedido {conv.orderId}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </ScrollArea>
              </CardContent>
            </>
          ) : (
            <>
              {/* Chat Header */}
              <CardHeader className="p-4 border-b border-white/5 bg-zinc-900/50 backdrop-blur-sm">
                <div className="flex items-center gap-3">
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-zinc-400" onClick={() => setView("list")}>
                    <X className="h-4 w-4" />
                  </Button>
                  <div className="relative">
                    <Avatar className="h-10 w-10 border-2 border-white/10">
                      <AvatarImage src={activeChat.avatar || "/placeholder.svg"} />
                      <AvatarFallback className="bg-[#10b981]/20 text-[#10b981] font-black">
                        {activeChat.name[0]}
                      </AvatarFallback>
                    </Avatar>
                    {activeChat.online && (
                      <Circle className="absolute bottom-0 right-0 h-3 w-3 fill-green-500 text-green-500 border-2 border-zinc-900" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="text-sm font-black text-white truncate">{activeChat.name}</h4>
                    <p className="text-[10px] text-zinc-500">
                      {activeChat.online ? "En línea" : `Últ. vez ${activeChat.time}`}
                    </p>
                  </div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-zinc-400 hover:text-white">
                      <Phone className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-zinc-400 hover:text-white">
                      <Video className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-zinc-400 hover:text-white">
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              {/* Messages */}
              <CardContent className="p-0 flex flex-col h-[calc(600px-145px)]">
                <ScrollArea className="flex-1 p-4">
                  <div className="space-y-4">
                    {messages.map((msg) => (
                      <div key={msg.id} className={cn("flex gap-2", msg.sender === "staff" && "justify-end")}>
                        {msg.sender === "customer" && (
                          <Avatar className="h-7 w-7 shrink-0">
                            <AvatarImage src={activeChat.avatar || "/placeholder.svg"} />
                            <AvatarFallback className="text-[10px]">{activeChat.name[0]}</AvatarFallback>
                          </Avatar>
                        )}
                        <div
                          className={cn(
                            "max-w-[75%] rounded-2xl p-3",
                            msg.sender === "customer"
                              ? "bg-zinc-900 border border-white/10 rounded-tl-none"
                              : "bg-[#10b981] text-black rounded-tr-none",
                          )}
                        >
                          <p className="text-[11px] leading-relaxed font-medium">{msg.text}</p>
                          <span
                            className={cn(
                              "text-[9px] block mt-1",
                              msg.sender === "customer" ? "text-zinc-600" : "text-black/60",
                            )}
                          >
                            {msg.time}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
                {/* Input Area */}
                <div className="p-4 border-t border-white/5 bg-zinc-900/30">
                  <form className="flex gap-2" onSubmit={(e) => e.preventDefault()}>
                    <Input
                      placeholder="Escribe un mensaje..."
                      className="h-10 text-xs bg-white/5 border-white/10 placeholder:text-zinc-600 focus-visible:ring-[#10b981]/50"
                    />
                    <Button size="icon" className="h-10 w-10 shrink-0 bg-[#10b981] hover:bg-[#10b981]/80 text-black">
                      <Send className="h-4 w-4" />
                    </Button>
                  </form>
                </div>
              </CardContent>
            </>
          )}
        </Card>
      )}
      {/* Floating Button */}
      <Button
        size="icon"
        className="h-16 w-16 rounded-full shadow-2xl hover:scale-105 transition-all bg-[#10b981] hover:bg-[#10b981]/90 text-black relative"
        onClick={() => setIsOpen(!isOpen)}
      >
        {isOpen ? (
          <X className="h-6 w-6" />
        ) : (
          <>
            <MessageSquare className="h-6 w-6" />
            {totalUnread > 0 && (
              <Badge className="absolute -top-1 -right-1 h-6 min-w-[24px] px-2 flex items-center justify-center bg-red-500 border-2 border-[#0D0D0D] text-white font-black animate-pulse">
                {totalUnread}
              </Badge>
            )}
          </>
        )}
      </Button>
    </div>
  )
}
