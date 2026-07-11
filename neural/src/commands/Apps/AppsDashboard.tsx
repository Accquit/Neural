import { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, LayoutGrid } from 'lucide-react';
import { invoke } from '@tauri-apps/api/core';
import { convertFileSrc } from '@tauri-apps/api/core';
import { useNavigation } from '../../core/NavigationContext';
import { Footer } from '../../components/Footer';
import { CommandItem } from '../../components/CommandItem';
import { AppEntry } from '../../core/types';

const DEFAULT_FAVORITES = ["Discord", "Antigravity", "Spotify", "Google Chrome"];

export function AppsDashboard() {
  const [apps, setApps] = useState<AppEntry[]>([]);
  const [query, setQuery] = useState('');
  
  const [focusedSection, setFocusedSection] = useState<'favorites' | 'list'>('favorites');
  const [favoriteIndex, setFavoriteIndex] = useState(0);
  const [listIndex, setListIndex] = useState(0);
  
  const inputRef = useRef<HTMLInputElement>(null);
  const { pop } = useNavigation();

  useEffect(() => {
    async function loadApps() {
      try {
        const loadedApps: AppEntry[] = await invoke('get_apps');
        setApps(loadedApps);
      } catch (err) {
        console.error("Failed to load apps:", err);
      }
    }
    loadApps();
    inputRef.current?.focus();
  }, []);

  const favorites = useMemo(() => {
    const favs: AppEntry[] = [];
    for (const favName of DEFAULT_FAVORITES) {
      const match = apps.find(a => a.name.toLowerCase().includes(favName.toLowerCase()));
      if (match) favs.push(match);
    }
    return favs;
  }, [apps]);

  const filteredApps = useMemo(() => {
    if (!query) {
      return [...apps].sort((a, b) => {
        if (a.launch_count !== b.launch_count) return b.launch_count - a.launch_count;
        return (b.last_launched || 0) - (a.last_launched || 0);
      });
    }
    const lowerQuery = query.toLowerCase();
    return apps.filter(app => app.name.toLowerCase().includes(lowerQuery));
  }, [apps, query]);

  useEffect(() => {
    setListIndex(0);
    if (query.length > 0) {
      setFocusedSection('list');
    }
  }, [query]);

  // Ensure favoriteIndex is within bounds if favorites change
  useEffect(() => {
    if (favorites.length > 0 && favoriteIndex >= favorites.length) {
      setFavoriteIndex(0);
    }
  }, [favorites, favoriteIndex]);

  const launchApp = async (app: AppEntry) => {
    try {
      await invoke('launch_app', { shortcutPath: app.shortcut_path });
      setApps(prev => prev.map(a => 
        a.shortcut_path === app.shortcut_path 
          ? { ...a, launch_count: a.launch_count + 1, last_launched: Date.now() / 1000 } 
          : a
      ));
      pop();
    } catch (err) {
      console.error("Failed to launch app:", err);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      pop();
      return;
    }

    if (e.key === 'Tab') {
      e.preventDefault();
      if (favorites.length > 0) {
        setFocusedSection(prev => prev === 'favorites' ? 'list' : 'favorites');
      }
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      if (focusedSection === 'favorites' && favorites[favoriteIndex]) {
        launchApp(favorites[favoriteIndex]);
      } else if (focusedSection === 'list' && filteredApps[listIndex]) {
        launchApp(filteredApps[listIndex]);
      }
      return;
    }

    if (focusedSection === 'favorites') {
      const cols = 4; // grid columns
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        setFavoriteIndex(prev => Math.min(prev + 1, favorites.length - 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setFavoriteIndex(prev => Math.max(prev - 1, 0));
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (favoriteIndex + cols < favorites.length) {
          setFavoriteIndex(prev => prev + cols);
        } else {
          setFocusedSection('list');
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (favoriteIndex - cols >= 0) {
          setFavoriteIndex(prev => prev - cols);
        }
      }
    } else if (focusedSection === 'list') {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setListIndex(prev => (prev + 1) % Math.max(filteredApps.length, 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (listIndex === 0 && favorites.length > 0 && !query) {
          setFocusedSection('favorites');
          // Pick a reasonable favorite index, e.g., bottom row
        } else {
          setListIndex(prev => (prev - 1 + filteredApps.length) % Math.max(filteredApps.length, 1));
        }
      }
    }
  };

  return (
    <div className="flex flex-col h-full w-full bg-windowBg/40">
      <div className="flex items-center px-4 h-[52px] border-b border-border/60 shrink-0 mt-1 gap-3">
        <LayoutGrid size={16} strokeWidth={2} className="text-textMain/70 shrink-0" />
        <span className="text-[13px] font-semibold text-textMain/80">Applications</span>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar flex flex-col">
        {!query && favorites.length > 0 && (
          <div className="px-6 pt-6 pb-2 shrink-0">
            <h3 className="text-[11px] font-bold text-textMuted uppercase tracking-wider mb-4 px-1">Favorites</h3>
            <div className="grid grid-cols-4 gap-4">
              {favorites.map((app, idx) => {
                const isActive = focusedSection === 'favorites' && favoriteIndex === idx;
                return (
                  <motion.div
                    key={app.shortcut_path}
                    whileHover={{ scale: 1.04 }}
                    whileTap={{ scale: 0.96 }}
                    onMouseEnter={() => {
                      setFocusedSection('favorites');
                      setFavoriteIndex(idx);
                    }}
                    onClick={() => launchApp(app)}
                    className={`
                      relative flex flex-col items-center justify-center p-4 rounded-2xl cursor-pointer transition-all duration-200
                      ${isActive 
                        ? 'bg-white/10 border border-white/20 shadow-[0_8px_16px_rgba(0,0,0,0.3)] shadow-white/5' 
                        : 'bg-white/5 border border-white/5 shadow-sm hover:bg-white/[0.07] hover:border-white/10'
                      }
                    `}
                  >
                    {isActive && (
                      <motion.div 
                        layoutId="fav-highlight"
                        className="absolute inset-0 rounded-2xl bg-white/5 pointer-events-none"
                        transition={{ type: "spring", bounce: 0.2, duration: 0.4 }}
                      />
                    )}
                    <div className="w-14 h-14 mb-3 flex items-center justify-center bg-black/20 rounded-xl shadow-inner p-2.5">
                      {app.icon_path ? (
                        <img src={convertFileSrc(app.icon_path)} alt={app.name} className="w-full h-full object-contain filter drop-shadow-md" />
                      ) : (
                        <LayoutGrid size={24} className="text-textMuted" />
                      )}
                    </div>
                    <span className="text-[12px] font-medium text-textMain/90 text-center leading-tight line-clamp-1 w-full px-1">
                      {app.name.replace(/\.lnk$/i, '')}
                    </span>
                  </motion.div>
                );
              })}
            </div>
          </div>
        )}

        <div className={`px-4 py-4 shrink-0 sticky top-0 z-10 ${query ? 'mt-2' : ''}`}>
          <div className={`relative flex items-center h-12 rounded-xl border px-4 overflow-hidden transition-all shadow-sm ${focusedSection === 'list' ? 'bg-black/30 border-white/10 ring-1 ring-white/5' : 'bg-black/20 border-white/5'}`}>
            <Search size={18} className="text-textMuted/70 shrink-0" />
            <input
              ref={inputRef}
              type="text"
              className="flex-1 bg-transparent border-none outline-none text-textMain px-3 text-[15px] placeholder:text-textMuted/50 font-medium h-full"
              placeholder="Search applications..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              onFocus={() => setFocusedSection('list')}
            />
            {filteredApps.length > 0 && (
              <div className="text-[11px] font-mono text-textMuted/40 shrink-0 select-none">
                {filteredApps.length}
              </div>
            )}
          </div>
        </div>

        <div className="flex-1 px-2 pb-2">
          {filteredApps.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 opacity-50 select-none">
              <LayoutGrid size={48} strokeWidth={1} className="mb-4 text-textMuted/50" />
              <p className="text-[14px] text-textMuted font-medium">No applications found</p>
            </div>
          ) : (
            <div className="space-y-0.5">
              {filteredApps.map((app, idx) => (
                <CommandItem
                  key={app.shortcut_path}
                  id={app.shortcut_path}
                  title={app.name.replace(/\.lnk$/i, '')}
                  subtitle={app.launch_count > 0 ? `Launched ${app.launch_count} times` : undefined}
                  icon={LayoutGrid}
                  iconUrl={app.icon_path ? convertFileSrc(app.icon_path) : undefined}
                  active={focusedSection === 'list' && listIndex === idx}
                  onMouseEnter={() => {
                    setFocusedSection('list');
                    setListIndex(idx);
                  }}
                  onClick={() => launchApp(app)}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <Footer hint="Enter to launch • Tab to switch sections • Arrows to navigate" />
    </div>
  );
}
