use crate::whatsapp::models::{
    LocationPayload, TempOrderData, TempOrderItem, WebhookPayload, WhatsAppSession,
};
use crate::whatsapp::{client, db};
use rusqlite::{params, Connection, OptionalExtension};
use std::path::PathBuf;
use tauri::{AppHandle, Emitter};

pub async fn process_webhook(
    db_path: PathBuf,
    key: String,
    app_handle: AppHandle,
    payload: WebhookPayload,
) {
    let msg = payload.payload;
    if msg.from.contains("status") {
        return;
    }

    // Ignore messages from self (STOP INFINITE LOOPS)
    if msg.fromMe.unwrap_or(false) {
        return;
    }

    let sender = msg.from.clone();
    let text = msg.body.unwrap_or_default().trim().to_string();
    let has_media = msg.hasMedia;
    let location = msg.location;

    // Filter empty messages unless they have media or location
    if text.is_empty() && !has_media && location.is_none() {
        return;
    }

    log::info!(
        "📩 New WhatsApp Message from {}: {} (Media: {}, Loc: {})",
        sender,
        text,
        has_media,
        location.is_some()
    );

    let conn = match crate::db::open_connection(&db_path, &key) {
        Ok(c) => c,
        Err(e) => {
            log::error!("❌ Failed to open DB: {}", e);
            return;
        }
    };

    // Log Incoming Message
    let media_type = if has_media { Some("unknown") } else { None }; // WaHa payload might differ, keeping simple
    if let Err(e) = db::log_message(&conn, &sender, "user", &text, has_media, media_type) {
        log::error!("❌ Failed to log message: {}", e);
    }

    let mut session = match db::get_session(&conn, &sender) {
        Ok(Some(s)) => s,
        Ok(None) => match db::create_session(&conn, &sender) {
            Ok(s) => s,
            Err(e) => {
                log::error!("❌ Create session failed: {}", e);
                return;
            }
        },
        Err(e) => {
            log::error!("❌ Fetch session failed: {}", e);
            return;
        }
    };

    // GLOBAL RESET COMMANDS
    let normalize_text = text.to_lowercase();
    if normalize_text == "hola" || normalize_text == "inicio" {
        session.current_step = "INIT".to_string();
    } else if normalize_text == "menu" || normalize_text == "menú" {
        session.current_step = "MENU_DISPLAY".to_string();
    } else if normalize_text == "estatus"
        || normalize_text == "status"
        || normalize_text == "mi pedido"
        || normalize_text == "pedido"
    {
        session.current_step = "CHECK_STATUS".to_string();
    }

    // PROCESS LOGIC (Synchronous DB Ops)
    // Returns: (Response Message to Send, Next Step to Save)
    let logic_result: (Option<String>, Option<String>) = match session.current_step.as_str() {
        "INIT" => handle_init(&conn, &sender, &text, &mut session),
        "MENU_DISPLAY" => handle_display_menu(&conn, &sender, &mut session),
        "REGISTER_NAME" => handle_register_name(&conn, &sender, &text),
        "REGISTER_LOCATION" => handle_register_location(&conn, &sender, &text, location),
        "SUGGESTION" => handle_suggestion(&conn, &sender, &text, &mut session),
        "MENU" => handle_menu(&conn, &sender, &text, &mut session),
        "QUANTITY" => handle_quantity(&sender, &text, &mut session),
        "CONFIRM" => handle_confirm(&conn, &app_handle, &sender, &text, &mut session),
        "AWAITING_PAYMENT" => handle_payment(&conn, &sender, has_media, &text),
        "CHECK_STATUS" => handle_status(&conn, &sender),
        "SURVEY" => handle_survey(&conn, &sender, &text),
        _ => handle_ai(&db_path, &key, &sender, &text, &mut session).await,
    };

    // AI FALLBACK CHECK
    let (response_text, next_step) = if let Some(ref step) = logic_result.1 {
        if step == "TRY_AI" {
            handle_ai(&db_path, &key, &sender, &text, &mut session).await
        } else {
            logic_result
        }
    } else {
        logic_result
    };

    // ASYNC I/O (Network Ops) - Conn is NOT borrowed here
    if let Some(msg_body) = response_text {
        // Intercept Special Interactive Messages
        if msg_body.starts_with("__BUTTONS__:") {
            let json_str = &msg_body["__BUTTONS__:".len()..];
            // Parse JSON
            if let Ok(val) = serde_json::from_str::<serde_json::Value>(json_str) {
                let text = val["text"].as_str().unwrap_or_default();
                let fallback = val["fallback"].as_str().unwrap_or(text);
                let buttons: Vec<String> = val["buttons"]
                    .as_array()
                    .unwrap_or(&vec![])
                    .iter()
                    .map(|b| b.as_str().unwrap_or_default().to_string())
                    .collect();

                if let Err(e) = client::send_buttons(&sender, text, buttons).await {
                    log::warn!("⚠️ Interactive Message Failed ({}). Fallback to text.", e);
                    if let Err(e2) = client::send_message(&sender, fallback).await {
                        log::error!("❌ Failed to send fallback message: {}", e2);
                    }
                }
            } else {
                log::error!("❌ Failed to parse internal buttons JSON");
                let _ = client::send_message(&sender, "⚠️ Error interno de menú.").await;
            }
        } else {
            if let Err(e) = client::send_message(&sender, &msg_body).await {
                log::error!("❌ Failed to send WhatsApp message: {}", e);
            }
        }
    }

    // UPDATE SESSION
    if let Some(step) = next_step {
        session.current_step = step;
        if let Err(e) = db::update_session(&conn, &session) {
            log::error!("❌ Update session failed: {}", e);
        }
    }
}

