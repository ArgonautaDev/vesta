"use client"

import { useState, useEffect, useRef } from "react"
import { Send, Phone, Video, MoreVertical, Search, Circle, MessageSquare } from "lucide-react"
import { Button } from "@/shared/components/ui/button"
import { Input } from "@/shared/components/ui/input"
import { ScrollArea } from "@/shared/components/ui/scroll-area"
import { Badge } from "@/shared/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/shared/components/ui/avatar"
import { cn } from "@/shared/lib/utils"
import { wahaClient, WahaMessage } from "@/features/whatsapp/api/wahaClient"
import { toast } from "sonner"

interface ChatSession {
  id: string; // JID
  name: string;
  avatar?: string;
  lastMessage: string;
  time: string;
  unread: number;
  online?: boolean;
}

export default function MessagesPage() {
  const [activeChat, setActiveChat] = useState<ChatSession | null>(null)
  const [conversations, setConversations] = useState<ChatSession[]>([])
  const [messages, setMessages] = useState<WahaMessage[]>([])
  const [inputText, setInputText] = useState("")
  const [loading, setLoading] = useState(true)
  const [connectionStatus, setConnectionStatus] = useState<string>("STARTING")
  const [qrCode, setQrCode] = useState<string | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  // Auth Check Loop
  useEffect(() => {
     let mounted = true
     const checkAuth = async () => {
         try {
             const sessions = await wahaClient.getSessions()
             if (sessions.length > 0 && sessions[0].status) {
                 const status = sessions[0].status
                 if (mounted) setConnectionStatus(status)
                 
                 if (status === 'SCAN_QR') {
                     const qr = await wahaClient.getScreenshot() // Returns base64
                     if (mounted) setQrCode(qr)
                 } else if (status === 'CONNECTED' || status === 'WORKING') {
                     // Load chats if we just connected or start connected
                     if (conversations.length === 0) fetchChats()
                 }
             }
         } catch(e) {
             console.error("Auth check failed", e)
         }
     }

     // Initial check
     checkAuth()
     
     // Poll every 5 seconds if not connected
     const interval = setInterval(() => {
         if (connectionStatus !== 'CONNECTED' && connectionStatus !== 'WORKING') {
             checkAuth()
         }
     }, 3000)

     return () => {
         mounted = false
         clearInterval(interval)
     }
  }, [connectionStatus])

  const fetchChats = async () => {
      try {
        setLoading(true)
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
        if (formatted.length > 0 && !activeChat) {
            setActiveChat(formatted[0])
        }
      } catch (e) {
        console.error("Failed to load chats", e)
        // toast.error("Error cargando conversaciones")
      } finally {
        setLoading(false)
      }
    }

  // Listen for updates from Rust backend
  useEffect(() => {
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

  if (connectionStatus === 'SCAN_QR' && qrCode) {
      return (
          <div className="flex h-[calc(100vh-theme(spacing.20))] flex-col items-center justify-center bg-background rounded-3xl border border-white/5 shadow-2xl p-8 text-center">
              <div className="mb-6">
                  <h2 className="text-2xl font-black text-foreground mb-2">Vincula tu WhatsApp</h2>
                  <p className="text-muted-foreground">Escanea el código QR con tu aplicación móvil de WhatsApp.</p>
              </div>
              <div className="bg-white p-4 rounded-xl shadow-lg">
                  {/* Base64 Image */}
                  <img src={qrCode} alt="WhatsApp QR Code" className="w-64 h-64 object-contain" />
              </div>
              <p className="mt-8 text-xs text-muted-foreground animate-pulse">
                  Esperando conexión...
              </p>
          </div>
      )
  }

  if (connectionStatus === 'STARTING' || connectionStatus === 'DISCONNECTED') {
       return (
          <div className="flex h-[calc(100vh-theme(spacing.20))] flex-col items-center justify-center bg-background rounded-3xl border border-white/5 shadow-2xl p-8 text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mb-4"></div>
              <h2 className="text-xl font-bold text-foreground">Iniciando Servicio de WhatsApp...</h2>
              <p className="text-muted-foreground mt-2">Por favor espera un momento.</p>
          </div>
       )
  }

  return (
    <div className="flex h-[calc(100vh-theme(spacing.20))] lg:h-[calc(100vh-theme(spacing.24))] overflow-hidden rounded-3xl border border-white/5 bg-background shadow-2xl">
      {/* Sidebar - Chat List */}
      <div className="w-80 md:w-96 border-r border-white/5 bg-card flex flex-col">
          <div className="p-4 border-b border-white/5 shrink-0">
            <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-black text-foreground uppercase tracking-tight">Mensajes</h2>
                <div className="flex gap-2">
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-foreground">
                        <MoreVertical className="h-4 w-4" />
                    </Button>
                </div>
            </div>
            <div className="relative">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                    placeholder="Buscar conversación..."
                    className="pl-9 bg-background/50 border-white/5 focus-visible:ring-primary/50"
                />
            </div>
          </div>
          
          <ScrollArea className="flex-1">
             {loading ? (
                 <div className="p-4 text-center text-sm text-muted-foreground">Cargando chats...</div>
             ) : (
                 <div className="flex flex-col">
                     {conversations.map((conv) => (
                         <div
                             key={conv.id}
                             className={cn(
                                 "flex items-center gap-3 p-4 border-b border-white/5 cursor-pointer transition-all hover:bg-white/5",
                                 activeChat?.id === conv.id ? "bg-primary/5 border-l-2 border-l-primary" : "border-l-2 border-l-transparent"
                             )}
                             onClick={() => setActiveChat(conv)}
                         >
                             <div className="relative">
                                 <Avatar className="h-12 w-12 border border-white/10">
                                     <AvatarImage src={conv.avatar} className="object-cover" />
                                     <AvatarFallback className="bg-primary/10 text-primary font-black">
                                         {conv.name[0]}
                                     </AvatarFallback>
                                 </Avatar>
                                 {conv.online && (
                                     <Circle className="absolute bottom-0 right-0 h-3 w-3 fill-primary text-primary border-2 border-card" />
                                 )}
                             </div>
                             <div className="flex-1 min-w-0">
                                 <div className="flex items-center justify-between mb-1">
                                     <h4 className={cn("text-sm font-bold truncate", activeChat?.id === conv.id ? "text-primary" : "text-foreground")}>
                                         {conv.name}
                                     </h4>
                                     <span className="text-[10px] text-muted-foreground font-medium">{conv.time}</span>
                                 </div>
                                 <div className="flex items-center justify-between gap-2">
                                     <p className="text-[11px] text-muted-foreground truncate flex-1">{conv.lastMessage}</p>
                                     {conv.unread > 0 && (
                                         <Badge className="h-5 min-w-[20px] px-1.5 bg-primary text-primary-foreground border-none text-[10px] font-black">
                                             {conv.unread}
                                         </Badge>
                                     )}
                                 </div>
                             </div>
                         </div>
                     ))}
                 </div>
             )}
          </ScrollArea>
      </div>

      {/* Main Chat Area */}
      {activeChat ? (
          <div className="flex-1 flex flex-col bg-background/50 backdrop-blur-3xl min-w-0">
              <div className="h-16 border-b border-white/5 flex items-center justify-between px-6 shrink-0 bg-card/50">
                  <div className="flex items-center gap-4">
                      <Avatar className="h-10 w-10 border border-white/10">
                          <AvatarImage src={activeChat.avatar} />
                          <AvatarFallback className="bg-primary/10 text-primary font-black">
                              {activeChat.name[0]}
                          </AvatarFallback>
                      </Avatar>
                      <div>
                          <h3 className="text-sm font-black text-foreground">{activeChat.name}</h3>
                          <p className="text-[10px] text-muted-foreground font-medium">
                              {activeChat.id.split('@')[0]}
                          </p>
                      </div>
                  </div>
                  <div className="flex gap-2">
                      <Button variant="ghost" size="icon" className="h-9 w-9 text-muted-foreground hover:text-primary">
                          <Phone className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-9 w-9 text-muted-foreground hover:text-primary">
                          <Video className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-9 w-9 text-muted-foreground hover:text-foreground">
                          <MoreVertical className="h-4 w-4" />
                      </Button>
                  </div>
              </div>

              <ScrollArea className="flex-1 p-6">
                 <div className="space-y-4 max-w-3xl mx-auto" ref={scrollRef}>
                     {messages.map((msg) => (
                         <div key={msg.id} className={cn("flex gap-3", msg.fromMe ? "justify-end" : "justify-start")}>
                             {!msg.fromMe && (
                                 <Avatar className="h-8 w-8 shrink-0 mt-1">
                                     <AvatarImage src={activeChat?.avatar} />
                                     <AvatarFallback className="text-[10px]">{activeChat?.name[0]}</AvatarFallback>
                                 </Avatar>
                             )}
                             <div className={cn(
                                 "max-w-[70%] rounded-2xl p-4 shadow-sm",
                                 !msg.fromMe
                                     ? "bg-card border border-white/5 rounded-tl-none"
                                     : "bg-primary text-primary-foreground rounded-tr-none"
                              )}>
                                 <p className="text-xs leading-relaxed font-medium">{msg.body}</p>
                                 <span className={cn(
                                     "text-[9px] block mt-1.5 opacity-70",
                                     !msg.fromMe ? "text-muted-foreground" : "text-primary-foreground"
                                 )}>
                                     {new Date(msg.timestamp * 1000).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                                 </span>
                             </div>
                         </div>
                     ))}
                 </div>
              </ScrollArea>

              <div className="p-4 border-t border-white/5 bg-card/30 shrink-0">
                  <form className="max-w-3xl mx-auto relative flex gap-3" onSubmit={(e) => { e.preventDefault(); handleSendMessage(); }}>
                       <Input
                           placeholder="Escribe un mensaje..."
                           className="h-12 pl-4 rounded-xl bg-background border-white/10 focus-visible:ring-primary/30"
                           value={inputText}
                           onChange={(e) => setInputText(e.target.value)}
                       />
                       <Button type="submit" size="icon" className="h-12 w-12 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground shadow-[0_0_15px_rgba(237,117,8,0.3)]">
                           <Send className="h-5 w-5" />
                       </Button>
                  </form>
              </div>
          </div>
      ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground bg-background/50">
              <div className="h-20 w-20 rounded-full bg-primary/10 flex items-center justify-center mb-4 animate-pulse">
                  <MessageSquare className="h-10 w-10 text-primary" />
              </div>
              <h3 className="text-xl font-black text-foreground mb-2">Waha WhatsApp</h3>
              <p className="text-sm max-w-xs text-center">Selecciona una conversación para comenzar a chatear.</p>
          </div>
      )}
    </div>
  )
}
