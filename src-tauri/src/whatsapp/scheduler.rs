use crate::whatsapp::client;
use rusqlite::params;
use std::path::PathBuf;
use std::time::Duration;
use tokio::time;

pub async fn start_survey_scheduler(db_path: PathBuf, key: String) {
    log::info!("⏳ Starting Satisfaction Survey Scheduler...");
    tokio::spawn(async move {
        let mut interval = time::interval(Duration::from_secs(600));
        loop {
            interval.tick().await;
            if let Err(e) = check_and_send_surveys(&db_path, &key).await {
                log::error!("❌ Survey Scheduler Error: {}", e);
            }
        }
    });
}

async fn check_and_send_surveys(db_path: &PathBuf, key: &str) -> Result<(), String> {
    struct EligibleOrder {
        id: i64,
        phone: String,
        client_name: String,
    }

    // 1. Fetch Orders (Scoped Connection)
    let orders_to_process = {
        let conn = crate::db::open_connection(db_path, key).map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT o.id, c.contact_info, c.name 
             FROM orders o
             JOIN clients c ON o.client_id = c.id
             WHERE o.status = 'Delivered' 
             AND o.survey_sent = 0 
             AND o.delivered_at IS NOT NULL
             AND o.delivered_at <= datetime('now', '-2 hours')",
            )
            .map_err(|e| e.to_string())?;

        let order_iter = stmt
            .query_map([], |row| {
                Ok(EligibleOrder {
                    id: row.get(0)?,
                    phone: row.get(1)?,
                    client_name: row.get(2)?,
                })
            })
            .map_err(|e| e.to_string())?;

        order_iter
            .filter_map(Result::ok)
            .collect::<Vec<EligibleOrder>>()
    }; // Conn & Stmt dropped here!

    if orders_to_process.is_empty() {
        return Ok(());
    }

    // 2. Process Orders (Async & Reopen Conn for updates)
    for order in orders_to_process {
        log::info!(
            "⭐ Sending Survey for Order #{} to {}",
            order.id,
            order.client_name
        );

        let msg = format!(
            "👋 Hola {}! Esperamos que hayas disfrutado tu pedido #{}. 🍔\n\nNos encantaría saber qué te pareció. Por favor califícanos del *1 al 5*:\n\n1️⃣ - Muy Malo 😡\n2️⃣ - Malo ☹️\n3️⃣ - Regular 😐\n4️⃣ - Bueno 🙂\n5️⃣ - Excelente 🤩",
            order.client_name, order.id
        );

        if let Err(e) = client::send_message(&order.phone, &msg).await {
            log::error!("Failed to send survey to {}: {}", order.phone, e);
            continue;
        }

        // Reopen connection locally just for the update (Sync operation)
        if let Ok(conn) = crate::db::open_connection(db_path, key) {
            // Mark Sent
            let _ = conn.execute(
                "UPDATE orders SET survey_sent = 1 WHERE id = ?",
                params![order.id],
            );

            // Set User State to SURVEY
            let _ = conn.execute(
                "UPDATE whatsapp_sessions SET current_step = 'SURVEY' WHERE phone_number = ?",
                params![order.phone],
            );
        }
    }

    Ok(())
}