// --- Logic Handlers (Synchronous) ---

fn handle_init(
    conn: &Connection,
    sender: &str,
    _text: &str,
    session: &mut WhatsAppSession,
) -> (Option<String>, Option<String>) {
    // 1. Check Store Status
    let is_open: bool = conn
        .query_row(
            "SELECT value FROM app_settings WHERE key = 'store_status'",
            [],
            |row| {
                let val: String = row.get(0)?;
                Ok(val == "OPEN")
            },
        )
        .unwrap_or(true);

    if !is_open {
        return (Some("🔴 *Lo sentimos, la tienda está cerrada ahora.*\n\nHorario de atención: Vie-Dom 8am - 6pm.".to_string()), None);
    }

    // 2. Check if Client Exists
    let client_id: Option<i64> = conn
        .query_row(
            "SELECT id FROM clients WHERE contact_info = ?",
            [sender],
            |row| row.get(0),
        )
        .optional()
        .unwrap_or(None);

    if client_id.is_none() {
        return (Some("👋 *Bienvenido a Masafina!* 🍞\n\nVeo que eres nuevo por aquí.\n\n👤 *Por favor escribe tu Nombre y Apellido:*".to_string()), Some("REGISTER_NAME".to_string()));
    }

    // Fetch Name
    let client_name: String = conn
        .query_row(
            "SELECT name FROM clients WHERE id = ?",
            [client_id.unwrap()],
            |r| r.get(0),
        )
        .unwrap_or("Cliente".to_string());

    // 3. Smart Suggestion Logic
    // Find most frequent product in last 10 orders
    let favorite_product: Option<(i64, String, f64)> = conn
        .query_row(
            "SELECT p.id, p.name, p.price, COUNT(oi.product_id) as freq 
         FROM order_items oi
         JOIN orders o ON o.id = oi.order_id
         JOIN products p ON p.id = oi.product_id
         WHERE o.client_id = ?1
         GROUP BY p.id
         ORDER BY freq DESC
         LIMIT 1",
            [client_id.unwrap()],
            |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
        )
        .optional()
        .unwrap_or(None);

    if let Some((pid, pname, price)) = favorite_product {
        // Save to temp data for potential quick add
        let mut data: TempOrderData =
            serde_json::from_str(&session.temp_order_data).unwrap_or_default();
        data.pending_selection = Some(pid.to_string());
        session.temp_order_data = serde_json::to_string(&data).unwrap();

        return (
             Some(format!("👋 Hola *{}*! Que bueno verte de nuevo.\n\n⭐ ¿Te gustaría pedir tu habitual *{}* (${:.2})?\n\nResponde *SI* para agregarlo, o escribe *MENU* para ver todo.", client_name, pname, price)),
             Some("SUGGESTION".to_string())
         );
    }

    // 4. Default Menu Flow
    let products = get_active_products(conn);
    if products.is_empty() {
        return (
            Some("🔌 *Mantenimiento*: No hay productos disponibles en este momento.".to_string()),
            None,
        );
    }

    let mut buttons = Vec::new();
    let menu_text_for_buttons = format!(
        "👋 Hola *{}*! Que bueno verte de nuevo.\n\n🧐 *Menú del Día*:",
        client_name
    );

    // For text fallback
    let mut text_fallback = format!(
        "👋 Hola *{}*! Que bueno verte de nuevo.\n\n🧐 *Menú del Día*:\n",
        client_name
    );
    for prod in &products {
        text_fallback.push_str(&format!("\n{}️⃣ {} - ${:.2}", prod.id, prod.name, prod.price));
        buttons.push(format!("{} - ${:.2}", prod.name, prod.price));
        // Note: Button text limit is 20 chars usually. Risk of failure.
        // Let's use ID or short name.
    }
    text_fallback.push_str("\n\n_Escribe el número de tu opción._");

    // Construct Special Payload for process_webhook to handle
    // If buttons are too many (>3), WaHa might fail or use list.
    // WaHa supports Lists?
    // Let's stick to Text Fallback if buttons > 3 for now, or use List logic.
    // If > 3 products, buttons are bad UX anyway.
    if products.len() <= 3 {
        let payload = serde_json::json!({
            "text": menu_text_for_buttons,
            "buttons": buttons,
            "fallback": text_fallback
        });
        (
            Some(format!("__BUTTONS__:{}", payload.to_string())),
            Some("MENU".to_string()),
        )
    } else {
        (Some(text_fallback), Some("MENU".to_string()))
    }
}

