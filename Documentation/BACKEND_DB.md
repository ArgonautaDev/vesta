# Documentación de Base de Datos Backend

Este documento describe el módulo de base de datos (`src-tauri/src/db.rs`), el cual maneja la inicialización de SQLite, migraciones de esquema y gestión de conexiones.

## Funciones

### `init_db`
- **Firma**: `pub fn init_db<P: AsRef<Path>>(path: P) -> Result<Connection>`
- **Propósito**: Inicializa la conexión a la base de datos y asegura que el esquema esté actualizado.
- **Comportamiento**:
    1. Abre una conexión a la base de datos SQLite en la `path` especificada.
    2. Ejecuta un lote de comandos SQL para crear tablas si no existen.
    3. Realiza migraciones secuencialmente para agregar nuevas columnas o tablas a medida que la aplicación evoluciona.
    4. Habilita llaves foráneas (`PRAGMA foreign_keys = ON;`).

## Esquema de Base de Datos (Tablas)

La aplicación utiliza las siguientes tablas:

### `ingredients` (Ingredientes)
- `id` (INTEGER PRIMARY KEY)
- `name` (TEXT NOT NULL)
- `quantity` (INTEGER DEFAULT 0) - Almacenado en gramos.
- `price_per_presentation` (REAL)
- `presentation_grams` (INTEGER)
- `price_per_gram` (REAL GENERATED ALWAYS AS ...)
- `provider` (TEXT)
- `is_active` (BOOLEAN DEFAULT 1)
- `min_stock` (INTEGER DEFAULT 0)
- `category` (TEXT DEFAULT 'Ingredient')
- `perishable_cap` (INTEGER) - Límite opcional para ítems perecederos.

### `products` (Productos)
- `id` (INTEGER PRIMARY KEY)
- `name` (TEXT NOT NULL)
- `price` (REAL NOT NULL)
- `creation_cost` (REAL DEFAULT 0)
- `is_active` (BOOLEAN DEFAULT 1)
- `tax_rate` (REAL DEFAULT 0.0)

### `product_ingredients`
Vincula productos con sus ingredientes o sub-productos (productos hijos).
- `product_id` (INTEGER, FK -> products.id)
- `ingredient_id` (INTEGER NULL, FK -> ingredients.id)
- `child_product_id` (INTEGER NULL, FK -> products.id)
- `quantity_grams` (INTEGER)

### `clients` (Clientes)
- `id` (INTEGER PRIMARY KEY)
- `name` (TEXT NOT NULL)
- `contact_info` (TEXT)
- `is_active` (BOOLEAN DEFAULT 1)
- `tags` (TEXT) - Etiquetas separadas por coma.
- `address` (TEXT) - Agregado vía migración para ubicación.

### `orders` (Órdenes)
- `id` (INTEGER PRIMARY KEY)
- `client_id` (INTEGER, FK -> clients.id)
- `total_amount_usd` (REAL)
- `total_amount_bs` (REAL)
- `exchange_rate` (REAL)
- `status` (TEXT DEFAULT 'Pending')
- `created_at` (DATETIME)
- `notes` (TEXT)
- `payment_method` (TEXT)
- `total_tax_usd` (REAL DEFAULT 0)
- `delivered_at` (DATETIME)

### `order_items`
- `id` (INTEGER PRIMARY KEY)
- `order_id` (INTEGER, FK -> orders.id)
- `product_id` (INTEGER, FK -> products.id)
- `quantity` (INTEGER)
- `unit_price_usd` (REAL)
- `subtotal_usd` (REAL)
- `tax_rate` (REAL DEFAULT 0)

### `exchange_rates` (Tasas de Cambio)
- `id` (INTEGER PRIMARY KEY)
- `rate_usd` (REAL)
- `rate_eur` (REAL DEFAULT 0)
- `rate_parallel` (REAL)
- `source` (TEXT)
- `fetched_at` (DATETIME)

### `settings` / `app_settings`
- `key` (TEXT PRIMARY KEY)
- `value` (TEXT)
- `description` (TEXT)

### `waste_logs` (Registro de Desperdicios)
- `id` (INTEGER PRIMARY KEY)
- `ingredient_id` (INTEGER NULL)
- `product_id` (INTEGER NULL)
- `quantity` (INTEGER)
- `reason` (TEXT)
- `created_at` (DATETIME)
- `loss_amount_usd` (REAL)

### `daily_closings` (Cierres Diarios)
- `id` (INTEGER PRIMARY KEY)
- `date` (TEXT)
- `total_sales_usd` (REAL)
- `total_sales_bs` (REAL)
- `sales_by_method` (TEXT JSON)
- `cash_count_usd` (REAL)
- `cash_count_bs` (REAL)
- `diff_usd` (REAL)
- `diff_bs` (REAL)
- `notes` (TEXT)
- `created_at` (DATETIME)

### `chat_messages`
Almacena el historial de chat de WhatsApp.
- `id` (INTEGER PRIMARY KEY)
- `phone_number` (TEXT NOT NULL)
- `sender` (TEXT NOT NULL) - 'user' o 'bot'
- `message_text` (TEXT)
- `has_media` (BOOLEAN DEFAULT 0)
- `media_type` (TEXT)
- `created_at` (DATETIME)

### `sessions` (Sesiones de WhatsApp)
- `phone_number` (TEXT PRIMARY KEY)
- `current_step` (TEXT)
- `temp_order_data` (TEXT JSON)
- `last_interaction` (DATETIME)
- `user_name` (TEXT)
- `needs_human_attention` (BOOLEAN DEFAULT 0)
