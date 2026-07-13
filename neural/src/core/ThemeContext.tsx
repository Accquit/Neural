import React, { createContext, useContext, useEffect, useState } from 'react';

export type ThemeId = 
  | 'neural' 
  | 'amoled' 
  | 'midnight-blue' 
  | 'frost' 
  | 'catppuccin' 
  | 'dracula' 
  | 'hacker-green';

interface ThemeContextType {
  theme: ThemeId;
  setTheme: (theme: ThemeId) => void;
}

const ThemeContext = createContext<ThemeContextType>({
  theme: 'neural',
  setTheme: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeId>(() => {
    const saved = localStorage.getItem('neural-theme') as ThemeId;
    return saved || 'neural';
  });

  useEffect(() => {
    // Apply theme class to HTML element
    const html = document.documentElement;
    // Remove any existing theme classes
    html.className = html.className.replace(/theme-[a-z-]+/g, '').trim();
    
    if (theme !== 'neural') {
      html.classList.add(`theme-${theme}`);
    }
  }, [theme]);

  const setTheme = (newTheme: ThemeId) => {
    setThemeState(newTheme);
    localStorage.setItem('neural-theme', newTheme);
  };

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
