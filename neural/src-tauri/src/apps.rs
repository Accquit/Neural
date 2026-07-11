use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use std::process::Command;
use std::os::windows::process::CommandExt;
use std::sync::{Arc, Mutex};
use std::thread;

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct AppEntry {
    pub name: String,
    pub executable_path: String,
    pub shortcut_path: String,
    pub icon_path: String,
    pub launch_count: u32,
    pub last_launched: Option<u64>,
}

pub struct AppsState {
    pub apps: Arc<Mutex<Vec<AppEntry>>>,
}

impl AppsState {
    pub fn new() -> Self {
        Self {
            apps: Arc::new(Mutex::new(Vec::new())),
        }
    }

    pub fn load_cache(&self, cache_dir: &PathBuf) {
        let json_path = cache_dir.join("apps.json");
        if json_path.exists() {
            if let Ok(content) = fs::read_to_string(&json_path) {
                let json_str = content.trim_start_matches('\u{feff}');
                if let Ok(mut parsed) = serde_json::from_str::<Vec<AppEntry>>(json_str) {
                    // Sort by name
                    parsed.sort_by(|a, b| a.name.cmp(&b.name));
                    let mut lock = self.apps.lock().unwrap();
                    *lock = parsed;
                }
            }
        }
    }
}

pub fn start_background_scanner(apps_state: Arc<Mutex<Vec<AppEntry>>>) {
    thread::spawn(move || {
        let local_app_data = std::env::var("LOCALAPPDATA").unwrap_or_else(|_| String::from("C:\\ProgramData"));
        let cache_dir = PathBuf::from(local_app_data).join("neural").join("apps_cache");
        
        let script = format!(
            r#"
Add-Type -AssemblyName System.Drawing
$shell = New-Object -ComObject WScript.Shell

$directories = @(
    "$env:ProgramData\Microsoft\Windows\Start Menu\Programs",
    "$env:APPDATA\Microsoft\Windows\Start Menu\Programs",
    "$env:USERPROFILE\Desktop",
    "$env:PUBLIC\Desktop"
)

$windowsApps = "$env:LOCALAPPDATA\Microsoft\WindowsApps"

$cacheDir = "{}"
if (-not (Test-Path $cacheDir)) {{ New-Item -ItemType Directory -Path $cacheDir | Out-Null }}
$iconDir = "$cacheDir\icons"
if (-not (Test-Path $iconDir)) {{ New-Item -ItemType Directory -Path $iconDir | Out-Null }}

$apps = @()

# Process standard shortcuts
foreach ($dir in $directories) {{
    if (Test-Path $dir) {{
        $files = Get-ChildItem -Path $dir -Filter "*.lnk" -Recurse
        foreach ($file in $files) {{
            try {{
                $name = [System.IO.Path]::GetFileNameWithoutExtension($file.Name)
                
                # Skip uninstallers and links
                if ($name -match "(?i)uninstall|setup|website|url") {{ continue }}

                $iconName = [guid]::NewGuid().ToString() + ".png"
                $iconPath = "$iconDir\$iconName"
                
                $icon = [System.Drawing.Icon]::ExtractAssociatedIcon($file.FullName)
                if ($icon) {{
                    $bitmap = $icon.ToBitmap()
                    $bitmap.Save($iconPath, [System.Drawing.Imaging.ImageFormat]::Png)
                    $bitmap.Dispose()
                    $icon.Dispose()
                }}

                $apps += @{{
                    name = $name
                    shortcut_path = $file.FullName
                    executable_path = ""
                    icon_path = $iconPath
                    launch_count = 0
                    last_launched = $null
                }}
            }} catch {{}}
        }}
    }}
}}

# Process WindowsApps
if (Test-Path $windowsApps) {{
    $files = Get-ChildItem -Path $windowsApps -Filter "*.exe" -File
    foreach ($file in $files) {{
        try {{
            $name = [System.IO.Path]::GetFileNameWithoutExtension($file.Name)
            if ($name -match "(?i)python|wt|ubuntu|debian|kali|wsl|pylance|pip") {{ continue }}
            
            $iconName = [guid]::NewGuid().ToString() + ".png"
            $iconPath = "$iconDir\$iconName"
            
            $icon = [System.Drawing.Icon]::ExtractAssociatedIcon($file.FullName)
            if ($icon) {{
                $bitmap = $icon.ToBitmap()
                $bitmap.Save($iconPath, [System.Drawing.Imaging.ImageFormat]::Png)
                $bitmap.Dispose()
                $icon.Dispose()
            }}

            $apps += @{{
                name = $name
                shortcut_path = $file.FullName
                executable_path = $file.FullName
                icon_path = $iconPath
                launch_count = 0
                last_launched = $null
            }}
        }} catch {{}}
    }}
}}

# Group by name to remove duplicates (e.g., both user and public desktop)
$uniqueApps = @{{}}
foreach ($app in $apps) {{
    if (-not $uniqueApps.ContainsKey($app.name)) {{
        $uniqueApps[$app.name] = $app
    }}
}}

$finalApps = @($uniqueApps.Values)
ConvertTo-Json -InputObject $finalApps -Depth 5 | Set-Content -Path "$cacheDir\apps.json" -Encoding UTF8
"#,
            cache_dir.display()
        );

        // Run powershell
        let _ = Command::new("powershell")
            .args(&["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", &script])
            .creation_flags(0x08000000) // CREATE_NO_WINDOW
            .output();

        // Reload cache
        let json_path = cache_dir.join("apps.json");
        if json_path.exists() {
            if let Ok(content) = fs::read_to_string(&json_path) {
                let json_str = content.trim_start_matches('\u{feff}');
                if let Ok(mut parsed) = serde_json::from_str::<Vec<AppEntry>>(json_str) {
                    parsed.sort_by(|a, b| a.name.cmp(&b.name));
                    let mut lock = apps_state.lock().unwrap();
                    *lock = parsed;
                }
            }
        }
    });
}

#[tauri::command]
pub fn get_apps(state: tauri::State<'_, AppsState>) -> Result<Vec<AppEntry>, String> {
    let lock = state.apps.lock().unwrap();
    Ok(lock.clone())
}

#[tauri::command]
pub fn refresh_apps(state: tauri::State<'_, AppsState>) -> Result<(), String> {
    start_background_scanner(Arc::clone(&state.apps));
    Ok(())
}

#[tauri::command]
pub fn launch_app(state: tauri::State<'_, AppsState>, shortcut_path: String) -> Result<(), String> {
    // Some WindowsApps execution aliases require Explorer or PowerShell to launch properly.
    let output = Command::new("powershell")
        .args(&["-NoProfile", "-WindowStyle", "Hidden", "-Command", &format!("Start-Process -FilePath \"{}\"", shortcut_path)])
        .creation_flags(0x08000000) // CREATE_NO_WINDOW
        .spawn();

    if output.is_err() {
        // Fallback to cmd
        Command::new("cmd")
            .args(&["/C", "start", "\"\"", &shortcut_path])
            .creation_flags(0x08000000) // CREATE_NO_WINDOW
            .spawn()
            .map_err(|e| e.to_string())?;
    }

    // Increment launch count (in memory, persistence could be added later)
    let mut lock = state.apps.lock().unwrap();
    if let Some(app) = lock.iter_mut().find(|a| a.shortcut_path == shortcut_path) {
        app.launch_count += 1;
        app.last_launched = Some(std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_secs());
    }

    Ok(())
}
