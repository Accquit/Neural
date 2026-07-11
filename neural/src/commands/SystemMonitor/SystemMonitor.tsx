import { useState, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { Cpu, HardDrive, Wifi, ActivitySquare } from 'lucide-react';
import { motion, Variants } from 'framer-motion';
import { Footer } from '../../components/Footer';
import { useNavigation } from '../../core/NavigationContext';

interface SystemStats {
  cpu_usage: number;
  total_memory: number;
  used_memory: number;
  network_rx: number;
  network_tx: number;
}

const container: Variants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.05 }
  }
};

const item: Variants = {
  hidden: { opacity: 0, y: 10, scale: 0.98 },
  show: { opacity: 1, y: 0, scale: 1, transition: { type: "spring", stiffness: 400, damping: 30 } }
};

export function SystemMonitor() {
  const [stats, setStats] = useState<SystemStats | null>(null);
  const { pop } = useNavigation();

  useEffect(() => {
    let active = true;
    const fetchStats = async () => {
      try {
        const data = await invoke<SystemStats>('get_system_stats');
        if (active) setStats(data);
      } catch (e) {
        console.error(e);
      }
    };
    
    fetchStats();
    const interval = setInterval(fetchStats, 1000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') pop();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pop]);

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const memPercent = stats ? (stats.used_memory / stats.total_memory) * 100 : 0;

  return (
    <div className="flex flex-col h-full w-full bg-windowBg/40">
      <div className="px-5 py-4 border-b border-border/60 shrink-0 mt-1 flex flex-col justify-center">
        <h2 className="text-[17px] font-semibold text-textMain tracking-tight flex items-center gap-2">
          <ActivitySquare size={18} className="text-emerald-400" />
          System Monitor
        </h2>
        <div className="text-[12px] text-textMuted mt-1">
          Real-time hardware utilization
        </div>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar p-4">
        {stats ? (
          <motion.div variants={container} initial="hidden" animate="show" className="grid grid-cols-2 gap-3">
            <motion.div variants={item} className="bg-white/[0.03] border border-white/5 rounded-xl p-4 flex flex-col justify-between shadow-sm relative overflow-hidden">
              <div className="flex items-center justify-between mb-4">
                <div className="text-[11px] text-textMuted uppercase font-semibold tracking-wider flex items-center gap-1.5">
                  <Cpu size={14} className="text-blue-400" /> CPU Usage
                </div>
                <div className="text-[14px] font-mono text-textMain font-medium">{stats.cpu_usage.toFixed(1)}%</div>
              </div>
              <div className="h-2 w-full bg-black/20 rounded-full overflow-hidden">
                 <motion.div 
                   className="h-full bg-blue-500" 
                   initial={{ width: 0 }} 
                   animate={{ width: `${stats.cpu_usage}%` }} 
                   transition={{ type: "spring", bounce: 0, duration: 0.8 }}
                 />
              </div>
            </motion.div>

            <motion.div variants={item} className="bg-white/[0.03] border border-white/5 rounded-xl p-4 flex flex-col justify-between shadow-sm relative overflow-hidden">
              <div className="flex items-center justify-between mb-4">
                <div className="text-[11px] text-textMuted uppercase font-semibold tracking-wider flex items-center gap-1.5">
                  <HardDrive size={14} className="text-purple-400" /> Memory
                </div>
                <div className="text-[14px] font-mono text-textMain font-medium">{formatBytes(stats.used_memory)}</div>
              </div>
              <div className="h-2 w-full bg-black/20 rounded-full overflow-hidden">
                 <motion.div 
                   className="h-full bg-purple-500" 
                   initial={{ width: 0 }} 
                   animate={{ width: `${memPercent}%` }} 
                   transition={{ type: "spring", bounce: 0, duration: 0.8 }}
                 />
              </div>
              <div className="text-[10px] text-textMuted mt-2 text-right">
                of {formatBytes(stats.total_memory)}
              </div>
            </motion.div>

            <motion.div variants={item} className="bg-white/[0.03] border border-white/5 rounded-xl p-4 flex flex-col justify-between col-span-2 shadow-sm">
              <div className="text-[11px] text-textMuted uppercase font-semibold tracking-wider flex items-center gap-1.5 mb-4">
                <Wifi size={14} className="text-emerald-400" /> Network Activity
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col bg-black/10 rounded-lg p-3">
                  <span className="text-[10px] text-textMuted uppercase mb-1">Download (Total)</span>
                  <span className="text-[16px] font-mono text-emerald-400">{formatBytes(stats.network_rx)}</span>
                </div>
                <div className="flex flex-col bg-black/10 rounded-lg p-3">
                  <span className="text-[10px] text-textMuted uppercase mb-1">Upload (Total)</span>
                  <span className="text-[16px] font-mono text-emerald-400/70">{formatBytes(stats.network_tx)}</span>
                </div>
              </div>
            </motion.div>
            
          </motion.div>
        ) : (
          <div className="flex h-full items-center justify-center text-textMuted text-sm animate-pulse">
            Gathering telemetry...
          </div>
        )}
      </div>

      <Footer />
    </div>
  );
}
