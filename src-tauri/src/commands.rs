use crate::AppState;
use tauri::State;

use crate::models::*;
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use tauri::async_runtime;
use tauri::Emitter;

// Exchange Rates
use reqwest::Client as HttpClient;
use chrono::Utc; // Only Utc handles fetched_at

// ExchangeRate imported from models



#[derive(Deserialize)]
#[allow(dead_code)]
struct ApiRateResponse {
    price: f64,
    // API might return other fields, check docs if needed.
    // Assuming simplistic response for now or matching known structure.
    // Actually api.dolarvzla.com structure: { "price": 45.5, ... }
}

#[tauri::command]
pub async fn get_exchange_rate(state: State<'_, AppState>) -> Result<ExchangeRate, String> {
    let latest = {
        let conn = state.db.lock().map_err(|e| e.to_string())?;

        let mut stmt = conn.prepare(
            "SELECT id, rate_usd, rate_eur, rate_parallel, source, fetched_at FROM exchange_rates ORDER BY fetched_at DESC LIMIT 1"
        ).map_err(|e| e.to_string())?;

        stmt.query_row([], |row| {
            Ok(ExchangeRate {
                id: row.get(0)?,
                rate_usd: row.get(1)?,
                rate_eur: row.get(2)?,
                rate_parallel: row.get(3)?,
                source: row.get(4)?,
                fetched_at: row.get(5)?,
            })
        })
    };

    // Reuse existing if fresh (e.g., less than 1 hour old)
    // Note: Parsing SQL datetime string requires chrono handling, simplifying for MVP:
    // Just fetch new if "Manual" OR if we decide to force check.
    // For now: Always try to fetch if latest is older than 1 hour or non-existent.

    let should_fetch = if let Ok(rate) = &latest {
        // Simple string check or always true for now to ensure freshness on app open?
        // Let's rely on frontend to call this reasonably.
        // We will fetch if source is NOT 'Manual' (User overrides stick)
        rate.source != "Manual"
    } else {
        true
    };

    if should_fetch {
        // Attempt fetch
        let client = HttpClient::new();
        // Using 'api.dolarvzla.com' public endpoint
        let resp = client
            .get("https://api.dolarvzla.com/public/exchange-rate")
            .send()
            .await;

        if let Ok(r) = resp {
            if let Ok(json) = r.json::<serde_json::Value>().await {
                // Response: { "current": { "usd": 298.14, "eur": 351.24, ... } }
                if let Some(current) = json.get("current") {
                    let rate_usd = current.get("usd").and_then(|v| v.as_f64());
                    let rate_eur = current.get("eur").and_then(|v| v.as_f64());

                    if let Some(price_usd) = rate_usd {
                        // Re-acquire lock to save
                        let conn = state.db.lock().map_err(|e| e.to_string())?;
                        conn.execute(
                            "INSERT INTO exchange_rates (rate_usd, rate_eur, source) VALUES (?1, ?2, 'BCV')",
                            (price_usd, rate_eur),
                        )
                        .map_err(|e| e.to_string())?;

                        // Return new
                        return Ok(ExchangeRate {
                            id: 0, // placeholder
                            rate_usd: price_usd,
                            rate_eur: rate_eur,
                            rate_parallel: None, // Manual entry only usually
                            source: "BCV".to_string(),
                            fetched_at: Utc::now().to_string(),
                        });
                    }
                }
            }
        }
    }

    // Fallback to latest DB value
    if let Ok(rate) = latest {
        return Ok(rate);
    }

    // Absolute fallback
    Ok(ExchangeRate {
        id: 0,
        rate_usd: 1.0,
        rate_eur: Some(1.0),
        rate_parallel: None,
        source: "Fallback".to_string(),
        fetched_at: Utc::now().to_string(),
    })
}

#[tauri::command]
pub fn set_manual_parallel_rate(state: State<AppState>, rate: f64) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    // We assume 'Manual' source means Parallel override? 
    // Or do we add a specific row for Parallel?
    // Let's store it as 'Manual' and assume rate_parallel field usage?
    // Actually, to keep it simple with existing schema, let's insert a row where rate_parallel is set, and source is 'Manual'.
    // NOTE: Our schema has one row per 'fetch'.
    // If we only update parallel, we might want to copy latest valid USD/EUR?
    // Valid strategy: specific command updates the *latest* row or inserts a new one with combined data.
    // Simpler: Just allow inserting a row that acts as the "Current State".
    
    // Get latest to copy others
    let mut stmt = conn.prepare("SELECT rate_usd, rate_eur FROM exchange_rates ORDER BY fetched_at DESC LIMIT 1").map_err(|e| e.to_string())?;
    let (usd, eur) = stmt.query_row([], |row| {
        Ok((row.get::<_, f64>(0)?, row.get::<_, Option<f64>>(1)?))
    }).unwrap_or((1.0, None));

    conn.execute(
        "INSERT INTO exchange_rates (rate_usd, rate_eur, rate_parallel, source) VALUES (?1, ?2, ?3, 'Manual')",
        (usd, eur, rate),
    ).map_err(|e| e.to_string())?;
    
    Ok(())
}

#[tauri::command]
pub fn set_manual_rate(state: State<AppState>, rate: f64) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT INTO exchange_rates (rate_usd, source) VALUES (?1, 'Manual')",
        (rate,),
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn get_clients(state: State<AppState>) -> Result<Vec<Client>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare("SELECT id, name, contact_info, is_active, tags FROM clients ORDER BY name ASC")
        .map_err(|e| e.to_string())?;

    let client_iter = stmt
        .query_map([], |row| {
            Ok(Client {
                id: row.get(0)?,
                name: row.get(1)?,
                contact_info: row.get(2)?,
                is_active: row.get::<_, i64>(3)? == 1,
                tags: row.get(4).ok(),
            })
        })
        .map_err(|e| e.to_string())?;

    let mut clients = Vec::new();
    for client in client_iter {
        clients.push(client.map_err(|e| e.to_string())?);
    }
    Ok(clients)
}

#[tauri::command]
pub fn create_client(
    state: State<AppState>,
    name: String,
    contact_info: Option<String>,
    tags: Option<String>,
) -> Result<i64, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT INTO clients (name, contact_info, is_active, tags) VALUES (?1, ?2, 1, ?3)",
        [&name, &contact_info.unwrap_or_default(), &tags.unwrap_or_default()],
    )
    .map_err(|e| e.to_string())?;
    Ok(conn.last_insert_rowid())
}

#[tauri::command]
pub fn update_client(
    state: State<AppState>,
    id: i64,
    name: String,
    contact_info: Option<String>,
    is_active: bool,
    tags: Option<String>,
) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "UPDATE clients SET name = ?1, contact_info = ?2, is_active = ?3, tags = ?4 WHERE id = ?5",
        (
            &name, 
            &contact_info.unwrap_or_default(), 
            &if is_active { 1 } else { 0 }, 
            &tags.unwrap_or_default(),
            &id
        ),
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn delete_client(state: State<AppState>, id: i64) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    // Hard delete
    conn.execute("DELETE FROM clients WHERE id = ?1", (id,))
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn toggle_client_active(state: State<AppState>, id: i64, active: bool) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "UPDATE clients SET is_active = ?1 WHERE id = ?2",
        (active, id),
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

// Inventory (Ingredients)
use crate::models::Ingredient;

#[tauri::command]
pub fn get_ingredients(state: State<AppState>) -> Result<Vec<Ingredient>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare("SELECT id, name, quantity, price_per_presentation, presentation_grams, price_per_gram, provider, is_active, min_stock, category, perishable_cap FROM ingredients ORDER BY name ASC")
        .map_err(|e| e.to_string())?;
    let iter = stmt
        .query_map([], |row| {
            Ok(Ingredient {
                id: row.get(0)?,
                name: row.get(1)?,
                quantity: row.get(2)?,
                price_per_presentation: row.get(3)?,
                presentation_grams: row.get(4)?,
                price_per_gram: row.get(5)?,
                provider: row.get(6)?,
                is_active: row.get(7)?,
                min_stock: row.get(8)?,
                category: row.get(9).unwrap_or("Ingredient".to_string()),
                perishable_cap: row.get(10).unwrap_or(None),
            })
        })
        .map_err(|e| e.to_string())?;

    let mut items = Vec::new();
    for item in iter {
        items.push(item.map_err(|e| e.to_string())?);
    }
    Ok(items)
}

