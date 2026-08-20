use serde::Serialize;
use std::fs;
use std::path::Path;
use std::process::Command;

#[derive(Serialize)]
struct Project {
    name: String,
    path: String,
    updated_at: u64,
}

/// Directories that should never be scanned into — generated, heavy, or non-project.
const SKIP_DIRS: &[&str] = &[
    "node_modules", ".git", "target", "dist", "build", ".next",
    "__pycache__", ".venv", ".tox", ".cache", ".output", ".nuxt",
    ".turbo", "out", "coverage", "vendor", ".gradle", ".idea",
    ".vs", "bin", "obj", ".dart_tool", ".pub-cache",
];

/// Marker files that indicate a directory is a project root.
const PROJECT_MARKERS: &[&str] = &[
    ".git", "package.json", "Cargo.toml", "pyproject.toml",
    "requirements.txt", "go.mod", "pubspec.yaml", "composer.json",
    "build.gradle", "pom.xml", "Makefile", "CMakeLists.txt",
];

fn find_projects(dir: &Path, depth: u8, projects: &mut Vec<Project>) {
    if depth == 0 { return; }

    // Skip junk directories by checking the leaf name
    if let Some(name) = dir.file_name().and_then(|n| n.to_str()) {
        if SKIP_DIRS.contains(&name) {
            return;
        }
    }

    let is_project = PROJECT_MARKERS
        .iter()
        .any(|f| dir.join(f).exists());

    if is_project {
        let name = dir.file_name().unwrap_or_default().to_string_lossy().to_string();
        let metadata = fs::metadata(dir).ok();
        let updated_at = metadata.and_then(|m| m.modified().ok())
            .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
            .map(|d| d.as_secs())
            .unwrap_or(0);

        projects.push(Project {
            name,
            path: dir.to_string_lossy().to_string(),
            updated_at,
        });
        return; // Don't recurse into a project's subdirectories
    }

    if let Ok(entries) = fs::read_dir(dir) {
        for entry in entries.flatten() {
            if let Ok(file_type) = entry.file_type() {
                if file_type.is_dir() {
                    find_projects(&entry.path(), depth - 1, projects);
                }
            }
        }
    }
}

#[tauri::command]
fn update_window_bounds(has_left: bool, right_width: i32, window: tauri::Window) {
    if let Ok(Some(monitor)) = window.current_monitor() {
        let scale_factor = monitor.scale_factor();
        let monitor_size = monitor.size();
        let monitor_pos = monitor.position();
        
        let launcher_logical_w = 640;
        let left_logical_w = if has_left { 300 } else { 0 };
        
        let total_logical_w = left_logical_w + launcher_logical_w + right_width;
        let total_physical_w = (total_logical_w as f64 * scale_factor) as i32;
        let launcher_physical_w = (launcher_logical_w as f64 * scale_factor) as i32;
        let launcher_physical_h = (450.0 * scale_factor) as i32;
        
        let launcher_screen_x = monitor_pos.x + (monitor_size.width as i32 - launcher_physical_w) / 2;
        let launcher_screen_y = monitor_pos.y + (monitor_size.height as i32 - launcher_physical_h) / 2;
        
        let left_physical_w = (left_logical_w as f64 * scale_factor) as i32;
        let window_screen_x = launcher_screen_x - left_physical_w;
        
        let _ = window.set_size(tauri::Size::Physical(tauri::PhysicalSize::new(total_physical_w as u32, launcher_physical_h as u32)));
        let _ = window.set_position(tauri::Position::Physical(tauri::PhysicalPosition::new(window_screen_x, launcher_screen_y)));
    }
}

#[tauri::command]
fn scan_projects(base_paths: Vec<String>) -> Vec<Project> {
    let mut projects = Vec::new();
    for path_str in base_paths {
        find_projects(Path::new(&path_str), 3, &mut projects);
    }
    projects.sort_by(|a, b| b.updated_at.cmp(&a.updated_at));
    projects.dedup_by(|a, b| a.path == b.path);
    projects
}

#[tauri::command]
fn open_in_vscode(path: String) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        Command::new("cmd")
            .args(["/C", "code", &path])
            .spawn()
            .map_err(|e| format!("Failed to open VS Code: {}. Is 'code' in your PATH?", e))?;
    }
    #[cfg(not(target_os = "windows"))]
    {
        Command::new("code")
            .arg(&path)
            .spawn()
            .map_err(|e| format!("Failed to open VS Code: {}. Is 'code' in your PATH?", e))?;
    }
    Ok(())
}

#[tauri::command]
fn check_path_exists(path: String) -> bool {
    Path::new(&path).exists()
}

#[derive(Serialize)]
struct GitCommit {
    hash: String,
    message: String,
    time: String,
}

