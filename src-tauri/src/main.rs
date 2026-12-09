#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use std::fs::{self, OpenOptions};
use std::io::Write;
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Manager};

// Writes only inside app-owned storage, never to a caller-supplied path.
#[tauri::command]
fn save_collection_snapshot(app: AppHandle, snapshot: String) -> Result<String, String> {
    if snapshot.len() > 20 * 1024 * 1024 { return Err("Snapshot exceeds 20 MB".into()); }
    let parsed: serde_json::Value = serde_json::from_str(&snapshot).map_err(|_| "Invalid snapshot JSON".to_string())?;
    if parsed["format"].as_str() != Some("bakugan-tracker") || parsed["version"].as_u64() != Some(2) || !parsed["datasets"].is_object() {
        return Err("Invalid collection snapshot".into());
    }
    let dir = app.path().app_local_data_dir().map_err(|e| e.to_string())?.join("backups");
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let stamp = SystemTime::now().duration_since(UNIX_EPOCH).map_err(|e| e.to_string())?.as_millis();
    let path = dir.join(format!("collection-{stamp}.json"));
    let mut file = OpenOptions::new().write(true).create_new(true).open(&path).map_err(|e| e.to_string())?;
    let result = file.write_all(snapshot.as_bytes()).and_then(|_| file.sync_all());
    drop(file);
    if let Err(e) = result { let _ = fs::remove_file(&path); return Err(e.to_string()); }
    Ok(path.to_string_lossy().into_owned())
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![save_collection_snapshot])
        .run(tauri::generate_context!())
        .expect("error starting Bakugan Collection");
}