#[tauri::command]
pub fn create_ingredient(
    state: State<AppState>,
    name: String,
    quantity: i64,
    price_per_presentation: f64,
    presentation_grams: i64,
    provider: Option<String>,
    min_stock: Option<i64>,
    category: Option<String>,
    perishable_cap: Option<i64>,
) -> Result<i64, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT INTO ingredients (name, quantity, price_per_presentation, presentation_grams, provider, is_active, min_stock, category, perishable_cap) 
         VALUES (?1, ?2, ?3, ?4, ?5, 1, ?6, ?7, ?8)",
        (name, quantity, price_per_presentation, presentation_grams, provider, min_stock.unwrap_or(0), category.unwrap_or("Ingredient".to_string()), perishable_cap),
    )
    .map_err(|e| e.to_string())?;
    Ok(conn.last_insert_rowid())
}

#[tauri::command]
pub fn update_ingredient(
    state: State<AppState>,
    id: i64,
    name: String,
    quantity: i64,
    price_per_presentation: f64,
    presentation_grams: i64,
    provider: Option<String>,
    min_stock: Option<i64>,
    category: Option<String>,
    perishable_cap: Option<i64>,
) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "UPDATE ingredients SET 
         name = ?1, quantity = ?2, price_per_presentation = ?3, presentation_grams = ?4, provider = ?5, min_stock = ?6, category = ?7, perishable_cap = ?8
         WHERE id = ?9",
        (name, quantity, price_per_presentation, presentation_grams, provider, min_stock.unwrap_or(0), category.unwrap_or("Ingredient".to_string()), perishable_cap, id),
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn delete_ingredient(state: State<AppState>, id: i64) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM ingredients WHERE id = ?1", (id,))
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn toggle_ingredient_active(
    state: State<AppState>,
    id: i64,
    active: bool,
) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "UPDATE ingredients SET is_active = ?1 WHERE id = ?2",
        (active, id),
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn delete_order(state: State<AppState>, app_handle: tauri::AppHandle, id: i64) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    
    // Check if order exists/can be deleted? 
    // Usually cascade delete items first? 
    // Or just delete order and let DB constraints handle it? 
    // Assuming simple structure, let's delete items then order.
    
    conn.execute("DELETE FROM order_items WHERE order_id = ?1", [id])
        .map_err(|e| e.to_string())?;
        
    conn.execute("DELETE FROM orders WHERE id = ?1", [id])
        .map_err(|e| e.to_string())?;

    app_handle.emit("order_update", ()).unwrap_or(());

    Ok(())
}


// Recipes & Costing
use crate::models::{CreateRecipeRequest, ProductWithCost, RecipeItem};

#[tauri::command]
pub fn get_products_with_costs(state: State<AppState>) -> Result<Vec<ProductWithCost>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;

    // 1. Get all base ingredients cost
    let mut stmt_ing = conn
        .prepare("SELECT id, price_per_gram FROM ingredients")
        .map_err(|e| e.to_string())?;
    let ingredients_map: std::collections::HashMap<i64, f64> = stmt_ing
        .query_map([], |row| Ok((row.get::<_, i64>(0)?, row.get::<_, f64>(1)?)))
        .map_err(|e| e.to_string())?
        .collect::<Result<_, _>>()
        .map_err(|e| e.to_string())?;

    // 2. Get all products
    let mut stmt_prod = conn
        .prepare("SELECT id, name, price, is_active, tax_rate FROM products")
        .map_err(|e| e.to_string())?;
    let mut products: Vec<ProductWithCost> = stmt_prod
        .query_map([], |row| {
            Ok(ProductWithCost {
                id: row.get(0)?,
                name: row.get(1)?,
                price: row.get(2)?,
                is_active: row.get(3)?,
                tax_rate: row.get(4).unwrap_or(0.0),
                total_cost: 0.0, // to be calculated
            })
        })
        .map_err(|e| e.to_string())?
        .collect::<Result<_, _>>()
        .map_err(|e| e.to_string())?;

    // 3. Get all recipe links (product_ingredients)
    // We need to build a dependency graph
    // Structure: ProductID -> Vec<(IngredientID?, ChildProductID?, Qty)>
    struct RecipeLink {
        p_id: i64,
        i_id: Option<i64>,
        c_p_id: Option<i64>,
        qty: f64,
    }

    let mut stmt_links = conn.prepare("SELECT product_id, ingredient_id, child_product_id, quantity_grams FROM product_ingredients").map_err(|e| e.to_string())?;
    let links: Vec<RecipeLink> = stmt_links
        .query_map([], |row| {
            Ok(RecipeLink {
                p_id: row.get(0)?,
                i_id: row.get(1)?,
                c_p_id: row.get(2)?,
                qty: row.get::<_, i64>(3)? as f64,
            })
        })
        .map_err(|e| e.to_string())?
        .collect::<Result<_, _>>()
        .map_err(|e| e.to_string())?;

    let mut product_links: std::collections::HashMap<i64, Vec<&RecipeLink>> =
        std::collections::HashMap::new();
    for link in &links {
        product_links.entry(link.p_id).or_default().push(link);
    }

    // 4. Calculate Costs (Iterative or Recursive)
    // Simple naive approach: Loop until stabilized or max depth (to handle sub-recipes).
    // Better: Recursive memoization.

    // Memoize costs: ProductID -> Cost
    let mut cost_cache: std::collections::HashMap<i64, f64> = std::collections::HashMap::new();

    // Helper closure? Rust closures with recursion are tricky. We'll use a local function.
    fn calculate_cost(
        pid: i64,
        links_map: &std::collections::HashMap<i64, Vec<&RecipeLink>>,
        ing_map: &std::collections::HashMap<i64, f64>,
        cache: &mut std::collections::HashMap<i64, f64>,
        visited: &mut Vec<i64>, // prevent cycles
    ) -> f64 {
        if let Some(&c) = cache.get(&pid) {
            return c;
        }
        if visited.contains(&pid) {
            return 0.0; // Cycle detected, ignore const
        }
        visited.push(pid);

        let mut total = 0.0;
        if let Some(items) = links_map.get(&pid) {
            for item in items {
                if let Some(iid) = item.i_id {
                    // Direct ingredient
                    let cost_per_gram = ing_map.get(&iid).unwrap_or(&0.0);
                    total += item.qty * cost_per_gram;
                } else if let Some(cpid) = item.c_p_id {
                    // Child product (Sub-recipe)
                    // Recursive call
                    let child_cost_unit = calculate_cost(cpid, links_map, ing_map, cache, visited);
                    // Qty for child product is usually "units" or "grams"?
                    // Current schema says 'quantity_grams'.
                    // If sub-recipe is "Sauce", qty is grams. But child cost is "Per Unit" (Per whole batch? or Per Item?)
                    // Wait, Product "Tomato Sauce" might not have a "Unit".
                    // **CRITICAL**: The System models "Product" as a Selling Unit (e.g. 1 Pizza).
                    // If I use "Tomato Sauce Prep" as a product, does it represent 1 Liter? 1 Gram?
                    // Convention: If using Sub-recipes, the 'product' represents 1 UNIT of that prep.
                    // If the prep is bulk, maybe 1 Unit = 1 Batch?
                    // OR 1 Unit = 1 Gram (if we name it "Salsa Tomate (1g)")?
                    // Let's assume 'quantity_grams' in the link actually means 'Quantity of Units' if pointing to a product.
                    // Renaming variable mentally to 'quantity_units'.
                    total += item.qty * child_cost_unit;
                }
            }
        }

        visited.pop();
        cache.insert(pid, total);
        total
    }

    for p in &mut products {
        let mut visited = Vec::new(); // reset for each root
        p.total_cost = calculate_cost(
            p.id,
            &product_links,
            &ingredients_map,
            &mut cost_cache,
            &mut visited,
        );
    }

    Ok(products)
}