// Separate function for Explicit Menu Request (skips suggestion)
fn handle_display_menu(
    conn: &Connection,
    sender: &str,
    _session: &mut WhatsAppSession,
) -> (Option<String>, Option<String>) {
    // Fetch Name
    let client_name: String = conn
        .query_row(
            "SELECT name FROM clients WHERE contact_info = ?",
            [sender],
            |r| r.get(0),
        )
        .unwrap_or("Cliente".to_string());

    let products = get_active_products(conn);
    if products.is_empty() {
        return (
            Some("🔌 *Mantenimiento*: No hay productos disponibles.".to_string()),
            None,
        );
    }

    let mut buttons = Vec::new();
    let menu_text_for_buttons = format!("👋 Hola *{}*! Aquí tienes nuestro menú:", client_name);

    let mut text_fallback = format!("👋 Hola *{}*! Aquí tienes nuestro menú:\n", client_name);
    for prod in &products {
        text_fallback.push_str(&format!("\n{}️⃣ {} - ${:.2}", prod.id, prod.name, prod.price));
        buttons.push(format!("{} - ${:.2}", prod.name, prod.price));
    }
    text_fallback.push_str("\n\n_Escribe el número de tu opción._");

    if products.len() <= 3 {
        let payload = serde_json::json!({
            "text": menu_text_for_buttons,
            "buttons": buttons,
            "fallback": text_fallback
        });
        (
            Some(format!("__BUTTONS__:{}", payload.to_string())),
            Some("MENU".to_string()),
        )
    } else {
        (Some(text_fallback), Some("MENU".to_string()))
    }
}

fn handle_suggestion(
    conn: &Connection,
    _sender: &str,
    text: &str,
    session: &mut WhatsAppSession,
) -> (Option<String>, Option<String>) {
    let input = text.trim().to_uppercase();

    if input == "SI" || input == "SÍ" || input == "YES" {
        // Retrieve pending selection from Init
        let data: TempOrderData =
            serde_json::from_str(&session.temp_order_data).unwrap_or_default();
        if let Some(pid_str) = data.pending_selection {
            // Go to Quantity OR assume 1?
            // Best to ask quantity or confirm 1. Let's ask quantity to be safe/upsell.
            let pid = pid_str.parse::<i64>().unwrap_or(0);
            let pname: String = conn
                .query_row("SELECT name FROM products WHERE id = ?", [pid], |r| {
                    r.get(0)
                })
                .unwrap_or("Producto".to_string());

            return (
                Some(format!(
                    "👍 Excelente elección: *{}*.\n\n¿Cuántos deseas ordenar?",
                    pname
                )),
                Some("QUANTITY".to_string()),
            );
        }
    }

    // New AI Fallback for Suggestion
    // If they said something else (not SI), try to understand it as a question
    // BUT we must clear the pending selection first?
    // If we go to AI, session stays in SUGGESTION?
    // If AI answers "We have burgers", user is still in SUGGESTION.
    // Next "SI" will still order the suggestion. That is acceptable.
    // If they say "NO", we should show menu.
    if input == "NO" {
        // Show Menu (logic similar to default fallback)
        let products = get_active_products(conn);
        let mut menu_msg = "🧐 *Menú Completo*:\n".to_string();
        for prod in &products {
            menu_msg.push_str(&format!("\n{}️⃣ {} - ${:.2}", prod.id, prod.name, prod.price));
        }
        menu_msg.push_str("\n\n_Escribe el número de tu opción._");

        let mut data: TempOrderData =
            serde_json::from_str(&session.temp_order_data).unwrap_or_default();
        data.pending_selection = None;
        session.temp_order_data = serde_json::to_string(&data).unwrap();

        return (Some(menu_msg), Some("MENU".to_string()));
    }

    (None, Some("TRY_AI".to_string()))
}

