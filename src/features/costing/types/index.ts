export interface ProductWithCost {
  id: number;
  name: string;
  price: number;
  total_cost: number;
  is_active: boolean;
  tax_rate: number;
}

export interface RecipeItem {
  ingredient_id?: number;
  ingredient_name?: string;
  child_product_id?: number;
  child_product_name?: string;
  quantity_grams: number;
  cost: number;
}

export interface CreateRecipeRequest {
  name: string;
  price: number;
  tax_rate?: number;
  ingredients: { 
    ingredient_id?: number; 
    child_product_id?: number;
    quantity: number 
  }[];
}

export interface UpdateProductRequest {
    id: number;
    name: string;
    price: number;
    tax_rate?: number;
    ingredients: {
        ingredient_id?: number;
        child_product_id?: number;
        quantity: number;
    }[];
}

export interface ProductEngineeringData {
    id: number;
    name: string;
    price: number;
    total_cost: number;
    unit_sales: number;
    contribution_margin: number;
    markup_percentage: number;
    break_even_units: number;
    class: string;
}
