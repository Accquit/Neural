import { useState, useEffect, useRef, useMemo } from 'react';
import { Search, Code, FolderPlus, FolderOpen, X, Loader2, ChevronDown, ChevronRight } from 'lucide-react';
import { CommandItem } from '../../components/CommandItem';
import { Footer } from '../../components/Footer';
import { useNavigation } from '../../core/NavigationContext';
import { useWorkspaceContext } from '../../core/workspace/WorkspaceContext';
import { open } from '@tauri-apps/plugin-dialog';
import { truncatePath } from '../../lib/utils';
import { WorkspaceProject } from '../../core/workspace/types';
import { ProjectDashboard } from '../../components/ProjectDashboard';

type RenderItem = 
  | { type: 'action'; id: string; label: string; subtitle: string; icon: any; action: string }
  | { type: 'root-header'; id: string; root: string; count: number; isCollapsed: boolean }
  | { type: 'project'; id: string; project: WorkspaceProject; subtitle: string };

export function ProjectManager() {
  const { 
    setActiveProject, 
    discoveredProjects, 
    workspaceRoots, 
    addWorkspaceRoot, 
    removeWorkspaceRoot,
    isScanning 
  } = useWorkspaceContext();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [collapsedRoots, setCollapsedRoots] = useState<Set<string>>(new Set());
  const inputRef = useRef<HTMLInputElement>(null);
  const { pop, push } = useNavigation();

  const toggleRoot = (root: string) => {
    setCollapsedRoots(prev => {
      const next = new Set(prev);
      if (next.has(root)) next.delete(root);
      else next.add(root);
      return next;
    });
  };

  const renderItems = useMemo(() => {
    const items: RenderItem[] = [];

    if (query === '') {
      items.push({ type: 'action', id: 'add-root', label: 'Add Workspace Root...', subtitle: 'Scan a parent folder for projects', icon: FolderPlus, action: 'addRoot' });
      items.push({ type: 'action', id: 'open-folder', label: 'Open Folder...', subtitle: 'Open a single project folder', icon: FolderOpen, action: 'openFolder' });

      // Group projects by root
      const rootProjectsMap = new Map<string, WorkspaceProject[]>();
      workspaceRoots.forEach(root => rootProjectsMap.set(root, []));
      const otherProjects: WorkspaceProject[] = [];

      discoveredProjects.forEach(p => {
        let bestRoot = '';
        for (const root of workspaceRoots) {
          if (p.absolutePath.toLowerCase().startsWith(root.toLowerCase())) {
            if (root.length > bestRoot.length) {
              bestRoot = root;
            }
          }
        }
        if (bestRoot) {
          rootProjectsMap.get(bestRoot)!.push(p);
        } else {
          otherProjects.push(p);
        }
      });

      workspaceRoots.forEach(root => {
        const projs = rootProjectsMap.get(root) || [];
        const isCollapsed = collapsedRoots.has(root);
        
        items.push({ type: 'root-header', id: `root-${root}`, root, count: projs.length, isCollapsed });

        if (!isCollapsed) {
          projs.forEach(p => {
            items.push({ type: 'project', id: p.absolutePath, project: p, subtitle: truncatePath(p.absolutePath) });
          });
        }
      });

      if (otherProjects.length > 0) {
        otherProjects.forEach(p => {
          items.push({ type: 'project', id: p.absolutePath, project: p, subtitle: truncatePath(p.absolutePath) });
        });
      }

    } else {
      // Search mode
      const filtered = discoveredProjects.filter(p =>
        p.name.toLowerCase().includes(query.toLowerCase()) ||
        p.absolutePath.toLowerCase().includes(query.toLowerCase())
      );
      filtered.forEach(p => {
        let bestRoot = '';
        for (const root of workspaceRoots) {
          if (p.absolutePath.toLowerCase().startsWith(root.toLowerCase())) {
            if (root.length > bestRoot.length) {
              bestRoot = root;
            }
          }
        }
        const subtitle = bestRoot 
           ? `${truncatePath(bestRoot)} • ${p.absolutePath.substring(bestRoot.length).replace(/^\\|\//, '')}`
           : truncatePath(p.absolutePath);

        items.push({ type: 'project', id: p.absolutePath, project: p, subtitle });
      });
    }

    return items;
  }, [query, discoveredProjects, workspaceRoots, collapsedRoots]);

  const totalItems = renderItems.length;

  useEffect(() => setActiveIndex(0), [query]);

  useEffect(() => {
    if (activeIndex >= totalItems && totalItems > 0) {
      setActiveIndex(totalItems - 1);
    }
  }, [totalItems, activeIndex]);

  useEffect(() => {
    const focusInput = () => inputRef.current?.focus();
    focusInput();
    window.addEventListener('app-focused', focusInput);
    return () => window.removeEventListener('app-focused', focusInput);
  }, []);

  const handleSelectProject = async (project: WorkspaceProject) => {
    await setActiveProject(project.absolutePath);
    // Navigate to the project dashboard instead of just popping back
    push({
      view: () => <ProjectDashboard projectPath={project.absolutePath} projectName={project.name} enableAiMemory />,
      title: project.name,
      label: project.name,
    });
  };

  const handleAddWorkspaceRoot = async () => {
    try {
      const selected = await open({
        directory: true,
        multiple: false,
        title: 'Select Workspace Root',
      });
      if (selected && typeof selected === 'string') {
        await addWorkspaceRoot(selected);
      }
    } catch (err) {
      console.error('[ProjectManager] Failed to add workspace root:', err);
    }
  };

  const handleOpenOneOffFolder = async () => {
    try {
      const selected = await open({
        directory: true,
        multiple: false,
        title: 'Open Project Folder',
      });
      if (selected && typeof selected === 'string') {
        const name = selected.split('\\').pop() || selected.split('/').pop() || 'Project';
        await setActiveProject(selected);
        push({
          view: () => <ProjectDashboard projectPath={selected} projectName={name} enableAiMemory />,
          title: name,
          label: name,
        });
      }
    } catch (err) {
      console.error('[ProjectManager] Failed to open folder:', err);
    }
  };

  const handleAction = (action: string) => {
    if (action === 'addRoot') handleAddWorkspaceRoot();
    else if (action === 'openFolder') handleOpenOneOffFolder();
  };

  const handleItemSelect = (index: number) => {
    const item = renderItems[index];
    if (!item) return;

    if (item.type === 'action') {
      handleAction(item.action);
    } else if (item.type === 'project') {
      handleSelectProject(item.project);
    } else if (item.type === 'root-header') {
      toggleRoot(item.root);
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
        setActiveIndex(prev => (prev < totalItems - 1 ? prev + 1 : prev));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex(prev => (prev > 0 ? prev - 1 : prev));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        handleItemSelect(activeIndex);
      }
    };

    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [activeIndex, pop, totalItems, renderItems]);

  const hasProjects = discoveredProjects.length > 0;
  const hasRoots = workspaceRoots.length > 0;

  return (
    <div className="flex flex-col h-full w-full bg-windowBg/40">
      <div className="flex items-center px-4 h-[52px] border-b border-border/60 shrink-0 mt-1">
        <Search size={18} strokeWidth={2} className="text-textMain/70 mr-3" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder={hasProjects ? "Search projects..." : "Search..."}
          className="flex-1 bg-transparent border-none outline-none text-[15px] placeholder-textMuted/60 text-textMain font-medium"
          spellCheck={false}
        />
        {isScanning && (
          <Loader2 size={16} className="text-purple-400 animate-spin ml-2" />
        )}
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar p-2">
        {renderItems.length > 0 ? (
          renderItems.map((item, idx) => {
            const isActive = activeIndex === idx;
            if (item.type === 'action') {
              return (
                <CommandItem
                  key={item.id}
                  id={item.id}
                  title={item.label}
                  subtitle={item.subtitle}
                  icon={item.icon}
                  active={isActive}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => handleAction(item.action)}
                />
              );
            } else if (item.type === 'project') {
              return (
                <CommandItem
                  key={item.id}
                  id={item.id}
                  title={item.project.name}
                  subtitle={item.subtitle}
                  icon={Code}
                  active={isActive}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => handleSelectProject(item.project)}
                />
              );
            } else if (item.type === 'root-header') {
              return (
                <div
                  key={item.id}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => toggleRoot(item.root)}
                  className={`flex items-center justify-between px-3 py-2 mt-2 mb-1 rounded-md cursor-pointer transition-none select-none group ${isActive ? 'bg-surfaceHover' : 'bg-transparent'}`}
                >
                  <div className="flex items-center gap-2 text-xs text-textMuted/90 min-w-0 font-semibold tracking-wide uppercase">
                    {item.isCollapsed ? (
                      <ChevronRight size={14} className="text-textMuted/70" />
                    ) : (
                      <ChevronDown size={14} className="text-textMuted/70" />
                    )}
                    <span className="truncate">{truncatePath(item.root)}</span>
                    <span className="text-textMuted/50 font-normal normal-case ml-1">({item.count})</span>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      removeWorkspaceRoot(item.root);
                    }}
                    className={`opacity-0 group-hover:opacity-100 text-textMuted/50 hover:text-rose-400 transition-all p-1 rounded hover:bg-rose-500/10 ${isActive ? 'opacity-100' : ''}`}
                    title="Remove root"
                  >
                    <X size={14} />
                  </button>
                </div>
              );
            }
            return null;
          })
        ) : (
          query !== '' && (
            <div className="px-4 py-8 text-center text-textMuted text-sm">
              No projects found matching "{query}"
            </div>
          )
        )}

        {!hasProjects && query === '' && !hasRoots && !isScanning && (
          <div className="px-4 py-6 text-center">
            <FolderPlus size={32} className="text-purple-500/40 mx-auto mb-3" />
            <p className="text-sm text-textMuted mb-1">No workspace roots configured</p>
            <p className="text-xs text-textMuted/60">
              Add a workspace folder to discover your projects.
            </p>
          </div>
        )}
      </div>

      <Footer hint="↑↓ navigate • ↵ select/toggle • Esc back" />
    </div>
  );
}
