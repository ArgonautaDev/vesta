use crate::whatsapp::{bot, models::WebhookPayload};
use axum::{
    extract::{Json, State},
    http::StatusCode,
    routing::{get, post},
    Router,
};
use std::net::SocketAddr;
use std::path::PathBuf;
use tauri::AppHandle;

#[derive(Clone)]
struct ServerState {
    db_path: PathBuf,
    key: String,
    app_handle: AppHandle,
}

pub async fn start(db_path: PathBuf, key: String, app_handle: AppHandle) {
    let state = ServerState {
        db_path,
        key,
        app_handle,
    };

    let app = Router::new()
        .route("/webhook", post(webhook_handler))
        .route("/health", get(|| async { "OK" }))
        .with_state(state);

    let addr = SocketAddr::from(([0, 0, 0, 0], 3002));
    log::info!("🚀 WhatsApp Bot Server listening on {}", addr);

    let listener = tokio::net::TcpListener::bind(addr).await.unwrap();
    axum::serve(listener, app).await.unwrap();
}

async fn webhook_handler(
    State(state): State<ServerState>,
    Json(payload): Json<WebhookPayload>,
) -> StatusCode {
    // Spawn bot processing in background to not block webhook response
    tokio::spawn(async move {
        tokio::spawn(async move {
            bot::process_webhook(state.db_path, state.key, state.app_handle, payload).await;
        });
    });

    StatusCode::OK
}
