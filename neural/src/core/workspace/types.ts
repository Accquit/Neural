export interface WorkspaceProject {
  name: string;
  absolutePath: string;
  isFavorite: boolean;
  lastOpened: number;
}

export interface GitContext {
  isRepo: boolean;
  branch: string | null;
  modifiedCount: number;
  stagedCount: number;
  untrackedCount: number;
  conflictedCount: number;
  ahead: number | null;
  behind: number | null;
  // We can still store the raw arrays for modules that need them, 
  // but counts are useful for top-level dashboards.
  modifiedFiles: string[];
  stagedFiles: string[];
  untrackedFiles: string[];
  conflictedFiles: string[];
}

export interface ServiceContext {
  id: string;
  name: string;
  status: 'running' | 'stopped' | 'error';
  port?: number;
  pid?: number;
}

export interface RecentFile {
  filename: string;
  absolutePath: string;
  lastOpened: number;
}

export interface AIWorkspaceContext {
  currentTask: string | null;
  lastAction: string | null;
  summary: string | null;
}

export interface WorkspaceState {
  // Project
  activeProject: WorkspaceProject | null;
  recentProjects: WorkspaceProject[];
  
  // Workspace Roots & Discovery
  workspaceRoots: string[];
  discoveredProjects: WorkspaceProject[];
  isScanning: boolean;
  
  // Ephemeral State
  git: GitContext;
  services: ServiceContext[];
  recentFiles: RecentFile[];
  aiContext: AIWorkspaceContext;
  
  // UI / Metadata
  isLoading: boolean;
}

export interface WorkspaceActions {
  setActiveProject: (path: string) => Promise<void>;
  addWorkspaceRoot: (path: string) => Promise<void>;
  removeWorkspaceRoot: (path: string) => Promise<void>;
  scanWorkspaceRoots: () => Promise<void>;
  refresh: () => Promise<void>;
  refreshGit: () => Promise<void>;
  refreshServices: () => Promise<void>;
  addRecentFile: (file: RecentFile) => Promise<void>;
  setAITask: (task: string) => Promise<void>;
}
