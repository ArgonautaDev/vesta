use crate::bench;
use crate::db;

#[test]
fn stress_test_orders() {
    let db_path = std::path::PathBuf::from("stress_test.db");
    if db_path.exists() {
        std::fs::remove_file(&db_path).unwrap();
    }

    // Use a dummy key
    let key = "0000000000000000000000000000000000000000000000000000000000000000";

    let mut conn = db::init_db(&db_path, key).expect("Failed to init DB");

    // 1. Seed 5,000 orders
    println!("Seeding 5,000 orders...");
    let start_u = std::time::Instant::now();
    bench::seed_db(&mut conn, 5000).expect("Failed to seed");
    println!("Seeding took: {:?}", start_u.elapsed());

    // 2. Measure Fetch Time (Optimized)
    println!("Fetching orders with optimized JOIN...");
    let start_f = std::time::Instant::now();

    // Call the optimized function
    let from_date = "2000-01-01 00:00:00";
    let to_date = "2099-12-31 23:59:59";

    let orders = db::get_orders(&conn, from_date, to_date).expect("Failed to fetch orders");

    println!("Fetched {} orders", orders.len());

    // Verify item count roughly (all seeded orders have 1 item)
    let total_items: usize = orders
        .iter()
        .map(|o| o.items.as_ref().map(|v| v.len()).unwrap_or(0))
        .sum();
    println!("Total items verified: {}", total_items);
    println!("Fetch took: {:?}", start_f.elapsed());

    assert_eq!(orders.len(), 5000);
    assert_eq!(total_items, 5000);

    // Cleanup
    drop(conn);
    if db_path.exists() {
        std::fs::remove_file(&db_path).unwrap();
    }
}
