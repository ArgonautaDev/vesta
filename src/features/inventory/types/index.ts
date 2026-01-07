export interface Ingredient {
  id: number;
  name: string;
  quantity: number;
  price_per_presentation: number;
  presentation_grams: number;
  price_per_gram: number;
  provider: string | null;
  is_active: boolean;
  min_stock?: number;
  category: 'Ingredient' | 'Supply';
  perishable_cap?: number | null;
  unit?: string;
}

export type IngredientFormData = {
  name: string;
  quantity: number;
  price_per_presentation: number;
  presentation_grams: number;
  provider?: string;
  min_stock?: number;
  category: 'Ingredient' | 'Supply';
  perishable_cap?: number | null;
}

export interface CreateWasteRequest {
    ingredient_id?: number;
    product_id?: number;
    quantity: number;
    reason: string;
}
