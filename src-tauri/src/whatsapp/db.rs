use crate::whatsapp::models::WhatsAppSession;
use rusqlite::{Connection, OptionalExtension};

pub fn get_session(
    conn: &Connection,
    phone_number: &str,
) -> Result<Option<WhatsAppSession>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT phone_number, current_step, temp_order_data, last_interaction, created_at 
         FROM whatsapp_sessions 
         WHERE phone_number = ?1",
        )
        .map_err(|e| e.to_string())?;

    stmt.query_row([phone_number], |row| {
        Ok(WhatsAppSession {
            phone_number: row.get(0)?,
            current_step: row.get(1)?,
            temp_order_data: row.get(2)?,
            last_interaction: row.get(3)?,
            created_at: row.get(4)?,
        })
    })
    .optional()
    .map_err(|e| e.to_string())
}

pub fn create_session(conn: &Connection, phone_number: &str) -> Result<WhatsAppSession, String> {
    let now = chrono::Utc::now().to_rfc3339();
    let initial_step = "INIT";
    let empty_json = "{}";

    conn.execute(
        "INSERT INTO whatsapp_sessions (phone_number, current_step, temp_order_data, last_interaction, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5)",
        (phone_number, initial_step, empty_json, &now, &now)
    ).map_err(|e| e.to_string())?;

    Ok(WhatsAppSession {
        phone_number: phone_number.to_string(),
        current_step: initial_step.to_string(),
        temp_order_data: empty_json.to_string(),
        last_interaction: now.clone(),
        created_at: now, // Approximate
    })
}

pub fn update_session(conn: &Connection, session: &WhatsAppSession) -> Result<(), String> {
    let now = chrono::Utc::now().to_rfc3339();
    conn.execute(
        "UPDATE whatsapp_sessions 
         SET current_step = ?1, temp_order_data = ?2, last_interaction = ?3
         WHERE phone_number = ?4",
        (
            &session.current_step,
            &session.temp_order_data,
            &now,
            &session.phone_number,
        ),
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

// --- New Chat History Functions ---

pub fn log_message(
    conn: &Connection,
    phone_number: &str,
    sender: &str,
    text: &str,
    has_media: bool,
    media_type: Option<&str>,
) -> Result<(), String> {
    let now = chrono::Utc::now().to_rfc3339();
    conn.execute(
        "INSERT INTO chat_messages (phone_number, sender, message_text, has_media, media_type, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
        (phone_number, sender, text, has_media, media_type, now),
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

pub fn get_chat_history(
    conn: &Connection,
    phone_number: &str,
    limit: usize,
) -> Result<String, String> {
    let mut stmt = conn
        .prepare(
            "SELECT sender, message_text, has_media 
             FROM chat_messages 
             WHERE phone_number = ?1 
             ORDER BY id DESC 
             LIMIT ?2",
        )
        .map_err(|e| e.to_string())?;

    // Fetch rows and reverse them to chronological order
    let rows = stmt
        .query_map(rusqlite::params![phone_number, limit as i64], |row| {
            let sender: String = row.get(0)?;
            let text: String = row.get(1)?;
            let has_media: bool = row.get(2)?;

            let content = if has_media { "[MEDIA]" } else { &text };
            Ok(format!("{}: {}", sender, content))
        })
        .map_err(|e| e.to_string())?;

    let mut history: Vec<String> = rows.filter_map(|r| r.ok()).collect();
    history.reverse();

    Ok(history.join("\n"))
}

pub fn get_last_order_by_client(
    conn: &Connection,
    phone_number: &str,
) -> Result<Option<String>, String> {
    // Need to clean phone number to match format if stored differently?
    // Assuming stored as plain integer string in orders.client_info or we lookup by phone inside JSON?
    // Current orders table has 'client_info' which might be just name or JSON.
    // Let's assume for now we search broadly or the phone is stored.
    // Checking `orders` table structure in `lib.rs`: "client_info TEXT".
    // We might need to LIKE query it.

    let pattern = format!("%{}%", phone_number); // Naive match

    let mut stmt = conn
        .prepare(
            "SELECT id, total_amount_usd FROM orders 
         WHERE contact_info LIKE ?1 AND status = 'Delivered' 
         ORDER BY id DESC LIMIT 1",
        )
        .map_err(|e| e.to_string())?;

    // Note: `contact_info` column name assumed based on context (it was `client_info` in create_order struct, need to verify db schema)
    // Actually `lib.rs` shows `client` in `get_last_7_days`.
    // Let's check `lib.rs` db create again.
    // "client TEXT, contact_info TEXT"

    stmt.query_row([pattern], |row| {
        let id: i64 = row.get(0)?;
        let total: f64 = row.get(1)?;
        Ok(format!("Order #{} (${})", id, total))
    })
    .optional()
    .map_err(|e| e.to_string())
}

pub fn set_needs_attention(
    conn: &Connection,
    phone_number: &str,
    needs: bool,
) -> Result<(), String> {
    // We might need a column for this in `whatsapp_sessions` or a new table.
    // For simplicity, let's append to `current_step` or use a new column.
    // Or just store it in `temp_order_data` JSON.
    // Let's modify `whatsapp_sessions` in a future migration if needed,
    // but for now, we can use a special step "NEEDS_ATTENTION" or just rely on a flag in `temp_order_data`.

    // Let's use `temp_order_data` to store this flag
    // Fetch, Parse, Modify, Save.

    let session = get_session(conn, phone_number)?.ok_or("Session not found")?;
    let mut data: serde_json::Value =
        serde_json::from_str(&session.temp_order_data).unwrap_or(serde_json::json!({}));

    data["needs_attention"] = serde_json::Value::Bool(needs);

    conn.execute(
        "UPDATE whatsapp_sessions SET temp_order_data = ?1 WHERE phone_number = ?2",
        (data.to_string(), phone_number),
    )
    .map_err(|e| e.to_string())?;

    Ok(())
}
