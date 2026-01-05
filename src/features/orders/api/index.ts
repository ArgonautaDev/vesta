import { invoke } from "@tauri-apps/api/core";
import { Order, CreateOrderRequest } from "../types";

export const ordersApi = {
  getAll: async (fromDate?: string, toDate?: string): Promise<Order[]> => {
        return await invoke<Order[]>("get_orders", { fromDate, toDate })
    },

  create: async (data: CreateOrderRequest): Promise<number> => {
      return await invoke("create_order", { data: {
          ...data,
          items: data.items.map(i => ({ 
             ...i, 
             quantity: Math.floor(i.quantity) 
          }))
      }}); 
  },
  
  update: async (data: any): Promise<void> => {
      return await invoke("update_order", { data });
  },

  delete: async (id: number): Promise<void> => {
      return await invoke("delete_order", { id });
  }
};
