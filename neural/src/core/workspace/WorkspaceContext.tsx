import { createContext, useContext, useState, useEffect, ReactNode, useRef } from 'react';
import { 
  WorkspaceState, 
  WorkspaceActions, 
  WorkspaceProject, 
  RecentFile, 
  AIWorkspaceContext 
} from './types';
import { StoreProvider } from './StoreProvider';
import { GitProvider } from './GitProvider';
import { ServiceProvider } from './ServiceProvider';
import { invoke } from '@tauri-apps/api/core';

interface WorkspaceContextType extends WorkspaceState, WorkspaceActions {}

const WorkspaceContext = createContext<WorkspaceContextType | undefined>(undefined);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [activeProject, setActiveProjectState] = useState<WorkspaceProject | null>(null);
  const [recentProjects, setRecentProjects] = useState<WorkspaceProject[]>([]);
  
  const [git, setGit] = useState(GitProvider.getEmptyContext());
  const [services, setServices] = useState([]);
  const [recentFiles, setRecentFiles] = useState<RecentFile[]>([]);
  const [aiContext, setAiContext] = useState<AIWorkspaceContext>({
    currentTask: null,
    lastAction: null,
    summary: null
  });
  
  const [isLoading, setIsLoading] = useState(true);

  // Use refs to avoid closure staleness in intervals
  const activeProjectRef = useRef(activeProject);
  activeProjectRef.current = activeProject;

  const loadPersistedState = async () => {
    console.log('[WorkspaceContext] Initialization started...');
    
    // Safety timeout: forcefully clear loading state if initialization takes longer than 2 seconds
    const failsafeTimeout = setTimeout(() => {
      console.warn('[WorkspaceContext] Initialization took too long (>2s). Force clearing loading state.');
      setIsLoading(false);
    }, 2000);

    try {
      console.log('[WorkspaceContext] Loading from StoreProvider...');
      
      // Load all persisted state concurrently for speed
      const [storedActive, storedRecent, storedFiles, storedAI] = await Promise.all([
        StoreProvider.getActiveProject().catch(e => { console.error('Store error active:', e); return null; }),
        StoreProvider.getRecentProjects().catch(e => { console.error('Store error recent:', e); return []; }),
        StoreProvider.getRecentFiles().catch(e => { console.error('Store error files:', e); return []; }),
        StoreProvider.getAIContext().catch(e => { 
          console.error('Store error ai:', e); 
          return { currentTask: null, lastAction: null, summary: null }; 
        })
      ]);
      
      console.log('[WorkspaceContext] Loaded Active Project:', storedActive);

      if (storedActive) setActiveProjectState(storedActive);
      setRecentProjects(storedRecent);
      setRecentFiles(storedFiles);
      setAiContext(storedAI);

      // If we found an active project from cache, we can unblock the UI immediately
      if (storedActive) {
        setIsLoading(false);
        console.log('[WorkspaceContext] UI unblocked early from cache.');
      }

      if (!storedActive) {
        console.log('[WorkspaceContext] Scanning for projects as fallback...');
        const scanPaths = ['d:\\comeback\\new projs'];
        const projects = await invoke<{name: string, path: string, updated_at: number}[]>('scan_projects', { basePaths: scanPaths }).catch(e => {
          console.error('[WorkspaceContext] scan_projects invoke failed:', e);
          return [];
        });
        
        if (projects.length > 0) {
          const firstProj: WorkspaceProject = {
            name: projects[0].name,
            absolutePath: projects[0].path,
            isFavorite: false,
            lastOpened: Date.now()
          };
          setActiveProjectState(firstProj);
          await StoreProvider.setActiveProject(firstProj).catch(e => console.error('Failed to save fallback project:', e));
          console.log('[WorkspaceContext] Selected fallback project:', firstProj.name);
        }
      }
      console.log('[WorkspaceContext] Persistence loading completed successfully.');
    } catch (e) {
      console.error('[WorkspaceContext] Fatal error during load workspace context:', e);
    } finally {
      clearTimeout(failsafeTimeout);
      setIsLoading(false);
      console.log('[WorkspaceContext] UI Loading state cleared.');
    }
  };

  const refreshGit = async () => {
    const project = activeProjectRef.current;
    if (project) {
      const gitStat = await GitProvider.getStatus(project.absolutePath);
      setGit(gitStat);
    } else {
      setGit(GitProvider.getEmptyContext());
    }
  };

  const refreshServices = async () => {
    const project = activeProjectRef.current;
    if (project) {
      const activeServices = await ServiceProvider.getActiveServices(project.absolutePath);
      setServices(activeServices as any);
    } else {
      setServices([]);
    }
  };

  const refresh = async () => {
    await Promise.all([refreshGit(), refreshServices()]);
  };

  const setActiveProject = async (path: string) => {
    // Basic extraction of name from path
    const name = path.split('\\').pop() || path.split('/').pop() || 'Unknown';
    const newProject: WorkspaceProject = {
      name,
      absolutePath: path,
      isFavorite: false,
      lastOpened: Date.now()
    };
    setActiveProjectState(newProject);
    await StoreProvider.setActiveProject(newProject);
    
    // Add to recent projects
    setRecentProjects(prev => {
      const filtered = prev.filter(p => p.absolutePath !== path);
      const updated = [newProject, ...filtered].slice(0, 10);
      StoreProvider.setRecentProjects(updated).catch(console.error);
      return updated;
    });

    // We must manually trigger refresh after changing project
    // Wait a tick for the ref to update or pass the path directly.
    setTimeout(refresh, 50);
  };

  const addRecentFile = async (file: RecentFile) => {
    setRecentFiles(prev => {
      const filtered = prev.filter(f => f.absolutePath !== file.absolutePath);
      const updated = [file, ...filtered].slice(0, 20);
      StoreProvider.setRecentFiles(updated).catch(console.error);
      return updated;
    });
  };

  const setAITask = async (task: string) => {
    const newContext = { ...aiContext, currentTask: task };
    setAiContext(newContext);
    await StoreProvider.setAIContext(newContext);
  };

  // Initial Boot
  useEffect(() => {
    console.log('[WorkspaceContext] Mounting provider...');
    loadPersistedState().then(() => {
      console.log('[WorkspaceContext] Firing initial asynchronous refresh...');
      refresh().catch(err => console.error('[WorkspaceContext] Refresh failed:', err));
    });
  }, []);

  // Hybrid Polling
  useEffect(() => {
    const gitInterval = setInterval(() => {
      refreshGit();
    }, 5000);

    const servicesInterval = setInterval(() => {
      refreshServices();
    }, 3000);

    return () => {
      clearInterval(gitInterval);
      clearInterval(servicesInterval);
    };
  }, []); // Empty deps because we rely on activeProjectRef inside refresh functions

  const contextValue: WorkspaceContextType = {
    activeProject,
    recentProjects,
    git,
    services,
    recentFiles,
    aiContext,
    isLoading,
    
    setActiveProject,
    refresh,
    refreshGit,
    refreshServices,
    addRecentFile,
    setAITask
  };

  return (
    <WorkspaceContext.Provider value={contextValue}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspaceContext() {
  const context = useContext(WorkspaceContext);
  if (!context) {
    throw new Error('useWorkspaceContext must be used within a WorkspaceProvider');
  }
  return context;
}