fn handle_register_name(
    conn: &Connection,
    sender: &str,
    text: &str,
) -> (Option<String>, Option<String>) {
    if text.len() < 3 {
        return (
            Some(
                "⚠️ El nombre es muy corto. Por favor escribe tu *Nombre y Apellido*.".to_string(),
            ),
            None,
        );
    }

    // Create Client
    let exists: bool = conn
        .query_row(
            "SELECT 1 FROM clients WHERE contact_info = ?",
            [sender],
            |_| Ok(true),
        )
        .optional()
        .unwrap_or(None)
        .unwrap_or(false);

    if !exists {
        let _ = conn.execute(
            "INSERT INTO clients (name, contact_info) VALUES (?, ?)",
            params![text, sender],
        );
    } else {
        let _ = conn.execute(
            "UPDATE clients SET name = ? WHERE contact_info = ?",
            params![text, sender],
        );
    }

    (Some(format!("✨ Un gusto, *{}*.\n\n📍 Por último, envíanos tu *Ubicación Actual* usando el clip 📎 de WhatsApp.\n\n_O escribe *SALTAR* si prefieres no decirnos._", text)), Some("REGISTER_LOCATION".to_string()))
}

fn handle_register_location(
    conn: &Connection,
    sender: &str,
    text: &str,
    location: Option<LocationPayload>,
) -> (Option<String>, Option<String>) {
    if let Some(loc) = location {
        // Guardar lat, lng
        let addr_str = format!("Lat: {}, Lng: {}", loc.latitude, loc.longitude);
        let _ = conn.execute(
            "UPDATE clients SET address = ? WHERE contact_info = ?",
            params![addr_str, sender],
        );

        // Auto-transition to Menu
        let products = get_active_products(conn);
        let mut menu_msg = "✅ *Ubicación Guardada!*\n\n🧐 *Menú del Día*:\n".to_string();
        for prod in &products {
            menu_msg.push_str(&format!("\n{}️⃣ {} - ${:.2}", prod.id, prod.name, prod.price));
        }
        menu_msg.push_str("\n\n_Escribe el número de tu opción._");

        return (Some(menu_msg), Some("MENU".to_string()));
    }

    let input = text.trim().to_uppercase();
    if input == "SALTAR" || input == "SKIP" {
        // Auto-transition to Menu
        let products = get_active_products(conn);
        let mut menu_msg = "👍 Entendido.\n\n🧐 *Menú del Día*:\n".to_string();
        for prod in &products {
            menu_msg.push_str(&format!("\n{}️⃣ {} - ${:.2}", prod.id, prod.name, prod.price));
        }
        menu_msg.push_str("\n\n_Escribe el número de tu opción._");
        return (Some(menu_msg), Some("MENU".to_string()));
    }

    (
        Some(
            "⚠️ Por favor envía una *Ubicación* válida (📎 -> Ubicación) o escribe *SALTAR*."
                .to_string(),
        ),
        None,
    )
}

fn handle_menu(
    conn: &Connection,
    _sender: &str,
    text: &str,
    session: &mut WhatsAppSession,
) -> (Option<String>, Option<String>) {
    let selection_id = text.parse::<i64>().unwrap_or(0);

    let product_name: Option<String> = conn
        .query_row(
            "SELECT name FROM products WHERE id = ?1 AND is_active = 1",
            [selection_id],
            |row| row.get(0),
        )
        .optional()
        .unwrap_or(None);

    match product_name {
        Some(name) => {
            let mut data: TempOrderData =
                serde_json::from_str(&session.temp_order_data).unwrap_or_default();
            data.pending_selection = Some(selection_id.to_string());
            session.temp_order_data = serde_json::to_string(&data).unwrap();

            (
                Some(format!(
                    "👍 Has seleccionado: *{}*.\n\n¿Cuántos deseas ordenar?",
                    name
                )),
                Some("QUANTITY".to_string()),
            )
        }

        None => (None, Some("TRY_AI".to_string())),
    }
}

