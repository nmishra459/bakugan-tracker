#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

#[cfg(windows)]
use tauri_plugin_updater::UpdaterExt;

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
        builder.invoke_handler(tauri::generate_handler![desktop_version, desktop_check_update, desktop_install_update, desktop_updates_enabled])
    };
    #[cfg(not(windows))]
    let builder = builder.invoke_handler(tauri::generate_handler![desktop_version]);
    builder.run(tauri::generate_context!()).expect("error starting Bakugan Tracker");
}