#[tauri::command]
pub fn get_product_recipe(
    state: State<AppState>,
    product_id: i64,
) -> Result<Vec<RecipeItem>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;

    // We need to join both ingredients and products to get names
    let mut stmt = conn
        .prepare(
            "SELECT 
                pi.ingredient_id, i.name, 
                pi.child_product_id, p.name,
                pi.quantity_grams,
                i.price_per_gram
             FROM product_ingredients pi
             LEFT JOIN ingredients i ON pi.ingredient_id = i.id
             LEFT JOIN products p ON pi.child_product_id = p.id
             WHERE pi.product_id = ?1",
        )
        .map_err(|e| e.to_string())?;

    // Note: This returns raw costs for ingredients, but for child products we don't have cost here easily.
    // For the UI, we might just show "Cost: Calculated" or fetch it.
    // Simplifying: If child product, cost = 0 in this view (or handle in frontend? or calc separately?)
    // Let's return 0 cost for sub-recipes here for now, or fetch it if we want perfection.
    // Given the previous function calculates it, we could reuse logic, but that's heavy.
    // Let's just return what we have.

    let iter = stmt
        .query_map([product_id], |row| {
            let i_id: Option<i64> = row.get(0)?;
            let i_name: Option<String> = row.get(1)?;
            let p_id: Option<i64> = row.get(2)?;
            let p_name: Option<String> = row.get(3)?;
            let qty: i64 = row.get(4)?;
            let price_gram: f64 = row.get(5).unwrap_or(0.0);

            let cost = if let Some(_) = i_id {
                price_gram * qty as f64
            } else {
                0.0 // Placeholder for sub-recipe cost
            };

            Ok(RecipeItem {
                ingredient_id: i_id,
                ingredient_name: i_name,
                child_product_id: p_id,
                child_product_name: p_name,
                quantity_grams: qty,
                cost,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut items = Vec::new();
    for i in iter {
        items.push(i.map_err(|e| e.to_string())?);
    }
    Ok(items)
}

#[tauri::command]
pub fn save_recipe(state: State<AppState>, data: CreateRecipeRequest) -> Result<i64, String> {
    let mut conn = state.db.lock().map_err(|e| e.to_string())?;
    let tx = conn.transaction().map_err(|e| e.to_string())?;

    // 1. Insert Product
    tx.execute(
        "INSERT INTO products (name, price, is_active, tax_rate) VALUES (?1, ?2, 1, ?3)",
        (&data.name, &data.price, data.tax_rate.unwrap_or(0.0)),
    )
    .map_err(|e| e.to_string())?;

    let product_id = tx.last_insert_rowid();

    // 2. Insert Ingredients / Sub-recipes
    for item in data.ingredients {
        tx.execute(
            "INSERT INTO product_ingredients (product_id, ingredient_id, child_product_id, quantity_grams) VALUES (?1, ?2, ?3, ?4)",
            (product_id, item.ingredient_id, item.child_product_id, item.quantity),
        ).map_err(|e| e.to_string())?;
    }

    tx.commit().map_err(|e| e.to_string())?;
    Ok(product_id)
}

#[tauri::command]
pub fn update_product(state: State<AppState>, data: UpdateProductRequest) -> Result<(), String> {
    let mut conn = state.db.lock().map_err(|e| e.to_string())?;
    let tx = conn.transaction().map_err(|e| e.to_string())?;

    // 1. Update Product
    tx.execute(
        "UPDATE products SET name = ?1, price = ?2, tax_rate = ?3 WHERE id = ?4",
        (&data.name, &data.price, data.tax_rate.unwrap_or(0.0), &data.id),
    )
    .map_err(|e| e.to_string())?;

    // 2. Refresh Ingredients (Delete all and re-insert)
    tx.execute(
        "DELETE FROM product_ingredients WHERE product_id = ?1",
        (&data.id,),
    ).map_err(|e| e.to_string())?;

    for item in data.ingredients {
        tx.execute(
            "INSERT INTO product_ingredients (product_id, ingredient_id, child_product_id, quantity_grams) VALUES (?1, ?2, ?3, ?4)",
            (&data.id, item.ingredient_id, item.child_product_id, item.quantity),
        ).map_err(|e| e.to_string())?;
    }

    tx.commit().map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn delete_product(state: State<AppState>, id: i64) -> Result<(), String> {
    let mut conn = state.db.lock().map_err(|e| e.to_string())?;
    let tx = conn.transaction().map_err(|e| e.to_string())?;

    // Manual Cascade
    tx.execute(
        "DELETE FROM product_ingredients WHERE product_id = ?1",
        (id,),
    )
    .map_err(|e| e.to_string())?;

    tx.execute("DELETE FROM products WHERE id = ?1", (id,))
        .map_err(|e| e.to_string())?;

    tx.commit().map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn toggle_product_active(state: State<AppState>, id: i64, active: bool) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "UPDATE products SET is_active = ?1 WHERE id = ?2",
        (active, id),
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

// Orders
use crate::models::{CreateOrderRequest, Order};

#[tauri::command]
pub fn get_orders(state: State<AppState>, from_date: Option<String>, to_date: Option<String>) -> Result<Vec<Order>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;

    // Default: Last 60 days
    let start = from_date.unwrap_or_else(|| {
        let sixty_days_ago = Utc::now() - chrono::Duration::days(60);
        sixty_days_ago.format("%Y-%m-%d").to_string()
    });
    
    // Default: End of time (or strictly now, but robust to clock skew)
    let end = to_date.unwrap_or_else(|| "9999-12-31".to_string());
    
    // Append time to ensure full coverage if only date is provided
    let end_query = if end.len() == 10 { format!("{} 23:59:59", end) } else { end };
    let start_query = if start.len() == 10 { format!("{} 00:00:00", start) } else { start };

    crate::db::get_orders(&conn, &start_query, &end_query).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn create_order(state: State<AppState>, app_handle: tauri::AppHandle, data: CreateOrderRequest) -> Result<i64, String> {
    let mut conn = state.db.lock().map_err(|e| e.to_string())?;

    // 0. Check Shop Status (Admin Toggle)
    let shop_status: String = conn.query_row(
        "SELECT value FROM app_settings WHERE key = 'SHOP_STATUS'",
        [],
        |row| row.get(0)
    ).unwrap_or("OPEN".to_string());

    if shop_status == "CLOSED" {
        return Err("La tienda está cerrada temporalmente (Modo Cueva). No se pueden crear pedidos.".to_string());
    }

    let tx = conn.transaction().map_err(|e| e.to_string())?;

    // 1. Create Order
    tx.execute(
        "INSERT INTO orders (client_id, total_amount_usd, total_amount_bs, exchange_rate, total_tax_usd, exchange_rate_eur, exchange_rate_parallel, status, notes, payment_method, delivery_window, rush_fee_usd) 
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 'Pending', ?8, ?9, ?10, ?11)",
        (
            &data.client_id, 
            &data.total_amount_usd, 
            &data.total_amount_bs, 
            &data.exchange_rate, 
            &data.total_tax_usd, 
            &data.exchange_rate_eur, 
            &data.exchange_rate_parallel, 
            &data.notes, 
            &data.payment_method,
            &data.delivery_window,
            &data.rush_fee_usd.unwrap_or(0.0)
        ),
    ).map_err(|e| e.to_string())?;

    let order_id = tx.last_insert_rowid();

    // 2. Process Items and specific Inventory Logic
    for item in data.items {
        // A. Insert Order Item
        let subtotal = item.quantity as f64 * item.unit_price_usd;
        // Note: frontend sends unit_price which might include tax? OR we calculate subtotal.
        // Let's rely on frontend provided unit_price. 
        // We will fetch `tax_rate` from product or just
        
        // Fetch snapshot tax rate
        let tax_snapshot: f64 = tx.query_row(
            "SELECT tax_rate FROM products WHERE id = ?1", 
            [item.product_id], 
            |row| row.get(0)
        ).unwrap_or(0.0);

        tx.execute(
            "INSERT INTO order_items (order_id, product_id, quantity, unit_price_usd, subtotal_usd, tax_rate)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            (
                order_id,
                item.product_id,
                item.quantity,
                item.unit_price_usd,
                subtotal,
                tax_snapshot
            ),
        )
        .map_err(|e| e.to_string())?;

        // B. Stock Deduction: Recursive
        // We need a helper to flatten the recipe tree into a list of ingredients
        // Since we can't easily recurse with a live Transaction object easily linked to the same connection in a helper function
        // without passing it around, let's implement an iterative stack-based resolver here.

        let mut ingredients_to_deduct: std::collections::HashMap<i64, f64> =
            std::collections::HashMap::new();
        let mut stack: Vec<(i64, f64)> = vec![(item.product_id, item.quantity as f64)]; // (ProductID, Multiplier)
        let mut loop_safety = 0;
        const MAX_LOOP_STEPS: i32 = 1000;

        while let Some((pid, multiplier)) = stack.pop() {
            loop_safety += 1;
            if loop_safety > MAX_LOOP_STEPS {
                println!("Cycle or deep recursion detected for product_id {}", pid);
                break; // Stop recursing to prevent freeze, just deduct what we found so far
            }

            let mut stmt = tx.prepare(
                "SELECT ingredient_id, child_product_id, quantity_grams FROM product_ingredients WHERE product_id = ?1"
            ).map_err(|e| e.to_string())?;

            let links: Vec<(Option<i64>, Option<i64>, f64)> = stmt
                .query_map([pid], |row| {
                    Ok((row.get(0)?, row.get(1)?, row.get::<_, i64>(2)? as f64))
                })
                .map_err(|e| e.to_string())?
                .collect::<Result<_, _>>()
                .map_err(|e| e.to_string())?;

            drop(stmt);

            if links.is_empty() {
                // If no ingredients defined, maybe it IS a base product itself?
                // Currently system assumes Products are made of Ingredients.
                // If a product has no ingredients, it deducts nothing. Correct.
            }

            for (iid, cpid, qty) in links {
                if let Some(id) = iid {
                    // Base ingredient found
                    *ingredients_to_deduct.entry(id).or_default() += qty * multiplier;
                } else if let Some(child_id) = cpid {
                    // Sub-recipe found, add to stack
                    stack.push((child_id, qty * multiplier));
                }
            }
        }

        // C. Execute Updates with CHECK
        for (ing_id, total_grams) in ingredients_to_deduct {
             // Check cap first
             let (current_qty, cap, name): (i64, Option<i64>, String) = tx.query_row(
                 "SELECT quantity, perishable_cap, name FROM ingredients WHERE id = ?1",
                 [ing_id],
                 |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?))
             ).map_err(|e| e.to_string())?;

             let new_qty = current_qty - total_grams as i64;

             // If Cap exists AND new quantity is negative -> ERROR
             if cap.is_some() && new_qty < 0 {
                 // Rollback happens automatically if we return Err
                 return Err(format!(
                     "Stock Insuficiente (Perecedero): '{}'. Disponibles: {}, Requeridos: {}. Límite estricto activado.",
                     name, current_qty, total_grams
                 ));
             }

            tx.execute(
                "UPDATE ingredients SET quantity = quantity - ?1 WHERE id = ?2",
                (total_grams, ing_id),
            )
            .map_err(|e| e.to_string())?;
        }
    }

    tx.commit().map_err(|e| e.to_string())?;
    app_handle.emit("order_update", ()).unwrap_or(());

    Ok(order_id)
}

#[derive(Debug, Serialize, Deserialize)]
pub struct DashboardStats {
    pub total_sales_today: f64,
    pub pending_orders: i64,
    pub inventory_value: f64,
    pub top_product: Option<String>,
}

#[tauri::command]
pub fn get_dashboard_stats(state: State<AppState>) -> Result<DashboardStats, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;

    // 1. Sales Today (UTC Date check)
    let total_sales: f64 = conn.query_row(
        "SELECT COALESCE(SUM(total_amount_usd), 0) FROM orders WHERE date(created_at) = date('now')",
        [],
        |row| row.get(0)
    ).unwrap_or(0.0);

    // 2. Pending Orders
    let pending: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM orders WHERE status = 'Pending'",
            [],
            |row| row.get(0),
        )
        .unwrap_or(0);

    // 3. Inventory Value
    let inv_value: f64 = conn.query_row(
        "SELECT COALESCE(SUM(quantity * price_per_gram), 0) FROM ingredients WHERE is_active = 1",
        [],
        |row| row.get(0)
    ).unwrap_or(0.0);

    // 4. Top Product (Most items sold all time)
    let top_product: Option<String> = conn
        .query_row(
            "SELECT p.name FROM order_items oi 
         JOIN products p ON oi.product_id = p.id 
         GROUP BY oi.product_id 
         ORDER BY SUM(oi.quantity) DESC LIMIT 1",
            [],
            |row| row.get(0),
        )
        .ok();

    Ok(DashboardStats {
        total_sales_today: total_sales,
        pending_orders: pending,
        inventory_value: inv_value,
        top_product,
    })
}