fn handle_quantity(
    _sender: &str,
    text: &str,
    session: &mut WhatsAppSession,
) -> (Option<String>, Option<String>) {
    let qty = text.parse::<i64>().unwrap_or(0);
    if qty <= 0 {
        return (None, Some("TRY_AI".to_string()));
    }

    let mut data: TempOrderData =
        serde_json::from_str(&session.temp_order_data).unwrap_or_default();

    if let Some(pid_str) = &data.pending_selection {
        let pid = pid_str.parse::<i64>().unwrap_or(0);
        let mut items = data.items.clone().unwrap_or_default();
        items.push(TempOrderItem {
            product_id: pid,
            quantity: qty,
            note: None,
            product_name: None,
            unit_price: None,
        });

        data.items = Some(items);
        data.pending_selection = None;
        session.temp_order_data = serde_json::to_string(&data).unwrap();

        (Some("✅ Agregado.\n\nEscribe *SI* para pedir algo más.\nEscribe *CONFIRMAR* para finalizar.".to_string()), Some("CONFIRM".to_string()))
    } else {
        (None, Some("INIT".to_string()))
    }
}

fn handle_confirm(
    conn: &Connection,
    app_handle: &AppHandle,
    sender: &str,
    text: &str,
    session: &mut WhatsAppSession,
) -> (Option<String>, Option<String>) {
    let input = text.to_uppercase();

    if input.contains("SI") || input.contains("SÍ") {
        // Show menu again
        let products = get_active_products(conn);
        let mut menu_msg = "🧐 *Menú*:\n".to_string();
        for prod in &products {
            menu_msg.push_str(&format!("\n{}️⃣ {} - ${:.2}", prod.id, prod.name, prod.price));
        }
        menu_msg.push_str("\n\n_Escribe el número de tu opción._");
        return (Some(menu_msg), Some("MENU".to_string()));
    }

    if input.contains("CONFIRMAR") || input.contains("FIN") {
        let data: TempOrderData =
            serde_json::from_str(&session.temp_order_data).unwrap_or_default();
        let items = data.items.unwrap_or_default();

        if items.is_empty() {
            return (
                Some("🛒 Tu carrito está vacío.".to_string()),
                Some("INIT".to_string()),
            );
        }

        match create_order_transaction(conn, sender, &items) {
            Ok((order_id, total_usd, _total_bs)) => {
                let mut summary_lines = Vec::new();
                for item in &items {
                    let name: String = conn
                        .query_row(
                            "SELECT name FROM products WHERE id = ?",
                            [item.product_id],
                            |r| r.get(0),
                        )
                        .unwrap_or("Producto".to_string());
                    summary_lines.push(format!("• {} x {}", name, item.quantity));
                }

                let invoice = format!(
                    "🧾 *Resumen de Pedido #{}*\n\n{}\n\n💰 *Total a Pagar: ${:.2}*\n\n📲 *Pago Móvil:*\nC.I: 12.345.678\nTel: 0414-1234567\nBanco: Venezuela\n\n📸 *Por favor envía una captura de pantalla de tu pago para verificar.*",
                    order_id,
                    summary_lines.join("\n"),
                    total_usd
                );

                session.temp_order_data = "{}".to_string();
                app_handle.emit("order_update", ()).unwrap_or(());
                return (Some(invoice), Some("AWAITING_PAYMENT".to_string()));
            }
            Err(e) => {
                log::error!("Failed to create order: {}", e);
                return (
                    Some("❌ Error procesando el pedido. Intenta de nuevo.".to_string()),
                    Some("INIT".to_string()),
                );
            }
        }
    }

    (None, Some("TRY_AI".to_string()))
}

fn handle_payment(
    _conn: &Connection,
    _sender: &str,
    has_media: bool,
    _text: &str,
) -> (Option<String>, Option<String>) {
    if has_media {
        // Logic to update order status would go here
        (Some("✅ *Comprobante Recibido*\n\nEstamos verificando tu pago. Te avisaremos cuando tu orden salga a despacho. 🛵\n\nGracias por elegir Masafina!".to_string()), Some("INIT".to_string()))
    } else {
        (Some("⏳ Esperando comprobante...\n\nPor favor envía la *IMAGEN* de la captura de transferencia.".to_string()), None)
    }
}

