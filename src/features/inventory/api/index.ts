import { invoke } from "@tauri-apps/api/core";
import { Ingredient, IngredientFormData, CreateWasteRequest } from "../types";

export const inventoryApi = {
  getAll: async (): Promise<Ingredient[]> => {
    return await invoke("get_ingredients");
  },

  create: async (data: IngredientFormData): Promise<number> => {
    return await invoke("create_ingredient", { 
      name: data.name, 
      quantity: Math.floor(data.quantity), 
      pricePerPresentation: data.price_per_presentation,
      presentationGrams: Math.floor(data.presentation_grams),
      provider: data.provider || null
    });
  },

  update: async (id: number, data: IngredientFormData): Promise<void> => {
    return await invoke("update_ingredient", { 
      id, 
      name: data.name, 
      quantity: Math.floor(data.quantity), 
      pricePerPresentation: data.price_per_presentation,
      presentationGrams: Math.floor(data.presentation_grams),
      provider: data.provider || null
    });
  },

  delete: async (id: number): Promise<void> => {
    return await invoke("delete_ingredient", { id });
  },

  toggleActive: async (id: number, active: boolean): Promise<void> => {
    return await invoke("toggle_ingredient_active", { id, active });
  },
  
  createWasteLog: async (data: CreateWasteRequest): Promise<void> => {
      return await invoke("create_waste_log", { data });
  },
};
