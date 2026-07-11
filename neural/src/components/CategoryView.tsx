import { useState, useEffect, useRef } from 'react';
import { ChevronRight } from 'lucide-react';
import { motion, Variants } from 'framer-motion';
import { getCommandsByCategory } from '../commands';
import { CategoryDef, CommandModule } from '../core/types';
import { useNavigation } from '../core/NavigationContext';
import { Footer } from './Footer';
import { cn } from '../lib/utils';

interface CategoryViewProps {
  category: CategoryDef;
  initialQuery?: string;
}

const itemV: Variants = {
  hidden: { opacity: 0, x: -8 },
  show: { opacity: 1, x: 0, transition: { type: 'spring', stiffness: 400, damping: 32 } }
};

const containerV: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.04 } }
};

export function CategoryView({ category, initialQuery = '' }: CategoryViewProps) {
  const [query, setQuery] = useState(initialQuery);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const { pop, push } = useNavigation();

  const allCommands = getCommandsByCategory(category.id);
  const filtered = allCommands.filter(cmd => {
    if (!query.trim()) return true;
    const haystack = [cmd.title, cmd.description ?? '', ...(cmd.keywords ?? [])].join(' ').toLowerCase();
    return haystack.includes(query.toLowerCase());
  });

  useEffect(() => { setActiveIndex(0); }, [query]);
  useEffect(() => { inputRef.current?.focus(); }, []);

  const handleSelect = (cmd: CommandModule) => {
    if (cmd.action) {
      cmd.action();
      return;
    }
    if (cmd.view) {
      const V = cmd.view;
      push({ view: V, title: cmd.title, label: cmd.title });
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex(prev => Math.min(prev + 1, filtered.length - 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex(prev => Math.max(prev - 1, 0));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (filtered[activeIndex]) handleSelect(filtered[activeIndex]);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        pop();
      } else if (e.key === 'Backspace' && query === '') {
        e.preventDefault();
        pop();
      }
    };
    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [filtered, activeIndex, query, pop]);

  const Icon = category.icon;

  return (
    <div className="flex flex-col h-full w-full">
      <div className="flex items-center px-4 h-[52px] border-b border-border/60 shrink-0 mt-1 gap-3">
        <Icon size={16} strokeWidth={2} className={cn('shrink-0', category.color)} />
        <span className={cn('text-[13px] font-semibold', category.color)}>{category.label}</span>
        <span className="text-textMuted/40 text-[13px]">/</span>
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder={`Search ${category.label.toLowerCase()}...`}
          className="flex-1 bg-transparent border-none outline-none text-[15px] placeholder-textMuted/50 text-textMain font-medium"
          spellCheck={false}
        />
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar px-2 py-2">
        {filtered.length > 0 ? (
          <motion.div variants={containerV} initial="hidden" animate="show">
            {filtered.map((cmd, idx) => {
              const CmdIcon = cmd.icon;
              const isActive = idx === activeIndex;
              const hasView = Boolean(cmd.view || cmd.action);
              return (
                <motion.div
                  key={cmd.id}
                  variants={itemV}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => handleSelect(cmd)}
                  className={cn(
                    'flex items-center justify-between px-3 h-[52px] rounded-xl cursor-pointer transition-colors duration-100 select-none',
                    isActive ? 'bg-surfaceHover' : 'bg-transparent hover:bg-white/[0.03]',
                    !hasView && 'opacity-50 cursor-not-allowed'
                  )}
                >
                  <div className="flex items-center gap-3 overflow-hidden">
                    <div className={cn(
                      'w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors',
                      isActive ? `bg-white/10 ${category.color}` : 'bg-white/[0.04] text-textMuted'
                    )}>
                      <CmdIcon size={15} strokeWidth={2} />
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="text-[14px] font-medium text-textMain tracking-tight truncate">{cmd.title}</span>
                      {cmd.description && (
                        <span className="text-[12px] text-textMuted/70 truncate">
                          {hasView ? cmd.description : `${cmd.description} — coming soon`}
                        </span>
                      )}
                    </div>
                  </div>
                  {hasView && (
                    <ChevronRight
                      size={14}
                      className={cn('shrink-0 transition-opacity', isActive ? 'opacity-60' : 'opacity-0')}
                    />
                  )}
                </motion.div>
              );
            })}
          </motion.div>
        ) : (
          <div className="flex items-center justify-center h-32 text-textMuted text-sm">
            No commands match "{query}"
          </div>
        )}
      </div>

      <Footer hint={`${filtered.length} command${filtered.length !== 1 ? 's' : ''}`} />
    </div>
  );
}
