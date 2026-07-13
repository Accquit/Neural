import { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useQuickPanel, QuickPanelDef } from '../core/QuickPanelContext';

interface QuickPanelHostProps {
  panels: QuickPanelDef[];
}

export function QuickPanelHost({ panels }: QuickPanelHostProps) {
  const { activePanel, closePanel } = useQuickPanel();
  const activeDef = panels.find(p => p.id === activePanel);

  // Esc closes only the panel — does NOT close Neural
  useEffect(() => {
    if (!activePanel) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closePanel();
      }
    };
    window.addEventListener('keydown', handler, { capture: true });
    return () => window.removeEventListener('keydown', handler, { capture: true });
  }, [activePanel, closePanel]);

  return (
    <AnimatePresence initial={false}>
      {activeDef && (
        <motion.div
          key={activeDef.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ type: 'spring', stiffness: 400, damping: 36, mass: 0.8 }}
          className="flex-1 h-full flex flex-col overflow-hidden relative"
          style={{ minWidth: 0 }}
        >
          {/* Panel body renders without any title bar or close button, directly embedded */}
          <div className="flex-1 min-h-0 overflow-hidden relative">
            <activeDef.component />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
