import { invoke } from "@tauri-apps/api/core";
import { ProductWithCost, RecipeItem, CreateRecipeRequest, ProductEngineeringData } from "../types";

export const productsApi = {
  getAllWithCosts: async (): Promise<ProductWithCost[]> => {
    return await invoke("get_products_with_costs");
  },

  getRecipe: async (productId: number): Promise<RecipeItem[]> => {
    return await invoke("get_product_recipe", { productId });
  },

  createRecipe: async (data: CreateRecipeRequest): Promise<number> => {
    return await invoke("save_recipe", { data });
  },

  updateRecipe: async (data: any): Promise<void> => { 
      return await invoke("update_product", { data });
  },

  delete: async (id: number): Promise<void> => {
    return await invoke("delete_product", { id });
  },

  toggleActive: async (id: number, active: boolean): Promise<void> => {
    return await invoke("toggle_product_active", { id, active });
  },
  
  getMenuEngineeringReport: async (): Promise<ProductEngineeringData[]> => {
      return await invoke("get_menu_engineering_report");
  },
};
