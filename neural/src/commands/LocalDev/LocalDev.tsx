import React, { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { Server, Globe, Folder, Terminal, Monitor, Cpu, Activity, Clock, Trash2, Code2, Database } from 'lucide-react';

interface LocalService {
  port: number;
  url: string;
  pid: number | null;
  executable: string | null;
  name: string;
  cpu_usage: number;
  memory_usage_mb: number;
  uptime_secs: number;
  cwd: string | null;
}

function formatUptime(secs: number) {
  if (secs === 0) return 'Just started';
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

function getServiceIcon(name: string) {
  const n = name.toLowerCase();
  if (n.includes('mongo') || n.includes('postgres') || n.includes('redis')) return <Database size={18} />;
  if (n.includes('react') || n.includes('next') || n.includes('node') || n.includes('python')) return <Code2 size={18} />;
  return <Server size={18} />;
}

export function LocalDev() {
  const [services, setServices] = useState<LocalService[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchServices = async () => {
    try {
      const data = await invoke<LocalService[]>('get_local_services');
      setServices(data.sort((a, b) => a.port - b.port));
      setError(null);
    } catch (e: any) {
      setError(e.toString());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchServices();
    const interval = setInterval(fetchServices, 3000);
    return () => clearInterval(interval);
  }, []);

  const handleKill = async (pid: number) => {
    try {
      await invoke('kill_process', { pid });
      setTimeout(fetchServices, 500);
    } catch (e: any) {
      alert(`Failed to kill process: ${e}`);
    }
  };

  const handleOpenBrowser = (url: string) => {
    // In Tauri, use opener to open URL
    invoke('plugin:opener|open_url', { url }).catch(console.error);
  };

  return (
    <div className="w-full h-full flex flex-col p-4 custom-scrollbar overflow-y-auto">
      <div className="flex items-center gap-2 mb-6">
        <Monitor className="text-blue-400" size={24} />
        <div>
          <h2 className="text-lg font-semibold text-white leading-tight">Local Services</h2>
          <p className="text-xs text-textMuted">Discovered running on localhost</p>
        </div>
      </div>

      {loading && services.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-48 text-textMuted">
          <Activity className="animate-spin mb-2" size={24} />
          <p>Scanning ports...</p>
        </div>
      ) : error ? (
        <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-4 rounded-lg">
          {error}
        </div>
      ) : services.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-48 text-textMuted bg-white/5 rounded-xl border border-white/10">
          <Server size={32} className="mb-2 opacity-50" />
          <p>No local services found.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {services.map((svc) => (
            <div key={svc.port} className="bg-white/5 border border-white/10 rounded-xl p-4 hover:bg-white/10 transition-colors group flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 bg-blue-500/20 text-blue-400 rounded-lg">
                      {getServiceIcon(svc.name)}
                    </div>
                    <div>
                      <h3 className="text-sm font-medium text-white">{svc.name}</h3>
                      <p className="text-xs font-mono text-textMuted">:{svc.port}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button 
                      onClick={() => handleOpenBrowser(svc.url)}
                      className="p-1.5 hover:bg-white/10 rounded text-textMuted hover:text-white transition-colors"
                      title="Open in Browser"
                    >
                      <Globe size={14} />
                    </button>
                    <button 
                      onClick={() => {
                        navigator.clipboard.writeText(svc.url);
                        // could show a toast here
                      }}
                      className="p-1.5 hover:bg-white/10 rounded text-textMuted hover:text-white transition-colors"
                      title="Copy URL"
                    >
                      <Code2 size={14} />
                    </button>
                    {svc.cwd && (
                      <>
                        <button 
                          onClick={() => invoke('reveal_in_explorer', { path: svc.cwd })}
                          className="p-1.5 hover:bg-white/10 rounded text-textMuted hover:text-white transition-colors"
                          title="Open Folder"
                        >
                          <Folder size={14} />
                        </button>
                        <button 
                          onClick={() => invoke('open_in_terminal', { path: svc.cwd })}
                          className="p-1.5 hover:bg-white/10 rounded text-textMuted hover:text-white transition-colors"
                          title="Open Terminal"
                        >
                          <Terminal size={14} />
                        </button>
                      </>
                    )}
                    {svc.pid && (
                      <button 
                        onClick={() => handleKill(svc.pid!)}
                        className="p-1.5 hover:bg-red-500/20 rounded text-textMuted hover:text-red-400 transition-colors"
                        title="Kill Process"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
                
                <div className="grid grid-cols-2 gap-y-2 mt-4 text-xs">
                  <div className="flex items-center gap-1.5 text-textMuted">
                    <Cpu size={12} />
                    <span>{svc.cpu_usage.toFixed(1)}% CPU</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-textMuted">
                    <Activity size={12} />
                    <span>{svc.memory_usage_mb.toFixed(0)} MB</span>
                  </div>
                  {svc.pid && (
                    <div className="flex items-center gap-1.5 text-textMuted">
                      <Terminal size={12} />
                      <span>PID {svc.pid}</span>
                    </div>
                  )}
                  {svc.uptime_secs > 0 && (
                    <div className="flex items-center gap-1.5 text-textMuted">
                      <Clock size={12} />
                      <span>{formatUptime(svc.uptime_secs)}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
