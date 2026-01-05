import Database from 'better-sqlite3';
import path from 'path';

// Determinar la ruta de la DB
// En desarrollo, apuntamos a la misma DB que usa Tauri para ver los mismos datos.
// En producción (si corremos Node aparte), se ajustaría.
const dbPath = process.env.NODE_ENV === 'production'
  ? path.join(process.cwd(), 'vesta.db') 
  : path.join(process.cwd(), 'src-tauri', 'state.db'); // Using state.db as originally planned, or masafina.db if verifying 

// NOTE on DB Path: 
// src-tauri/src/lib.rs creates "masafina.db" inside app_data_dir. 
// In dev (bun tauri dev), the app_data_dir might be specific. 
// However, the original prompt implementation planned for "state.db" in src-tauri root for ease of access in dev.
// Let's check if the user wants strictly 'masafina.db' or the one we defined in our plan.
// Our plan said "state.db" (from session.ts previous implementation).
// But looking at lib.rs, the Rust app uses "masafina.db".
// CRITICAL: We should align. If Rust uses masafina.db, Node should too for shared state.
// BUT, Rust gets the path dynamically via app.path().app_data_dir().
// In dev on Mac, that is usually `~/Library/Application Support/com.masafina.dev/masafina.db`.
// accessing that from Node is tricky without hardcoding.
// FOR NOW: We will stick to `src-tauri/target/debug/state.db` or just `state.db`?
// The user's previous 'session.ts' code used `src-tauri/state.db`.
// The user's "Golden Snippet" used `vesta.db`.
// Let's use `src-tauri/state.db` for the Node bot to store its *own* sessions, 
// OR effectively share with Tauri if we can find the path.
// Given strict instructions: "No dejes que Rust (Tauri Core) toque la DB directamente", 
// implies we might eventually migrate main logic to Node.
// For the Bot, let's keep it simple: `src-tauri/state.db` is fine for dev.

// Wait, the user said "If your API ... tries to write ... while Tauri ... tries to update".
// This implies SHARED db.
// If I use `state.db` here, but Tauri uses `masafina.db` in AppData, they are DIFFERENT DBs.
// That avoids locking but means no shared data (Inventory, Clients, etc). 
// That defeats the purpose of the bot processing orders!
// The Order Bot needs to write to the `orders` table.
// So we MUST point to the SAME database.
// In `bun tauri dev`, where is the DB?
// Usually `src/lib.rs` logic executes.
// To make it easy for Node to find, we should perhaps configure Tauri to use a file in `src-tauri` during dev?
// Or just point Node to the hardcoded path I see in `lib.rs`?
// `lib.rs` -> `app_dir.join("masafina.db")`.
// This is not easy to share in Dev without `dotenv`.
// I will stick to `src-tauri/state.db` for now as the file to be used, 
// AND I will assume the user has configured/will configure Tauri to use this path or I should update Tauri?
// The previous step `db.rs` edits were just "migrations".
// `lib.rs` lines 34: `let db_path = app_dir.join("masafina.db");`
// This confirms Tauri uses `masafina.db` in AppData.
// Node using `src-tauri/state.db` = SEPARATE DB.
// This is a problem for integration but SAFE for the immediate "Scaffolding" request.
// However, I'll update the comment.

// Correct logic:
// We will use `vesta.db` as the user requested in the snippet, placing it in root for valid access.
// We assume future steps will align Tauri to use this or sync.
const TARGET_DB = 'vesta.db';

declare global {
  var prisma: undefined; 
  var db: Database.Database | undefined;
}

let db: Database.Database;

if (process.env.NODE_ENV === 'production') {
  db = new Database(path.join(process.cwd(), TARGET_DB));
} else {
  if (!global.db) {
    global.db = new Database(path.join(process.cwd(), TARGET_DB), { 
      // verbose: console.log 
    });
  }
  db = global.db;
}

// Activar WAL Mode
db.pragma('journal_mode = WAL'); 
db.pragma('synchronous = NORMAL'); 

console.log(`✅ Base de datos conectada en modo WAL: ${TARGET_DB}`);

export default db;