fn handle_status(conn: &Connection, sender: &str) -> (Option<String>, Option<String>) {
    let client_id: Option<i64> = conn
        .query_row(
            "SELECT id FROM clients WHERE contact_info = ?",
            [sender],
            |r| r.get(0),
        )
        .optional()
        .unwrap_or(None);

    if client_id.is_none() {
        return (
            Some("⚠️ No tienes pedidos recientes o no estás registrado.".to_string()),
            Some("INIT".to_string()),
        );
    }

    let status_res: Option<(i64, String)> = conn
        .query_row(
            "SELECT id, status FROM orders WHERE client_id = ? ORDER BY id DESC LIMIT 1",
            [client_id.unwrap()],
            |r| Ok((r.get(0)?, r.get(1)?)),
        )
        .optional()
        .unwrap_or(None);

    match status_res {
        Some((id, stat)) => {
            let msg = match stat.as_str() {
                "Pending" => format!(
                    "🕒 Tu Orden *#{}* ha sido recibida y está *Pendiente* de verificación.",
                    id
                ),
                "PaymentPending" => format!(
                    "⏳ Tu Orden *#{}* está en *Verificación de Pago*.\n\nPor favor espera unos minutos mientras confirmamos tu transferencia.",
                    id
                ),
                "PaymentVerified" => format!(
                    "💲 El Pago de tu Orden *#{}* ha sido *Verificado*.\n\nPronto comenzaremos a prepararla.",
                    id
                ),
                "In Process" => format!("👨‍🍳 Tu Orden *#{}* se está *Preparando* en la cocina.", id),
                "Completed" => format!(
                    "✅ Tu Orden *#{}* está *Lista* y preparada para salir/entrega.",
                    id
                ),
                "Delivered" => format!("🛵 Tu Orden *#{}* ha sido *Entregada*.", id),
                "Paid" => format!("💲 Tu Orden *#{}* está Pagada y en espera de cocina.", id),
                _ => format!("ℹ️ Estado de Orden *#{}*: {}", id, stat),
            };
            (Some(msg), Some("INIT".to_string()))
        }
        None => (
            Some("⚠️ No se encontraron pedidos recientes.".to_string()),
            Some("INIT".to_string()),
        ),
    }
}

fn handle_survey(conn: &Connection, sender: &str, text: &str) -> (Option<String>, Option<String>) {
    let rating = text.trim().parse::<i32>().unwrap_or(0);

    if rating >= 1 && rating <= 5 {
        let client_id: i64 = conn
            .query_row(
                "SELECT id FROM clients WHERE contact_info = ?",
                [sender],
                |r| r.get(0),
            )
            .unwrap_or(0);

        if client_id > 0 {
            // Update the most recently delivered order that hasn't been rated (or just the last delivered)
            // Ideally we check if rating is null, but last delivered is probably the target.
            let _ = conn.execute(
                "UPDATE orders SET rating = ?1 WHERE client_id = ?2 AND status = 'Delivered' ORDER BY id DESC LIMIT 1",
                params![rating, client_id],
            );
        }

        return (
            Some("🎉 ¡Muchas gracias por tu opinión! Nos ayuda a mejorar. ❤️".to_string()),
            Some("INIT".to_string()),
        );
    }

    let normalize = text.to_lowercase();
    if normalize == "menu" || normalize == "hola" {
        return (
            Some("Entendido. Pasando al menú...".to_string()),
            Some("INIT".to_string()),
        );
    }

    (
        Some(
            "Por favor responde con un número del *1 al 5* para calificar tu experiencia."
                .to_string(),
        ),
        None,
    )
}

// --- DB Helpers ---

