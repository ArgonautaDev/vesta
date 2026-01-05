use serde::{Deserialize, Serialize};

// Exchange Rates
#[derive(Debug, Serialize, Deserialize)]
pub struct ExchangeRate {
    pub id: i64,
    pub rate_usd: f64,
    pub rate_eur: Option<f64>,
    pub rate_parallel: Option<f64>, // New
    pub source: String,
    pub fetched_at: String,
}

// Clients
#[derive(Debug, Serialize, Deserialize)]
pub struct Client {
    pub id: i64,
    pub name: String,
    pub contact_info: Option<String>,
    pub is_active: bool,      // 0 or 1 in DB
    pub tags: Option<String>, // New
}

// Inventory
#[derive(Debug, Serialize, Deserialize)]
pub struct Ingredient {
    pub id: i64,
    pub name: String,
    pub quantity: i64, // in grams
    pub price_per_presentation: f64,
    pub presentation_grams: i64,
    pub price_per_gram: f64,
    pub provider: Option<String>,
    pub is_active: bool,
    pub min_stock: Option<i64>,
    pub category: String,            // 'Ingredient' or 'Supply'
    pub perishable_cap: Option<i64>, // New: Hard stop limit per batch
}

// Recipes / Products
#[derive(Debug, Serialize, Deserialize)]
#[allow(dead_code)]
pub struct Product {
    pub id: i64,
    pub name: String,
    pub price: f64,
    pub is_active: bool,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ProductWithCost {
    pub id: i64,
    pub name: String,
    pub price: f64,
    pub total_cost: f64, // Calculated dynamically
    pub is_active: bool,
    pub tax_rate: f64, // New: 0.0 to 1.0 (e.g. 0.16 for 16%)
}

#[derive(Debug, Serialize, Deserialize)]
pub struct RecipeItem {
    pub ingredient_id: Option<i64>,
    pub ingredient_name: Option<String>,
    pub child_product_id: Option<i64>,
    pub child_product_name: Option<String>,
    pub quantity_grams: i64,
    pub cost: f64,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct CreateRecipeRequestItem {
    pub ingredient_id: Option<i64>,
    pub child_product_id: Option<i64>,
    pub quantity: i64,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct CreateRecipeRequest {
    pub name: String,
    pub price: f64,
    pub tax_rate: Option<f64>,
    pub ingredients: Vec<CreateRecipeRequestItem>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct UpdateProductRequest {
    pub id: i64,
    pub name: String,
    pub price: f64,
    pub tax_rate: Option<f64>,
    pub ingredients: Vec<CreateRecipeRequestItem>, // Replaces existing recipe
}

#[derive(Debug, Serialize, Deserialize)]
pub struct CreateWasteRequest {
    pub ingredient_id: Option<i64>,
    pub product_id: Option<i64>,
    pub quantity: f64,
    pub reason: String,
}

// Orders
#[derive(Debug, Serialize, Deserialize)]
pub struct Order {
    pub id: i64,
    pub client_id: Option<i64>,
    pub client_name: Option<String>, // Fetched via Join
    pub total_amount_usd: f64,
    pub total_amount_bs: f64,
    pub exchange_rate: f64,
    pub status: String,
    pub created_at: String,
    pub notes: Option<String>,
    pub payment_method: String,
    pub delivery_window: Option<String>, // New field
    pub rush_fee_usd: Option<f64>,
    pub items: Option<Vec<OrderItem>>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct OrderItem {
    pub product_id: i64,
    pub quantity: i64,
    pub unit_price_usd: f64,
    pub tax_rate: f64, // Snapshot of tax at time of order
}

#[derive(Debug, Serialize, Deserialize)]
#[allow(dead_code)]
pub struct CreateOrderRequestItem {
    pub product_id: i64,
    pub quantity: i64,
    pub unit_price_usd: f64,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct CreateOrderRequest {
    pub client_id: Option<i64>,
    pub total_amount_usd: f64,
    pub total_amount_bs: f64,
    pub total_tax_usd: Option<f64>, // New
    pub exchange_rate: f64,
    pub exchange_rate_eur: Option<f64>,      // New
    pub exchange_rate_parallel: Option<f64>, // New
    pub payment_method: String,
    pub notes: Option<String>,
    pub delivery_window: Option<String>,
    pub rush_fee_usd: Option<f64>,
    pub items: Vec<CreateOrderItemRequest>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct CreateOrderItemRequest {
    pub product_id: i64,
    pub quantity: i64,
    pub unit_price_usd: f64,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct UpdateOrderRequest {
    pub id: i64,
    pub status: Option<String>,
    pub items: Option<Vec<CreateOrderItemRequest>>, // If None, no change to items
    pub total_amount_usd: Option<f64>,
    pub total_amount_bs: Option<f64>,
    pub total_tax_usd: Option<f64>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ProfitabilityReport {
    pub total_sales_usd: f64,
    pub total_cost_of_goods_usd: f64, // COGS
    pub gross_profit_usd: f64,
    pub gross_margin_percent: f64,
    pub total_expenses_usd: f64, // Fixed Costs
    pub net_profit_usd: f64,
    pub net_margin_percent: f64,
    pub break_even_point_usd: f64,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct DailyClosing {
    pub id: i64,
    pub date: String,
    pub total_sales_usd: f64,
    pub total_sales_bs: f64,
    pub sales_by_method: String,
    pub cash_count_usd: f64,
    pub cash_count_bs: f64,
    pub diff_usd: f64,
    pub diff_bs: f64,
    pub notes: Option<String>,
    pub created_at: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct CloseDayRequest {
    pub date: String,
    pub total_sales_usd: f64,
    pub total_sales_bs: f64,
    pub sales_by_method: std::collections::HashMap<String, f64>,
    pub cash_count_usd: f64,
    pub cash_count_bs: f64,
    pub diff_usd: f64,
    pub diff_bs: f64,
    pub notes: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct DailySalesSummary {
    pub total_sales_usd: f64,
    pub total_sales_bs: f64,
    pub sales_by_method: std::collections::HashMap<String, f64>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct AppSetting {
    pub key: String,
    pub value: String, // JSON value or plain string
    pub description: Option<String>,
}

#[derive(Serialize, Deserialize, Debug)]
pub struct DailyFlashReport {
    pub date: String,
    pub total_sales_usd: f64,
    pub total_cost_usd: f64,
    pub gross_profit_usd: f64,
    pub order_count: i64,
}