#[derive(Serialize)]
struct ProjectStatus {
    path: String,
    name: String,
    branch: String,
    last_commit: Option<GitCommit>,
    recent_commits: Vec<GitCommit>,
    modified_files: Vec<String>,
    framework: String,
    readme_content: String,
    todo_content: String,
}

#[tauri::command]
fn get_project_status(path: String) -> Result<ProjectStatus, String> {
    let branch_output = Command::new("git")
        .args(["rev-parse", "--abbrev-ref", "HEAD"])
        .current_dir(&path)
        .output();
        
    let branch = branch_output
        .ok()
        .and_then(|o| String::from_utf8(o.stdout).ok())
        .map(|s| s.trim().to_string())
        .unwrap_or_else(|| "unknown".to_string());

    let log_output = Command::new("git")
        .args(["log", "-1", "--pretty=format:%h|%s|%ar"])
        .current_dir(&path)
        .output();
        
    let last_commit = log_output
        .ok()
        .and_then(|o| String::from_utf8(o.stdout).ok())
        .and_then(|s| {
            let parts: Vec<&str> = s.trim().split('|').collect();
            if parts.len() >= 3 {
                Some(GitCommit {
                    hash: parts[0].to_string(),
                    message: parts[1].to_string(),
                    time: parts[2].to_string(),
                })
            } else {
                None
            }
        });

    let status_output = Command::new("git")
        .args(["status", "--porcelain"])
        .current_dir(&path)
        .output();
        
    let modified_files = status_output
        .ok()
        .and_then(|o| String::from_utf8(o.stdout).ok())
        .map(|s| s.lines().take(5).map(|l| l.to_string()).collect())
        .unwrap_or_default();
        
    let name = Path::new(&path).file_name().unwrap_or_default().to_string_lossy().to_string();

    let mut framework = "Vanilla".to_string();
    let p = Path::new(&path);
    if p.join("next.config.js").exists() || p.join("next.config.mjs").exists() || p.join("next.config.ts").exists() {
        framework = "Next.js".to_string();
    } else if p.join("vite.config.ts").exists() || p.join("vite.config.js").exists() {
        framework = "Vite / React".to_string();
    } else if p.join("Cargo.toml").exists() {
        if p.join("src-tauri").exists() || name == "src-tauri" {
            framework = "Tauri".to_string();
        } else {
            framework = "Rust".to_string();
        }
    } else if p.join("package.json").exists() {
        framework = "Node.js".to_string();
    } else if p.join("go.mod").exists() {
        framework = "Go".to_string();
    } else if p.join("requirements.txt").exists() {
        framework = "Python".to_string();
    }

    let recent_commits_output = Command::new("git")
        .args(["log", "-5", "--pretty=format:%h|%s|%ar"])
        .current_dir(&path)
        .output();
        
    let recent_commits = recent_commits_output
        .ok()
        .and_then(|o| String::from_utf8(o.stdout).ok())
        .map(|s| {
            s.lines().filter_map(|l| {
                let parts: Vec<&str> = l.split('|').collect();
                if parts.len() >= 3 {
                    Some(GitCommit {
                        hash: parts[0].to_string(),
                        message: parts[1].to_string(),
                        time: parts[2].to_string(),
                    })
                } else {
                    None
                }
            }).collect()
        })
        .unwrap_or_default();

    let readme_content = std::fs::read_to_string(Path::new(&path).join("README.md"))
        .or_else(|_| std::fs::read_to_string(Path::new(&path).join("readme.md")))
        .unwrap_or_default()
        .chars().take(2000).collect::<String>();
        
    let todo_content = std::fs::read_to_string(Path::new(&path).join("TODO.md"))
        .or_else(|_| std::fs::read_to_string(Path::new(&path).join("todo.md")))
        .unwrap_or_default()
        .chars().take(1000).collect::<String>();

    Ok(ProjectStatus {
        path,
        name,
        branch,
        last_commit,
        recent_commits,
        modified_files,
        framework,
        readme_content,
        todo_content,
    })
}

