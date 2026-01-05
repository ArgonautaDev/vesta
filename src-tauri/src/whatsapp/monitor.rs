use crate::whatsapp::client;
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager};
use tokio::time::sleep;

pub async fn start_monitoring(app: AppHandle) {
    let mut last_max_timestamp: i64 = 0;

    // Initial delay to let things settle
    sleep(Duration::from_secs(2)).await;
    log::info!("Starting Waha Monitor Loop...");

    loop {
        match client::get_chats().await {
            Ok(chats) => {
                // Determine the latest activity timestamp
                let current_max = chats.iter().filter_map(|c| c.timestamp).max().unwrap_or(0);

                // On first run (last_max = 0) or if new activity found
                if current_max > last_max_timestamp {
                    // Only log if it's an update, not just initial
                    if last_max_timestamp > 0 {
                        log::info!("New Waha activity detected. Emitting update.");
                    }
                    last_max_timestamp = current_max;

                    if let Err(e) = app.emit("waha_update", &chats) {
                        log::error!("Failed to emit waha_update: {}", e);
                    }
                }
            }
            Err(e) => {
                // Log but don't crash.
                // Use debug to avoid spamming logs if service is down for a while
                log::debug!("Waha Monitor Poll Error: {}", e);
            }
        }

        sleep(Duration::from_secs(3)).await;
    }
}
