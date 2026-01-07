use crate::models::{Order, OrderItem};
use rusqlite::{Connection, Result};
use std::fs;
use std::path::Path;

pub fn open_connection<P: AsRef<Path>>(path: P, key: &str) -> Result<Connection> {
    let conn = Connection::open(path)?;
    conn.pragma_update(None, "key", key)?;
    Ok(conn)
}

pub fn init_db<P: AsRef<Path>>(path: P, key: &str) -> Result<Connection> {
    let path_ref = path.as_ref();
    let conn = Connection::open(path_ref)?;

    // Attempt to set key
    // Note: pragma_update might return Ok even if key is wrong, until we read something.
    conn.pragma_update(None, "key", key)?;

    // Check if it is a valid encrypted DB
    // We try to read from sqlite_master.
    let count: Result<i32> =
        conn.query_row("SELECT count(*) FROM sqlite_master", [], |row| row.get(0));

    if count.is_ok() {
        // DB is encrypted and key is good (or new empty DB initialized with key)
        set_pragmas(&conn)?;
        update_schema(&conn)?;
        return Ok(conn);
    }

    // If we are here, either the key is wrong OR it is a plaintext DB.
    // Try to open as plaintext to check if it's a migration case.
    drop(conn);

    // Try opening without key check
    let conn = Connection::open(path_ref)?;
    // perform check checks to see if it is unencrypted
    let count_plain: Result<i32> =
        conn.query_row("SELECT count(*) FROM sqlite_master", [], |row| row.get(0));

    if let Ok(_) = count_plain {
        // It IS a plaintext DB. We need to migrate.
        log::info!("Detected plaintext database. Migrating to encrypted...");

        let path_buf = path_ref.to_path_buf();
        let encrypted_path = path_buf.with_extension("db.encrypted");

        // Ensure encrypted path doesn't exist
        if encrypted_path.exists() {
            fs::remove_file(&encrypted_path).expect("Failed to remove temp encrypted db");
        }

        let encrypted_path_str = encrypted_path
            .to_str()
            .ok_or_else(|| rusqlite::Error::ToSqlConversionFailure("Invalid path string".into()))?;

        // Attach new DB with key
        let attach_sql = format!(
            "ATTACH DATABASE '{}' AS encrypted KEY '{}';",
            encrypted_path_str, key
        );
        conn.execute(&attach_sql, [])?;

        // Export
        // Export
        let _ = conn.query_row("SELECT sqlcipher_export('encrypted');", [], |_| Ok(()));

        // Detach
        conn.execute("DETACH DATABASE encrypted;", [])?;

        // Close plain connection
        drop(conn);

        // Replace original with encrypted
        fs::rename(&encrypted_path, path_ref)
            .expect("Failed to replace plain DB with encrypted DB");

        // Re-open as encrypted
        let conn = Connection::open(path_ref)?;
        conn.pragma_update(None, "key", key)?;
        set_pragmas(&conn)?;
        update_schema(&conn)?;
        return Ok(conn);
    }

    // If we are here, it's neither readable with key nor without.
    Err(rusqlite::Error::SqliteFailure(
        rusqlite::ffi::Error::new(1), // SQLITE_ERROR
        Some("Invalid database encryption key or corrupt database".to_string()),
    ))
}

fn set_pragmas(conn: &Connection) -> Result<()> {
    conn.execute_batch(
        "
        PRAGMA journal_mode = WAL;
        PRAGMA synchronous = NORMAL;
        PRAGMA foreign_keys = ON;
        PRAGMA mmap_size = 300000000;
        ",
    )
}