#[tauri::command]
pub fn create_waste_log(state: State<AppState>, data: CreateWasteRequest) -> Result<(), String> {
    let mut conn = state.db.lock().map_err(|e| e.to_string())?;
    let tx = conn.transaction().map_err(|e| e.to_string())?;

    let mut loss_amount = 0.0;

    // Case 1: Ingredient Waste
    if let Some(ing_id) = data.ingredient_id {
        // Get cost
        let cost: f64 = tx
            .query_row(
                "SELECT price_per_gram FROM ingredients WHERE id = ?1",
                [ing_id],
                |row| row.get(0),
            )
            .map_err(|_e| "Ingredient not found".to_string())?;

        loss_amount = cost * data.quantity;

        // Deduct/Update Inventory
        tx.execute(
            "UPDATE ingredients SET quantity = quantity - ?1 WHERE id = ?2",
            (data.quantity, ing_id),
        )
        .map_err(|e| e.to_string())?;

        // Log waste
        tx.execute(
            "INSERT INTO waste_logs (ingredient_id, quantity, reason, loss_amount_usd) VALUES (?1, ?2, ?3, ?4)",
            (ing_id, data.quantity, &data.reason, loss_amount)
        ).map_err(|e| e.to_string())?;
    }
    // Case 2: Product Waste (Finished Dish)
    else if let Some(prod_id) = data.product_id {
        // Calculate total cost of ingredients for this product
        let mut stmt = tx
            .prepare(
                "SELECT i.id, pi.quantity_grams, i.price_per_gram 
             FROM product_ingredients pi
             JOIN ingredients i ON pi.ingredient_id = i.id
             WHERE pi.product_id = ?1",
            )
            .map_err(|e| e.to_string())?;

        let ingredients: Vec<(i64, f64, f64)> = stmt
            .query_map([prod_id], |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)))
            .map_err(|e| e.to_string())?
            .collect::<Result<Vec<_>, _>>()
            .map_err(|e| e.to_string())?;

        drop(stmt);

        for (ing_id, grams_per_unit, cost_per_gram) in ingredients {
            let total_grams = grams_per_unit * data.quantity;
            loss_amount += total_grams * cost_per_gram;

            // Deduct ingredients effectively
            tx.execute(
                "UPDATE ingredients SET quantity = quantity - ?1 WHERE id = ?2",
                (total_grams, ing_id),
            )
            .map_err(|e| e.to_string())?;
        }

        // Log waste
        tx.execute(
            "INSERT INTO waste_logs (product_id, quantity, reason, loss_amount_usd) VALUES (?1, ?2, ?3, ?4)",
            (prod_id, data.quantity, &data.reason, loss_amount)
        ).map_err(|e| e.to_string())?;
    } else {
        return Err("Must provide ingredient_id or product_id".to_string());
    }

    tx.commit().map_err(|e| e.to_string())?;
    Ok(())
}

// Menu Engineering / BCG Matrix
#[derive(Debug, Serialize, Deserialize)]
pub struct ProductEngineeringData {
    pub id: i64,
    pub name: String,
    pub price: f64,
    pub total_cost: f64,
    pub unit_sales: i64,
    pub contribution_margin: f64,
    pub markup_percentage: f64,
    pub break_even_units: f64, // Dynamic based on placeholder Fixed Cost
    pub class: String,         // "Star", "Plowhorse", "Puzzle", "Dog"
}