#[tauri::command]
fn open_in_terminal(path: String) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        Command::new("cmd")
            .args(["/C", "start", "cmd", "/K", "cd", &path])
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(not(target_os = "windows"))]
    {
        Command::new("open")
            .args(["-a", "Terminal", &path])
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn reveal_in_explorer(path: String) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        Command::new("explorer")
            .args([&path])
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(target_os = "macos")]
    {
        Command::new("open")
            .args(["-R", &path])
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(target_os = "linux")]
    {
        Command::new("xdg-open")
            .arg(&path)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn open_in_cursor(path: String) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        Command::new("cmd")
            .args(["/C", "cursor", &path])
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(not(target_os = "windows"))]
    {
        Command::new("cursor")
            .arg(&path)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

pub mod apps;
pub mod local_dev;
pub mod git;
pub mod spotify_oauth;

#[derive(Serialize)]
pub struct MediaInfo {
    title: String,
    artist: String,
    is_playing: bool,
}

#[tauri::command]
async fn get_media_info() -> Result<Option<MediaInfo>, String> {
    #[cfg(target_os = "windows")]
    {
        use windows::Media::Control::GlobalSystemMediaTransportControlsSessionManager;
        
        let manager_async = GlobalSystemMediaTransportControlsSessionManager::RequestAsync()
            .map_err(|e| e.to_string())?;
        
        let manager = manager_async.await.map_err(|e| e.to_string())?;

        let session = match manager.GetCurrentSession() {
            Ok(s) => s,
            Err(_) => return Ok(None), // No active media session
        };

        let props_async = session.TryGetMediaPropertiesAsync()
            .map_err(|e| e.to_string())?;
            
        let props = props_async.await.map_err(|e| e.to_string())?;

        let title = props.Title().unwrap_or_default().to_string();
        let artist = props.Artist().unwrap_or_default().to_string();

        let playback_info = session.GetPlaybackInfo()
            .map_err(|e| e.to_string())?;
        
        let playback_status = playback_info.PlaybackStatus()
            .map_err(|e| e.to_string())?;

        // 4 is Playing
        let is_playing = playback_status.0 == 4;

        Ok(Some(MediaInfo {
            title,
            artist,
            is_playing,
        }))
    }
    #[cfg(not(target_os = "windows"))]
    {
        Ok(None)
    }
}

#[tauri::command]
async fn control_media(action: String) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        use windows::Media::Control::GlobalSystemMediaTransportControlsSessionManager;
        
        let manager_async = GlobalSystemMediaTransportControlsSessionManager::RequestAsync()
            .map_err(|e| e.to_string())?;
            
        let manager = manager_async.await.map_err(|e| e.to_string())?;

        let session = match manager.GetCurrentSession() {
            Ok(s) => s,
            Err(_) => return Ok(()),
        };

        match action.as_str() {
            "play" => { let _ = session.TryPlayAsync().map_err(|e| e.to_string())?.await; }
            "pause" => { let _ = session.TryPauseAsync().map_err(|e| e.to_string())?.await; }
            "next" => { let _ = session.TrySkipNextAsync().map_err(|e| e.to_string())?.await; }
            "prev" => { let _ = session.TrySkipPreviousAsync().map_err(|e| e.to_string())?.await; }
            "toggle" => {
                let status = session.GetPlaybackInfo().map_err(|e| e.to_string())?.PlaybackStatus().map_err(|e| e.to_string())?;
                if status.0 == 4 {
                    let _ = session.TryPauseAsync().map_err(|e| e.to_string())?.await;
                } else {
                    let _ = session.TryPlayAsync().map_err(|e| e.to_string())?.await;
                }
            }
            _ => return Err("Unknown action".into()),
        }
        Ok(())
    }
    #[cfg(not(target_os = "windows"))]
    {
        Ok(())
    }
}

#[derive(Serialize)]
struct SystemStats {
    cpu_usage: f32,
    total_memory: u64,
    used_memory: u64,
    network_rx: u64,
    network_tx: u64,
}

use std::sync::Mutex;
use sysinfo::{System, Networks};

struct SysState {
    sys: Mutex<System>,
    networks: Mutex<Networks>,
}

#[tauri::command]
fn get_system_stats(state: tauri::State<SysState>) -> Result<SystemStats, String> {
    let mut sys = state.sys.lock().unwrap();
    sys.refresh_cpu_usage();
    sys.refresh_memory();
    
    let mut networks = state.networks.lock().unwrap();
    networks.refresh(true);
    
    let cpu_usage = sys.global_cpu_usage();
    let total_memory = sys.total_memory();
    let used_memory = sys.used_memory();
    
    let mut rx = 0;
    let mut tx = 0;
    for (_interface_name, data) in networks.iter() {
        rx += data.received();
        tx += data.transmitted();
    }
    
    Ok(SystemStats {
        cpu_usage,
        total_memory,
        used_memory,
        network_rx: rx,
        network_tx: tx,
    })
}

use arboard::Clipboard;
use std::sync::Arc;
use std::path::PathBuf;

struct ClipboardState(Arc<Mutex<Vec<String>>>);

#[tauri::command]
fn get_clipboard_history(state: tauri::State<ClipboardState>) -> Result<Vec<String>, String> {
    let history = state.0.lock().unwrap();
    Ok(history.clone())
}

