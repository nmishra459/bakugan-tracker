// Authentication secrets are separate from the collection database and backup formats.
// On Windows, DPAPI encrypts the session for the current Windows user; no plaintext fallback.
use tauri::{AppHandle, Manager};

#[cfg(windows)]
mod protected {
    use std::{ffi::c_void, fs, io::{self, Write}, path::Path, ptr, sync::Mutex};

    const LIMIT: usize = 64 * 1024;
    const UI_FORBIDDEN: u32 = 1;
    static IO_LOCK: Mutex<()> = Mutex::new(());

    #[repr(C)]
    struct Blob { len: u32, data: *mut u8 }

    #[link(name = "crypt32")]
    extern "system" {
        fn CryptProtectData(input: *mut Blob, description: *const u16, entropy: *mut Blob, reserved: *mut c_void, prompt: *mut c_void, flags: u32, output: *mut Blob) -> i32;
        fn CryptUnprotectData(input: *mut Blob, description: *mut *mut u16, entropy: *mut Blob, reserved: *mut c_void, prompt: *mut c_void, flags: u32, output: *mut Blob) -> i32;
    }
    #[link(name = "kernel32")]
    extern "system" { fn LocalFree(memory: *mut c_void) -> *mut c_void; }

    fn transform(bytes: &[u8], encrypt: bool) -> Result<Vec<u8>, String> {
        if bytes.is_empty() || bytes.len() > LIMIT * 2 { return Err("Invalid session size".into()); }
        // The input is owned for the duration of the synchronous DPAPI call. DPAPI owns
        // the output allocation until LocalFree; it never outlives this function.
        let mut input_bytes = bytes.to_vec();
        let mut input = Blob { len: input_bytes.len() as u32, data: input_bytes.as_mut_ptr() };
        let mut output = Blob { len: 0, data: ptr::null_mut() };
        let ok = unsafe {
            if encrypt {
                CryptProtectData(&mut input, ptr::null(), ptr::null_mut(), ptr::null_mut(), ptr::null_mut(), UI_FORBIDDEN, &mut output)
            } else {
                CryptUnprotectData(&mut input, ptr::null_mut(), ptr::null_mut(), ptr::null_mut(), ptr::null_mut(), UI_FORBIDDEN, &mut output)
            }
        };
        input_bytes.fill(0);
        if ok == 0 { return Err("Windows could not protect or recover the session".into()); }
        if output.data.is_null() { return Err("Windows returned an empty session".into()); }
        let result = unsafe {
            let data = std::slice::from_raw_parts_mut(output.data, output.len as usize);
            let copy = if data.len() <= LIMIT * 2 { Ok(data.to_vec()) } else { Err("Invalid protected session size".into()) };
            data.fill(0);
            LocalFree(output.data.cast());
            copy
        };
        result
    }

    pub fn read(file: &Path) -> Result<Option<serde_json::Value>, String> {
        let _guard = IO_LOCK.lock().map_err(|_| "Session storage unavailable")?;
        let meta = match fs::metadata(file) {
            Ok(m) => m,
            Err(e) if e.kind() == io::ErrorKind::NotFound => return Ok(None),
            Err(_) => return Err("Unable to read saved session".into()),
        };
        if meta.len() > (LIMIT * 2) as u64 { return Err("Invalid protected session size".into()); }
        let encrypted = fs::read(file).map_err(|_| "Unable to read saved session")?;
        let mut plain = transform(&encrypted, false)?;
        let result = serde_json::from_slice(&plain).map_err(|_| "Invalid saved session".into());
        plain.fill(0);
        result.map(Some)
    }

    pub fn write(file: &Path, value: Option<serde_json::Value>) -> Result<(), String> {
        let _guard = IO_LOCK.lock().map_err(|_| "Session storage unavailable")?;
        let Some(value) = value else {
            return match fs::remove_file(file) {
                Ok(()) => Ok(()),
                Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(()),
                Err(_) => Err("Unable to remove saved session".into()),
            };
        };
        let mut plain = serde_json::to_vec(&value).map_err(|_| "Invalid session")?;
        if plain.len() > LIMIT { plain.fill(0); return Err("Session exceeds storage limit".into()); }
        let encrypted = transform(&plain, true);
        plain.fill(0);
        let encrypted = encrypted?;
        let parent = file.parent().ok_or("Invalid session path")?;
        fs::create_dir_all(parent).map_err(|_| "Unable to create session storage")?;
        let temp = file.with_extension(format!("{}.tmp", std::process::id()));
        let result = (|| -> io::Result<()> {
            let mut output = fs::File::create(&temp)?;
            output.write_all(&encrypted)?;
            output.sync_all()?;
            drop(output);
            fs::rename(&temp, file)
        })();
        if result.is_err() { let _ = fs::remove_file(&temp); }
        result.map_err(|_| "Unable to save session".into())
    }

    #[cfg(test)]
    mod tests {
        use super::*;
        #[test]
        fn dpapi_session_roundtrip_and_clear() {
            let dir = std::env::temp_dir().join(format!("bakugan-session-test-{}", std::process::id()));
            let file = dir.join("session.dpapi");
            let first = serde_json::json!({"refreshToken":"test-only-secret","version":1});
            let second = serde_json::json!({"refreshToken":"rotated-test-secret","version":1});
            write(&file, Some(first.clone())).unwrap();
            assert_eq!(read(&file).unwrap(), Some(first));
            assert!(!fs::read(&file).unwrap().windows(b"test-only-secret".len()).any(|w| w == b"test-only-secret"));
            write(&file, Some(second.clone())).unwrap();
            assert_eq!(read(&file).unwrap(), Some(second));
            write(&file, None).unwrap();
            assert_eq!(read(&file).unwrap(), None);
            fs::remove_dir_all(dir).unwrap();
        }
    }
}

#[tauri::command]
pub fn sync_session_read(app: AppHandle) -> Result<Option<serde_json::Value>, String> {
    #[cfg(windows)]
    { protected::read(&app.path().app_local_data_dir().map_err(|_| "Session storage unavailable")?.join("sync-session.dpapi")) }
    #[cfg(not(windows))]
    { let _ = app; Err("Persistent sync sessions require Windows".into()) }
}

#[tauri::command]
pub fn sync_session_write(app: AppHandle, value: Option<serde_json::Value>) -> Result<(), String> {
    #[cfg(windows)]
    { protected::write(&app.path().app_local_data_dir().map_err(|_| "Session storage unavailable")?.join("sync-session.dpapi"), value) }
    #[cfg(not(windows))]
    { let _ = (app, value); Err("Persistent sync sessions require Windows".into()) }
}
