# Documentación de Comandos Backend

Este documento define los comandos de Tauri disponibles en el backend (`src-tauri/src/commands.rs`). Estos comandos son invocados desde el frontend utilizando el sistema `invoke` de Tauri.

## Tasas de Cambio (Exchange Rates)

### `get_exchange_rate`
- **Propósito**: Obtiene la tasa de cambio actual. Intenta obtener la última tasa de la tabla `exchange_rates`. Si la tasa es antigua o no existe, puede intentar obtenerla de una API externa (VDV) según la configuración.
- **Retorna**: `Result<ExchangeRate, String>` conteniendo `rate_usd`, `rate_eur`, `rate_parallel`, `source` (fuente), y `fetched_at` (fecha de obtención).

### `set_manual_rate`
- **Propósito**: Establece manualmente la tasa oficial del USD.
- **Argumentos**:
    - `rate` (f64): La nueva tasa.
- **Retorna**: `Result<(), String>`

### `set_manual_parallel_rate`
- **Propósito**: Establece manualmente la tasa de cambio paralela. Preserva las tasas existentes de USD/EUR oficiales.
- **Argumentos**:
    - `rate` (f64): La nueva tasa paralela.
- **Retorna**: `Result<(), String>`

## Clientes (Clients)

### `get_clients`
- **Propósito**: Obtiene todos los clientes de la base de datos.
- **Retorna**: `Result<Vec<Client>, String>` incluyendo `id`, `name`, `contact_info`, `is_active`, y `tags`.

### `create_client`
- **Propósito**: Crea un nuevo cliente.
- **Argumentos**:
    - `name` (String)
    - `contact_info` (Option<String>)
    - `tags` (Option<String>)
- **Retorna**: `Result<i64, String>` (El ID del nuevo cliente).

### `update_client`
- **Propósito**: Actualiza los detalles de un cliente existente.
- **Argumentos**:
    - `id` (i64)
    - `name` (String)
    - `contact_info` (Option<String>)
    - `is_active` (bool)
    - `tags` (Option<String>)
- **Retorna**: `Result<(), String>`

### `delete_client`
- **Propósito**: Elimina (soft delete o hard delete según implementación) un cliente.
- **Argumentos**:
    - `id` (i64)
- **Retorna**: `Result<(), String>`

### `toggle_client_active`
- **Propósito**: Cambia el estado activo/inactivo de un cliente.
- **Argumentos**: 
    - `id` (i64)
    - `active` (bool)
- **Retorna**: `Result<(), String>`

## Inventario (Ingredientes)

### `get_ingredients`
- **Propósito**: Obtiene todos los ingredientes.
- **Retorna**: `Result<Vec<Ingredient>, String>`

### `create_ingredient`
- **Propósito**: Crea un nuevo ingrediente.
- **Argumentos**:
    - `name` (String)
    - `quantity` (i64) - en gramos
    - `price_per_presentation` (f64)
    - `presentation_grams` (i64)
    - `provider` (Option<String>)
- **Retorna**: `Result<i64, String>`

### `update_ingredient`
- **Propósito**: Actualiza un ingrediente existente.
- **Argumentos**: (Similar a crear, más `id`).
- **Retorna**: `Result<(), String>`

### `delete_ingredient`
- **Propósito**: Elimina un ingrediente.
- **Argumentos**: `id` (i64).
- **Retorna**: `Result<(), String>`

### `toggle_ingredient_active`
- **Propósito**: Cambia el estado activo.
- **Retorna**: `Result<(), String>`

## Productos (Products)

### `get_products_with_costs`
- **Propósito**: Obtiene todos los productos, calculando su costo total dinámicamente basado en los costos actuales de los ingredientes.
- **Retorna**: `Result<Vec<ProductWithCost>, String>`

### `get_product_recipe`
- **Propósito**: Obtiene la receta (ingredientes y productos hijos) para un producto específico.
- **Argumentos**: `product_id` (i64).
- **Retorna**: `Result<Vec<RecipeItem>, String>`

### `save_recipe` (Crear Producto)
- **Propósito**: Crea un nuevo producto y su receta.
- **Argumentos**: `data` (CreateRecipeRequest).
- **Retorna**: `Result<i64, String>`

### `update_product`
- **Propósito**: Actualiza un producto y su receta. Maneja actualizaciones complejas de `product_ingredients`.
- **Argumentos**: `data` (UpdateProductRequest).
- **Retorna**: `Result<(), String>`

