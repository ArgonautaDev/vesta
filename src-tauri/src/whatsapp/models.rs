use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct WhatsAppSession {
    pub phone_number: String,
    pub current_step: String,
    pub temp_order_data: String, // JSON stored as string
    pub last_interaction: String,
    pub created_at: String,
}

#[derive(Debug, Serialize, Deserialize, Clone, Default)]
pub struct TempOrderData {
    pub items: Option<Vec<TempOrderItem>>,
    pub pending_selection: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct TempOrderItem {
    pub product_id: i64,
    pub quantity: i64,
    pub note: Option<String>,
    pub product_name: Option<String>,
    pub unit_price: Option<f64>,
}

// Webhook Payloads (Inbound from WaHa)
#[allow(dead_code)]
#[derive(Debug, Deserialize)]
pub struct WebhookPayload {
    pub event: String,
    pub payload: WebhookMessagePayload,
}

#[allow(dead_code)]
#[allow(non_snake_case)] // WaHa uses mixedCase
#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct WebhookMessagePayload {
    pub id: String,
    pub timestamp: f64,
    pub from: String,
    pub to: String,
    pub body: Option<String>,
    pub hasMedia: bool,
    pub fromMe: Option<bool>,
    pub ack: Option<i32>,
    pub location: Option<LocationPayload>,
    pub _data: Option<serde_json::Value>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct LocationPayload {
    pub latitude: f64,
    pub longitude: f64,
    pub description: Option<String>,
}

// Outbound Message
#[derive(Debug, Serialize)]
pub struct SendMessageRequest {
    #[serde(rename = "chatId")]
    pub chat_id: String,
    pub text: String,
    pub session: String, // "default" usually in WaHa
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[allow(non_snake_case)]
pub struct WahaChat {
    pub id: String,
    #[serde(default)]
    pub name: Option<String>,
    #[serde(default)]
    pub unreadCount: Option<i32>,
    #[serde(default)]
    pub timestamp: Option<f64>,
    #[serde(default)]
    pub lastMessage: Option<WebhookMessagePayload>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[allow(non_snake_case)]
pub struct WahaMessage {
    pub id: String,
    pub from: String,
    pub to: String,
    #[serde(default)]
    pub body: Option<String>,
    pub timestamp: f64,
    pub hasMedia: bool,
    #[serde(default)]
    pub fromMe: Option<bool>,
    #[serde(default)]
    pub ack: Option<i32>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[allow(non_snake_case)]
pub struct WahaContact {
    pub id: String, // User ID (phone@c.us)
    #[serde(default)]
    pub name: Option<String>,
    #[serde(default)]
    pub pushname: Option<String>,
    #[serde(default)]
    pub profilePicUrl: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[allow(non_snake_case)]
pub struct WahaSession {
    pub name: String,
    pub status: String,
}