fn update_schema(conn: &Connection) -> Result<()> {
    conn.execute_batch(
        "
        CREATE TABLE IF NOT EXISTS ingredients (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            quantity INTEGER NOT NULL DEFAULT 0,
            price_per_presentation REAL NOT NULL DEFAULT 0,
            presentation_grams INTEGER NOT NULL DEFAULT 1,
            price_per_gram REAL GENERATED ALWAYS AS (price_per_presentation / presentation_grams) VIRTUAL,
            provider TEXT,
            is_active BOOLEAN NOT NULL DEFAULT 1
        );

        CREATE TABLE IF NOT EXISTS products (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            price REAL NOT NULL DEFAULT 0,
            is_active BOOLEAN NOT NULL DEFAULT 1
        );

        CREATE TABLE IF NOT EXISTS product_ingredients (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
            ingredient_id INTEGER NOT NULL REFERENCES ingredients(id),
            quantity_grams INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS clients (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            contact_info TEXT,
            is_active BOOLEAN NOT NULL DEFAULT 1
        );

        CREATE TABLE IF NOT EXISTS orders (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            client_id INTEGER REFERENCES clients(id),
            total_amount_usd REAL NOT NULL,
            total_amount_bs REAL NOT NULL,
            exchange_rate REAL NOT NULL,
            status TEXT NOT NULL DEFAULT 'Pending',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            delivery_date DATETIME,
            notes TEXT,
            is_verificado BOOLEAN DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS order_items (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
            product_id INTEGER NOT NULL REFERENCES products(id),
            quantity INTEGER NOT NULL,
            unit_price_usd REAL NOT NULL,
            subtotal_usd REAL NOT NULL
        );

        CREATE TABLE IF NOT EXISTS exchange_rates (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            rate_usd REAL NOT NULL,
            rate_eur REAL,
            source TEXT NOT NULL,
            fetched_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS waste_logs (
            id INTEGER PRIMARY KEY,
            ingredient_id INTEGER,
            product_id INTEGER,
            quantity REAL NOT NULL,
            reason TEXT NOT NULL,
            loss_amount_usd REAL NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(ingredient_id) REFERENCES ingredients(id),
            FOREIGN KEY(product_id) REFERENCES products(id)
        );
        "
    )?;

    // Scalability Indexes
    let _ = conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at)",
        [],
    );
    let _ = conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items(order_id)",
        [],
    );

    // Migrations / Updates
    let _ = conn.execute("ALTER TABLE product_ingredients ADD COLUMN child_product_id INTEGER REFERENCES products(id)", []);
    let _ = conn.execute(
        "ALTER TABLE orders ADD COLUMN payment_method TEXT DEFAULT 'Cash'",
        [],
    );

    // Daily Closings
    let _ = conn.execute(
        "
        CREATE TABLE IF NOT EXISTS daily_closings (
            id INTEGER PRIMARY KEY,
            date DATE NOT NULL,
            total_sales_usd REAL NOT NULL,
            total_sales_bs REAL NOT NULL,
            sales_by_method TEXT NOT NULL,
            cash_count_usd REAL NOT NULL,
            cash_count_bs REAL NOT NULL,
            diff_usd REAL NOT NULL,
            diff_bs REAL NOT NULL,
            notes TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
        ",
        [],
    );

    let _ = conn.execute(
        "ALTER TABLE ingredients ADD COLUMN min_stock INTEGER DEFAULT 0",
        [],
    );

    let _ = conn.execute(
        "CREATE TABLE IF NOT EXISTS settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        )",
        [],
    );

    // Phase 8 Migrations
    let _ = conn.execute(
        "ALTER TABLE ingredients ADD COLUMN category TEXT DEFAULT 'Ingredient'",
        [],
    );
    let _ = conn.execute(
        "ALTER TABLE products ADD COLUMN tax_rate REAL DEFAULT 0.0",
        [],
    );
    let _ = conn.execute("ALTER TABLE exchange_rates ADD COLUMN rate_eur REAL", []);
    let _ = conn.execute(
        "ALTER TABLE exchange_rates ADD COLUMN rate_parallel REAL",
        [],
    );
    let _ = conn.execute(
        "ALTER TABLE orders ADD COLUMN total_tax_usd REAL DEFAULT 0.0",
        [],
    );
    let _ = conn.execute("ALTER TABLE orders ADD COLUMN exchange_rate_eur REAL", []);
    let _ = conn.execute(
        "ALTER TABLE orders ADD COLUMN exchange_rate_parallel REAL",
        [],
    );
    let _ = conn.execute(
        "ALTER TABLE order_items ADD COLUMN tax_rate REAL DEFAULT 0.0",
        [],
    );
    let _ = conn.execute(
        "ALTER TABLE ingredients ADD COLUMN perishable_cap INTEGER DEFAULT NULL",
        [],
    );

    let _ = conn.execute(
        "CREATE TABLE IF NOT EXISTS app_settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        )",
        [],
    );

    let _ = conn.execute(
        "ALTER TABLE orders ADD COLUMN delivery_window TEXT DEFAULT NULL",
        [],
    );
    let _ = conn.execute(
        "ALTER TABLE orders ADD COLUMN rush_fee_usd REAL DEFAULT 0",
        [],
    );
    let _ = conn.execute("ALTER TABLE clients ADD COLUMN tags TEXT DEFAULT NULL", []);

    let _ = conn.execute(
        "CREATE TABLE IF NOT EXISTS whatsapp_sessions (
            phone_number TEXT PRIMARY KEY,
            current_step TEXT NOT NULL DEFAULT 'INIT',
            temp_order_data TEXT DEFAULT '{}',
            last_interaction DATETIME DEFAULT CURRENT_TIMESTAMP,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )",
        [],
    );

    let _ = conn.execute(
        "ALTER TABLE clients ADD COLUMN address TEXT DEFAULT NULL",
        [],
    );
    let _ = conn.execute(
        "ALTER TABLE orders ADD COLUMN delivered_at DATETIME DEFAULT NULL",
        [],
    );
    let _ = conn.execute(
        "ALTER TABLE orders ADD COLUMN survey_sent BOOLEAN DEFAULT 0",
        [],
    );
    let _ = conn.execute(
        "ALTER TABLE orders ADD COLUMN rating INTEGER DEFAULT NULL",
        [],
    );

    let _ = conn.execute(
        "CREATE TABLE IF NOT EXISTS chat_messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            phone_number TEXT NOT NULL,
            sender TEXT NOT NULL,
            message_text TEXT,
            has_media BOOLEAN DEFAULT 0,
            media_type TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )",
        [],
    );

    Ok(())
}

