import { useState, useEffect, useRef } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { Search, Code } from 'lucide-react';
import { CommandItem } from '../../components/CommandItem';
import { Footer } from '../../components/Footer';
import { useNavigation } from '../../core/NavigationContext';
import { useWorkspaceContext } from '../../core/workspace/WorkspaceContext';

interface Project {
  name: string;
  path: string;
  updated_at: number;
}

export function ProjectManager() {
  const { setActiveProject } = useWorkspaceContext();
  const [query, setQuery] = useState('');
  const [projects, setProjects] = useState<Project[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const inputRef = useRef<HTMLInputElement>(null);
  const { pop } = useNavigation();

  useEffect(() => {
    // Scan specific paths - in a real app this would come from user settings
    const scanPaths = [
      'd:\\comeback\\new projs'
    ];
    
    invoke<Project[]>('scan_projects', { basePaths: scanPaths })
      .then((res) => {
        setProjects(res);
        setIsLoading(false);
      })
      .catch((err) => {
        console.error("Failed to scan projects:", err);
        setIsLoading(false);
      });
  }, []);

  const filteredProjects = projects.filter(p => 
    p.name.toLowerCase().includes(query.toLowerCase()) || 
    p.path.toLowerCase().includes(query.toLowerCase())
  );

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    const focusInput = () => inputRef.current?.focus();
    focusInput();
    window.addEventListener('app-focused', focusInput);
    return () => window.removeEventListener('app-focused', focusInput);
  }, []);

  const handleOpenProject = (path: string) => {
    invoke('open_in_vscode', { path }).catch(console.error);
    // Could hide the window here
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        pop();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex(prev => (prev < filteredProjects.length - 1 ? prev + 1 : prev));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex(prev => (prev > 0 ? prev - 1 : prev));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (filteredProjects[activeIndex]) {
          setActiveProject(filteredProjects[activeIndex].path);
          handleOpenProject(filteredProjects[activeIndex].path);
        }
      }
    };
    
    // Use capture phase to prevent App.tsx from hiding the window
    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [filteredProjects, activeIndex, pop]);

  return (
    <div className="flex flex-col h-full w-full bg-windowBg/40">
      <div className="flex items-center px-4 h-[52px] border-b border-border/60 shrink-0 mt-1">
        <Search size={18} strokeWidth={2} className="text-textMain/70 mr-3" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search projects..."
          className="flex-1 bg-transparent border-none outline-none text-[15px] placeholder-textMuted/60 text-textMain font-medium"
          spellCheck={false}
        />
      </div>
      
      <div className="flex-1 overflow-y-auto px-2 py-2 custom-scrollbar">
        {isLoading ? (
          <div className="flex items-center justify-center h-32 text-textMuted text-sm">
            Scanning workspaces...
          </div>
        ) : filteredProjects.length > 0 ? (
          <>
            <div className="px-3 py-1.5 text-[11px] font-semibold text-textMuted/80 tracking-wider uppercase">
              Projects
            </div>
            {filteredProjects.map((proj, idx) => (
              <CommandItem
                key={proj.path}
                id={proj.path}
                title={proj.name}
                subtitle={proj.path}
                icon={Code}
                active={idx === activeIndex}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => handleOpenProject(proj.path)}
              />
            ))}
          </>
        ) : (
          <div className="flex items-center justify-center h-32 text-textMuted text-sm">
            No projects found.
          </div>
        )}
      </div>
      
      <Footer />
    </div>
  );
}
