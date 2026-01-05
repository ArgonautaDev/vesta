
import { Database } from 'bun:sqlite';
import path from 'path';

// Point to the same DB that (now) Rust uses in Dev
const dbPath = path.join(process.cwd(), 'src-tauri', 'masafina.db');
const db = new Database(dbPath); // verbose not directly supported in ctor, can use query logging if needed

const seed = () => {
  console.log('🌱 Sembrando datos en Vesta/Masafina DB...');
  console.log(`📍 Database Path: ${dbPath}`);

  // 0. Asegurar Esquema (Create Tables if not exist)
  db.exec(`
    CREATE TABLE IF NOT EXISTS ingredients (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        quantity INTEGER NOT NULL DEFAULT 0, -- In grams
        price_per_presentation REAL NOT NULL DEFAULT 0,
        presentation_grams INTEGER NOT NULL DEFAULT 1,
        price_per_gram REAL GENERATED ALWAYS AS (price_per_presentation / presentation_grams) VIRTUAL,
        provider TEXT,
        is_active BOOLEAN NOT NULL DEFAULT 1,
        min_stock INTEGER DEFAULT 0,
        category TEXT DEFAULT 'Ingredient',
        perishable_cap INTEGER DEFAULT NULL
    );

    CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        price REAL NOT NULL DEFAULT 0,
        is_active BOOLEAN NOT NULL DEFAULT 1,
        tax_rate REAL DEFAULT 0.0
    );

    CREATE TABLE IF NOT EXISTS product_ingredients (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
        ingredient_id INTEGER NOT NULL REFERENCES ingredients(id),
        quantity_grams INTEGER NOT NULL,
        child_product_id INTEGER REFERENCES products(id)
    );
    
    CREATE TABLE IF NOT EXISTS orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        client_id INTEGER, -- REFERENCES clients(id)
        total_amount_usd REAL NOT NULL,
        total_amount_bs REAL NOT NULL,
        exchange_rate REAL NOT NULL,
        status TEXT NOT NULL DEFAULT 'Pending',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        delivery_date DATETIME,
        notes TEXT,
        is_verificado BOOLEAN DEFAULT 0,
        payment_method TEXT DEFAULT 'Cash',
        total_tax_usd REAL DEFAULT 0.0,
        exchange_rate_eur REAL,
        exchange_rate_parallel REAL,
        delivery_window TEXT DEFAULT NULL,
        rush_fee_usd REAL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS order_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
        product_id INTEGER NOT NULL REFERENCES products(id),
        quantity INTEGER NOT NULL,
        unit_price_usd REAL NOT NULL,
        subtotal_usd REAL NOT NULL,
        tax_rate REAL DEFAULT 0.0
    );
    
    CREATE TABLE IF NOT EXISTS whatsapp_sessions (
        phone_number TEXT PRIMARY KEY,
        current_step TEXT NOT NULL DEFAULT 'INIT',
        temp_order_data TEXT DEFAULT '{}',
        last_interaction DATETIME DEFAULT CURRENT_TIMESTAMP,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // 1. Limpiar datos viejos
  try {
    db.exec("DELETE FROM order_items");
    db.exec("DELETE FROM orders");
    db.exec("DELETE FROM product_ingredients");

    db.exec("DELETE FROM products");
    db.exec("DELETE FROM ingredients");
  } catch (e) {
    console.warn("⚠️ Some tables might not exist or failed to clear:", e);
  }
  
  // Resetear contadores de ID
  db.exec("DELETE FROM sqlite_sequence WHERE name IN ('ingredients', 'products', 'product_ingredients', 'orders')");

  // --- TRANSACCIÓN: Todo o nada ---
  // Bun SQLite parameter binding needs exact keys, e.g. $name
  const insertIngredient = db.prepare(`
    INSERT INTO ingredients (name, quantity, price_per_presentation, presentation_grams, provider, category, is_active) 
    VALUES ($name, $qty_grams, $price, $pres_grams, 'Proveedor Genérico', $category, 1)
  `);

  const insertProduct = db.prepare(`
    INSERT INTO products (name, price, tax_rate, is_active) 
    VALUES ($name, $price, 0.0, 1)
  `);

  const insertRecipeIng = db.prepare(`
    INSERT INTO product_ingredients (product_id, ingredient_id, quantity_grams, child_product_id) 
    VALUES ($pid, $iid, $qty, NULL)
  `);
  
  const insertRecipeChild = db.prepare(`
    INSERT INTO product_ingredients (product_id, ingredient_id, quantity_grams, child_product_id) 
    VALUES ($pid, 1, $qty, $childPid) 
    -- Using 1 as dummy ingredient_id assuming it exists (Harina) to satisfy constraint.
  `);

  const transaction = db.transaction(() => {
    // 2. Insertar INGREDIENTES
    // Mapping: 1kg = 1000g.
    
    // ID 1: Harina
    insertIngredient.run({ $name: 'Harina Panadera', $qty_grams: 10000, $price: 1.50, $pres_grams: 1000, $category: 'Dry' }); 
    // ID 2: Mantequilla
    insertIngredient.run({ $name: 'Mantequilla Real', $qty_grams: 2000, $price: 8.00, $pres_grams: 1000, $category: 'Dairy' });
    // ID 3: Azúcar
    insertIngredient.run({ $name: 'Azúcar Refinada', $qty_grams: 5000, $price: 1.20, $pres_grams: 1000, $category: 'Dry' });
    // ID 4: Huevos (Treating as grams: Stock 30 eggs * 50g = 1500g)
    insertIngredient.run({ $name: 'Huevos (g)', $qty_grams: 1500, $price: 0.15, $pres_grams: 50, $category: 'Protein' }); 
    // ID 5: Levadura
    insertIngredient.run({ $name: 'Levadura Instant', $qty_grams: 500, $price: 12.00, $pres_grams: 1000, $category: 'Dry' });
    // ID 6: Carne
    insertIngredient.run({ $name: 'Carne Molida Premium', $qty_grams: 0, $price: 7.00, $pres_grams: 1000, $category: 'Protein' });
    // ID 7: Queso Cheddar (Slice = 20g approx?)
    insertIngredient.run({ $name: 'Queso Cheddar', $qty_grams: 0, $price: 6.00, $pres_grams: 1000, $category: 'Dairy' }); 

    console.log('✅ Ingredientes insertados.');

    // 3. Insertar PRODUCTOS
    // ID 1: Pan Brioche (Unidad)
    insertProduct.run({ $name: 'Pan Brioche Burger (x1)', $price: 1.00 });
    
    // ID 2: Vesta Burger Classica
    insertProduct.run({ $name: 'Vesta Burger Original', $price: 6.50 });

    console.log('✅ Productos insertados.');

    // 4. Insertar RECETAS
    // Pan Brioche (Product 1)
    // 50g Harina
    insertRecipeIng.run({ $pid: 1, $iid: 1, $qty: 50 });
    // 15g Mantequilla
    insertRecipeIng.run({ $pid: 1, $iid: 2, $qty: 15 });
    // 10g Azúcar
    insertRecipeIng.run({ $pid: 1, $iid: 3, $qty: 10 });
    // 0.3 Eggs -> 15g
    insertRecipeIng.run({ $pid: 1, $iid: 4, $qty: 15 });

    // Burger Completa (Product 2)
    // 1 Pan Brioche (Child Product)
    insertRecipeChild.run({ $pid: 2, $qty: 1, $childPid: 1 }); 
    
    // 150g Carne
    insertRecipeIng.run({ $pid: 2, $iid: 6, $qty: 150 });
    // 1 Lonja Queso (20g)
    insertRecipeIng.run({ $pid: 2, $iid: 7, $qty: 20 });

    console.log('✅ Recetas vinculadas.');
  });

  transaction();
};

try {
  seed();
} catch (error) {
  console.error('❌ Error sembrando datos:', error);
}
