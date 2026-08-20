import React, { useState, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { flushSync } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronRight, ArrowLeft } from 'lucide-react';
import { RootSearch } from './components/RootSearch';
import { NavigationProvider, useNavigation } from './core/NavigationContext';
import { QuickPanelProvider, useQuickPanel } from './core/QuickPanelContext';
import { WorkspaceProvider } from './core/workspace/WorkspaceContext';
import { QuickPanelHost } from './components/QuickPanelHost';
import { SPOTIFY_PANEL_DEF } from './quickpanels/SpotifyPanel';
import { getCurrentWindow } from '@tauri-apps/api/window';
import type { Transition } from 'framer-motion';

// ─── Window geometry ─────────────────────────────────────────────────────────
const LAUNCHER_W = 640;

// ─── All registered Quick Panels ─────────────────────────────────────────────
const REGISTERED_PANELS = [
  SPOTIFY_PANEL_DEF,
  // Future: GIT_PANEL_DEF, CLIPBOARD_PANEL_DEF, AI_PANEL_DEF …
];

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
  const { activePanel, togglePanel } = useQuickPanel();
  const [showLeftPanel, setShowLeftPanel] = useState(false);
  const [anchor, setAnchor] = useState<'left' | 'right'>('left');

  const showLeftPanelRef = React.useRef(false);
  showLeftPanelRef.current = showLeftPanel;

  const activePanelRef = React.useRef<string | null>(null);
  activePanelRef.current = activePanel;

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    async function listenForFocus() {
      try {
        const appWindow = getCurrentWindow();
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
      if (e.ctrlKey && e.key === 'm') {
        e.preventDefault();
        const opening = !activePanelRef.current;
        
        if (opening) {
          flushSync(() => {
            setAnchor('left');
            togglePanel('spotify');
          });
          invoke('update_window_bounds', { 
            hasLeft: showLeftPanelRef.current, 
            rightWidth: 320 
          }).catch(console.error);
        } else {
          flushSync(() => {
            setAnchor('left');
            togglePanel('spotify');
          });
        }
        return;
      }

      if (e.ctrlKey && e.key === 'l') {
        e.preventDefault();
        const opening = !showLeftPanelRef.current;
        const panelDef = REGISTERED_PANELS.find(p => p.id === activePanelRef.current);
        const rightW = activePanelRef.current ? (panelDef?.defaultWidth ?? 320) : 0;

        if (opening) {
          flushSync(() => {
            setAnchor('right');
            setShowLeftPanel(true);
          });
          invoke('update_window_bounds', { 
            hasLeft: true, 
            rightWidth: rightW 
          }).catch(console.error);
        } else {
          flushSync(() => {
            setAnchor('right');
            setShowLeftPanel(false);
          });
        }
        return;
      }

      if (e.key === 'Escape' && isRoot && !showLeftPanel && !activePanel) {
        e.preventDefault();
        try { await getCurrentWindow().hide(); } catch {}
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isRoot, togglePanel, showLeftPanel, activePanel]);

  const activePanelDef = REGISTERED_PANELS.find(p => p.id === activePanel);
  const rightPanelW = activePanel ? (activePanelDef?.defaultWidth ?? 320) : 0;
  const leftPanelW = showLeftPanel ? 300 : 0;
  const CurrentView = stack.length > 0 ? stack[stack.length - 1].view : null;

  return (
    <div className="absolute inset-0 overflow-hidden" onClick={(e) => { if (e.target === e.currentTarget) { getCurrentWindow().hide().catch(() => {}); } }}>
      <motion.div
        initial={false}
        animate={{ width: LAUNCHER_W + rightPanelW + leftPanelW }}
        transition={{ type: 'spring', stiffness: 400, damping: 35, mass: 0.9 }}
        onAnimationComplete={async () => {
          const panelDef = REGISTERED_PANELS.find(p => p.id === activePanelRef.current);
          const rightW = activePanelRef.current ? (panelDef?.defaultWidth ?? 320) : 0;
          invoke('update_window_bounds', { hasLeft: showLeftPanelRef.current, rightWidth: rightW }).catch(console.error);
        }}
        className={`absolute top-0 bottom-0 glass-panel flex flex-row overflow-hidden ${anchor === 'left' ? 'left-0' : 'right-0'}`}
        style={{ opacity: 1 }}
      >
        <AnimatePresence initial={false}>
          {showLeftPanel && (
            <motion.div
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 300, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 400, damping: 35, mass: 0.9 }}
              className="flex-shrink-0 h-full flex flex-col relative overflow-hidden"
            >
              <div className="flex-1 p-6 flex items-center justify-center whitespace-nowrap">
                <div className="text-textMuted/40 font-bold tracking-[0.2em] text-[10px] uppercase">
                  Left Panel Prototype
                </div>
              </div>
              <div className="absolute right-0 top-8 bottom-8 w-[1px]" style={{ background: 'linear-gradient(to bottom, transparent, var(--border), transparent)', opacity: 0.3 }} />
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex flex-col h-full flex-shrink-0 overflow-hidden relative" style={{ width: LAUNCHER_W }}>
          <AnimatePresence>
            {activePanel && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute right-0 top-8 bottom-8 w-[1px]"
                style={{ background: 'linear-gradient(to bottom, transparent, var(--border), transparent)', opacity: 0.3 }}
              />
            )}
          </AnimatePresence>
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
        </div>

        <QuickPanelHost panels={REGISTERED_PANELS} />
      </motion.div>
    </div>
  );
}

export class GlobalErrorBoundary extends React.Component<any, { hasError: boolean, error: any }> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error: any) {
    return { hasError: true, error };
  }
  render() {
    if (this.state.hasError) {
      console.error("FATAL UI CRASH:", this.state.error);
      return (
        <div style={{ backgroundColor: '#ff0000', color: 'white', position: 'absolute', inset: 0, zIndex: 9999, padding: '2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ fontWeight: 'bold', fontSize: '1.5rem', marginBottom: '1rem' }}>Fatal UI Crash</div>
          <pre style={{ fontSize: '0.75rem', backgroundColor: 'rgba(0,0,0,0.5)', padding: '1rem', borderRadius: '4px', maxWidth: '100%', overflow: 'auto', whiteSpace: 'pre-wrap' }}>{String(this.state.error?.stack || this.state.error)}</pre>
          <button onClick={() => window.location.reload()} style={{ marginTop: '1.5rem', padding: '0.5rem 1rem', backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: '4px' }}>Reload App</button>
        </div>
      );
    }
    return this.props.children;
  }
}

function App() {
  console.log("NEURAL APP MOUNTED - App.tsx");
  useEffect(() => {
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
    <WorkspaceProvider>
      <QuickPanelProvider>
        <NavigationProvider>
          <AppContent />
        </NavigationProvider>
      </QuickPanelProvider>
    </WorkspaceProvider>
  );
}

export default App;
