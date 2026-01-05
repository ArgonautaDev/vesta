use crate::AppState;
use rand::Rng;
use rusqlite::Connection;
use tauri::State;

pub fn seed_db(conn: &mut Connection, count: i32) -> Result<(), String> {
    let tx = conn.transaction().map_err(|e| e.to_string())?;

    let mut rng = rand::thread_rng();

    // Ensure we have a client and product
    tx.execute("INSERT OR IGNORE INTO clients (id, name, is_active) VALUES (99999, 'Stress Test Client', 1)", [])
        .map_err(|e| e.to_string())?;

    tx.execute("INSERT OR IGNORE INTO products (id, name, price, is_active) VALUES (99999, 'Stress Burger', 10.0, 1)", [])
        .map_err(|e| e.to_string())?;

    for _ in 0..count {
        let days_ago = rng.gen_range(0..365);
        let date = chrono::Utc::now() - chrono::Duration::days(days_ago);
        let created_at = date.format("%Y-%m-%d %H:%M:%S").to_string();

        tx.execute(
            "INSERT INTO orders (client_id, total_amount_usd, total_amount_bs, exchange_rate, status, created_at, payment_method) 
             VALUES (99999, 10.0, 500.0, 50.0, 'Completed', ?1, 'Cash')",
            [&created_at],
        ).map_err(|e| e.to_string())?;

        let order_id = tx.last_insert_rowid();

        tx.execute(
            "INSERT INTO order_items (order_id, product_id, quantity, unit_price_usd, subtotal_usd) 
             VALUES (?1, 99999, 1, 10.0, 10.0)",
            (order_id,),
        ).map_err(|e| e.to_string())?;
    }

    tx.commit().map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn debug_seed_db(state: State<AppState>, count: i32) -> Result<String, String> {
    let mut conn = state.db.lock().map_err(|e| e.to_string())?;
    seed_db(&mut conn, count)?;
    Ok(format!("Seeded {} orders", count))
}
