use std::net::TcpListener;
use std::io::{Read, Write};
use std::time::Instant;
use tauri::{AppHandle, Emitter};
use serde::Serialize;

#[derive(Serialize, Clone)]
pub struct AuthResult {
    pub code: String,
    pub redirect_uri: String,
}

#[tauri::command]
pub async fn start_spotify_oauth(app: AppHandle, state: String) -> Result<String, String> {
    let listener = TcpListener::bind("127.0.0.1:0").map_err(|e| e.to_string())?;
    let port = listener.local_addr().map_err(|e| e.to_string())?.port();
    let redirect_uri = format!("http://127.0.0.1:{}/callback", port);
    
    let redirect_uri_clone = redirect_uri.clone();
    
    std::thread::spawn(move || {
        if let Ok(_) = listener.set_nonblocking(true) {
            let start = Instant::now();
            loop {
                // Timeout after 3 minutes (180s)
                if start.elapsed().as_secs() > 180 {
                    let _ = app.emit("spotify-oauth-timeout", ());
                    break;
                }
                
                match listener.accept() {
                    Ok((mut stream, _)) => {
                        let mut buffer = [0; 4096];
                        if let Ok(bytes_read) = stream.read(&mut buffer) {
                            let request = String::from_utf8_lossy(&buffer[..bytes_read]);
                            
                            // Simple GET /callback?code=...&state=... parser
                            if request.starts_with("GET /callback") {
                                let first_line = request.lines().next().unwrap_or("");
                                let parts: Vec<&str> = first_line.split_whitespace().collect();
                                if parts.len() >= 2 {
                                    let path = parts[1];
                                    if let Some(query_idx) = path.find('?') {
                                        let query = &path[query_idx + 1..];
                                        
                                        let mut code = None;
                                        let mut received_state = None;
                                        let mut error = None;
                                        
                                        for pair in query.split('&') {
                                            let mut kv = pair.splitn(2, '=');
                                            let key = kv.next().unwrap_or("");
                                            let value = kv.next().unwrap_or("");
                                            
                                            if key == "code" { code = Some(value.to_string()); }
                                            if key == "state" { received_state = Some(value.to_string()); }
                                            if key == "error" { error = Some(value.to_string()); }
                                        }
                                        
                                        if let Some(err) = error {
                                            let response = format!("HTTP/1.1 400 Bad Request\r\nContent-Type: text/html\r\n\r\n<script>window.close()</script>Authentication failed: {}. You can close this window.", err);
                                            let _ = stream.write_all(response.as_bytes());
                                            let _ = app.emit("spotify-oauth-error", err);
                                        } else if let (Some(c), Some(s)) = (code, received_state) {
                                            if s == state {
                                                let response = "HTTP/1.1 200 OK\r\nContent-Type: text/html\r\n\r\n<script>window.close()</script>Authentication successful. You can close this window and return to Neural.";
                                                let _ = stream.write_all(response.as_bytes());
                                                
                                                let _ = app.emit("spotify-oauth-callback", AuthResult {
                                                    code: c,
                                                    redirect_uri: redirect_uri_clone,
                                                });
                                            } else {
                                                let response = "HTTP/1.1 400 Bad Request\r\nContent-Type: text/html\r\n\r\n<script>window.close()</script>State mismatch error. You can close this window.";
                                                let _ = stream.write_all(response.as_bytes());
                                                let _ = app.emit("spotify-oauth-error", "state_mismatch");
                                            }
                                        } else {
                                            let response = "HTTP/1.1 400 Bad Request\r\nContent-Type: text/html\r\n\r\n<script>window.close()</script>Missing code or state. You can close this window.";
                                            let _ = stream.write_all(response.as_bytes());
                                            let _ = app.emit("spotify-oauth-error", "missing_code_or_state");
                                        }
                                    }
                                }
                                break;
                            }
                        }
                    },
                    Err(ref e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                        std::thread::sleep(std::time::Duration::from_millis(50));
                    },
                    Err(_) => break, // Other errors, stop listener
                }
            }
        }
    });

    Ok(redirect_uri)
}
