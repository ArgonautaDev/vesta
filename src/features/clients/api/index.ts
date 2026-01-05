import { invoke } from "@tauri-apps/api/core";
import { Client, ClientFormData } from "../types";

export const clientsApi = {
  getAll: async (): Promise<Client[]> => {
    return await invoke("get_clients");
  },

  create: async (data: ClientFormData): Promise<number> => {
    return await invoke("create_client", { 
      name: data.name, 
      contactInfo: data.contact_info || null,
      tags: data.tags || null
    });
  },

  update: async (id: number, data: ClientFormData): Promise<void> => {
    return await invoke("update_client", { 
      id, 
      name: data.name, 
      contactInfo: data.contact_info || null,
      isActive: data.is_active,
      tags: data.tags || null
    });
  },

  delete: async (id: number): Promise<void> => {
    return await invoke("delete_client", { id });
  },

  toggleActive: async (id: number, active: boolean): Promise<void> => {
    return await invoke("toggle_client_active", { id, active });
  }
};
