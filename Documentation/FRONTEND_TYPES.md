# Documentación de Tipos Frontend

Este documento define las interfaces y tipos de TypeScript utilizados en todo el frontend (`src/lib/types.ts`).

## Entidades Principales

### `Client`
- `id`: number
- `name`: string
- `contact_info`: string | null
- `is_active`: boolean
- `tags`: string (separado por comas)

### `Ingredient`
Representa materia prima o suministros.
- `id`: number
- `name`: string
- `quantity`: number (gramos/u)
- `price_per_presentation`: number
- `presentation_grams`: number
- `price_per_gram`: number
- `provider`: string | null
- `category`: 'Ingredient' | 'Supply'
- `perishable_cap`: number | null

### `ProductWithCost`
Representa un ítem vendible con costos calculados.
- `id`: number
- `name`: string
- `price`: number
- `total_cost`: number
- `tax_rate`: number

### `Order`
- `id`: number
- `client_id`: number | null
- `total_amount_usd`: number
- `total_amount_bs`: number
- `status`: string
- `created_at`: string
- `items`: OrderItem[]

## Formularios y Peticiones (Requests)

### `ClientFormData`
- `name`, `contact_info`, `is_active`, `tags`.

### `IngredientFormData`
- `name`, `quantity`, `price_per_presentation`, `presentation_grams`, `provider`, `category`, `min_stock`.

### `CreateRecipeRequest`
Usado para crear productos.
- `name`, `price`, `tax_rate`
- `ingredients`: Array de `{ ingredient_id?, child_product_id?, quantity }`.

### `CreateOrderRequest`
- `client_id`, `total_amount_usd`, `total_amount_bs`, `exchange_rate`
- `payment_method`, `notes`, `delivery_window`
- `items`: Array de ítems.

## Reportes

### `DashboardStats`
- `total_sales_today`
- `pending_orders`
- `inventory_value`
- `top_product`

### `DailySalesSummary`
- `total_sales_usd`, `total_sales_bs`, `sales_by_method`.

### `DailyFlashReport`
- `date`, `total_sales_usd`, `total_cost_usd`, `gross_profit_usd`, `order_count`.

### `ProductEngineeringData` (Matriz BCG)
- `id`, `name`, `price`, `total_cost`, `unit_sales`, `contribution_margin`, `class` ('Star', etc.).

### `ProfitabilityReport`
- `total_sales_usd`, `gross_profit_usd`, `net_profit_usd`, `break_even_point_usd`.

### `ProductionPlan`
- `date`, `total_orders`, `items_summary`, `requirements` (ingredientes necesarios).
