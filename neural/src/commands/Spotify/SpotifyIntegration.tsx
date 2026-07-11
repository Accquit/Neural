import { useState, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { Play, Pause, SkipBack, SkipForward, Music2, ListMusic } from 'lucide-react';
import { motion, Variants } from 'framer-motion';
import { CommandItem } from '../../components/CommandItem';
import { Footer } from '../../components/Footer';
import { useNavigation } from '../../core/NavigationContext';

const MOCK_PLAYLISTS = [
  { id: '1', name: 'Deep Focus', tracks: 145 },
  { id: '2', name: 'Coding Flow', tracks: 82 },
  { id: '3', name: 'Lo-Fi Beats', tracks: 210 },
  { id: '4', name: 'Synthwave', tracks: 54 },
];

const container: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.05 } }
};

const item: Variants = {
  hidden: { opacity: 0, y: 10, scale: 0.98 },
  show: { opacity: 1, y: 0, scale: 1, transition: { type: "spring", stiffness: 400, damping: 30 } }
};

interface MediaInfo {
  title: string;
  artist: string;
  is_playing: boolean;
}

export function SpotifyIntegration() {
  const [mediaInfo, setMediaInfo] = useState<MediaInfo | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const { pop } = useNavigation();

  useEffect(() => {
    let active = true;
    const fetchMedia = async () => {
      try {
        const info = await invoke<MediaInfo | null>('get_media_info');
        if (active) setMediaInfo(info);
      } catch (err) {
        console.error("Failed to get media info:", err);
      }
    };
    
    fetchMedia();
    const interval = setInterval(fetchMedia, 1000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  const controlMedia = async (action: 'play' | 'pause' | 'toggle' | 'next' | 'prev') => {
    try {
      await invoke('control_media', { action });
      // Optimistic update
      if (action === 'toggle' || action === 'play' || action === 'pause') {
        setMediaInfo(prev => prev ? { ...prev, is_playing: action === 'toggle' ? !prev.is_playing : action === 'play' } : null);
      }
    } catch (err) {
      console.error("Failed to control media:", err);
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        pop();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex(prev => (prev < MOCK_PLAYLISTS.length - 1 ? prev + 1 : prev));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex(prev => (prev > 0 ? prev - 1 : prev));
      } else if (e.code === 'Space') {
        e.preventDefault();
        controlMedia('toggle');
      }
    };
    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [activeIndex, pop]);

  const isPlaying = mediaInfo?.is_playing ?? false;
  const title = mediaInfo?.title?.trim() || 'No Media Playing';
  const artist = mediaInfo?.artist?.trim() || 'Play something on your PC';

  return (
    <div className="flex flex-col h-full w-full bg-windowBg/40">
      <div className="px-5 py-4 border-b border-border/60 shrink-0 mt-1 flex flex-col justify-center">
        <h2 className="text-[17px] font-semibold text-[#1DB954] tracking-tight flex items-center gap-2">
          <Music2 size={18} fill="currentColor" />
          Music
        </h2>
        <div className="text-[12px] text-textMuted mt-1">
          Currently playing • Space to play/pause
        </div>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar p-4 flex flex-col gap-6">
         <motion.div 
           initial={{ opacity: 0, scale: 0.95 }}
           animate={{ opacity: 1, scale: 1 }}
           className="shrink-0 bg-gradient-to-br from-[#1DB954]/20 to-black/40 border border-[#1DB954]/20 rounded-2xl p-5 flex items-center gap-5 relative overflow-hidden"
         >
            <div className="shrink-0 w-20 h-20 bg-black/40 rounded-lg shadow-lg flex items-center justify-center overflow-hidden relative">
               <Music2 size={32} className="text-white/40 absolute" />
               <div className="w-full h-full bg-gradient-to-tr from-black/60 to-transparent z-10" />
               {isPlaying && (
                 <div className="absolute bottom-2 flex gap-0.5 items-end h-3 z-20">
                   <motion.div animate={{ height: [4, 10, 4] }} transition={{ repeat: Infinity, duration: 0.8 }} className="w-1 bg-[#1DB954]" />
                   <motion.div animate={{ height: [8, 4, 8] }} transition={{ repeat: Infinity, duration: 0.8, delay: 0.2 }} className="w-1 bg-[#1DB954]" />
                   <motion.div animate={{ height: [6, 12, 6] }} transition={{ repeat: Infinity, duration: 0.8, delay: 0.4 }} className="w-1 bg-[#1DB954]" />
                 </div>
               )}
            </div>
            <div className="flex-1 min-w-0">
               <div className="text-[18px] font-bold text-white tracking-tight truncate">{title}</div>
               <div className="text-[13px] text-[#1DB954] font-medium truncate">{artist}</div>
               
               <div className="flex items-center gap-4 mt-4">
                  <button onClick={() => controlMedia('prev')} className="text-white/60 hover:text-white transition-colors"><SkipBack size={20} fill="currentColor" /></button>
                  <button 
                    onClick={() => controlMedia('toggle')}
                    className="w-10 h-10 rounded-full bg-white text-black flex items-center justify-center hover:scale-105 transition-transform"
                  >
                    {isPlaying ? <Pause size={20} fill="currentColor" /> : <Play size={20} className="ml-0.5" fill="currentColor" />}
                  </button>
                  <button onClick={() => controlMedia('next')} className="text-white/60 hover:text-white transition-colors"><SkipForward size={20} fill="currentColor" /></button>
               </div>
            </div>
         </motion.div>

         <div>
           <div className="text-[11px] text-textMuted uppercase font-semibold tracking-wider flex items-center gap-1.5 mb-2 px-1">
             <ListMusic size={14} /> Playlists (Mock)
           </div>
           <motion.div variants={container} initial="hidden" animate="show" className="flex flex-col gap-1">
             {MOCK_PLAYLISTS.map((pl, idx) => (
               <motion.div variants={item} key={pl.id}>
                 <CommandItem
                   id={`pl-${pl.id}`}
                   title={pl.name}
                   subtitle={`${pl.tracks} tracks`}
                   icon={Music2}
                   active={idx === activeIndex}
                   onMouseEnter={() => setActiveIndex(idx)}
                   onClick={() => {}}
                 />
               </motion.div>
             ))}
           </motion.div>
         </div>
      </div>

      <Footer />
    </div>
  );
}
