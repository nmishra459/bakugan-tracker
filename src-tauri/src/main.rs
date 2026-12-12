#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

#[cfg(windows)]
use tauri_plugin_updater::UpdaterExt;

use tauri::{AppHandle, Manager};

mod sync_session;


// The collection and its photos live in one SQLite file in the app's own data folder; every write is a
// compare-and-swap on the stored revision.
fn storage(app: &AppHandle) -> Result<bakugan_storage::Store, String> {
    let dir = app.path().app_local_data_dir().map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    bakugan_storage::Store::open(dir.join("collection.sqlite3"))
}
#[tauri::command]
fn collection_read(app: AppHandle) -> Result<Option<serde_json::Value>, String> { storage(&app)?.read() }
#[tauri::command]
fn collection_cas(app: AppHandle, expected: u64, next: serde_json::Value) -> Result<bool, String> { storage(&app)?.compare_and_swap(expected, &next) }
#[tauri::command]
fn collection_put_photo(app: AppHandle, sha: String, mime: String, data: Vec<u8>) -> Result<(), String> { storage(&app)?.put_photo(&sha, &mime, &data) }
#[tauri::command]
fn collection_get_photo(app: AppHandle, sha: String) -> Result<Option<(String, Vec<u8>)>, String> { storage(&app)?.photo(&sha) }

// The icon is generated from the same local artwork as the footer. Accept only a fixed-size RGBA image.
#[tauri::command]
fn desktop_set_icon(window: tauri::WebviewWindow, rgba: Vec<u8>) -> Result<(), String> {
    const SIDE: u32 = 64;
    if rgba.len() != (SIDE * SIDE * 4) as usize {
        return Err("Invalid window icon dimensions".into());
    }
    window.set_icon(tauri::image::Image::new_owned(rgba, SIDE, SIDE)).map_err(|e| e.to_string())
}

#[tauri::command]
fn desktop_version(app: tauri::AppHandle) -> String {
    app.package_info().version.to_string()
}

#[cfg(windows)]
#[tauri::command]
fn desktop_updates_enabled() -> bool {
    option_env!("BK_UPDATER_ENABLED") == Some("1")
}

#[cfg(windows)]
#[tauri::command]
async fn desktop_check_update(app: tauri::AppHandle) -> Result<Option<String>, String> {
    if option_env!("BK_UPDATER_ENABLED") != Some("1") { return Ok(None); }
    let update = app.updater().map_err(|e| e.to_string())?.check().await.map_err(|e| e.to_string())?;
    Ok(update.map(|u| u.version))
}

#[cfg(windows)]
#[tauri::command]
async fn desktop_install_update(app: tauri::AppHandle, version: String) -> Result<(), String> {
    if option_env!("BK_UPDATER_ENABLED") != Some("1") { return Err("Updates are not enabled in this build.".into()); }
    let update = app.updater().map_err(|e| e.to_string())?.check().await.map_err(|e| e.to_string())?
        .ok_or("No update available")?;
    if update.version != version { return Err("A different update is now available. Check again.".into()); }
    update.download_and_install(|_, _| {}, || {}).await.map_err(|e| e.to_string())?;
    Ok(())
}

fn main() {
    let builder = tauri::Builder::default();
    #[cfg(windows)]
    let builder = {
        let builder = if option_env!("BK_UPDATER_ENABLED") == Some("1") {
            builder.plugin(tauri_plugin_updater::Builder::new().build())
        } else { builder };
        builder.invoke_handler(tauri::generate_handler![collection_read, collection_cas, collection_put_photo, collection_get_photo, sync_session::sync_session_read, sync_session::sync_session_write, desktop_set_icon, desktop_version, desktop_check_update, desktop_install_update, desktop_updates_enabled])
    };
    #[cfg(not(windows))]
    let builder = builder.invoke_handler(tauri::generate_handler![collection_read, collection_cas, collection_put_photo, collection_get_photo, sync_session::sync_session_read, sync_session::sync_session_write, desktop_set_icon, desktop_version]);
    builder.run(tauri::generate_context!()).expect("error starting Bakugan Tracker");
}
