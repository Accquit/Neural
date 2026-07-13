import { useEffect, useRef, useState } from 'react';
import { useNavigation } from '../../core/NavigationContext';
import { useTheme, ThemeId } from '../../core/ThemeContext';
import { Check, Palette, Sparkles } from 'lucide-react';
import { motion } from 'framer-motion';

interface ThemeOption {
  id: ThemeId;
  name: string;
  icon: string;
  description: string;
  colors: { bg: string; accent: string; text: string };
}

const THEMES: ThemeOption[] = [
  {
    id: 'neural',
    name: 'Neural',
    icon: '⭐',
    description: 'The default pure glassmorphism experience.',
    colors: { bg: '#121214', accent: '#3B82F6', text: '#fff' }
  },
  {
    id: 'amoled',
    name: 'AMOLED',
    icon: '🌑',
    description: 'True black for OLED displays with ice-white accent.',
    colors: { bg: '#000000', accent: '#FAFAFA', text: '#F4F4F5' }
  },
  {
    id: 'midnight-blue',
    name: 'Midnight Blue',
    icon: '🌌',
    description: 'Deep space indigo with electric blue glow.',
    colors: { bg: '#08081C', accent: '#818CF8', text: '#E0E7FF' }
  },
  {
    id: 'frost',
    name: 'Frost',
    icon: '❄️',
    description: 'Luminous white glass with sky-blue shimmer.',
    colors: { bg: '#F8FAFF', accent: '#0EA5E9', text: '#0F172A' }
  },
  {
    id: 'catppuccin',
    name: 'Catppuccin',
    icon: '🟣',
    description: 'Warm lavender night (Macchiato flavor).',
    colors: { bg: '#181926', accent: '#C6A0F6', text: '#CAD3F5' }
  },
  {
    id: 'dracula',
    name: 'Dracula',
    icon: '🧛',
    description: 'Deep vampire purple with hot pink accents.',
    colors: { bg: '#15161E', accent: '#FF79C6', text: '#F8F8F2' }
  },
  {
    id: 'hacker-green',
    name: 'Hacker Green',
    icon: '💻',
    description: 'Pure terminal phosphor on absolute black.',
    colors: { bg: '#020602', accent: '#22C55E', text: '#4ADE80' }
  }
];

/** Apply a theme class directly to <html> without touching localStorage */
function applyThemeClass(id: ThemeId) {
  const html = document.documentElement;
  html.classList.forEach(cls => {
    if (cls.startsWith('theme-')) html.classList.remove(cls);
  });
  if (id !== 'neural') html.classList.add(`theme-${id}`);
}

export function ThemesDashboard() {
  const { pop } = useNavigation();
  const { theme, setTheme } = useTheme();

  const [selectedIndex, setSelectedIndex] = useState(() => {
    const idx = THEMES.findIndex(t => t.id === theme);
    return idx >= 0 ? idx : 0;
  });

  // Track whether the user committed (Enter) vs cancelled (Esc / navigated away)
  const committed = useRef(false);
  const originalTheme = useRef<ThemeId>(theme);

  // Live preview — instantly apply the highlighted theme
  useEffect(() => {
    applyThemeClass(THEMES[selectedIndex].id);
  }, [selectedIndex]);

  // On unmount: if the user did NOT commit, revert to the original theme
  useEffect(() => {
    return () => {
      if (!committed.current) {
        applyThemeClass(originalTheme.current);
      }
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex(prev => (prev + 1) % THEMES.length);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex(prev => (prev - 1 + THEMES.length) % THEMES.length);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        committed.current = true;
        setTheme(THEMES[selectedIndex].id);
        pop();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        // committed stays false → unmount effect will revert
        pop();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedIndex, setTheme, pop]);

  return (
    <div className="flex flex-col h-full" style={{ background: 'var(--windowBg)' }}>
      {/* Header */}
      <div className="flex items-center gap-3 px-5 py-4 border-b" style={{ borderColor: 'var(--border)' }}>
        <Palette className="w-4 h-4" style={{ color: 'var(--accent)' }} />
        <h2 className="text-sm font-semibold tracking-wide uppercase" style={{ color: 'var(--textMuted)' }}>
          Appearance
        </h2>
      </div>

      {/* Theme List */}
      <div className="flex-1 overflow-y-auto p-3 custom-scrollbar">
        <div className="flex flex-col gap-1">
          {THEMES.map((t, i) => {
            const isSelected = i === selectedIndex;
            const isActive = t.id === originalTheme.current;

            return (
              <motion.div
                key={t.id}
                layout
                className="flex items-center justify-between px-4 py-3 rounded-xl cursor-default"
                style={{
                  background: isSelected ? 'var(--surfaceHover)' : 'transparent',
                  border: isSelected ? '1px solid var(--accent)' : '1px solid transparent',
                  opacity: 1,
                  transition: 'background 0.15s, border-color 0.15s',
                }}
                onClick={() => setSelectedIndex(i)}
                whileHover={{ scale: 1.005 }}
              >
                <div className="flex items-center gap-4">
                  {/* Color swatch */}
                  <div
                    className="w-10 h-10 rounded-xl flex-shrink-0 flex items-center justify-center text-xl shadow-md"
                    style={{
                      background: t.colors.bg,
                      border: `1.5px solid ${t.colors.accent}40`,
                      boxShadow: isSelected ? `0 0 12px ${t.colors.accent}40` : 'none',
                    }}
                  >
                    {t.icon}
                  </div>

                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className="text-sm font-semibold"
                        style={{ color: isSelected ? 'var(--accent)' : 'var(--textMain)' }}
                      >
                        {t.name}
                      </span>
                      {isActive && (
                        <span
                          className="text-[10px] font-medium px-1.5 py-0.5 rounded-full"
                          style={{
                            background: `color-mix(in srgb, var(--accent) 15%, transparent)`,
                            color: 'var(--accent)',
                          }}
                        >
                          Active
                        </span>
                      )}
                    </div>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--textMuted)' }}>
                      {t.description}
                    </p>
                  </div>
                </div>

                {isSelected && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.5 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ type: 'spring', stiffness: 400, damping: 20 }}
                    style={{ color: 'var(--accent)' }}
                  >
                    <Check className="w-5 h-5" />
                  </motion.div>
                )}
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Footer */}
      <div
        className="px-5 py-2.5 border-t flex items-center justify-between text-xs"
        style={{ borderColor: 'var(--border)', color: 'var(--textMuted)' }}
      >
        <div className="flex items-center gap-1.5">
          <Sparkles className="w-3 h-3" style={{ color: 'var(--accent)' }} />
          <span>
            Live preview •{' '}
            <kbd className="px-1.5 py-0.5 rounded font-mono text-[10px]" style={{ background: 'var(--surfaceHover)' }}>Enter</kbd>{' '}
            to save •{' '}
            <kbd className="px-1.5 py-0.5 rounded font-mono text-[10px]" style={{ background: 'var(--surfaceHover)' }}>Esc</kbd>{' '}
            to cancel
          </span>
        </div>
        <div className="flex items-center gap-1">
          <kbd className="px-1.5 py-0.5 rounded font-mono text-[10px]" style={{ background: 'var(--surfaceHover)' }}>↑</kbd>
          <kbd className="px-1.5 py-0.5 rounded font-mono text-[10px]" style={{ background: 'var(--surfaceHover)' }}>↓</kbd>
        </div>
      </div>
    </div>
  );
}