#[tauri::command]
fn copy_to_clipboard(text: String) -> Result<(), String> {
    let mut cb = Clipboard::new().map_err(|e| e.to_string())?;
    cb.set_text(text).map_err(|e| e.to_string())?;
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let history_arc = Arc::new(Mutex::new(Vec::new()));
    let history_clone = history_arc.clone();
    
    std::thread::spawn(move || {
        if let Ok(mut cb) = Clipboard::new() {
            let mut last_text = String::new();
            loop {
                if let Ok(text) = cb.get_text() {
                    let text = text.trim().to_string();
                    if !text.is_empty() && text != last_text {
                        let mut hist = history_clone.lock().unwrap();
                        hist.retain(|x| x != &text); // remove duplicates
                        hist.insert(0, text.clone()); // push front
                        if hist.len() > 100 {
                            hist.truncate(100);
                        }
                        last_text = text;
                    }
                }
                std::thread::sleep(std::time::Duration::from_millis(500));
            }
        }
    });

    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_store::Builder::new().build())
        .manage(SysState {
            sys: Mutex::new(System::new_all()),
            networks: Mutex::new(Networks::new_with_refreshed_list()),
        })
        .manage(ClipboardState(history_arc))
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_store::Builder::new().build())
        .setup(|app| {
            use tauri::Manager;
            use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

            let handle = app.handle().clone();

            // Register the global shortcut plugin with a handler.
            // This MUST be done in Rust — JS-registered shortcuts stop firing
            // when the window is hidden.
            app.handle().plugin(
                tauri_plugin_global_shortcut::Builder::new()
                    .with_handler(move |_app, _shortcut, event| {
                        if event.state() == ShortcutState::Pressed {
                            if let Some(window) = handle.get_webview_window("main") {
                                let visible = window.is_visible().unwrap_or(false);
                                let focused = window.is_focused().unwrap_or(false);
                                if visible && focused {
                                    let _ = window.hide();
                                } else {
                                    let _ = window.show();
                                    let _ = window.set_focus();
                                    
                                    // Deterministic centering based on canonical launcher bounds (640x450)
                                    // This prevents the launcher from drifting when a Quick Panel is open.
                                    if let Ok(Some(monitor)) = window.current_monitor() {
                                        let scale_factor = monitor.scale_factor();
                                        let monitor_size = monitor.size();
                                        let monitor_pos = monitor.position();
                                        
                                        let launcher_w = (640.0 * scale_factor) as i32;
                                        let launcher_h = (450.0 * scale_factor) as i32;
                                        
                                        let center_x = monitor_pos.x + (monitor_size.width as i32 - launcher_w) / 2;
                                        let center_y = monitor_pos.y + (monitor_size.height as i32 - launcher_h) / 2;
                                        
                                        let _ = window.set_position(tauri::Position::Physical(tauri::PhysicalPosition::new(center_x, center_y)));
                                    } else {
                                        // Fallback if monitor detection fails
                                        let _ = window.center();
                                    }
                                }
                            }
                        }
                    })
                    .build(),
            )?;

            // Register Ctrl+Space as the toggle shortcut
            #[cfg(target_os = "macos")]
            app.global_shortcut().register("Command+Space")?;
            #[cfg(not(target_os = "macos"))]
            app.global_shortcut().register("Ctrl+Space")?;

            Ok(())
        })
        .on_window_event(|window, event| match event {
            tauri::WindowEvent::CloseRequested { api, .. } => {
                // Never close — just hide. The process stays alive.
                window.hide().unwrap();
                api.prevent_close();
            }
            tauri::WindowEvent::Focused(false) => {
                // Hide when focus is lost (click outside, Alt+Tab, etc.)
                let _ = window.hide();
            }
            _ => {}
        });

    let apps_state = apps::AppsState::new();
    let local_app_data = std::env::var("LOCALAPPDATA").unwrap_or_else(|_| String::from("C:\\ProgramData"));
    let cache_dir = PathBuf::from(local_app_data).join("neural").join("apps_cache");
    apps_state.load_cache(&cache_dir);
    apps::start_background_scanner(Arc::clone(&apps_state.apps));

    builder
        .manage(apps_state)
        .invoke_handler(tauri::generate_handler![
            update_window_bounds, scan_projects, open_in_vscode, get_project_status, open_in_terminal, reveal_in_explorer, open_in_cursor,
            check_path_exists, get_system_stats, get_clipboard_history, copy_to_clipboard, get_media_info, control_media,
            apps::get_apps, apps::refresh_apps, apps::launch_app,
            local_dev::get_local_services, local_dev::kill_process,
            git::get_git_status, git::get_file_diff, git::stage_file, git::unstage_file, git::stage_all, git::commit, git::get_staged_diff_string,
            spotify_oauth::start_spotify_oauth
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