#[tauri::command]
pub fn get_menu_engineering_report(
    state: State<AppState>,
) -> Result<Vec<ProductEngineeringData>, String> {
    // 1. Calculate Costs First (Reuse logic from get_products_with_costs)
    let products_with_costs = get_products_with_costs(state.clone())?;

    let conn = state.db.lock().map_err(|e| e.to_string())?;

    // 2. Fetch Unit Sales (Last 30 Days)
    let mut stmt = conn
        .prepare(
            "SELECT product_id, SUM(quantity) as total_sales
         FROM order_items 
         JOIN orders ON orders.id = order_items.order_id
         WHERE orders.created_at >= date('now', '-30 days')
         AND orders.status != 'Cancelled'
         GROUP BY product_id",
        )
        .map_err(|e| e.to_string())?;

    let sales_rows = stmt
        .query_map([], |row| Ok((row.get::<_, i64>(0)?, row.get::<_, i64>(1)?)))
        .map_err(|e| e.to_string())?;

    let mut sales_map: std::collections::HashMap<i64, i64> = std::collections::HashMap::new();
    for r in sales_rows {
        let (pid, sales) = r.map_err(|e| e.to_string())?;
        sales_map.insert(pid, sales);
    }

    // 3. Calculate Averages for Thresholds
    let mut total_unit_sales = 0;
    let mut total_contribution_margin = 0.0;
    let count = products_with_costs.len() as f64;

    if count == 0.0 {
        return Ok(vec![]);
    }

    let mut items = Vec::new();

    // Fetch Fixed Costs from Settings (default 0.0)
    let fixed_cost: f64 = conn
        .query_row(
            "SELECT value FROM settings WHERE key = 'monthly_fixed_costs'",
            [],
            |row| {
                let s: String = row.get(0)?;
                Ok(s.parse::<f64>().unwrap_or(0.0))
            },
        )
        .unwrap_or(0.0);

    let simulated_fixed_cost_allocation = if count > 0.0 { fixed_cost / count } else { 0.0 };

    for p in &products_with_costs {
        let sales = *sales_map.get(&p.id).unwrap_or(&0);
        let margin = p.price - p.total_cost;

        total_unit_sales += sales;
        total_contribution_margin += margin;

        items.push((p.id, p.name.clone(), p.price, p.total_cost, sales, margin));
    }

    let avg_sales = if count > 0.0 {
        total_unit_sales as f64 / count
    } else {
        0.0
    };
    // Using Average Item Margin instead of Weighted Avg for simplicity in V1
    let avg_margin = if count > 0.0 {
        total_contribution_margin / count
    } else {
        0.0
    };

    let mut report = Vec::new();

    for (id, name, price, cost, sales, margin) in items {
        let markup = if cost > 0.0 {
            ((price - cost) / cost) * 100.0
        } else {
            0.0
        };
        let bep = if margin > 0.0 {
            simulated_fixed_cost_allocation / margin
        } else {
            0.0
        };

        // Classify
        let is_high_pop = (sales as f64) >= avg_sales;
        let is_high_margin = margin >= avg_margin;

        let class = match (is_high_pop, is_high_margin) {
            (true, true) => "Star".to_string(),
            (true, false) => "Plowhorse".to_string(),
            (false, true) => "Puzzle".to_string(),
            (false, false) => "Dog".to_string(),
        };

        report.push(ProductEngineeringData {
            id,
            name,
            price,
            total_cost: cost,
            unit_sales: sales,
            contribution_margin: margin,
            markup_percentage: markup,
            break_even_units: bep,
            class,
        });
    }

    // Sort by class or sales
    report.sort_by(|a, b| b.unit_sales.cmp(&a.unit_sales));

    Ok(report)
}

// Global Settings & Backup
use crate::models::AppSetting;

#[tauri::command]
pub fn get_settings(state: State<AppState>) -> Result<Vec<AppSetting>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare("SELECT key, value FROM settings")
        .map_err(|e| e.to_string())?;

    let iter = stmt
        .query_map([], |row| {
            Ok(AppSetting {
                key: row.get(0)?,
                value: row.get(1)?,
                description: None,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut items = Vec::new();
    for i in iter {
        items.push(i.map_err(|e| e.to_string())?);
    }
    Ok(items)
}

#[tauri::command]
pub fn save_setting(state: State<AppState>, key: String, value: String) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT INTO settings (key, value) VALUES (?1, ?2) 
         ON CONFLICT(key) DO UPDATE SET value = ?2",
        (key, value),
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn backup_database(state: State<AppState>, target_path: String) -> Result<(), String> {
    // We need to lock the DB to ensure consistency?
    // Ideally yes, or at least checkpoint.
    let conn = state.db.lock().map_err(|e| e.to_string())?;

    // Force a checkpoint to ensure WAL is flushed to the main file if possible?
    // Or just simple copy. SQLite usually requires proper backup API, but simplistic file copy works if low write usage.
    // Better: Use `VACUUM INTO 'filename'` which is a safe way to backup while online!
    // Requires SQLite 3.27+ (Available in most recent rust builds).

    conn.execute("VACUUM INTO ?1", params![target_path])
        .map_err(|e| format!("Backup failed: {}", e))?;

    Ok(())
}

#[tauri::command]
pub fn export_data_csv(state: State<AppState>, target_dir: String) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let now = chrono::Utc::now().format("%Y%m%d_%H%M%S");
    let target = std::path::Path::new(&target_dir);

    // Helper to safely quote CSV fields
    fn to_csv(s: String) -> String {
        if s.contains(',') || s.contains('"') || s.contains('\n') {
            format!("\"{}\"", s.replace("\"", "\"\""))
        } else {
            s
        }
    }

    // 1. Export Inventory
    {
        let mut stmt = conn
            .prepare(
                "SELECT id, name, quantity, price_per_gram, provider, min_stock FROM ingredients",
            )
            .map_err(|e| e.to_string())?;

        let mut csv_content = String::from("ID,Nombre,Stock(g),CostoUnit($),Proveedor,MinStock\n");

        let rows = stmt
            .query_map([], |row| {
                let id: i64 = row.get(0)?;
                let name: String = row.get(1)?;
                let qty: f64 = row.get(2)?;
                let price: f64 = row.get(3)?;
                let prov: Option<String> = row.get(4)?;
                let min: Option<i64> = row.get(5)?;

                Ok(format!(
                    "{},{},{},{},{},{}",
                    id,
                    to_csv(name),
                    qty,
                    price,
                    to_csv(prov.unwrap_or_default()),
                    min.unwrap_or(0)
                ))
            })
            .map_err(|e| e.to_string())?;

        for r in rows {
            csv_content.push_str(&r.map_err(|e| e.to_string())?);
            csv_content.push('\n');
        }

        let file_name = format!("masafina_inventario_{}.csv", now);
        let path = target.join(file_name);
        std::fs::write(path, csv_content).map_err(|e| e.to_string())?;
    }

    // 2. Export Sales (Order Items)
    {
        let mut stmt = conn
            .prepare(
                "SELECT 
                o.id, o.created_at, c.name, o.status,
                p.name, oi.quantity, oi.unit_price_usd, oi.subtotal_usd
             FROM order_items oi
             JOIN orders o ON o.id = oi.order_id
             LEFT JOIN clients c ON o.client_id = c.id
             LEFT JOIN products p ON oi.product_id = p.id
             ORDER BY o.created_at DESC",
            )
            .map_err(|e| e.to_string())?;

        let mut csv_content = String::from(
            "OrdenID,Fecha,Cliente,Estado,Producto,Cantidad,PrecioUnit($),Subtotal($)\n",
        );

        let rows = stmt
            .query_map([], |row| {
                let oid: i64 = row.get(0)?;
                let date: String = row.get(1)?;
                let client: Option<String> = row.get(2)?;
                let status: String = row.get(3)?;
                let product: Option<String> = row.get(4)?;
                let qty: i64 = row.get(5)?;
                let price: f64 = row.get(6)?;
                let subtotal: f64 = row.get(7)?;

                Ok(format!(
                    "{},{},{},{},{},{},{},{}",
                    oid,
                    date,
                    to_csv(client.unwrap_or_else(|| "Consumidor Final".to_string())),
                    status,
                    to_csv(product.unwrap_or_else(|| "Desconocido".to_string())),
                    qty,
                    price,
                    subtotal
                ))
            })
            .map_err(|e| e.to_string())?;

        for r in rows {
            csv_content.push_str(&r.map_err(|e| e.to_string())?);
            csv_content.push('\n');
        }

        let file_name = format!("masafina_ventas_{}.csv", now);
        let path = target.join(file_name);
        std::fs::write(path, csv_content).map_err(|e| e.to_string())?;
    }

    Ok(())
}

pub fn calculate_daily_sales_data(conn: &Connection) -> Result<DailySalesSummary, String> {
    // Group by payment method
    let mut stmt = conn
        .prepare(
            "SELECT payment_method, SUM(total_amount_usd) 
         FROM orders 
         WHERE created_at >= date('now', 'localtime', 'start of day') 
         AND status != 'Cancelled'
         GROUP BY payment_method",
        )
        .map_err(|e| e.to_string())?;

    let rows = stmt
        .query_map([], |row| {
            Ok((row.get::<_, String>(0)?, row.get::<_, f64>(1)?))
        })
        .map_err(|e| e.to_string())?;

    let mut sales_by_method = std::collections::HashMap::new();
    let mut total_usd = 0.0;

    for r in rows {
        let (method, amount) = r.map_err(|e| e.to_string())?;
        sales_by_method.insert(method, amount);
        total_usd += amount;
    }

    // Total Bs
    let mut stmt_bs = conn
        .prepare(
            "SELECT SUM(total_amount_bs) FROM orders 
         WHERE created_at >= date('now', 'localtime', 'start of day') 
         AND status != 'Cancelled'",
        )
        .map_err(|e| e.to_string())?;

    let total_bs: f64 = stmt_bs.query_row([], |row| row.get(0)).unwrap_or(0.0);

    Ok(DailySalesSummary {
        total_sales_usd: total_usd,
        total_sales_bs: total_bs,
        sales_by_method,
    })
}

#[tauri::command]
pub fn get_daily_sales_summary(state: State<AppState>) -> Result<DailySalesSummary, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    calculate_daily_sales_data(&conn)
}

#[tauri::command]
pub fn close_day(state: State<AppState>, data: CloseDayRequest) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;

    // Serialize sales_by_method to JSON string
    let sales_json = serde_json::to_string(&data.sales_by_method).map_err(|e| e.to_string())?;

    conn.execute(
        "INSERT INTO daily_closings (
            date, total_sales_usd, total_sales_bs, sales_by_method, 
            cash_count_usd, cash_count_bs, diff_usd, diff_bs, notes
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
        (
            &data.date,
            data.total_sales_usd,
            data.total_sales_bs,
            sales_json,
            data.cash_count_usd,
            data.cash_count_bs,
            data.diff_usd,
            data.diff_bs,
            &data.notes,
        ),
    )
    .map_err(|e| e.to_string())?;

    Ok(())
}

