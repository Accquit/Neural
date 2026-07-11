import { useState, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { ClipboardList, Copy, Check } from 'lucide-react';
import { motion, Variants } from 'framer-motion';
import { CommandItem } from '../../components/CommandItem';
import { Footer } from '../../components/Footer';
import { useNavigation } from '../../core/NavigationContext';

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

export function ClipboardHistory() {
  const [history, setHistory] = useState<string[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const { pop } = useNavigation();

  useEffect(() => {
    let active = true;
    const fetchHistory = async () => {
      try {
        const hist = await invoke<string[]>('get_clipboard_history');
        if (active) setHistory(hist);
      } catch (e) {
        console.error(e);
      }
    };
    
    fetchHistory();
    const interval = setInterval(fetchHistory, 1000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  const copyToClipboard = async (text: string, index: number) => {
    try {
      await invoke('copy_to_clipboard', { text });
      setCopiedIndex(index);
      setTimeout(() => {
         setCopiedIndex(null);
         pop();
      }, 500);
    } catch (e) {
      console.error("Failed to copy", e);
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
        setActiveIndex(prev => (prev < history.length - 1 ? prev + 1 : prev));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex(prev => (prev > 0 ? prev - 1 : prev));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (history[activeIndex]) {
          copyToClipboard(history[activeIndex], activeIndex);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [history, activeIndex, pop]);

  return (
    <div className="flex flex-col h-full w-full bg-windowBg/40">
      <div className="px-5 py-4 border-b border-border/60 shrink-0 mt-1 flex flex-col justify-center">
        <h2 className="text-[17px] font-semibold text-textMain tracking-tight flex items-center gap-2">
          <ClipboardList size={18} className="text-amber-400" />
          Clipboard History
        </h2>
        <div className="text-[12px] text-textMuted mt-1">
          Recent copied items
        </div>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar p-2">
        {history.length > 0 ? (
           <motion.div variants={container} initial="hidden" animate="show" className="flex flex-col gap-1">
             {history.map((text, idx) => (
               <motion.div variants={item} key={idx}>
                 <CommandItem
                   id={`clip-${idx}`}
                   title={text.length > 60 ? text.slice(0, 60) + '...' : text}
                   subtitle={`${text.length} characters`}
                   icon={copiedIndex === idx ? Check : Copy}
                   active={idx === activeIndex}
                   onMouseEnter={() => setActiveIndex(idx)}
                   onClick={() => copyToClipboard(text, idx)}
                 />
               </motion.div>
             ))}
           </motion.div>
        ) : (
          <div className="flex h-full items-center justify-center text-textMuted text-sm">
            Clipboard history is empty.
          </div>
        )}
      </div>

      <Footer />
    </div>
  );
}