pub fn get_orders(conn: &Connection, from_date: &str, to_date: &str) -> Result<Vec<Order>> {
    let mut stmt = conn.prepare(
        "SELECT o.id, o.client_id, c.name as client_name, o.total_amount_usd, o.total_amount_bs, o.exchange_rate, o.status, o.created_at, o.notes, o.payment_method, o.delivery_window, o.rush_fee_usd,
                oi.product_id, oi.quantity, oi.unit_price_usd, oi.tax_rate
         FROM orders o
         LEFT JOIN clients c ON o.client_id = c.id
         LEFT JOIN order_items oi ON o.id = oi.order_id
         WHERE o.created_at >= ?1 AND o.created_at <= ?2
         ORDER BY o.created_at DESC, o.id DESC"
    )?;

    // SIMULATE SLOWDOWN for stress testing
    if std::env::var("SIMULATE_SLOWDOWN").is_ok() {
        std::thread::sleep(std::time::Duration::from_millis(100));
    }

    let iter = stmt.query_map([from_date, to_date], |row| {
        let order_id: i64 = row.get(0)?;
        // Parse Order fields
        let order = Order {
            id: order_id,
            client_id: row.get(1)?,
            client_name: row.get(2)?,
            total_amount_usd: row.get(3)?,
            total_amount_bs: row.get(4)?,
            exchange_rate: row.get(5)?,
            status: row.get(6)?,
            created_at: row.get(7)?,
            notes: row.get(8)?,
            payment_method: row.get(9)?,
            delivery_window: row.get(10)?,
            rush_fee_usd: row.get(11)?,
            items: None,
        };

        // Parse OrderItem fields if they exist
        // Index 12 is product_id
        let item = if let Ok(pid) = row.get::<_, i64>(12) {
            Some(OrderItem {
                product_id: pid,
                quantity: row.get(13)?,
                unit_price_usd: row.get(14)?,
                tax_rate: row.get(15)?,
            })
        } else {
            None
        };

        Ok((order, item))
    })?;

    let mut orders = Vec::new();
    let mut current_order: Option<Order> = None;

    for row in iter {
        let (order_data, item_data) = row?;

        if let Some(ref mut ord) = current_order {
            if ord.id != order_data.id {
                // Return finished order
                let finished = current_order.take().unwrap();
                // Ensure items is Some even if empty? Struct says Option<Vec>.
                // If None, it means no items.
                // But my logic below initializes it to Some(Vec) if item exists.
                // If logic initializes it, it's fine.
                // However, I should probably ensure empty list if no items but we want list?
                // `Order` struct says `items: Option<Vec<OrderItem>>`.
                // Let's keep it None if truly empty.
                orders.push(finished);

                // Start new
                let mut new_ord = order_data;
                if let Some(item) = item_data {
                    new_ord.items = Some(vec![item]);
                } else {
                    new_ord.items = Some(Vec::new()); // Or None?
                }
                current_order = Some(new_ord);
                continue;
            }

            // Same order
            if let Some(item) = item_data {
                if ord.items.is_none() {
                    ord.items = Some(Vec::new());
                }
                ord.items.as_mut().unwrap().push(item);
            }
        } else {
            // First order
            let mut new_ord = order_data;
            if let Some(item) = item_data {
                new_ord.items = Some(vec![item]);
            } else {
                new_ord.items = Some(Vec::new());
            }
            current_order = Some(new_ord);
        }
    }

    if let Some(ord) = current_order {
        orders.push(ord);
    }

    Ok(orders)
}
