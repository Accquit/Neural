import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronRight, ArrowLeft } from 'lucide-react';
import { RootSearch } from './components/RootSearch';
import { NavigationProvider, useNavigation } from './core/NavigationContext';
import { getCurrentWindow } from '@tauri-apps/api/window';
import type { Transition } from 'framer-motion';

const slideTransition: Transition = {
  duration: 0.18,
  ease: [0.22, 1, 0.36, 1] as any,
};

const slideIn = {
  initial: { opacity: 0, x: 24 },
  animate: { opacity: 1, x: 0 },
  exit:    { opacity: 0, x: -16 },
  transition: slideTransition,
};

function Breadcrumbs() {
  const { stack, pop, popToRoot } = useNavigation();
  if (stack.length === 0) return null;

  return (
    <div className="flex items-center gap-1.5 px-4 py-2 border-b border-border/40 shrink-0 bg-windowBg/60">
      <button
        onClick={pop}
        className="flex items-center justify-center w-5 h-5 rounded hover:bg-white/10 transition-colors text-textMuted/70 hover:text-textMain"
      >
        <ArrowLeft size={13} strokeWidth={2} />
      </button>
      <button
        onClick={popToRoot}
        className="text-[12px] text-textMuted/60 hover:text-textMuted transition-colors font-medium"
      >
        Neural
      </button>
      {stack.map((frame, idx) => (
        <span key={idx} className="flex items-center gap-1.5">
          <ChevronRight size={11} className="text-textMuted/30" />
          <span className={`text-[12px] font-medium ${idx === stack.length - 1 ? 'text-textMain' : 'text-textMuted/60 cursor-pointer hover:text-textMuted'}`}>
            {frame.label}
          </span>
        </span>
      ))}
    </div>
  );
}

function AppContent() {
  const { stack, isRoot } = useNavigation();

  useEffect(() => {
    let unlisten: (() => void) | undefined;

    async function listenForFocus() {
      try {
        const appWindow = getCurrentWindow();
        // When the window gains focus (shown via Ctrl+Space), dispatch event
        // so RootSearch can re-focus the input and optionally reset state.
        unlisten = await appWindow.onFocusChanged(({ payload: focused }) => {
          if (focused) window.dispatchEvent(new CustomEvent('app-focused'));
        });
      } catch (err) {
        console.error('Failed to attach focus listener:', err);
      }
    }

    listenForFocus();
    return () => { if (unlisten) unlisten(); };
  }, []);

  useEffect(() => {
    const handleKeyDown = async (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isRoot) {
        e.preventDefault();
        try { await getCurrentWindow().hide(); } catch {}
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isRoot]);

  const CurrentView = stack.length > 0 ? stack[stack.length - 1].view : null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] as any }}
      className="w-full h-full flex flex-col glass-panel overflow-hidden relative"
    >
      <Breadcrumbs />

      <div className="relative flex-1 min-h-0 overflow-hidden">
        <AnimatePresence mode="popLayout" initial={false}>
          {isRoot ? (
            <motion.div key="root" {...slideIn} className="absolute inset-0">
              <RootSearch />
            </motion.div>
          ) : (
            <motion.div key={stack[stack.length - 1]?.title ?? 'view'} {...slideIn} className="absolute inset-0">
              {CurrentView && <CurrentView />}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

class GlobalErrorBoundary extends React.Component<any, { hasError: boolean, error: any }> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error: any) {
    return { hasError: true, error };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col h-full w-full bg-windowBg/90 p-8 items-center justify-center text-white z-50 absolute inset-0">
          <div className="text-red-500 font-bold text-xl mb-4">Fatal UI Crash</div>
          <pre className="text-xs bg-black/50 p-4 rounded max-w-full overflow-auto whitespace-pre-wrap">{String(this.state.error?.stack || this.state.error)}</pre>
          <button onClick={() => window.location.reload()} className="mt-6 px-4 py-2 bg-white/10 rounded hover:bg-white/20">Reload App</button>
        </div>
      );
    }
    return this.props.children;
  }
}

function App() {
  useEffect(() => {
    // Intercept OAuth callback
    if (window.location.search.includes('code=')) {
      const urlParams = new URLSearchParams(window.location.search);
      const code = urlParams.get('code');
      if (code) {
        localStorage.setItem('spotify_oauth_code', code);
        import('@tauri-apps/api/window')
          .then(({ getCurrentWindow }) => getCurrentWindow().close())
          .catch(() => window.close());
      }
    }
  }, []);

  if (window.location.search.includes('code=')) {
    return (
      <div className="w-full h-full bg-[#1DB954] flex flex-col items-center justify-center text-white text-center p-8">
        <div className="font-bold text-2xl mb-2">Authenticated!</div>
        <div className="opacity-80">You can safely close this window.</div>
      </div>
    );
  }

  return (
    <GlobalErrorBoundary>
      <NavigationProvider>
        <AppContent />
      </NavigationProvider>
    </GlobalErrorBoundary>
  );
}

export default App;
