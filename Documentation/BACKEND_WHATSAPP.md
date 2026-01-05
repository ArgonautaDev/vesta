# Documentación del Bot de WhatsApp Backend

Este documento detalla la implementación del Bot de WhatsApp (`src-tauri/src/whatsapp/bot.rs`), que maneja interacciones automatizadas con clientes, toma de pedidos e integración con IA.

## Funciones Principales

### `process_webhook`
- **Firma**: `pub async fn process_webhook(db_path: PathBuf, app_handle: AppHandle, payload: WebhookPayload)`
- **Propósito**: Punto de entrada principal para procesar webhooks entrantes del proveedor de WhatsApp (ej. Waha/Gowalla).
- **Flujo**:
    1. Registra (log) los mensajes entrantes.
    2. Extrae el remitente (número de teléfono) y nombre.
    3. Recupera o crea una `WhatsAppSession` para el usuario.
    4. Almacena el mensaje del usuario en `chat_messages`.
    5. Determina el flujo lógico basado en `session.current_step`:
        - `INIT`: Inicia conversación.
        - `REGISTER_NAME`: Maneja registro de nombre.
        - `MENU`: Manejo del menú principal.
        - `MENU_DISPLAY`: Muestra el menú.
        - `ORDER_ADD`: Agrega ítems al carrito.
        - `CONFIRM`: Confirmación de orden.
        - Fallback AI: Si no hay estado estricto coincidente, delega a `handle_ai`.

### `handle_init`
- **Propósito**: Maneja el saludo inicial. Verifica si el cliente está registrado (tabla `clients`). Si no, solicita registro de nombre.

### `handle_register_name`
- **Propósito**: Guarda el nombre del usuario en la tabla `clients` y transiciona al menú principal.

### `handle_display_menu`
- **Propósito**: Obtiene productos activos de la base de datos y los muestra al usuario.

### `handle_confirm`
- **Propósito**: Finaliza la orden. Crea la transacción de la orden (`create_order_transaction`), limpia el carrito temporal, y envía el resumen de pago/factura.

### `create_order_transaction`
- **Propósito**: Función auxiliar para escribir la lista de `TempOrderItem` en las tablas `orders` y `order_items`. Calcula totales en USD y Bs.

### `handle_ai`
- **Firma**: `async fn handle_ai(...)`
- **Propósito**: Usa Google Gemini (vía `gemini-2.5-flash-lite`) para manejar consultas de lenguaje natural.
- **Mecanismo**:
    1. Construye un prompt incluyendo:
        - Historial de Chat (últimos 10 mensajes).
        - Estado de Cocina (simulado o real).
        - Menú Completo (JSON).
        - Memoria del Cliente.
    2. Envía petición a la API de Gemini.
    3. Parsea la respuesta. La IA puede retornar:
        - Texto plano (conversación).
        - JSON estructurado con acciones (`ADD_TO_CART`, `CONFIRM_ORDER`).
    4. Ejecuta la acción JSON si está presente (ej. agregar ítems a `session.temp_order_data`).

### `get_active_products`
- **Propósito**: Auxiliar para obtener lista de productos activos para la IA o visualización del Menú.

## Estructuras

### `WhatsAppSession`
Rastrea el estado del usuario.
- `phone_number`: String
- `current_step`: String (ej. 'INIT', 'MENU')
- `temp_order_data`: String (JSON de `TempOrderData`)
- `last_interaction`: i64 (Timestamp)
- `user_name`: Option<String>
- `needs_human_attention`: bool

### `WebhookPayload`
Estructura que coincide con el payload JSON enviado por el servicio API HTTP de WhatsApp.

### `TempOrderData` / `TempOrderItem`
Estructuras usadas para mantener el carrito de compras en memoria/sesión antes de que la orden sea finalizada.
