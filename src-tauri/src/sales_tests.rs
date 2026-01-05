#[cfg(test)]
mod tests {
    use crate::commands::calculate_daily_sales_data;
    use rusqlite::Connection;

    #[test]
    fn test_calculate_daily_sales_data() {
        let conn = Connection::open_in_memory().unwrap();

        conn.execute(
            "CREATE TABLE orders (
                id INTEGER PRIMARY KEY,
                created_at TEXT NOT NULL,
                status TEXT NOT NULL,
                payment_method TEXT NOT NULL,
                total_amount_usd REAL NOT NULL,
                total_amount_bs REAL NOT NULL
            )",
            [],
        )
        .unwrap();

        // Insert test data
        // Uses date('now') to match the query in the function
        conn.execute(
            "INSERT INTO orders (created_at, status, payment_method, total_amount_usd, total_amount_bs)
             VALUES (date('now', 'localtime'), 'Completed', 'Cash', 100.0, 3500.0)",
            [],
        )
        .unwrap();

        conn.execute(
            "INSERT INTO orders (created_at, status, payment_method, total_amount_usd, total_amount_bs)
             VALUES (date('now', 'localtime'), 'Completed', 'Zelle', 50.0, 1750.0)",
            [],
        )
        .unwrap();

        // This one should be ignored due to status
        conn.execute(
            "INSERT INTO orders (created_at, status, payment_method, total_amount_usd, total_amount_bs)
             VALUES (date('now', 'localtime'), 'Cancelled', 'Cash', 20.0, 700.0)",
            [],
        )
        .unwrap();

        let summary = calculate_daily_sales_data(&conn).unwrap();

        assert_eq!(summary.total_sales_usd, 150.0);
        assert_eq!(summary.total_sales_bs, 5250.0);
        assert_eq!(summary.sales_by_method.get("Cash"), Some(&100.0));
        assert_eq!(summary.sales_by_method.get("Zelle"), Some(&50.0));
    }
}
