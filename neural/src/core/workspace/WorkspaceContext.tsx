import { createContext, useContext, useState, useEffect, ReactNode, useRef, useCallback } from 'react';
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
  const [workspaceRoots, setWorkspaceRootsState] = useState<string[]>([]);
  const [discoveredProjects, setDiscoveredProjectsState] = useState<WorkspaceProject[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  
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

  // ─── Scanning ────────────────────────────────────────────────────────────
  const scanWorkspaceRoots = useCallback(async (roots?: string[]) => {
    const rootsToScan = roots ?? workspaceRoots;
    if (rootsToScan.length === 0) {
      setDiscoveredProjectsState([]);
      StoreProvider.setDiscoveredProjects([]).catch(console.error);
      return;
    }

    console.log('[WorkspaceContext] Scanning workspace roots:', rootsToScan);
    setIsScanning(true);

    try {
      const rawProjects = await invoke<{name: string, path: string, updated_at: number}[]>(
        'scan_projects', 
        { basePaths: rootsToScan }
      );

      const projects: WorkspaceProject[] = rawProjects.map(p => ({
        name: p.name,
        absolutePath: p.path,
        isFavorite: false,
        lastOpened: p.updated_at * 1000, // convert seconds to ms
      }));

      console.log(`[WorkspaceContext] Discovered ${projects.length} projects`);
      setDiscoveredProjectsState(projects);
      StoreProvider.setDiscoveredProjects(projects).catch(console.error);
    } catch (err) {
      console.error('[WorkspaceContext] scan_projects failed:', err);
    } finally {
      setIsScanning(false);
    }
  }, [workspaceRoots]);

  // ─── Persistence Loading ────────────────────────────────────────────────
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
      const [storedActive, storedRecent, storedFiles, storedAI, storedRoots, storedDiscovered] = await Promise.all([
        StoreProvider.getActiveProject().catch(e => { console.error('Store error active:', e); return null; }),
        StoreProvider.getRecentProjects().catch(e => { console.error('Store error recent:', e); return []; }),
        StoreProvider.getRecentFiles().catch(e => { console.error('Store error files:', e); return []; }),
        StoreProvider.getAIContext().catch(e => { 
          console.error('Store error ai:', e); 
          return { currentTask: null, lastAction: null, summary: null }; 
        }),
        StoreProvider.getWorkspaceRoots().catch(e => { console.error('Store error roots:', e); return []; }),
        StoreProvider.getDiscoveredProjects().catch(e => { console.error('Store error discovered:', e); return []; }),
      ]);
      
      console.log('[WorkspaceContext] Loaded Active Project:', storedActive);
      console.log('[WorkspaceContext] Loaded Workspace Roots:', storedRoots);
      console.log('[WorkspaceContext] Loaded Discovered Projects:', storedDiscovered.length);

      // Verify the active project still exists
      let validActiveProject = null;
      if (storedActive) {
        const exists = await invoke<boolean>('check_path_exists', { path: storedActive.absolutePath }).catch(() => false);
        if (exists) {
          validActiveProject = storedActive;
        } else {
          console.warn('[WorkspaceContext] Active project path no longer exists:', storedActive.absolutePath);
          await StoreProvider.setActiveProject(null as any).catch(console.error);
        }
      }

      if (validActiveProject) setActiveProjectState(validActiveProject);
      setRecentProjects(storedRecent);
      setRecentFiles(storedFiles);
      setAiContext(storedAI);
      setWorkspaceRootsState(storedRoots);
      
      // Load cached discovered projects immediately for instant UI
      setDiscoveredProjectsState(storedDiscovered);

      // We clear the loading state as soon as possible
      setIsLoading(false);
      console.log('[WorkspaceContext] Persistence loading completed successfully.');
      
      // Then kick off a background rescan to refresh discovered projects
      if (storedRoots.length > 0) {
        // Use setTimeout so the UI renders the cached list first
        setTimeout(() => {
          scanWorkspaceRoots(storedRoots);
        }, 100);
      }
    } catch (e) {
      console.error('[WorkspaceContext] Fatal error during load workspace context:', e);
    } finally {
      clearTimeout(failsafeTimeout);
      setIsLoading(false);
      console.log('[WorkspaceContext] UI Loading state cleared.');
    }
  };

  // ─── Refresh Providers ──────────────────────────────────────────────────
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

  // ─── Actions ────────────────────────────────────────────────────────────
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

  const addWorkspaceRoot = async (path: string) => {
    console.log('[WorkspaceContext] Adding workspace root:', path);
    setWorkspaceRootsState(prev => {
      // Avoid duplicates
      if (prev.includes(path)) return prev;
      const updated = [...prev, path];
      StoreProvider.setWorkspaceRoots(updated).catch(console.error);
      // Trigger a scan with the new roots
      setTimeout(() => scanWorkspaceRoots(updated), 50);
      return updated;
    });
  };

  const removeWorkspaceRoot = async (path: string) => {
    console.log('[WorkspaceContext] Removing workspace root:', path);
    setWorkspaceRootsState(prev => {
      const updated = prev.filter(r => r !== path);
      StoreProvider.setWorkspaceRoots(updated).catch(console.error);
      // Re-scan with the remaining roots
      setTimeout(() => scanWorkspaceRoots(updated), 50);
      return updated;
    });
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
    workspaceRoots,
    discoveredProjects,
    isScanning,
    git,
    services,
    recentFiles,
    aiContext,
    isLoading,
    
    setActiveProject,
    addWorkspaceRoot,
    removeWorkspaceRoot,
    scanWorkspaceRoots: () => scanWorkspaceRoots(),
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