### `delete_product`
- **Propósito**: Elimina un producto.
- **Retorna**: `Result<(), String>`

### `toggle_product_active`
- **Propósito**: Cambia el estado activo.
- **Retorna**: `Result<(), String>`

## Órdenes (Orders)

### `get_orders`
- **Propósito**: Obtiene todas las órdenes, típicamente ordenadas por fecha de creación.
- **Retorna**: `Result<Vec<Order>, String>`

### `create_order`
- **Propósito**: Crea una nueva orden. Deduce inventario basado en las recetas de los productos.
- **Argumentos**: `data` (CreateOrderRequest).
- **Retorna**: `Result<i64, String>`

### `update_order`
- **Propósito**: Actualiza el estado o detalles de una orden. Maneja la reversión y re-deducción de inventario si los ítems cambian. Envía notificaciones de WhatsApp al cambiar de estado.
- **Argumentos**: `data` (UpdateOrderRequest).
- **Retorna**: `Result<(), String>`

### `delete_order`
- **Propósito**: Elimina una orden y revierte el uso de inventario.
- **Argumentos**: `id` (i64).
- **Retorna**: `Result<(), String>`

## Reportes y Analíticas

### `get_dashboard_stats`
- **Propósito**: Retorna estadísticas de alto nivel para el dashboard.
- **Retorna**: `Result<DashboardStats, String>` (Ventas Hoy, Órdenes Pendientes, Valor Inventario, Producto Top).

### `get_daily_sales_summary`
- **Propósito**: Calcula el resumen de ventas para el día actual.
- **Retorna**: `Result<DailySalesSummary, String>` (Total USD, Total Bs, Ventas por Método).

### `get_menu_engineering_report`
- **Propósito**: Genera un reporte de Matriz BCG (Estrellas, Caballos de Batalla, Rompecabezas, Perros) basado en desempeño de ventas y márgenes.
- **Retorna**: `Result<Vec<ProductEngineeringData>, String>`

### `get_profitability_report`
- **Propósito**: Genera un reporte de rentabilidad para un rango de fechas.
- **Argumentos**: `start_date` (String), `end_date` (String).
- **Retorna**: `Result<ProfitabilityReport, String>`

### `get_production_plan`
- **Propósito**: Genera un plan de producción para una fecha específica basado en las órdenes.
- **Argumentos**: `date` (String).
- **Retorna**: `Result<ProductionPlan, String>`

### `get_daily_flash_report`
- **Propósito**: Retorna una instantánea de ventas y costos estimados para una fecha específica.
- **Argumentos**: `date` (String).
- **Retorna**: `Result<DailyFlashReport, String>`

## Operaciones

### `create_waste_log`
- **Propósito**: Registra desperdicio de un ingrediente o producto y actualiza el inventario acorde.
- **Argumentos**: `data` (CreateWasteRequest).
- **Retorna**: `Result<(), String>`

### `close_day`
- **Propósito**: Guarda un registro de Cierre Diario (Corte de Caja).
- **Argumentos**: `data` (CloseDayRequest).
- **Retorna**: `Result<(), String>`

### `get_daily_closings_history`
- **Propósito**: Obtiene el historial de cierres diarios.
- **Retorna**: `Result<Vec<DailyClosing>, String>`

## Configuración y Sistema

### `get_settings`
- **Propósito**: Obtiene todas las configuraciones clave-valor.
- **Retorna**: `Result<Vec<AppSetting>, String>`

### `save_setting`
- **Propósito**: Guarda o actualiza una configuración genérica.
- **Argumentos**: `key` (String), `value` (String).
- **Retorna**: `Result<(), String>`

### `get_app_setting`
- **Propósito**: Obtiene una configuración específica de la app por clave.
- **Retorna**: `Result<Option<String>, String>`

### `set_app_setting`
- **Propósito**: Establece una configuración específica de la app.
- **Retorna**: `Result<(), String>`

### `backup_database`
- **Propósito**: Crea una copia de seguridad de la base de datos SQLite en una ruta objetivo.
- **Argumentos**: `target_path` (String).
- **Retorna**: `Result<(), String>`

### `export_data_csv`
- **Propósito**: Exporta datos de Inventario y Ventas a archivos CSV en un directorio objetivo.
- **Argumentos**: `target_dir` (String).
- **Retorna**: `Result<(), String>`

### `send_broadcast`
- **Propósito**: Envía un mensaje de difusión de WhatsApp a todos los clientes con información de contacto válida.
- **Argumentos**: `message` (String).
- **Retorna**: `Result<String, String>`
