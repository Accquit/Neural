import { Command, Settings, Sparkles } from 'lucide-react';

export function Header() {
  return (
    <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-surface/30 backdrop-blur-md">
      <div className="flex items-center space-x-3">
        <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-primary/20 text-primary border border-primary/30">
          <Command size={18} />
        </div>
        <span className="font-semibold text-sm tracking-wide text-textMain/90">Neural</span>
      </div>
      
      <div className="flex items-center space-x-4 text-xs font-medium text-textMuted">
        <div className="flex items-center space-x-1.5 px-2 py-1 rounded-md bg-surfaceHover border border-border/50">
          <Sparkles size={14} className="text-primary" />
          <span>Local AI</span>
        </div>
        
        <button className="p-1.5 rounded-md hover:bg-surfaceHover transition-colors focus:outline-none text-textMuted hover:text-textMain">
          <Settings size={16} />
        </button>
      </div>
    </div>
  );
}
