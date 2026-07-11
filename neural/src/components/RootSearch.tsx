import { useState, useRef, useEffect } from 'react';
import { Search, Play, ChevronRight } from 'lucide-react';
import { motion, AnimatePresence, Variants } from 'framer-motion';
import { Footer } from './Footer';
import { CategoryView } from './CategoryView';
import { useNavigation } from '../core/NavigationContext';
import { CATEGORIES, searchCommands } from '../commands';
import { CategoryDef, CommandModule } from '../core/types';
import { cn } from '../lib/utils';
import { Continue } from '../commands/Continue/Continue';

const itemVariant: Variants = {
  hidden: { opacity: 0, y: 6 },
  show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 380, damping: 30 } }
};

const containerVariant: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.04 } }
};

type RootItem =
  | { kind: 'continue' }
  | { kind: 'category'; cat: CategoryDef }
  | { kind: 'command'; cmd: CommandModule };

export function RootSearch() {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const { push } = useNavigation();

  const searchResults = query.trim() ? searchCommands(query) : [];
  const isSearching = query.trim().length > 0;

  const rootItems: RootItem[] = [
    { kind: 'continue' },
    ...CATEGORIES.map(cat => ({ kind: 'category' as const, cat })),
  ];

  const totalItems = isSearching ? searchResults.length : rootItems.length;

  useEffect(() => { setActiveIndex(0); }, [query]);

  useEffect(() => {
    const focus = () => inputRef.current?.focus();
    focus();
    window.addEventListener('app-focused', focus);
    return () => window.removeEventListener('app-focused', focus);
  }, []);

  const activateCommand = (cmd: CommandModule) => {
    if (cmd.action) {
      cmd.action();
      return;
    }
    if (cmd.view) {
      push({ view: cmd.view, title: cmd.title, label: cmd.title });
    } else {
      const catDef = CATEGORIES.find(c => c.id === cmd.category);
      if (catDef) {
        const CatView = () => <CategoryView category={catDef} initialQuery={cmd.title} />;
        push({ view: CatView, title: catDef.label, label: catDef.label });
      }
    }
  };

  const handleSelectRoot = (item: RootItem) => {
    if (item.kind === 'continue') {
      push({ view: Continue, title: 'Continue', label: 'Continue' });
    } else if (item.kind === 'category') {
      const catDef = item.cat;
      const CatView = () => <CategoryView category={catDef} />;
      push({ view: CatView, title: catDef.label, label: catDef.label });
    } else if (item.kind === 'command') {
      activateCommand(item.cmd);
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex(prev => Math.min(prev + 1, totalItems - 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex(prev => Math.max(prev - 1, 0));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (isSearching) {
          if (searchResults[activeIndex]) activateCommand(searchResults[activeIndex]);
        } else {
          if (rootItems[activeIndex]) handleSelectRoot(rootItems[activeIndex]);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [query, activeIndex, searchResults, rootItems, isSearching]);

  return (
    <div className="flex flex-col h-full w-full">
      {/* Search bar */}
      <div className="flex items-center px-4 h-[52px] border-b border-border/60 shrink-0 mt-1 gap-3">
        <Search size={17} strokeWidth={2} className="text-textMuted/60 shrink-0" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search commands, files, AI tools..."
          className="flex-1 bg-transparent border-none outline-none text-[15px] placeholder-textMuted/50 text-textMain font-medium"
          spellCheck={false}
        />
        {query && (
          <button
            onClick={() => setQuery('')}
            className="text-textMuted/50 hover:text-textMuted text-[12px] shrink-0 px-1"
          >
            ✕
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar px-2 py-2">
        <AnimatePresence mode="wait">
          {isSearching ? (
            <motion.div
              key="search"
              variants={containerVariant}
              initial="hidden"
              animate="show"
              exit={{ opacity: 0 }}
            >
              {searchResults.length > 0 ? (
                <>
                  <div className="px-3 py-1.5 text-[10px] font-semibold text-textMuted/60 tracking-widest uppercase mb-1">
                    {searchResults.length} result{searchResults.length !== 1 ? 's' : ''}
                  </div>
                  {searchResults.map((cmd, idx) => {
                    const CmdIcon = cmd.icon;
                    const catDef = CATEGORIES.find(c => c.id === cmd.category);
                    const isActive = idx === activeIndex;
                    return (
                      <motion.div
                        key={cmd.id}
                        variants={itemVariant}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => activateCommand(cmd)}
                        className={cn(
                          'flex items-center justify-between px-3 h-[52px] rounded-xl cursor-pointer transition-colors duration-100 select-none',
                          isActive ? 'bg-surfaceHover' : 'bg-transparent'
                        )}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className={cn(
                            'w-8 h-8 rounded-lg flex items-center justify-center shrink-0',
                            isActive ? `bg-white/10 ${catDef?.color ?? 'text-textMuted'}` : 'bg-white/[0.04] text-textMuted'
                          )}>
                            <CmdIcon size={15} strokeWidth={2} />
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span className="text-[14px] font-medium text-textMain truncate">{cmd.title}</span>
                            <div className="flex items-center gap-1.5">
                              {catDef && (
                                <span className={cn('text-[11px] font-semibold', catDef.color)}>{catDef.label}</span>
                              )}
                              {cmd.description && (
                                <>
                                  <span className="text-textMuted/30 text-[11px]">·</span>
                                  <span className="text-[11px] text-textMuted/60 truncate">{cmd.description}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                        <ChevronRight size={14} className={cn('shrink-0 transition-opacity', isActive ? 'opacity-60' : 'opacity-0')} />
                      </motion.div>
                    );
                  })}
                </>
              ) : (
                <div className="flex flex-col items-center justify-center h-32 gap-2">
                  <span className="text-textMuted text-sm">No results for "{query}"</span>
                  <span className="text-textMuted/50 text-xs">Try different keywords</span>
                </div>
              )}
            </motion.div>
          ) : (
            <motion.div
              key="root"
              variants={containerVariant}
              initial="hidden"
              animate="show"
              exit={{ opacity: 0 }}
            >
              {/* Continue — hero */}
              <motion.div
                variants={itemVariant}
                onMouseEnter={() => setActiveIndex(0)}
                onClick={() => handleSelectRoot({ kind: 'continue' })}
                className={cn(
                  'flex items-center justify-between px-3 h-[56px] rounded-xl cursor-pointer transition-all duration-100 select-none mb-1',
                  activeIndex === 0
                    ? 'bg-gradient-to-r from-blue-500/20 to-purple-500/10 border border-blue-500/25'
                    : 'bg-white/[0.03] border border-transparent hover:bg-white/[0.05]'
                )}
              >
                <div className="flex items-center gap-3">
                  <div className={cn(
                    'w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors',
                    activeIndex === 0 ? 'bg-blue-500/30 text-blue-300' : 'bg-white/[0.06] text-textMuted'
                  )}>
                    <Play size={14} strokeWidth={2} fill="currentColor" className="ml-0.5" />
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[14px] font-semibold text-textMain tracking-tight">Continue</span>
                    <span className="text-[11px] text-textMuted/70">Resume your last project</span>
                  </div>
                </div>
                <ChevronRight size={14} className={cn('shrink-0 text-blue-400/70 transition-opacity', activeIndex === 0 ? 'opacity-100' : 'opacity-0')} />
              </motion.div>

              {/* Divider + label */}
              <div className="mx-3 my-2 h-px bg-border/30" />
              <div className="px-3 pb-1.5 text-[10px] font-semibold text-textMuted/50 tracking-widest uppercase">
                Categories
              </div>

              {/* Category rows */}
              {CATEGORIES.map((cat, idx) => {
                const CatIcon = cat.icon;
                const itemIdx = idx + 1;
                const isActive = activeIndex === itemIdx;
                return (
                  <motion.div
                    key={cat.id}
                    variants={itemVariant}
                    onMouseEnter={() => setActiveIndex(itemIdx)}
                    onClick={() => handleSelectRoot({ kind: 'category', cat })}
                    className={cn(
                      'flex items-center justify-between px-3 h-[52px] rounded-xl cursor-pointer transition-colors duration-100 select-none',
                      isActive ? 'bg-surfaceHover' : 'bg-transparent hover:bg-white/[0.03]'
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <div className={cn(
                        'w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors',
                        isActive ? `bg-white/10 ${cat.color}` : 'bg-white/[0.04] text-textMuted/70'
                      )}>
                        <CatIcon size={15} strokeWidth={2} />
                      </div>
                      <div className="flex flex-col">
                        <span className="text-[14px] font-medium text-textMain tracking-tight">{cat.label}</span>
                        <span className="text-[11px] text-textMuted/60 truncate">{cat.description}</span>
                      </div>
                    </div>
                    <ChevronRight size={14} className={cn('shrink-0 transition-opacity', isActive ? 'opacity-60' : 'opacity-0')} />
                  </motion.div>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <Footer />
    </div>
  );
}