#[tauri::command]
pub fn get_daily_closings_history(state: State<AppState>) -> Result<Vec<DailyClosing>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn.prepare("SELECT id, date, total_sales_usd, total_sales_bs, sales_by_method, cash_count_usd, cash_count_bs, diff_usd, diff_bs, notes, created_at FROM daily_closings ORDER BY date DESC LIMIT 30").map_err(|e| e.to_string())?;

    let iter = stmt
        .query_map([], |row| {
            Ok(DailyClosing {
                id: row.get(0)?,
                date: row.get(1)?,
                total_sales_usd: row.get(2)?,
                total_sales_bs: row.get(3)?,
                sales_by_method: row.get(4)?,
                cash_count_usd: row.get(5)?,
                cash_count_bs: row.get(6)?,
                diff_usd: row.get(7)?,
                diff_bs: row.get(8)?,
                notes: row.get(9)?,
                created_at: row.get(10)?,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut items = Vec::new();
    for i in iter {
        items.push(i.map_err(|e| e.to_string())?);
    }
// ... (Existing code)
    Ok(items)
}

#[tauri::command]
pub fn update_order(state: State<AppState>, app_handle: tauri::AppHandle, data: UpdateOrderRequest) -> Result<(), String> {
    let mut conn = state.db.lock().map_err(|e| e.to_string())?;
    let tx = conn.transaction().map_err(|e| e.to_string())?;

    // 1. Update basic fields
    if let Some(status) = &data.status {
        tx.execute(
            "UPDATE orders SET status = ?1 WHERE id = ?2",
            (status, data.id),
        ).map_err(|e| e.to_string())?;

        if status == "Delivered" {
             tx.execute(
                "UPDATE orders SET delivered_at = CURRENT_TIMESTAMP WHERE id = ?1",
                (data.id,),
             ).map_err(|e| e.to_string())?;
        }
    }
    
    if let Some(total) = data.total_amount_usd {
        tx.execute("UPDATE orders SET total_amount_usd = ?1 WHERE id = ?2", (total, data.id))
            .map_err(|e| e.to_string())?;
    }
    if let Some(total_bs) = data.total_amount_bs {
         tx.execute("UPDATE orders SET total_amount_bs = ?1 WHERE id = ?2", (total_bs, data.id))
            .map_err(|e| e.to_string())?;
    }
     if let Some(tax) = data.total_tax_usd {
         tx.execute("UPDATE orders SET total_tax_usd = ?1 WHERE id = ?2", (tax, data.id))
            .map_err(|e| e.to_string())?;
    }

    // 2. Handle Item Updates (Revert Inventory -> Delete Items -> Insert New -> Deduct Inventory)
    if let Some(new_items) = data.items {
        // A. REVERT Inventory for existing items
        // Fetch existing items to know what to revert
        let mut stmt = tx.prepare(
            "SELECT product_id, quantity FROM order_items WHERE order_id = ?1"
        ).map_err(|e| e.to_string())?;
        
        let old_items: Vec<(i64, i64)> = stmt.query_map([data.id], |row| {
             Ok((row.get(0)?, row.get(1)?))
        }).map_err(|e| e.to_string())?.collect::<Result<_,_>>().map_err(|e| e.to_string())?;
        drop(stmt);

        for (pid, qty) in old_items {
             let mut stack: Vec<(i64, f64)> = vec![(pid, qty as f64)];
             let mut loop_safety = 0;
             while let Some((curr_pid, multiplier)) = stack.pop() {
                 loop_safety += 1;
                 if loop_safety > 1000 { break; }
                 
                 let mut stmt_links = tx.prepare("SELECT ingredient_id, child_product_id, quantity_grams FROM product_ingredients WHERE product_id = ?1").map_err(|e| e.to_string())?;
                 let links: Vec<(Option<i64>, Option<i64>, f64)> = stmt_links.query_map([curr_pid], |row| {
                     Ok((row.get(0)?, row.get(1)?, row.get::<_,i64>(2)? as f64))
                 }).map_err(|e| e.to_string())?.collect::<Result<_,_>>().map_err(|e| e.to_string())?;
                 drop(stmt_links);

                 for (iid, cpid, link_qty) in links {
                     if let Some(ing_id) = iid {
                         // ADD back to inventory
                         tx.execute("UPDATE ingredients SET quantity = quantity + ?1 WHERE id = ?2", (link_qty * multiplier, ing_id))
                           .map_err(|e| e.to_string())?;
                     } else if let Some(child_id) = cpid {
                         stack.push((child_id, link_qty * multiplier));
                     }
                 }
             }
        }

        // B. Delete old items
        tx.execute("DELETE FROM order_items WHERE order_id = ?1", (data.id,))
            .map_err(|e| e.to_string())?;

        // C. Insert New & Deduct
        for item in new_items {
            let subtotal = item.quantity as f64 * item.unit_price_usd;
             // Fetch snapshot tax rate
            let tax_snapshot: f64 = tx.query_row(
                "SELECT tax_rate FROM products WHERE id = ?1", 
                [item.product_id], 
                |row| row.get(0)
            ).unwrap_or(0.0);

            tx.execute(
                "INSERT INTO order_items (order_id, product_id, quantity, unit_price_usd, subtotal_usd, tax_rate) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
                (data.id, item.product_id, item.quantity, item.unit_price_usd, subtotal, tax_snapshot)
            ).map_err(|e| e.to_string())?;

            // Deduct Logic
            let mut stack: Vec<(i64, f64)> = vec![(item.product_id, item.quantity as f64)];
            let mut loop_safety = 0;
             while let Some((curr_pid, multiplier)) = stack.pop() {
                 loop_safety += 1;
                 if loop_safety > 1000 { break; }
                 
                 let mut stmt_links = tx.prepare("SELECT ingredient_id, child_product_id, quantity_grams FROM product_ingredients WHERE product_id = ?1").map_err(|e| e.to_string())?;
                 let links: Vec<(Option<i64>, Option<i64>, f64)> = stmt_links.query_map([curr_pid], |row| {
                     Ok((row.get(0)?, row.get(1)?, row.get::<_,i64>(2)? as f64))
                 }).map_err(|e| e.to_string())?.collect::<Result<_,_>>().map_err(|e| e.to_string())?;
                 drop(stmt_links);

                 for (iid, cpid, link_qty) in links {
                     if let Some(ing_id) = iid {
                         // SUBTRACT from inventory
                         tx.execute("UPDATE ingredients SET quantity = quantity - ?1 WHERE id = ?2", (link_qty * multiplier, ing_id))
                           .map_err(|e| e.to_string())?;
                     } else if let Some(child_id) = cpid {
                         stack.push((child_id, link_qty * multiplier));
                     }
                 }
             }
        }
    }

    // FETCH CLIENT INFO FOR NOTIFICATION
    let notification_target: Option<(String, String)> = if data.status.is_some() {
         tx.query_row(
            "SELECT c.contact_info, c.name FROM orders o JOIN clients c ON o.client_id = c.id WHERE o.id = ?1",
            [data.id],
            |row| Ok((row.get(0)?, row.get(1)?))
        ).optional().unwrap_or(None)
    } else { None };

    tx.commit().map_err(|e| e.to_string())?;

    // SEND WHATSAPP NOTIFICATION
    if let Some((phone, name)) = notification_target {
        if let Some(new_status) = data.status {
            let order_id = data.id;
            async_runtime::spawn(async move {
                let msg = match new_status.as_str() {
                     "In Process" => format!("👨‍🍳 Hola *{}*! Tu pedido #{} está en el horno 🔥.", name, order_id),
                     "Completed" => format!("✅ *Listo!* Tu pedido #{} está empaquetado y listo para retiro/delivery. 🛵", order_id),
                     "Delivered" => format!("🚀 *Entregado!* Gracias por tu compra *{}*. ¡Buen provecho! 🍪", name),
                     _ => String::new()
                };

                if !msg.is_empty() {
                    if let Err(e) = crate::whatsapp::client::send_message(&phone, &msg).await {
                         log::error!("Failed to send status update: {}", e);
                    }
                }
            });
        }
    }

    app_handle.emit("order_update", ()).unwrap_or(());
    Ok(())
}

#[tauri::command]
pub fn get_profitability_report(state: State<AppState>, start_date: String, end_date: String) -> Result<ProfitabilityReport, String> {
     let conn = state.db.lock().map_err(|e| e.to_string())?;
     
     // 1. Total Sales (USD)
     let total_sales: f64 = conn.query_row(
         "SELECT COALESCE(SUM(total_amount_usd), 0) FROM orders WHERE created_at BETWEEN ?1 AND ?2",
         [&start_date, &end_date],
         |row| row.get(0)
     ).unwrap_or(0.0);

     // 2. COGS (Estimation)
     let mut stmt = conn.prepare(
         "SELECT product_id, SUM(quantity) FROM order_items 
          JOIN orders ON orders.id = order_items.order_id 
          WHERE orders.created_at BETWEEN ?1 AND ?2 
          GROUP BY product_id"
     ).map_err(|e| e.to_string())?;

     let sold_products: Vec<(i64, i64)> = stmt.query_map([&start_date, &end_date], |row| {
         Ok((row.get(0)?, row.get(1)?))
     }).map_err(|e| e.to_string())?.collect::<Result<_,_>>().map_err(|e| e.to_string())?;

     // Cost calculation
     let mut stmt_ing = conn.prepare("SELECT id, price_per_gram FROM ingredients").map_err(|e| e.to_string())?;
     let ing_map: std::collections::HashMap<i64, f64> = stmt_ing.query_map([], |row| Ok((row.get(0)?, row.get(1)?))).map_err(|e| e.to_string())?.collect::<Result<_,_>>().map_err(|e| e.to_string())?;

     struct Link { pid: i64, iid: Option<i64>, cpid: Option<i64>, qty: f64 }
     let mut stmt_links = conn.prepare("SELECT product_id, ingredient_id, child_product_id, quantity_grams FROM product_ingredients").map_err(|e| e.to_string())?;
     let links: Vec<Link> = stmt_links.query_map([], |row| Ok(Link{pid: row.get(0)?, iid: row.get(1)?, cpid: row.get(2)?, qty: row.get::<_,i64>(3)? as f64})).map_err(|e| e.to_string())?.collect::<Result<_,_>>().map_err(|e| e.to_string())?;
     
     let mut product_links: std::collections::HashMap<i64, Vec<&Link>> = std::collections::HashMap::new();
     for l in &links { product_links.entry(l.pid).or_default().push(l); }
     
     let mut cost_cache: std::collections::HashMap<i64, f64> = std::collections::HashMap::new();
     
     fn get_cost(pid: i64, cache: &mut std::collections::HashMap<i64,f64>, p_links: &std::collections::HashMap<i64, Vec<&Link>>, i_map: &std::collections::HashMap<i64, f64>) -> f64 {
         if let Some(&c) = cache.get(&pid) { return c; }
         let mut total = 0.0;
         if let Some(items) = p_links.get(&pid) {
             for item in items {
                 if let Some(iid) = item.iid {
                     total += item.qty * i_map.get(&iid).unwrap_or(&0.0);
                 } else if let Some(cpid) = item.cpid {
                     total += item.qty * get_cost(cpid, cache, p_links, i_map);
                 }
             }
         }
         cache.insert(pid, total);
         total
     }

     let mut total_cogs = 0.0;
     for (pid, qty) in sold_products {
         let unit_cost = get_cost(pid, &mut cost_cache, &product_links, &ing_map);
         total_cogs += unit_cost * qty as f64;
     }

     // 3. Fixed Costs Pro-rated
     let start_parsed = chrono::NaiveDate::parse_from_str(start_date.split(' ').next().unwrap_or(""), "%Y-%m-%d").unwrap_or(chrono::Local::now().date_naive());
     let end_parsed = chrono::NaiveDate::parse_from_str(end_date.split(' ').next().unwrap_or(""), "%Y-%m-%d").unwrap_or(chrono::Local::now().date_naive());
     let days_diff = (end_parsed - start_parsed).num_days() + 1;
     let days_diff = if days_diff < 1 { 1 } else { days_diff };

     let fixed_cost_monthly: f64 = conn.query_row(
         "SELECT value FROM app_settings WHERE key = 'monthly_fixed_costs_usd'", 
         [], 
         |row| row.get::<_, String>(0)
    ).unwrap_or("0".to_string()).parse().unwrap_or(0.0);
    
    let total_expenses = (fixed_cost_monthly / 30.0) * (days_diff as f64);

    let gross_profit = total_sales - total_cogs;
    let gross_margin = if total_sales > 0.0 { (gross_profit / total_sales) * 100.0 } else { 0.0 };
    let net_profit = gross_profit - total_expenses;
    let net_margin = if total_sales > 0.0 { (net_profit / total_sales) * 100.0 } else { 0.0 };
    
    let bep = if gross_margin > 0.0 { total_expenses / (gross_margin / 100.0) } else { 0.0 };

    Ok(ProfitabilityReport {
        total_sales_usd: total_sales,
        total_cost_of_goods_usd: total_cogs,
        gross_profit_usd: gross_profit,
        gross_margin_percent: gross_margin,
        total_expenses_usd: total_expenses,
        net_profit_usd: net_profit,
        net_margin_percent: net_margin,
        break_even_point_usd: bep,
    })
}

// Production & Planning
#[derive(Debug, Serialize, Deserialize)]
pub struct ProductionRequirement {
    pub ingredient_name: String,
    pub total_grams_needed: f64,
    pub current_stock_grams: i64,
    pub unit_label: String, // e.g. "kg" or "units" helper
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ProductionPlan {
    pub date: String,
    pub total_orders: i64,
    pub items_summary: std::collections::HashMap<String, i64>, // e.g. "Burger": 20
    pub requirements: Vec<ProductionRequirement>,
}

#[tauri::command]
pub fn get_production_plan(state: State<AppState>, date: String) -> Result<ProductionPlan, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;

    // 1. Get IDs of orders for that date (Pending OR Paid - usually we plan for what is confirmed)
    // Assuming status != 'Cancelled'
    let mut stmt = conn.prepare(
        "SELECT id FROM orders WHERE date(created_at) = date(?1) AND status != 'Cancelled'"
    ).map_err(|e| e.to_string())?;
    
    let order_ids: Vec<i64> = stmt.query_map([&date], |row| row.get(0)).map_err(|e| e.to_string())?
        .collect::<Result<_, _>>().map_err(|e| e.to_string())?;

    // 2. Aggregate Items
    let mut items_summary: std::collections::HashMap<String, i64> = std::collections::HashMap::new();
    // We map ProductID -> TotalQty Needed
    let mut products_needed: std::collections::HashMap<i64, f64> = std::collections::HashMap::new();

    for oid in order_ids {
        let mut stmt_items = conn.prepare(
            "SELECT p.id, p.name, oi.quantity 
             FROM order_items oi 
             JOIN products p ON oi.product_id = p.id 
             WHERE oi.order_id = ?1"
        ).map_err(|e| e.to_string())?;
        
        let items = stmt_items.query_map([oid], |row| {
             Ok((row.get::<_, i64>(0)?, row.get::<_, String>(1)?, row.get::<_, i64>(2)?))
        }).map_err(|e| e.to_string())?;

        for item in items {
            let (pid, name, qty) = item.map_err(|e| e.to_string())?;
            *items_summary.entry(name).or_default() += qty;
            *products_needed.entry(pid).or_default() += qty as f64;
        }
    }

    // 3. Resolve Ingredients (Using same flattened stack logic as deduciton)
    // We need to fetch ALL ingredients and map them.
    let mut ingredients_needed: std::collections::HashMap<i64, f64> = std::collections::HashMap::new();
    
    // Cache queries for performance
    let mut stmt_links = conn.prepare("SELECT ingredient_id, child_product_id, quantity_grams FROM product_ingredients WHERE product_id = ?1").map_err(|e| e.to_string())?;
    
    // Iterate all needed TOP LEVEL products
    for (pid, qty_needed) in products_needed {
        let mut stack = vec![(pid, qty_needed)];
        
        while let Some((curr_pid, multiplier)) = stack.pop() {
            let links: Vec<(Option<i64>, Option<i64>, f64)> = stmt_links.query_map([curr_pid], |row| {
                 Ok((row.get(0)?, row.get(1)?, row.get::<_, i64>(2)? as f64))
            }).map_err(|e| e.to_string())?
            .collect::<Result<_, _>>().map_err(|e| e.to_string())?;

            for (iid, cpid, qty) in links {
                if let Some(id) = iid {
                    *ingredients_needed.entry(id).or_default() += qty * multiplier;
                } else if let Some(child_id) = cpid {
                    stack.push((child_id, qty * multiplier));
                }
            }
        }
    }

    // 4. Build Result
    let mut requirements = Vec::new();
    let mut stmt_ing_details = conn.prepare("SELECT name, quantity, category FROM ingredients WHERE id = ?1").map_err(|e| e.to_string())?;

    for (iid, total_needed) in ingredients_needed {
         let (name, current_stock, _) = stmt_ing_details.query_row([iid], |row| {
             Ok((row.get::<_, String>(0)?, row.get::<_, i64>(1)?, row.get::<_, String>(2)?))
         }).unwrap_or(("Unknown".to_string(), 0, "Ingredient".to_string()));

         requirements.push(ProductionRequirement {
             ingredient_name: name,
             total_grams_needed: total_needed,
             current_stock_grams: current_stock,
             unit_label: "g".to_string(), // Simplified
         });
    }

    Ok(ProductionPlan {
        date,
        total_orders: items_summary.values().sum(), // Total items count actually
        items_summary,
        requirements,
    })
}

// App Settings
#[tauri::command]
pub fn get_app_setting(state: State<AppState>, key: String) -> Result<Option<String>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let val: Option<String> = conn.query_row(
        "SELECT value FROM app_settings WHERE key = ?1",
        [&key],
        |row| row.get(0)
    ).optional().map_err(|e| e.to_string())?;
    Ok(val)
}

#[tauri::command]
pub fn set_app_setting(state: State<AppState>, key: String, value: String) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT INTO app_settings (key, value) VALUES (?1, ?2) 
         ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        [&key, &value],
    ).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn get_daily_flash_report(state: State<AppState>, date: String) -> Result<DailyFlashReport, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    
    // 1. Total Sales (Sum of orders.total_amount_usd for the given date)
    let total_sales: f64 = conn.query_row(
        "SELECT COALESCE(SUM(total_amount_usd), 0) FROM orders WHERE created_at LIKE ?1 || '%'",
        [&date],
        |row| row.get(0)
    ).unwrap_or(0.0);

    let order_count: i64 = conn.query_row(
        "SELECT COUNT(*) FROM orders WHERE created_at LIKE ?1 || '%'",
        [&date],
        |row| row.get(0)
    ).unwrap_or(0);

    // 2. Cost of Goods Sold (COGS)
    // Estimation based on CURRENT ingredient costs.
    let total_cost: f64 = conn.query_row(
        "
        SELECT COALESCE(SUM(
            oi.quantity * (
                SELECT COALESCE(SUM(pi.quantity * i.cost_unit), 0)
                FROM product_ingredients pi
                JOIN ingredients i ON pi.ingredient_id = i.id
                WHERE pi.product_id = oi.product_id
            )
        ), 0)
        FROM order_items oi
        JOIN orders o ON oi.order_id = o.id
        WHERE o.created_at LIKE ?1 || '%'
        ",
        [&date],
        |row| row.get(0)
    ).unwrap_or(0.0);

    let gross_profit = total_sales - total_cost;

    Ok(DailyFlashReport {
        date,
        total_sales_usd: total_sales,
        total_cost_usd: total_cost,
        gross_profit_usd: gross_profit,
        order_count
    })
}

#[tauri::command]
pub async fn send_broadcast(state: State<'_, AppState>, message: String) -> Result<String, String> {
    log::info!("📢 Starting Broadcast...");
    
    // Fetch phones in a block to drop lock immediately
    let phones: Vec<String> = {
        let conn = state.db.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn.prepare("SELECT DISTINCT contact_info FROM clients WHERE contact_info IS NOT NULL AND LENGTH(contact_info) > 8").map_err(|e| e.to_string())?;
        
        let rows = stmt.query_map([], |row| row.get(0)).map_err(|e| e.to_string())?;
        rows.filter_map(Result::ok).collect()
    };

    let count = phones.len();

    tauri::async_runtime::spawn(async move {
        for phone in phones {
            if let Err(e) = crate::whatsapp::client::send_message(&phone, &message).await {
                log::error!("Broadcast Error ({}): {}", phone, e);
            }
            tokio::time::sleep(tokio::time::Duration::from_millis(500)).await;
        }
        log::info!("✅ Broadcast Finished.");
    });
    
    Ok(format!("Difusión iniciada a {} clientes.", count))
}