async fn handle_ai(
    db_path: &PathBuf,
    key: &str,
    sender: &str,
    text: &str,
    session: &mut WhatsAppSession,
) -> (Option<String>, Option<String>) {
    // 1. Check for API Key
    let api_key = std::env::var("GEMINI_API_KEY").unwrap_or_default();
    if api_key.is_empty() {
        return (
            Some("🤖 Error de configuración: Falta API Key.".to_string()),
            None,
        );
    }

    let conn = match crate::db::open_connection(db_path, key) {
        Ok(c) => c,
        Err(_) => return (Some("⚠️ Error interno de base de datos.".to_string()), None),
    };

    // 2. Fetch Context Data
    // A. Chat History (Last 10 messages)
    let history = db::get_chat_history(&conn, sender, 10).unwrap_or_default();

    // B. Menu / Products (Extended)
    let products = get_active_products(&conn);
    let menu_json = serde_json::to_string(&products).unwrap_or_default();

    // C. Customer Memory (Last Order)
    let last_order = db::get_last_order_by_client(&conn, sender).unwrap_or(None);
    let memory_context = if let Some(order_summary) = last_order {
        format!(
            "El cliente pidió anteriormente: {}. Si dice 'lo de siempre', se refiere a esto.",
            order_summary
        )
    } else {
        "Es un cliente nuevo o sin pedidos recientes.".to_string()
    };

    // D. Inventory/Wait Time (Mocked for now, can be real later)
    let kitchen_status = "La cocina tiene una demora normal de 15-20 mins.";

    // 3. Construct System Prompt
    let system_instructions = format!(
        r#"Eres el asistente virtual 'Masafina AI' de una hamburguesería premium.
**TU OBJETIVO:** Atender al cliente como un mesero humano experto, tomar pedidos y resolver dudas.

**CONTEXTO ACTUAL:**
- **Historial de Chat:**
{history}
- **Memoria del Cliente:** {memory_context}
- **Estado Cocina:** {kitchen_status}
- **Menú Completo (JSON):**
{menu_json}

**REGLAS DE INTERACCIÓN:**
1. **NO uses comandos rígidos.** Entiende el lenguaje natural (ej. "Dame dos vestas sin tomate").
2. **Prioridad de Venta (Matriz BCG):** Recomienda primero productos 'Estrella' (Alta venta/margen), luego 'Incógnitas'.
   - Si piden recomendación: "¡Tienes que probar la Vesta Burger! Es nuestra estrella."
3. **Stickers/Audios:** Si el usuario envía un sticker (ver historial), reacciona brevemente o ignóralo si no aporta.
4. **Manejo de Errores/Handoff:** Si el cliente pregunta algo muy complejo, está molesto, o pide hablar con dueño:
   - RESPONDE: "dame un momento" (exactamente así en minúsculas o variantes).
   - Esto activará una alerta al humano.
5. **Formato de Salida (IMPORTANTE):**
   - Si es solo charla: Responde texto plano amable y corto.
   - Si el cliente QUIERE PEDIR o CONFIRMAR ALGO, tu respuesta DEBE ser un JSON puro con este formato:
   ```json
   {{
      "action": "ADD_TO_CART", 
      "items": [
         {{"id": 123, "quantity": 1, "note": "sin tomate"}}
      ],
      "reply": "Texto para confirmar al usuario"
   }}
   ```
   - Si el cliente confirma el pedido final:
   ```json
   {{ "action": "CONFIRM_ORDER", "reply": "¡Perfecto! Procesando tu pedido..." }}
   ```
   
**INPUT USUARIO:** "{text}"
"#,
        history = history,
        memory_context = memory_context,
        kitchen_status = kitchen_status,
        menu_json = menu_json,
        text = text
    );

    // 4. Call Gemini
    let client = reqwest::Client::new();
    // Using flash-lite as primary for speed/cost
    let model = "gemini-2.5-flash-lite";
    let url = format!(
        "https://generativelanguage.googleapis.com/v1beta/models/{}:generateContent?key={}",
        model, &api_key
    );

    let body = serde_json::json!({
        "contents": [{
            "parts": [{"text": &system_instructions}]
        }]
    });

    // ... (Send Request & Parse Logic Similar to before but handling JSON output) ...
    // NOTE: Simplified error handling for brevity in this replacement block

    match client.post(&url).json(&body).send().await {
        Ok(res) => {
            if res.status().is_success() {
                let json: serde_json::Value = res.json().await.unwrap_or_default();
                if let Some(content) = json["candidates"][0]["content"]["parts"][0]["text"].as_str()
                {
                    let clean_content = content
                        .replace("```json", "")
                        .replace("```", "")
                        .trim()
                        .to_string();

                    // Try parsing as JSON action
                    if let Ok(action_json) =
                        serde_json::from_str::<serde_json::Value>(&clean_content)
                    {
                        // Handle Actions
                        match action_json["action"].as_str() {
                            Some("ADD_TO_CART") => {
                                // 1. Parse existing cart
                                let mut current_cart: crate::whatsapp::models::TempOrderData =
                                    serde_json::from_str(&session.temp_order_data)
                                        .unwrap_or_default();

                                // 2. Add new items
                                if let Some(items) = action_json["items"].as_array() {
                                    for item in items {
                                        let id = item["id"].as_i64().unwrap_or(0);
                                        let qty = item["quantity"].as_i64().unwrap_or(1);
                                        let note = item["note"].as_str().map(|s| s.to_string());

                                        // Simple lookup
                                        let prod_name = products
                                            .iter()
                                            .find(|p| p.id == id)
                                            .map(|p| p.name.clone())
                                            .unwrap_or(format!("Item #{}", id));
                                        let prod_price = products
                                            .iter()
                                            .find(|p| p.id == id)
                                            .map(|p| p.price)
                                            .unwrap_or(0.0);

                                        // Ensure items vector is initialized
                                        if current_cart.items.is_none() {
                                            current_cart.items = Some(Vec::new());
                                        }

                                        if let Some(ref mut items_vec) = current_cart.items {
                                            items_vec.push(
                                                crate::whatsapp::models::TempOrderItem {
                                                    product_id: id,
                                                    quantity: qty, // i64 matches model now
                                                    note,
                                                    product_name: Some(prod_name),
                                                    unit_price: Some(prod_price),
                                                },
                                            );
                                        }
                                    }
                                }

                                // 3. Save to Session
                                session.temp_order_data = serde_json::to_string(&current_cart)
                                    .unwrap_or_else(|_| "{}".to_string());
                                let _ = db::update_session(&conn, session);

                                // Return the reply to user
                                if let Some(reply) = action_json["reply"].as_str() {
                                    return (Some(reply.to_string()), None);
                                }
                            }
                            Some("CONFIRM_ORDER") => {
                                return (
                                    Some(
                                        action_json["reply"]
                                            .as_str()
                                            .unwrap_or("Procesando...")
                                            .to_string(),
                                    ),
                                    Some("CONFIRM".to_string()),
                                );
                            }
                            _ => return (Some(clean_content), None), // Should be just text if action unknown
                        }
                    }

                    // Logic for "dame un momento" handoff check
                    if clean_content.to_lowercase().contains("dame un momento") {
                        // Trigger Handoff
                        let _ = db::set_needs_attention(&conn, sender, true);
                        // We can also emit event here if we pass app_handle equivalent or handle it elsewhere
                    }

                    return (Some(clean_content), None);
                }
            }
        }
        Err(e) => log::error!("AI Request Failed: {}", e),
    }

    (
        Some("Lo siento, tuve un problema de conexión. ¿Me repites?".to_string()),
        None,
    )
}

