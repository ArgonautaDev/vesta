use crate::whatsapp::client;
use crate::whatsapp::models::{WahaChat, WahaMessage};
use tauri::command;

#[command]
pub async fn waha_get_chats() -> Result<Vec<WahaChat>, String> {
    client::get_chats().await
}

#[command]
pub async fn waha_get_messages(chat_id: String, limit: usize) -> Result<Vec<WahaMessage>, String> {
    client::get_messages(&chat_id, limit).await
}

#[command]
pub async fn waha_send_message(chat_id: String, content: String) -> Result<(), String> {
    client::send_message(&chat_id, &content).await
}

#[command]
pub async fn waha_get_profile_pic(contact_id: String) -> Result<String, String> {
    client::get_profile_pic(&contact_id).await
}
