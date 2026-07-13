import { useState, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';
import {
  Play, Pause, SkipBack, SkipForward, Music2,
  Heart, Shuffle, Repeat, MonitorSpeaker
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { SpotifyService } from '../services/spotify';

interface SmtcMediaInfo {
  title: string;
  artist: string;
  is_playing: boolean;
  album?: string;
  duration_ms?: number;
  position_ms?: number;
  thumbnail_url?: string;
}

interface UnifiedMediaState {
  provider: 'spotify' | 'smtc';
  title: string;
  artist: string;
  album: string | null;
  is_playing: boolean;
  duration_ms: number;
  position_ms: number;
  thumbnail_url: string | null;
  
  device_name: string | null;
  shuffle_state: boolean;
  repeat_state: 'off' | 'track' | 'context';
  is_liked: boolean;
  track_id: string | null;
  
  queue: {
    id: string;
    title: string;
    artist: string;
  }[];
}

// --- Hook for unified data ---
function useUnifiedMedia() {
  const [state, setState] = useState<UnifiedMediaState | null>(null);

  useEffect(() => {
    let active = true;

    const fetchMedia = async () => {
      let newState: UnifiedMediaState | null = null;
      let usedSpotify = false;

      if (SpotifyService.isAuthenticated()) {
        try {
          const playback = await SpotifyService.getCurrentPlayback();
          if (playback && playback.item) {
            usedSpotify = true;
            
            const trackId = playback.item.id;
            let isLiked = false;
            let queueData: any[] = [];
            
            try {
              const [likedRes, queueRes] = await Promise.all([
                trackId ? SpotifyService.checkSavedTracks([trackId]) : Promise.resolve([false]),
                SpotifyService.getQueue().catch(() => null)
              ]);
              isLiked = likedRes?.[0] ?? false;
              if (queueRes?.queue) {
                queueData = queueRes.queue.slice(0, 3).map((qItem: any) => ({
                  id: qItem.id,
                  title: qItem.name,
                  artist: qItem.artists?.[0]?.name || 'Unknown'
                }));
              }
            } catch (e) {
              console.warn("Failed secondary Spotify data", e);
            }

            newState = {
              provider: 'spotify',
              title: playback.item.name,
              artist: playback.item.artists?.[0]?.name || 'Unknown Artist',
              album: playback.item.album?.name || null,
              is_playing: playback.is_playing,
              duration_ms: playback.item.duration_ms || 0,
              position_ms: playback.progress_ms || 0,
              thumbnail_url: playback.item.album?.images?.[0]?.url || null,
              device_name: playback.device?.name || 'Spotify Connect',
              shuffle_state: playback.shuffle_state || false,
              repeat_state: playback.repeat_state || 'off',
              is_liked: isLiked,
              track_id: trackId,
              queue: queueData
            };
          }
        } catch (err) {}
      }

      if (!usedSpotify) {
        try {
          const smtcInfo = await invoke<SmtcMediaInfo | null>('get_media_info');
          if (smtcInfo) {
            newState = {
              provider: 'smtc',
              title: smtcInfo.title || 'Unknown',
              artist: smtcInfo.artist || 'Unknown',
              album: smtcInfo.album || null,
              is_playing: smtcInfo.is_playing,
              duration_ms: smtcInfo.duration_ms || 0,
              position_ms: smtcInfo.position_ms || 0,
              thumbnail_url: smtcInfo.thumbnail_url || null,
              device_name: null,
              shuffle_state: false,
              repeat_state: 'off',
              is_liked: false,
              track_id: null,
              queue: []
            };
          }
        } catch (err) {}
      }

      if (active && newState) {
        setState(newState);
      }
    };

    fetchMedia();
    const interval = setInterval(fetchMedia, 3000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  return { state, setState };
}

// --- Format Time ---
function formatTime(ms: number) {
  if (!ms || isNaN(ms)) return '0:00';
  const totalSeconds = Math.floor(ms / 1000);
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function SpotifyPanel() {
  const { state, setState } = useUnifiedMedia();
  const [localPos, setLocalPos] = useState(0);

  // Sync local position smoothly
  useEffect(() => {
    if (state) setLocalPos(state.position_ms);
  }, [state?.position_ms, state?.track_id]);

  // Interpolate progress smoothly
  useEffect(() => {
    if (!state || !state.is_playing || state.duration_ms === 0) return;
    const interval = setInterval(() => {
      setLocalPos(prev => Math.min(prev + 100, state.duration_ms));
    }, 100);
    return () => clearInterval(interval);
  }, [state?.is_playing, state?.duration_ms, state?.track_id]);

  const control = async (action: 'toggle' | 'next' | 'prev' | 'shuffle' | 'repeat' | 'like') => {
    if (!state) return;
    
    // Capture original state for rollback
    const originalState = { ...state };
    
    // Optimistic UI updates
    setState(prev => {
      if (!prev) return prev;
      const clone = { ...prev };
      if (action === 'toggle') clone.is_playing = !clone.is_playing;
      if (action === 'like' && clone.provider === 'spotify') clone.is_liked = !clone.is_liked;
      if (action === 'shuffle' && clone.provider === 'spotify') clone.shuffle_state = !clone.shuffle_state;
      if (action === 'repeat' && clone.provider === 'spotify') {
        clone.repeat_state = clone.repeat_state === 'off' ? 'context' : clone.repeat_state === 'context' ? 'track' : 'off';
      }
      return clone;
    });

    try {
      if (state.provider === 'spotify') {
        if (action === 'toggle') state.is_playing ? await SpotifyService.pause() : await SpotifyService.play();
        else if (action === 'next') await SpotifyService.next();
        else if (action === 'prev') await SpotifyService.prev();
        else if (action === 'shuffle') await SpotifyService.setShuffle(!state.shuffle_state);
        else if (action === 'repeat') {
          const nextState = state.repeat_state === 'off' ? 'context' : state.repeat_state === 'context' ? 'track' : 'off';
          await SpotifyService.setRepeat(nextState);
        }
        else if (action === 'like' && state.track_id) {
          if (state.is_liked) {
            await SpotifyService.removeTracks([state.track_id]);
          } else {
            await SpotifyService.saveTracks([state.track_id]);
          }
        }
      } else {
        if (['toggle', 'next', 'prev'].includes(action)) {
          await invoke('control_media', { action });
        }
      }
    } catch (err) {
      console.warn("Control action failed, rolling back UI state:", err);
      setState(originalState);
    }
  };

  const isSpotify = state?.provider === 'spotify';
  const progressPercent = state && state.duration_ms > 0 ? (localPos / state.duration_ms) * 100 : 0;
  
  // Create a unique key for the current track to drive animations
  const trackKey = state?.track_id || state?.title || 'empty';

  return (
    <div className="flex flex-col h-full px-6 py-6 gap-7 overflow-y-auto custom-scrollbar select-none">
      
      {/* ── HUD ── */}
      <div className="flex items-start gap-4">
        {/* Album Artwork Container with Glow */}
        <div className="relative w-[120px] h-[120px] flex-shrink-0">
          {/* Ambient Glow */}
          <div 
            className="absolute inset-2 rounded-xl blur-[20px] opacity-40 transition-opacity duration-700"
            style={{ background: '#1DB954' }}
          />
          
          <div className="relative w-full h-full rounded-xl overflow-hidden shadow-sm border border-white/10 bg-white/5">
            {/* Crossfading Artwork */}
            <AnimatePresence mode="sync">
              {state?.thumbnail_url ? (
                <motion.img
                  key={state.thumbnail_url}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.6, ease: 'easeInOut' }}
                  src={state.thumbnail_url}
                  className="absolute inset-0 w-full h-full object-cover"
                  alt="Album Art"
                />
              ) : (
                <motion.div
                  key="empty-art"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.4 }}
                  className="absolute inset-0 flex items-center justify-center"
                  style={{ background: `linear-gradient(135deg, color-mix(in srgb, #1DB954 15%, transparent), transparent)` }}
                >
                  <Music2 size={32} style={{ color: '#1DB954', opacity: 0.5 }} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Metadata */}
        <div className="flex flex-col justify-start min-w-0 flex-1 pt-1.5 h-[120px]">
          {/* Badge */}
          <div className="flex items-center gap-1.5 mb-2 opacity-80">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="#1DB954">
              <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.54.6.301.96zm1.44-3.3c-.301.42-.84.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.84.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.18-1.2-.181-1.38-.781-.18-.6.18-1.2.78-1.38 4.2-1.26 11.22-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.48-1.02.6-1.56.3z" />
            </svg>
            <span className="text-[9px] font-bold tracking-[0.15em] uppercase text-white/90">Spotify</span>
          </div>

          <div className="relative flex-1">
            <AnimatePresence mode="wait">
              <motion.div
                key={trackKey}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.3, ease: 'easeOut' }}
                className="absolute inset-0 flex flex-col"
              >
                <div
                  className="text-[14px] font-bold leading-[1.2]"
                  style={{ color: 'var(--textMain)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}
                >
                  {state?.title || 'Nothing Playing'}
                </div>
                <div className="text-[12px] truncate opacity-90 mt-1" style={{ color: 'var(--textMuted)' }}>
                  {state?.artist || '—'}
                </div>
                {state?.album && (
                  <div className="text-[10px] truncate opacity-50 mt-0.5" style={{ color: 'var(--textMuted)' }}>
                    {state.album}
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>

          {state?.device_name && (
            <div className="flex items-center gap-1.5 mt-auto pt-2 opacity-50">
              <MonitorSpeaker size={11} className="text-white" />
              <span className="text-[9px] font-medium tracking-wide text-white truncate">{state.device_name}</span>
            </div>
          )}
        </div>
      </div>

      {/* ── PROGRESS BAR ── */}
      <div className="flex flex-col gap-2 w-full mt-[-2px]">
        <div className="relative h-[4px] rounded-full overflow-hidden bg-white/10">
          <motion.div
            className="absolute left-0 top-0 h-full rounded-full"
            style={{ width: `${progressPercent}%`, background: '#1DB954' }}
            transition={{ ease: 'linear', duration: 0.1 }}
          />
        </div>
        <div className="flex items-center justify-between text-[10px] font-medium tracking-wide font-mono opacity-60 text-white">
          <span>{formatTime(localPos)}</span>
          <span>-{formatTime((state?.duration_ms || 0) - localPos)}</span>
        </div>
      </div>

      {/* ── CONTROLS ── */}
      <div className="flex items-center justify-between px-1">
        {isSpotify ? (
          <motion.button 
            whileHover={{ scale: 1.1, opacity: 1 }} whileTap={{ scale: 0.9 }}
            onClick={() => control('shuffle')} 
            className="transition-colors" 
            style={{ color: state?.shuffle_state ? '#1DB954' : 'rgba(255,255,255,0.4)' }}
          >
            <Shuffle size={16} strokeWidth={2.5} />
          </motion.button>
        ) : <div className="w-[16px]" />}

        <motion.button 
          whileHover={{ scale: 1.1, opacity: 1 }} whileTap={{ scale: 0.9 }}
          onClick={() => control('prev')} 
          className="text-white/60 hover:text-white transition-colors"
        >
          <SkipBack size={20} fill="currentColor" />
        </motion.button>
        
        <motion.button
          whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
          onClick={() => control('toggle')}
          className="w-[42px] h-[42px] rounded-full flex items-center justify-center shadow-sm"
          style={{ background: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.08)' }}
        >
          {state?.is_playing
            ? <Pause size={20} fill="white" />
            : <Play size={20} fill="white" className="ml-0.5" />
          }
        </motion.button>
        
        <motion.button 
          whileHover={{ scale: 1.1, opacity: 1 }} whileTap={{ scale: 0.9 }}
          onClick={() => control('next')} 
          className="text-white/60 hover:text-white transition-colors"
        >
          <SkipForward size={20} fill="currentColor" />
        </motion.button>

        {isSpotify ? (
          <motion.button 
            whileHover={{ scale: 1.1, opacity: 1 }} whileTap={{ scale: 0.9 }}
            onClick={() => control('repeat')} 
            className="transition-colors relative" 
            style={{ color: state?.repeat_state !== 'off' ? '#1DB954' : 'rgba(255,255,255,0.4)' }}
          >
            <Repeat size={16} strokeWidth={2.5} />
            {state?.repeat_state === 'track' && <div className="absolute -top-1.5 -right-1.5 text-[8px] font-bold">1</div>}
          </motion.button>
        ) : <div className="w-[16px]" />}
        
        <div className="w-[1px] h-5 bg-white/10 mx-1" />
        
        {isSpotify ? (
          <motion.button 
            whileHover={{ scale: 1.1, opacity: 1 }} whileTap={{ scale: 0.9 }}
            onClick={() => control('like')} 
            className="transition-colors" 
            style={{ color: state?.is_liked ? '#1DB954' : 'rgba(255,255,255,0.4)' }}
          >
            <Heart size={16} fill={state?.is_liked ? 'currentColor' : 'none'} strokeWidth={2.5} />
          </motion.button>
        ) : <div className="w-[16px]" />}
      </div>

      {/* ── NEXT UP ── */}
      {state?.queue && state.queue.length > 0 && (
        <div className="flex flex-col gap-3 mt-2 pt-6" style={{ borderTop: '1px solid rgba(255,255,255,0.05)' }}>
          <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/40">
            Next Up
          </div>
          <div className="flex flex-col gap-3">
            {state.queue.map((song, i) => (
              <div key={`${song.id}-${i}`} className="flex items-center gap-3.5 group cursor-default">
                <div className="w-1.5 h-1.5 rounded-full bg-white/10" />
                <div className="flex flex-col min-w-0">
                  <span className="text-[12px] font-medium truncate text-white/70 group-hover:text-white transition-colors">{song.title}</span>
                  <span className="text-[10px] truncate text-white/40">{song.artist}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

    </div>
  );
}

export const SPOTIFY_PANEL_DEF = {
  id: 'spotify',
  title: 'Music',
  icon: Music2,
  defaultWidth: 330,
  keyboardShortcut: 'Ctrl+M',
  component: SpotifyPanel,
};
