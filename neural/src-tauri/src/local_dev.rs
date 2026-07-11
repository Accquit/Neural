use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::io::{Read, Write};
use std::net::{SocketAddr, TcpStream};
use std::os::windows::process::CommandExt;
use std::process::Command;
use std::time::Duration;
use sysinfo::{Pid, System, ProcessesToUpdate};

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct LocalService {
    pub port: u16,
    pub url: String,
    pub pid: Option<u32>,
    pub executable: Option<String>,
    pub name: String, // e.g., "Next.js", "Express", "MongoDB"
    pub cpu_usage: f32,
    pub memory_usage_mb: f32,
    pub uptime_secs: u64,
    pub cwd: Option<String>,
}

pub fn get_port_to_pid_map() -> HashMap<u16, u32> {
    let mut map = HashMap::new();
    // Run netstat -ano
    let output = Command::new("cmd")
        .args(&["/C", "netstat -ano | findstr LISTENING"])
        .creation_flags(0x08000000) // CREATE_NO_WINDOW
        .output();

    if let Ok(output) = output {
        let stdout = String::from_utf8_lossy(&output.stdout);
        for line in stdout.lines() {
            let parts: Vec<&str> = line.split_whitespace().collect();
            // TCP    0.0.0.0:3000      0.0.0.0:0              LISTENING       1234
            if parts.len() >= 5 && parts[0] == "TCP" {
                let local_address = parts[1];
                let pid_str = parts[4];
                
                if let Some(colon_idx) = local_address.rfind(':') {
                    if let Ok(port) = local_address[colon_idx + 1..].parse::<u16>() {
                        if let Ok(pid) = pid_str.parse::<u32>() {
                            map.insert(port, pid);
                        }
                    }
                }
            }
        }
    }
    map
}

fn identify_service(port: u16, exec_name: Option<&str>) -> String {
    let mut name = "Unknown Service".to_string();

    // Check executable based matches first
    if let Some(exec) = exec_name {
        let exec_lower = exec.to_lowercase();
        if exec_lower.contains("mongod") {
            return "MongoDB".to_string();
        } else if exec_lower.contains("postgres") {
            return "PostgreSQL".to_string();
        } else if exec_lower.contains("redis") {
            return "Redis".to_string();
        } else if exec_lower.contains("ollama") {
            return "Ollama".to_string();
        }
    }

    // Try HTTP for web servers
    if let Ok(mut stream) = TcpStream::connect_timeout(
        &SocketAddr::from(([127, 0, 0, 1], port)),
        Duration::from_millis(150),
    ) {
        let _ = stream.set_read_timeout(Some(Duration::from_millis(150)));
        let _ = stream.set_write_timeout(Some(Duration::from_millis(150)));

        let request = format!("GET / HTTP/1.1\r\nHost: localhost:{}\r\nConnection: close\r\n\r\n", port);
        if stream.write_all(request.as_bytes()).is_ok() {
            let mut response = String::new();
            let mut buf = [0; 4096]; // Read up to 4KB
            if let Ok(bytes_read) = stream.read(&mut buf) {
                response = String::from_utf8_lossy(&buf[..bytes_read]).to_string();
            }

            let response_lower = response.to_lowercase();

            if response_lower.contains("x-powered-by: express") {
                name = "Express".to_string();
            } else if response.contains("_next/static") || response_lower.contains("x-powered-by: next.js") {
                name = "Next.js".to_string();
            } else if response.contains("@vite/client") || response_lower.contains("vite") {
                name = "React (Vite)".to_string();
            } else if response_lower.contains("server: uvicorn") || response_lower.contains("fastapi") {
                name = "FastAPI".to_string();
            } else if response_lower.contains("server: werkzeug") || response_lower.contains("flask") {
                name = "Flask".to_string();
            } else if response_lower.contains("django") {
                name = "Django".to_string();
            } else if response.contains("Ollama") {
                name = "Ollama".to_string();
            } else if !response.is_empty() {
                // If it responded with HTTP but didn't match known signatures
                if let Some(exec) = exec_name {
                    let exec_lower = exec.to_lowercase();
                    if exec_lower.contains("node") {
                        name = "Node.js Server".to_string();
                    } else if exec_lower.contains("python") {
                        name = "Python Server".to_string();
                    } else if exec_lower.contains("deno") {
                        name = "Deno Server".to_string();
                    } else if exec_lower.contains("bun") {
                        name = "Bun Server".to_string();
                    } else {
                        name = "HTTP Server".to_string();
                    }
                } else {
                    name = "HTTP Server".to_string();
                }
            }
        }
    }

    name
}

#[tauri::command]
pub async fn get_local_services() -> Result<Vec<LocalService>, String> {
    let target_ports: Vec<u16> = vec![
        3000, 3001, 4173, 5000, 5173, 8000, 8080, 8081, 8501, 8787, 9000, 9090, 11434, 27017, 5432, 6379,
    ];

    let port_to_pid = get_port_to_pid_map();
    let mut system = System::new();
    // Only refresh processes we care about to save time, or just refresh all if it's fast.
    system.refresh_processes(ProcessesToUpdate::All, true);

    let mut services = Vec::new();

    for port in target_ports {
        // Quickly check if port is open
        if TcpStream::connect_timeout(
            &SocketAddr::from(([127, 0, 0, 1], port)),
            Duration::from_millis(50),
        ).is_ok() {
            let pid = port_to_pid.get(&port).copied();
            let mut exec_name = None;
            let mut cpu_usage = 0.0;
            let mut memory_usage_mb = 0.0;
            let mut uptime_secs = 0;
            let mut cwd = None;

            if let Some(pid_val) = pid {
                if let Some(process) = system.process(Pid::from(pid_val as usize)) {
                    exec_name = Some(process.name().to_string_lossy().into_owned());
                    cpu_usage = process.cpu_usage();
                    memory_usage_mb = process.memory() as f32 / 1024.0 / 1024.0; // bytes to MB
                    uptime_secs = process.run_time();
                    if let Some(path) = process.cwd() {
                        cwd = Some(path.to_string_lossy().to_string());
                    }
                }
            }

            let service_name = identify_service(port, exec_name.as_deref());
            let url = if service_name == "MongoDB" {
                format!("mongodb://localhost:{}", port)
            } else if service_name == "PostgreSQL" {
                format!("postgresql://localhost:{}", port)
            } else if service_name == "Redis" {
                format!("redis://localhost:{}", port)
            } else {
                format!("http://localhost:{}", port)
            };

            services.push(LocalService {
                port,
                url,
                pid,
                executable: exec_name,
                name: service_name,
                cpu_usage,
                memory_usage_mb,
                uptime_secs,
                cwd,
            });
        }
    }

    Ok(services)
}

#[tauri::command]
pub fn kill_process(pid: u32) -> Result<(), String> {
    let output = Command::new("cmd")
        .args(&["/C", "taskkill", "/F", "/PID", &pid.to_string()])
        .creation_flags(0x08000000)
        .output();
        
    match output {
        Ok(out) if out.status.success() => Ok(()),
        Ok(out) => Err(String::from_utf8_lossy(&out.stderr).to_string()),
        Err(e) => Err(e.to_string()),
    }
}
