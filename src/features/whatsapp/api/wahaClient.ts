import { invoke } from "@tauri-apps/api/core"

export interface WahaSession {
  name: string
  status: string
}

export interface WahaMessage {
  id: string
  from: string
  to: string
  body: string
  timestamp: number
  hasMedia: boolean
  fromMe: boolean
  _data?: any
}

export interface WahaContact {
  id: string
  pushname: string
  verifiedName?: string
  profilePicUrl?: string
}

export const wahaClient = {
  getSessions: async (): Promise<WahaSession[]> => {
    try {
        return await invoke("waha_get_sessions")
    } catch (error) {
        console.error("Error invoking get_sessions:", error)
        return []
    }
  },

  getScreenshot: async (): Promise<string | null> => {
     try {
         const data = await invoke<string>("waha_get_screenshot")
         return data || null
     } catch (error) {
         return null
     }
  },

  getChats: async (): Promise<any[]> => {
    try {
        return await invoke("waha_get_chats")
    } catch (error) {
        console.error("Error invoking get_chats:", error);
        return []
    }
  },

  getMessages: async (chatId: string, limit = 50): Promise<WahaMessage[]> => {
    try {
        return await invoke("waha_get_messages", { chatId, limit })
    } catch (error) {
        console.error("Error invoking get_messages:", error)
        return []
    }
  },

  sendMessage: async (chatId: string, text: string): Promise<any> => {
    try {
        return await invoke("waha_send_message", { chatId, content: text })
    } catch (error) {
        console.error("Error invoking send_message:", error)
        throw error
    }
  },
  
  getContact: async (contactId: string): Promise<WahaContact | null> => {
     return {
         id: contactId,
         pushname: contactId.split('@')[0],
         profilePicUrl: await wahaClient.getProfilePic(contactId) || undefined
     }
  },
  
  getProfilePic: async (contactId: string): Promise<string | null> => {
       try {
          return await invoke("waha_get_profile_pic", { contactId })
       } catch (error) {
           return null
       }
  }
}

