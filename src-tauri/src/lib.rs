pub mod bench;
mod commands;
pub mod db;
pub mod models;
pub mod security;
mod tests;
pub mod whatsapp;

use rusqlite::Connection;
use std::sync::Mutex;
use tauri::Manager;

pub struct AppState {
    pub db: Mutex<Connection>,
    pub db_path: std::path::PathBuf,
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }

            let app_handle = app.handle();
            let app_dir = app_handle
                .path()
                .app_data_dir()
                .expect("failed to get app data dir");
            std::fs::create_dir_all(&app_dir).expect("failed to create app data dir");

            let db_path = if cfg!(debug_assertions) {
                // In Dev, use local file in src-tauri/masafina.db for easy access/seeding
                std::path::PathBuf::from("masafina.db")
            } else {
                app_dir.join("masafina.db")
            };

            // Security: Get or Create DB Key
            let key = security::get_or_create_key(app_handle)
                .expect("Failed to load/generate database key check permissions");

            let conn = db::init_db(&db_path, &key).expect("failed to initialize database");

            app.manage(AppState {
                db: Mutex::new(conn),
                db_path: db_path.clone(),
            });

            // Auto-start WaHa Container
            // Attempt to start the 'waha-plus' container if it exists.
            std::thread::spawn(|| {
                let status = std::process::Command::new("docker")
                    .args(["start", "waha-plus"])
                    .output();

                match status {
                    Ok(output) => {
                        if output.status.success() {
                            log::info!("✅ WaHa Container started successfully.");
                        } else {
                            let stderr = String::from_utf8_lossy(&output.stderr);
                            log::warn!("⚠️ Failed to start WaHa: {}", stderr);
                        }
                    }
                    Err(e) => {
                        log::error!("❌ Could not execute docker command: {}", e);
                    }
                }
            });

            // Start WhatsApp Bot Server (Sidecar)
            // Use Tauri's Async Runtime to avoid blocking main thread
            let db_path_for_bot = db_path.clone();
            let app_handle_for_bot = app_handle.clone();
            tauri::async_runtime::spawn(async move {
                whatsapp::server::start(db_path_for_bot, app_handle_for_bot).await;
            });

            // Start Survey Scheduler
            let db_path_for_scheduler = db_path.clone();
            tauri::async_runtime::spawn(async move {
                whatsapp::scheduler::start_survey_scheduler(db_path_for_scheduler).await;
            });

            // Start Waha Polling Monitor
            let app_handle_for_monitor = app_handle.clone();
            tauri::async_runtime::spawn(async move {
                whatsapp::monitor::start_monitoring(app_handle_for_monitor).await;
            });

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_clients,
            commands::create_client,
            commands::update_client,
            commands::delete_client,
            commands::toggle_client_active,
            // Inventory
            commands::get_ingredients,
            commands::create_ingredient,
            commands::update_ingredient,
            commands::delete_ingredient,
            commands::toggle_ingredient_active,
            // Products & Recipes
            commands::get_products_with_costs,
            commands::get_product_recipe,
            commands::save_recipe,
            commands::delete_product,
            commands::toggle_product_active,
            // Orders
            commands::get_orders,
            commands::create_order,
            // Rates
            commands::get_exchange_rate,
            commands::set_manual_rate,
            // Stats
            commands::get_dashboard_stats,
            commands::create_waste_log,
            commands::get_daily_sales_summary,
            commands::close_day,
            commands::get_daily_closings_history,
            commands::get_menu_engineering_report,
            // Settings
            commands::get_settings,
            commands::save_setting,
            commands::backup_database,
            commands::export_data_csv,
            // New Commands
            commands::update_product,
            commands::update_order,
            commands::get_profitability_report,
            commands::set_manual_parallel_rate,
            commands::get_production_plan,
            commands::get_app_setting,
            commands::set_app_setting,
            commands::get_daily_flash_report,
            commands::send_broadcast,
            commands::send_broadcast,
            commands::delete_order,
            // Waha Commands
            crate::whatsapp::commands::waha_get_chats,
            crate::whatsapp::commands::waha_get_messages,
            crate::whatsapp::commands::waha_send_message,
            crate::whatsapp::commands::waha_send_message,
            crate::whatsapp::commands::waha_get_profile_pic,
            // Security
            crate::security::get_db_key,
            // Bench
            bench::debug_seed_db,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
mod sales_tests;
