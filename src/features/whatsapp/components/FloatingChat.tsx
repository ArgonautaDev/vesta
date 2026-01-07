"use client"

import { useState, useEffect, useRef } from "react"
import { MessageSquare, X, Send, Phone, Video, MoreVertical, Search, Circle } from "lucide-react"
import { Button } from "@/shared/components/ui/button"
import { Card, CardContent, CardHeader } from "@/shared/components/ui/card"
import { Input } from "@/shared/components/ui/input"
import { ScrollArea } from "@/shared/components/ui/scroll-area"
import { Badge } from "@/shared/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/shared/components/ui/avatar"
import { cn } from "@/shared/lib/utils"
// Use relative if within features, or alias if configured. 
// FloatingChat is in `features/whatsapp/components`. 
// wahaClient is in `features/whatsapp/api`.
import { wahaClient, WahaSession, WahaMessage } from "../api/wahaClient"
import { toast } from "sonner"

interface ChatSession {
  id: string; // JID
  name: string;
  avatar?: string;
  lastMessage: string;
  time: string;
  unread: number;
  online?: boolean; // Waha doesn't always give presences easily, might enable if needed
}

export function FloatingChat() {
  const [isOpen, setIsOpen] = useState(false)
  const [activeChat, setActiveChat] = useState<ChatSession | null>(null)
  const [view, setView] = useState<"list" | "chat">("list")
  const [conversations, setConversations] = useState<ChatSession[]>([])
  const [messages, setMessages] = useState<WahaMessage[]>([])
  const [inputText, setInputText] = useState("")
  const scrollRef = useRef<HTMLDivElement>(null)

  // Initial load and Event Listener
  useEffect(() => {
    const fetchChats = async () => {
      try {
        const chats = await wahaClient.getChats()
        // Transform Waha chats to our UI model
        const formatted: ChatSession[] = await Promise.all(chats.map(async (c: any) => {
           // Try to get profile pic if not present (optimization: cache this)
           const pic = await wahaClient.getProfilePic(c.id)
           
           return {
             id: c.id,
             name: c.name || c.id.split('@')[0], // Fallback to number
             avatar: pic || "/placeholder.svg",
             lastMessage: c.lastMessage?.body || "",
             time: c.lastMessage?.timestamp ? new Date(c.lastMessage.timestamp * 1000).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : "",
             unread: c.unreadCount || 0,
             online: false 
           }
        }))
        
        setConversations(formatted)
      } catch (e) {
        console.error("Failed to load chats", e)
      }
    }

    fetchChats()

    // Listen for updates from Rust backend
    let unlisten: () => void;
    import("@tauri-apps/api/event").then(({ listen }) => {
        listen('waha_update', (event) => {
            console.log("Received waha_update event", event);
            fetchChats(); // Refresh chats list
        }).then(u => unlisten = u);
    });

    return () => {
        if (unlisten) unlisten();
    }
  }, [])

  // Fetch messages for active chat (triggered by activeChat change or update event)
  useEffect(() => {
    if (!activeChat) return

    const fetchMessages = async () => {
        try {
            const msgs = await wahaClient.getMessages(activeChat.id, 50)
            const sorted = msgs.sort((a, b) => a.timestamp - b.timestamp)
            setMessages(sorted)
        } catch (e) {
            console.error(e)
        }
    }
    
    fetchMessages()

    // We also want to refresh messages when a global update happens, 
    // but the main listener above handles chat list. 
    // We can add a specific listener here or relying on the parent?
    // Actually, let's verify if we need to listen strictly here.
    // Ideally, we listen once.
    // Let's modify the main listener to also fetch messages if activeChat is set.
    
    // BUT, activeChat is in state. The main listener closure captures initial state.
    // So we need a ref or a separate listener or specific dependency.
    
    let unlisten: () => void;
    import("@tauri-apps/api/event").then(({ listen }) => {
        listen('waha_update', () => {
             fetchMessages();
        }).then(u => unlisten = u);
    });

    return () => {
         if (unlisten) unlisten();
    }
  }, [activeChat])

  // Scroll to bottom on new messages
  useEffect(() => {
    if (scrollRef.current) {
        scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages])

  const handleSendMessage = async () => {
      if (!activeChat || !inputText.trim()) return
      try {
          await wahaClient.sendMessage(activeChat.id, inputText)
          setInputText("")
          // Optimistic update
          const newMsg: WahaMessage = {
              id: "temp-" + Date.now(),
              from: "me",
              to: activeChat.id,
              body: inputText,
              timestamp: Date.now() / 1000,
              hasMedia: false,
              fromMe: true
          }
          setMessages(prev => [...prev, newMsg])
      } catch(e) {
          toast.error("Error al enviar mensaje")
      }
  }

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
                    <h3 className="text-sm font-black text-white">Mensajes (Waha)</h3>
                    <p className="text-[10px] text-zinc-500 font-medium">{conversations.length} conversaciones</p>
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
                          <AvatarImage src={conv.avatar} />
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
                        {/* Display Phone Number as Badge or similar if needed */}
                         <Badge
                          variant="outline"
                          className="mt-1.5 text-[9px] h-4 px-1.5 border-zinc-700 bg-zinc-800/50 text-zinc-400"
                        >
                          {conv.id.split('@')[0]}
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
                      <AvatarImage src={activeChat?.avatar} />
                      <AvatarFallback className="bg-[#10b981]/20 text-[#10b981] font-black">
                        {activeChat?.name[0]}
                      </AvatarFallback>
                    </Avatar>
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="text-sm font-black text-white truncate">{activeChat?.name}</h4>
                    <p className="text-[10px] text-zinc-500">
                      {activeChat?.id.split('@')[0]}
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
                <ScrollArea className="flex-1 p-4" >
                    {/* Using a helper div for ref */}
                  <div className="space-y-4" ref={scrollRef}>
                    {messages.map((msg) => (
                      <div key={msg.id} className={cn("flex gap-2 animate-in fade-in slide-in-from-bottom-2 duration-300", msg.fromMe ? "justify-end" : "justify-start")}>
                        {!msg.fromMe && (
                          <Avatar className="h-7 w-7 shrink-0">
                            <AvatarImage src={activeChat?.avatar} />
                            <AvatarFallback className="text-[10px]">{activeChat?.name[0]}</AvatarFallback>
                          </Avatar>
                        )}
                        <div
                          className={cn(
                            "max-w-[75%] rounded-2xl p-3",
                            !msg.fromMe
                              ? "bg-zinc-900 border border-white/10 rounded-tl-none"
                              : "bg-[#10b981] text-black rounded-tr-none",
                          )}
                        >
                          <p className="text-[11px] leading-relaxed font-medium">{msg.body}</p>
                          <span
                            className={cn(
                              "text-[9px] block mt-1",
                              !msg.fromMe ? "text-zinc-600" : "text-black/60",
                            )}
                          >
                            {new Date(msg.timestamp * 1000).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
                {/* Input Area */}
                <div className="p-4 border-t border-white/5 bg-zinc-900/30">
                  <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); handleSendMessage(); }}>
                    <Input
                      placeholder="Escribe un mensaje..."
                      className="h-10 text-xs bg-white/5 border-white/10 placeholder:text-zinc-600 focus-visible:ring-[#10b981]/50"
                      value={inputText}
                      onChange={(e) => setInputText(e.target.value)}
                    />
                    <Button type="submit" size="icon" className="h-10 w-10 shrink-0 bg-[#10b981] hover:bg-[#10b981]/80 text-black">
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
