import React, { createContext, useCallback, useContext, useState } from 'react';

export interface QuickPanelDef {
  id: string;
  title: string;
  icon: React.ElementType;
  defaultWidth?: number;            // px, defaults to 320
  keyboardShortcut?: string;        // display label, e.g. "⌘M"
  component: React.ComponentType;  // the panel body
}

interface QuickPanelContextType {
  activePanel: string | null;
  openPanel: (id: string) => void;
  closePanel: () => void;
  togglePanel: (id: string) => void;
  registerPanel: (def: QuickPanelDef) => void;
  getPanelDef: (id: string) => QuickPanelDef | undefined;
  registeredPanels: QuickPanelDef[];
}

const QuickPanelContext = createContext<QuickPanelContextType | undefined>(undefined);

export function QuickPanelProvider({ children }: { children: React.ReactNode }) {
  const [activePanel, setActivePanel] = useState<string | null>(null);
  const [panels, setPanels] = useState<QuickPanelDef[]>([]);

  const registerPanel = useCallback((def: QuickPanelDef) => {
    setPanels(prev => {
      if (prev.find(p => p.id === def.id)) return prev;
      return [...prev, def];
    });
  }, []);

  const openPanel = useCallback((id: string) => setActivePanel(id), []);
  const closePanel = useCallback(() => setActivePanel(null), []);
  const togglePanel = useCallback((id: string) => setActivePanel(prev => prev === id ? null : id), []);
  const getPanelDef = useCallback((id: string) => panels.find(p => p.id === id), [panels]);

  return (
    <QuickPanelContext.Provider value={{
      activePanel,
      openPanel,
      closePanel,
      togglePanel,
      registerPanel,
      getPanelDef,
      registeredPanels: panels,
    }}>
      {children}
    </QuickPanelContext.Provider>
  );
}

export function useQuickPanel() {
  const ctx = useContext(QuickPanelContext);
  if (!ctx) throw new Error('useQuickPanel must be used inside QuickPanelProvider');
  return ctx;
}
