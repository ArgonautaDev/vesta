use crate::whatsapp::models::SendMessageRequest;
use reqwest::Client;

const WAHA_API_URL: &str = "http://localhost:3001"; // Default WaHa port

pub async fn send_message(to: &str, text: &str) -> Result<(), String> {
    let client = Client::new();
    let url = format!("{}/api/sendText", WAHA_API_URL);

    // Ensure phone number format (remove @c.us if present for API, though WaHa usually takes chatID)
    // WaHa expects 'chatId' often in format '12345678@c.us'
    let chat_id = if to.contains("@") {
        to.to_string()
    } else {
        format!("{}@c.us", to)
    };

    let body = SendMessageRequest {
        chat_id,
        text: text.to_string(),
        session: "default".to_string(),
    };

    let res = client
        .post(&url)
        .header("X-Api-Key", "argonauta")
        .json(&body)
        .send()
        .await
        .map_err(|e| format!("Network error: {}", e))?;

    if res.status().is_success() {
        Ok(())
    } else {
        Err(format!("WaHa API Error: {}", res.status()))
    }
}

pub async fn send_buttons(to: &str, text: &str, buttons: Vec<String>) -> Result<(), String> {
    let client = Client::new();
    // Endpoint for buttons in WaHa
    let url = format!("{}/api/sendButton", WAHA_API_URL);

    let chat_id = if to.contains("@") {
        to.to_string()
    } else {
        format!("{}@c.us", to)
    };

    let button_objs: Vec<serde_json::Value> = buttons
        .iter()
        .enumerate()
        .map(|(i, b)| {
            serde_json::json!({
                "id": format!("btn_{}", i),
                "text": b
            })
        })
        .collect();

    let body = serde_json::json!({
        "chatId": chat_id,
        "text": text,
        "buttons": button_objs,
        "session": "default"
    });

    let res = client
        .post(&url)
        .header("X-Api-Key", "argonauta") // Hardcoded from context
        .json(&body)
        .send()
        .await
        .map_err(|e| format!("Network error: {}", e))?;

    if res.status().is_success() {
        Ok(())
    } else {
        // Log body for debugging
        Err(format!("WaHa API Error (Buttons): {}", res.status()))
    }
}

pub async fn get_chats() -> Result<Vec<crate::whatsapp::models::WahaChat>, String> {
    let client = Client::new();
    let url = format!("{}/api/chats", WAHA_API_URL); // Usually ?session=default

    let res = client
        .get(&url)
        .header("X-Api-Key", "argonauta")
        .query(&[("session", "default")])
        .send()
        .await
        .map_err(|e| format!("Network error: {}", e))?;

    if res.status().is_success() {
        let chats = res
            .json::<Vec<crate::whatsapp::models::WahaChat>>()
            .await
            .map_err(|e| format!("Parse error: {}", e))?;
        Ok(chats)
    } else {
        Err(format!("WaHa API Error (getChats): {}", res.status()))
    }
}

pub async fn get_messages(
    chat_id: &str,
    limit: usize,
) -> Result<Vec<crate::whatsapp::models::WahaMessage>, String> {
    let client = Client::new();
    let url = format!("{}/api/messages", WAHA_API_URL);

    let res = client
        .get(&url)
        .header("X-Api-Key", "argonauta")
        .query(&[
            ("chatId", chat_id),
            ("limit", &limit.to_string()),
            ("session", "default"),
        ])
        .send()
        .await
        .map_err(|e| format!("Network error: {}", e))?;

    if res.status().is_success() {
        let messages = res
            .json::<Vec<crate::whatsapp::models::WahaMessage>>()
            .await
            .map_err(|e| format!("Parse error: {}", e))?;
        Ok(messages)
    } else {
        Err(format!("WaHa API Error (getMessages): {}", res.status()))
    }
}

pub async fn get_contact(
    _contact_id: &str,
) -> Result<crate::whatsapp::models::WahaContact, String> {
    let _client = Client::new();
    // WaHa 'contacts' endpoint or 'contact' - check docs usually /api/contacts?contactId=...
    // Assuming /api/contacts?contactId=... based on common Waha usage
    let _url = format!("{}/api/contacts/all", WAHA_API_URL); // Or specific endpoint if exists

    // Actually WaHa typically has /api/contacts/{contactId} or similar?
    // Let's assume standard WaHa behavior: /api/contacts/check-exists?phone=... or just assume profile pic
    // Let's try /api/contacts/profile-pic

    // Better: GET /api/contacts?contactId=...
    // If not sure, we can implement get_profile_pic separately.
    Err("Not implemented yet".to_string())
}

pub async fn get_profile_pic(contact_id: &str) -> Result<String, String> {
    let client = Client::new();
    let url = format!("{}/api/contacts/profile-pic", WAHA_API_URL);

    #[derive(serde::Deserialize)]
    struct PicResponse {
        #[serde(rename = "profilePicUrl")]
        url: Option<String>,
    }

    let res = client
        .get(&url)
        .header("X-Api-Key", "argonauta")
        .query(&[("contactId", contact_id), ("session", "default")])
        .send()
        .await
        .map_err(|e| format!("Network error: {}", e))?;

    if res.status().is_success() {
        let data = res
            .json::<PicResponse>()
            .await
            .map_err(|e| format!("Parse error: {}", e))?;
        Ok(data.url.unwrap_or_default())
    } else {
        // If 404 or other, just return empty string safely
        Ok("".to_string())
    }
}

pub async fn get_sessions() -> Result<Vec<crate::whatsapp::models::WahaSession>, String> {
    let client = Client::new();
    let url = format!("{}/api/sessions", WAHA_API_URL);

    let res = client
        .get(&url)
        .header("X-Api-Key", "argonauta")
        .send()
        .await
        .map_err(|e| format!("Network error: {}", e))?;

    if res.status().is_success() {
        let sessions = res
            .json::<Vec<crate::whatsapp::models::WahaSession>>()
            .await
            .map_err(|e| format!("Parse error: {}", e))?;
        Ok(sessions)
    } else {
        Err(format!("WaHa API Error (getSessions): {}", res.status()))
    }
}

pub async fn get_screenshot() -> Result<String, String> {
    let client = Client::new();
    let url = format!("{}/api/screenshot", WAHA_API_URL);

    // This endpoint returns an IMAGE BUFFER (png) or 404
    let res = client
        .get(&url)
        .header("X-Api-Key", "argonauta")
        .query(&[("session", "default")])
        .send()
        .await
        .map_err(|e| format!("Network error: {}", e))?;

    if res.status().is_success() {
        let bytes = res
            .bytes()
            .await
            .map_err(|e| format!("Bytes error: {}", e))?;
        // Convert to Base64
        use base64::prelude::*;
        let b64 = BASE64_STANDARD.encode(&bytes);
        Ok(format!("data:image/png;base64,{}", b64))
    } else {
        // 404 likely means "Not Scanning" or "Connected"
        Ok("".to_string())
    }
}
