export interface ProductionRequirement {
    ingredient_name: string;
    total_grams_needed: number;
    current_stock_grams: number;
    unit_label: string;
}

export interface ProductionPlan {
    date: string;
    total_orders: number;
    items_summary: Record<string, number>;
    requirements: ProductionRequirement[];
}
