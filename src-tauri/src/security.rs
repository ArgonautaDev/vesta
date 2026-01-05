use rand::RngCore;
use std::fs;
use std::io::Write;
use tauri::{AppHandle, Manager};

pub fn get_or_create_key(app: &AppHandle) -> Result<String, String> {
    let config_dir = app.path().app_config_dir().map_err(|e| e.to_string())?;

    if !config_dir.exists() {
        fs::create_dir_all(&config_dir).map_err(|e| e.to_string())?;
    }

    let key_path = config_dir.join("secret.key");

    if key_path.exists() {
        let key = fs::read_to_string(&key_path).map_err(|e| e.to_string())?;
        Ok(key.trim().to_string())
    } else {
        let mut key_bytes = [0u8; 32];
        rand::thread_rng().fill_bytes(&mut key_bytes);
        let key_hex = hex::encode(key_bytes);

        let mut file = fs::File::create(&key_path).map_err(|e| e.to_string())?;
        file.write_all(key_hex.as_bytes())
            .map_err(|e| e.to_string())?;

        // Set strict permissions on Unix-like systems (Optional but good practice)
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            let mut perms = fs::metadata(&key_path)
                .map_err(|e| e.to_string())?
                .permissions();
            perms.set_mode(0o600);
            fs::set_permissions(&key_path, perms).map_err(|e| e.to_string())?;
        }

        Ok(key_hex)
    }
}

#[tauri::command]
pub fn get_db_key(app: AppHandle) -> Result<String, String> {
    get_or_create_key(&app)
}
