import React, { createContext, useContext, useState, ReactNode } from 'react';

export interface NavFrame {
  view: React.ElementType;
  title: string;
  /** breadcrumb label */
  label: string;
}

interface NavigationContextType {
  push: (frame: NavFrame) => void;
  pop: () => void;
  popToRoot: () => void;
  isRoot: boolean;
  stack: NavFrame[];
}

const NavigationContext = createContext<NavigationContextType | undefined>(undefined);

export function NavigationProvider({ children }: { children: ReactNode }) {
  const [stack, setStack] = useState<NavFrame[]>([]);

  const push = (frame: NavFrame) => setStack((prev) => [...prev, frame]);
  const pop = () => setStack((prev) => (prev.length > 0 ? prev.slice(0, -1) : prev));
  const popToRoot = () => setStack([]);
  const isRoot = stack.length === 0;

  return (
    <NavigationContext.Provider value={{ push, pop, popToRoot, isRoot, stack }}>
      {children}
    </NavigationContext.Provider>
  );
}

export function useNavigation() {
  const context = useContext(NavigationContext);
  if (!context) throw new Error('useNavigation must be used within NavigationProvider');
  return context;
}
