import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Play, Pause, Square, Coffee, Brain, Timer } from 'lucide-react';
import { useNavigation } from '../../core/NavigationContext';
import { Footer } from '../../components/Footer';

type TimerMode = 'pomodoro' | 'shortBreak' | 'longBreak';

export function FocusMode() {
  const [mode, setMode] = useState<TimerMode>('pomodoro');
  const [timeLeft, setTimeLeft] = useState(25 * 60);
  const [isActive, setIsActive] = useState(false);
  const { pop } = useNavigation();

  useEffect(() => {
    let interval: number | undefined;
    if (isActive && timeLeft > 0) {
      interval = window.setInterval(() => {
        setTimeLeft((time) => time - 1);
      }, 1000);
    } else if (timeLeft === 0) {
      setIsActive(false);
      // Optional: play sound here
    }
    return () => clearInterval(interval);
  }, [isActive, timeLeft]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        pop();
      } else if (e.code === 'Space') {
        setIsActive(a => !a);
      } else if (e.key === 'r') {
        resetTimer(mode);
      } else if (e.key === '1') {
        setMode('pomodoro');
        resetTimer('pomodoro');
      } else if (e.key === '2') {
        setMode('shortBreak');
        resetTimer('shortBreak');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mode, pop]);

  const resetTimer = (newMode: TimerMode) => {
    setIsActive(false);
    if (newMode === 'pomodoro') setTimeLeft(25 * 60);
    else if (newMode === 'shortBreak') setTimeLeft(5 * 60);
    else setTimeLeft(15 * 60);
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const progress = mode === 'pomodoro' ? 1 - timeLeft / (25 * 60) :
                   mode === 'shortBreak' ? 1 - timeLeft / (5 * 60) :
                   1 - timeLeft / (15 * 60);

  return (
    <div className="flex flex-col h-full w-full bg-windowBg/40 relative overflow-hidden">
      <div className="absolute top-0 left-0 w-full h-1 bg-border/30">
         <motion.div 
           className="h-full bg-blue-500" 
           initial={{ width: 0 }}
           animate={{ width: `${progress * 100}%` }}
           transition={{ ease: "linear" }}
         />
      </div>

      <div className="px-5 py-4 border-b border-border/60 shrink-0 mt-1 flex flex-col justify-center">
        <h2 className="text-[17px] font-semibold text-textMain tracking-tight flex items-center gap-2">
          <Brain size={18} className="text-blue-400" />
          Focus Mode
        </h2>
        <div className="text-[12px] text-textMuted mt-1">
          Space to toggle • R to reset • 1/2 for modes
        </div>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center relative">
         <motion.div 
           animate={{ scale: isActive ? 1.05 : 1 }}
           transition={{ type: 'spring', stiffness: 300, damping: 20 }}
           className="text-[80px] font-bold text-textMain font-mono tracking-tighter"
         >
           {formatTime(timeLeft)}
         </motion.div>

         <div className="flex gap-4 mt-8">
            <button 
              onClick={() => { setMode('pomodoro'); resetTimer('pomodoro'); }}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${mode === 'pomodoro' ? 'bg-blue-500/20 text-blue-400' : 'text-textMuted hover:bg-white/5'}`}
            >
              <Timer size={14} className="inline mr-2" /> Focus
            </button>
            <button 
              onClick={() => { setMode('shortBreak'); resetTimer('shortBreak'); }}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${mode === 'shortBreak' ? 'bg-emerald-500/20 text-emerald-400' : 'text-textMuted hover:bg-white/5'}`}
            >
              <Coffee size={14} className="inline mr-2" /> Break
            </button>
         </div>

         <div className="flex gap-6 mt-12">
            <button onClick={() => setIsActive(!isActive)} className="w-14 h-14 rounded-full bg-blue-500 hover:bg-blue-600 text-white flex items-center justify-center transition-colors shadow-lg shadow-blue-500/20">
              {isActive ? <Pause size={24} className="ml-0.5" fill="currentColor" /> : <Play size={24} className="ml-1" fill="currentColor" />}
            </button>
            <button onClick={() => resetTimer(mode)} className="w-14 h-14 rounded-full bg-surfaceHover hover:bg-white/10 text-textMain flex items-center justify-center transition-colors">
              <Square size={20} fill="currentColor" />
            </button>
         </div>
      </div>

      <Footer />
    </div>
  );
}