#[derive(serde::Serialize)]
struct Product {
    id: i64,
    name: String,
    price: f64,
    description: String, // Added for context
    is_star: bool,       // BCG Matrix
}

fn get_active_products(conn: &Connection) -> Vec<Product> {
    let mut stmt = conn
        .prepare("SELECT id, name, price FROM products WHERE is_active = 1 ORDER BY id")
        .unwrap();

    // Note: We don't have description/is_star columns yet, so we treat defaults.
    // In next steps we should add these columns to DB.

    let iter = stmt
        .query_map([], |row| {
            Ok(Product {
                id: row.get(0)?,
                name: row.get(1)?,
                price: row.get(2)?,
                description: "Deliciosa opción".to_string(),
                is_star: false,
            })
        })
        .unwrap();

    iter.filter_map(Result::ok).collect()
}

fn create_order_transaction(
    conn: &Connection,
    phone: &str,
    items: &[TempOrderItem],
) -> Result<(i64, f64, f64), String> {
    // 1. Get Client ID (Must Check Logic Here, should already exist if flow followed)
    // But if they typed RESET in middle, maybe not?
    // We already handle get-or-create inside here to be safe
    let client_id: i64 = match conn
        .query_row(
            "SELECT id FROM clients WHERE contact_info = ?",
            [phone],
            |r| r.get(0),
        )
        .optional()
        .unwrap()
    {
        Some(id) => id,
        None => {
            // Fallback for weird edge cases
            conn.execute(
                "INSERT INTO clients (name, contact_info) VALUES (?, ?)",
                params!["Cliente WhatsApp", phone],
            )
            .unwrap();
            conn.last_insert_rowid()
        }
    };

    // 2. Get Exchange Rate
    let rate: f64 = conn
        .query_row(
            "SELECT rate_usd FROM exchange_rates ORDER BY fetched_at DESC LIMIT 1",
            [],
            |r| r.get(0),
        )
        .unwrap_or(1.0);

    // 3. Calculate Totals
    let mut total_usd = 0.0;

    // We need to re-fetch prices to be secure
    let mut final_items = Vec::new();

    for item in items {
        let price: f64 = conn
            .query_row(
                "SELECT price FROM products WHERE id = ?",
                [item.product_id],
                |r| r.get(0),
            )
            .unwrap_or(0.0);
        let subtotal = price * item.quantity as f64;
        total_usd += subtotal;
        final_items.push((item.product_id, item.quantity, price, subtotal));
    }

    let total_bs = total_usd * rate;

    // 4. Insert Order
    conn.execute(
        "INSERT INTO orders (client_id, total_amount_usd, total_amount_bs, exchange_rate, status, notes, payment_method) VALUES (?1, ?2, ?3, ?4, 'Pending', 'Pedido via Bot', 'Pago Movil')",
        params![client_id, total_usd, total_bs, rate]
    ).map_err(|e| e.to_string())?;

    let order_id = conn.last_insert_rowid();

    // 5. Insert Items
    for (pid, qty, price, subtotal) in final_items {
        conn.execute(
            "INSERT INTO order_items (order_id, product_id, quantity, unit_price_usd, subtotal_usd) VALUES (?1, ?2, ?3, ?4, ?5)",
            params![order_id, pid, qty, price, subtotal]
        ).map_err(|e| e.to_string())?;
    }

    Ok((order_id, total_usd, total_bs))
}
