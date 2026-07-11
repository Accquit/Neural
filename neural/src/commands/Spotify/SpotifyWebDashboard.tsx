import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { Play, Pause, SkipBack, SkipForward, Music2, LogIn, Repeat, Shuffle, Clock, ListMusic } from 'lucide-react';
import { SpotifyService } from '../../services/spotify';
import { Footer } from '../../components/Footer';
import { useNavigation } from '../../core/NavigationContext';
import { cn } from '../../lib/utils';
import { CommandItem } from '../../components/CommandItem';

export function SpotifyWebDashboard() {
  const [isAuthenticated, setIsAuthenticated] = useState(SpotifyService.isAuthenticated());
  const [clientId, setClientId] = useState(SpotifyService.getClientId() || '');
  const [isLoadingAuth, setIsLoadingAuth] = useState(false);
  const [authError, setAuthError] = useState('');
  const { pop } = useNavigation();

  // Dashboard State
  const [playback, setPlayback] = useState<any>(null);
  const [playlists, setPlaylists] = useState<any[]>([]);
  const [recent, setRecent] = useState<any[]>([]);
  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const inputRef = useRef<HTMLInputElement>(null);

  // --- Auth Flow ---
  useEffect(() => {
    const handleStorage = async (e: StorageEvent) => {
      if (e.key === 'spotify_oauth_code' && e.newValue) {
        setIsLoadingAuth(true);
        try {
          await SpotifyService.exchangeCode(e.newValue);
          localStorage.removeItem('spotify_oauth_code'); // clean up
          setIsAuthenticated(true);
        } catch (err: any) {
          setAuthError(err.message);
        } finally {
          setIsLoadingAuth(false);
        }
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const handleConnect = async () => {
    if (!clientId.trim()) {
      setAuthError('Client ID is required');
      return;
    }
    setAuthError('');
    setIsLoadingAuth(true);
    try {
      const webview = await SpotifyService.initiateLogin(clientId.trim());
      
      webview.once('tauri://error', (e) => {
        setIsLoadingAuth(false);
        setAuthError('Failed to open login window: ' + String(e.payload));
      });

      // If the user closes the window before authenticating, reset the loading state
      webview.once('tauri://destroyed', () => {
        setIsLoadingAuth((prev) => {
          if (prev) {
            setAuthError('Authentication cancelled.');
            return false;
          }
          return prev;
        });
      });
      
    } catch (err: any) {
      setAuthError(err.message);
      setIsLoadingAuth(false);
    }
  };

  const handleLogout = () => {
    SpotifyService.logout();
    setIsAuthenticated(false);
    setPlayback(null);
  };

  // --- Data Fetching ---
  useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;

    const fetchDashboard = async () => {
      try {
        const [pl, rec] = await Promise.all([
          SpotifyService.getPlaylists(50),
          SpotifyService.getRecentlyPlayed(20),
        ]);
        if (active) {
          setPlaylists(pl?.items || []);
          setRecent(rec?.items || []);
        }
      } catch (err) {
        console.error("Failed to fetch dashboard:", err);
      }
    };

    fetchDashboard();

    const fetchPlayback = async () => {
      try {
        const state = await SpotifyService.getCurrentPlayback();
        if (active) setPlayback(state);
      } catch (err) {
        console.error("Failed to fetch playback:", err);
      }
    };

    fetchPlayback();
    const interval = setInterval(fetchPlayback, 3000); // Poll every 3s

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [isAuthenticated]);

  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState('');

  // --- Search ---
  useEffect(() => {
    if (!isAuthenticated || !query.trim()) {
      setSearchResults(null);
      setIsSearching(false);
      setSearchError('');
      return;
    }
    
    setIsSearching(true);
    setSearchError('');
    
    const timer = setTimeout(async () => {
      try {
        const res = await SpotifyService.search(query);
        setSearchResults(res);
        setActiveIndex(0);
      } catch (err: any) {
        console.error("Search failed:", err);
        setSearchError(err.message || "Failed to search");
      } finally {
        setIsSearching(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [query, isAuthenticated]);

  // --- Keyboard ---
  useEffect(() => {
    inputRef.current?.focus();
  }, [isAuthenticated]);

  const searchTracks = (searchResults?.tracks?.items || []).filter(Boolean).slice(0, 5);
  const searchPlaylists = (searchResults?.playlists?.items || []).filter(Boolean).slice(0, 5);

  const allItems = query.trim()
    ? [...searchTracks, ...searchPlaylists]
    : [...playlists, ...recent.map((r: any) => r.track)];

  const playItem = async (item: any) => {
    if (!item) return;
    try {
      if (item.type === 'track') await SpotifyService.play({ uris: [item.uri] });
      else if (item.type === 'playlist') await SpotifyService.play({ context_uri: item.uri });
      setQuery(''); // Clear search on play
      // Optimistic update playback
      setPlayback((prev: any) => ({ ...prev, is_playing: true, item: item.type === 'track' ? item : prev?.item }));
    } catch (err) {
      console.error("Failed to play:", err);
    }
  };

  useEffect(() => {
    const handleKeyDown = async (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        pop();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex(prev => Math.min(prev + 1, allItems.length - 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex(prev => Math.max(prev - 1, 0));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        playItem(allItems[activeIndex]);
      } else if (e.code === 'Space' && document.activeElement !== inputRef.current) {
        e.preventDefault();
        try {
          if (playback?.is_playing) await SpotifyService.pause();
          else await SpotifyService.play();
          setPlayback((p: any) => p ? { ...p, is_playing: !p.is_playing } : p);
        } catch (err) {
           console.error(err);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeIndex, allItems, pop, playback]);

  // --- Render Auth ---
  if (!isAuthenticated) {
    return (
      <div className="flex flex-col h-full w-full bg-windowBg/40 items-center justify-center relative">
        <div className="absolute top-4 left-4">
          <button onClick={pop} className="text-textMuted hover:text-textMain px-2 py-1 rounded hover:bg-white/5 transition-colors text-sm">
            ← Back
          </button>
        </div>
        
        <div className="w-full max-w-md p-8 glass-panel rounded-2xl flex flex-col items-center shadow-2xl border border-white/5">
          <div className="w-16 h-16 rounded-full bg-[#1DB954]/20 flex items-center justify-center text-[#1DB954] mb-6">
            <Music2 size={32} />
          </div>
          <h2 className="text-2xl font-bold text-white mb-2">Connect Spotify</h2>
          <p className="text-center text-textMuted text-sm mb-8 leading-relaxed">
            Neural uses the Spotify Web API for advanced features.
            <br />
            Create an app at <b>developer.spotify.com</b>, set the redirect URI to <code>http://127.0.0.1:1420/callback</code>, and paste your Client ID below.
          </p>

          <input
            autoFocus
            type="text"
            placeholder="Spotify Client ID"
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
            className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-textMuted/50 focus:outline-none focus:border-[#1DB954]/50 transition-colors mb-4 text-center font-mono text-sm tracking-wide"
          />

          {authError && <div className="text-rose-400 text-xs mb-4">{authError}</div>}

          <button
            onClick={handleConnect}
            disabled={isLoadingAuth}
            className="w-full bg-[#1DB954] hover:bg-[#1ed760] text-black font-bold py-3 rounded-xl transition-all active:scale-95 flex items-center justify-center gap-2"
          >
            {isLoadingAuth ? 'Connecting...' : <><LogIn size={18} /> Connect Account</>}
          </button>
        </div>
      </div>
    );
  }

  // --- Render Dashboard ---
  const track = playback?.item;
  const isPlaying = playback?.is_playing ?? false;
  const progress = playback ? (playback.progress_ms / track?.duration_ms) * 100 : 0;

  return (
    <div className="flex flex-col h-full w-full bg-windowBg/40">
      {/* Top Bar */}
      <div className="flex items-center px-4 h-[52px] border-b border-border/60 shrink-0 mt-1 gap-3">
        <Music2 size={16} strokeWidth={2} className="text-[#1DB954] shrink-0" />
        <span className="text-[13px] font-semibold text-[#1DB954]">Spotify Dashboard</span>
        <span className="text-textMuted/40 text-[13px]">/</span>
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search songs, artists, playlists..."
          className="flex-1 bg-transparent border-none outline-none text-[15px] placeholder-textMuted/50 text-textMain font-medium"
          spellCheck={false}
        />
        <button onClick={handleLogout} className="text-[11px] text-textMuted/50 hover:text-textMuted px-2 py-1 rounded bg-white/5">
          Logout
        </button>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar p-4 flex flex-col gap-6">
        
        {/* Active Playback Hero */}
        {!query && track && (
          <motion.div 
            initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
            className="shrink-0 bg-gradient-to-br from-[#1DB954]/20 to-black/40 border border-[#1DB954]/20 rounded-2xl p-5 relative overflow-hidden"
          >
            {/* Background Blur */}
            <div 
              className="absolute inset-0 opacity-20 bg-cover bg-center blur-3xl scale-110"
              style={{ backgroundImage: `url(${track.album?.images?.[0]?.url})` }}
            />
            
            <div className="flex items-center gap-5 relative z-10">
              <div className="shrink-0 w-24 h-24 bg-black/40 rounded-xl shadow-2xl overflow-hidden relative">
                <img src={track.album?.images?.[0]?.url} className="w-full h-full object-cover" alt="Cover" />
                {isPlaying && (
                  <div className="absolute top-2 right-2 flex gap-[2px] items-end h-3 bg-black/50 p-1 rounded">
                    <motion.div animate={{ height: [4, 8, 4] }} transition={{ repeat: Infinity, duration: 0.6 }} className="w-1 bg-[#1DB954] rounded-sm" />
                    <motion.div animate={{ height: [6, 3, 6] }} transition={{ repeat: Infinity, duration: 0.6, delay: 0.2 }} className="w-1 bg-[#1DB954] rounded-sm" />
                    <motion.div animate={{ height: [3, 7, 3] }} transition={{ repeat: Infinity, duration: 0.6, delay: 0.4 }} className="w-1 bg-[#1DB954] rounded-sm" />
                  </div>
                )}
              </div>
              
              <div className="flex-1 min-w-0 flex flex-col justify-center">
                <div className="text-[22px] font-bold text-white tracking-tight truncate">{track.name}</div>
                <div className="text-[14px] text-[#1DB954] font-medium truncate">{track.artists?.map((a: any) => a.name).join(', ')}</div>
                <div className="text-[12px] text-white/50 truncate mt-0.5">{track.album?.name}</div>
                
                {/* Progress Bar */}
                <div className="w-full h-1.5 bg-black/50 rounded-full mt-4 overflow-hidden">
                  <motion.div 
                    className="h-full bg-[#1DB954]"
                    initial={{ width: 0 }}
                    animate={{ width: `${progress}%` }}
                    transition={{ ease: "linear", duration: 1 }}
                  />
                </div>

                {/* Controls */}
                <div className="flex items-center gap-5 mt-4">
                  <button onClick={() => SpotifyService.setShuffle(!playback.shuffle_state)} className={cn("transition-colors", playback.shuffle_state ? "text-[#1DB954]" : "text-white/40 hover:text-white")}><Shuffle size={16} /></button>
                  <button onClick={() => SpotifyService.prev()} className="text-white/70 hover:text-white transition-colors"><SkipBack size={20} fill="currentColor" /></button>
                  <button 
                    onClick={async () => {
                      isPlaying ? await SpotifyService.pause() : await SpotifyService.play();
                      setPlayback((p: any) => ({ ...p, is_playing: !isPlaying }));
                    }}
                    className="w-10 h-10 rounded-full bg-white text-black flex items-center justify-center hover:scale-105 transition-transform shadow-lg"
                  >
                    {isPlaying ? <Pause size={20} fill="currentColor" /> : <Play size={20} className="ml-0.5" fill="currentColor" />}
                  </button>
                  <button onClick={() => SpotifyService.next()} className="text-white/70 hover:text-white transition-colors"><SkipForward size={20} fill="currentColor" /></button>
                  <button onClick={() => SpotifyService.setRepeat(playback.repeat_state === 'off' ? 'track' : 'off')} className={cn("transition-colors", playback.repeat_state !== 'off' ? "text-[#1DB954]" : "text-white/40 hover:text-white")}><Repeat size={16} /></button>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* Search Results */}
        {query.trim() && (
          <div className="flex flex-col gap-4">
            {isSearching && !searchResults && (
              <div className="text-sm text-textMuted text-center py-8">Searching Spotify...</div>
            )}
            
            {searchError && (
              <div className="text-sm text-rose-400 text-center py-8">{searchError}</div>
            )}

            {!isSearching && searchResults && searchTracks.length === 0 && searchPlaylists.length === 0 && (
              <div className="text-sm text-textMuted text-center py-8">No results found for "{query}"</div>
            )}

            {searchTracks.length > 0 && (
               <div>
                 <div className="text-[11px] text-textMuted uppercase font-semibold tracking-wider flex items-center gap-1.5 mb-2 px-1">
                   <Music2 size={14} /> Songs
                 </div>
                 <div className="flex flex-col gap-1">
                   {searchTracks.map((t: any, idx: number) => (
                     <CommandItem
                       key={t.id}
                       id={t.id}
                       title={t.name}
                       subtitle={t.artists?.[0]?.name}
                       icon={Music2}
                       active={activeIndex === idx}
                       onMouseEnter={() => setActiveIndex(idx)}
                       onClick={() => playItem(t)}
                       iconUrl={t.album?.images?.[2]?.url || t.album?.images?.[0]?.url}
                     />
                   ))}
                 </div>
               </div>
            )}

            {searchPlaylists.length > 0 && (
               <div>
                 <div className="text-[11px] text-textMuted uppercase font-semibold tracking-wider flex items-center gap-1.5 mb-2 mt-4 px-1">
                   <ListMusic size={14} /> Playlists
                 </div>
                 <div className="flex flex-col gap-1">
                   {searchPlaylists.map((pl: any, idx: number) => {
                     const globalIdx = searchTracks.length + idx;
                     return (
                       <CommandItem
                         key={pl.id}
                         id={pl.id}
                         title={pl.name}
                         subtitle={pl.owner?.display_name || "Spotify"}
                         icon={ListMusic}
                         active={activeIndex === globalIdx}
                         onMouseEnter={() => setActiveIndex(globalIdx)}
                         onClick={() => playItem(pl)}
                         iconUrl={pl.images?.[2]?.url || pl.images?.[0]?.url}
                       />
                     );
                   })}
                 </div>
               </div>
            )}
          </div>
        )}

        {/* Default View (Playlists & Recent) */}
        {!query && (
          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="text-[11px] text-textMuted uppercase font-semibold tracking-wider flex items-center gap-1.5 mb-2 px-1">
                <ListMusic size={14} /> Your Playlists
              </div>
              <div className="flex flex-col gap-1">
                {playlists.map((pl: any, idx: number) => (
                  <CommandItem
                    key={pl.id}
                    id={pl.id}
                    title={pl.name}
                    subtitle={`${pl.tracks?.total || 0} tracks`}
                    icon={ListMusic}
                    active={activeIndex === idx}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => playItem(pl)}
                    iconUrl={pl.images?.[0]?.url}
                  />
                ))}
              </div>
            </div>

            <div>
              <div className="text-[11px] text-textMuted uppercase font-semibold tracking-wider flex items-center gap-1.5 mb-2 px-1">
                <Clock size={14} /> Recently Played
              </div>
              <div className="flex flex-col gap-1">
                {recent.map((r: any, idx: number) => {
                  const globalIdx = playlists.length + idx;
                  return (
                    <CommandItem
                      key={`${r.track?.id}-${idx}`}
                      id={r.track?.id}
                      title={r.track?.name}
                      subtitle={r.track?.artists?.[0]?.name}
                      icon={Music2}
                      active={activeIndex === globalIdx}
                      onMouseEnter={() => setActiveIndex(globalIdx)}
                      onClick={() => playItem(r.track)}
                      iconUrl={r.track?.album?.images?.[2]?.url || r.track?.album?.images?.[0]?.url}
                    />
                  );
                })}
              </div>
            </div>
          </div>
        )}

      </div>
      <Footer hint={isAuthenticated ? "Enter to play • Space to pause" : "Connect your account"} />
    </div>
  );
}
