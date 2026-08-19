import { load, Store } from '@tauri-apps/plugin-store';
import { WorkspaceProject, RecentFile, AIWorkspaceContext } from './types';

let storeInstance: Store | null = null;

export const getStore = async (): Promise<Store> => {
  if (!storeInstance) {
    storeInstance = await load('workspace_context.json');
  }
  return storeInstance;
};

export const StoreProvider = {
  async getActiveProject(): Promise<WorkspaceProject | null> {
    const store = await getStore();
    return await store.get<WorkspaceProject | null>('activeProject') || null;
  },

  async setActiveProject(project: WorkspaceProject | null): Promise<void> {
    const store = await getStore();
    await store.set('activeProject', project);
    await store.save();
  },

  async getRecentProjects(): Promise<WorkspaceProject[]> {
    const store = await getStore();
    return await store.get<WorkspaceProject[]>('recentProjects') || [];
  },

  async setRecentProjects(projects: WorkspaceProject[]): Promise<void> {
    const store = await getStore();
    await store.set('recentProjects', projects);
    await store.save();
  },

  async getRecentFiles(): Promise<RecentFile[]> {
    const store = await getStore();
    return await store.get<RecentFile[]>('recentFiles') || [];
  },

  async setRecentFiles(files: RecentFile[]): Promise<void> {
    const store = await getStore();
    await store.set('recentFiles', files);
    await store.save();
  },

  async getAIContext(): Promise<AIWorkspaceContext> {
    const store = await getStore();
    return await store.get<AIWorkspaceContext>('aiContext') || { currentTask: null, lastAction: null, summary: null };
  },

  async setAIContext(ctx: AIWorkspaceContext): Promise<void> {
    const store = await getStore();
    await store.set('aiContext', ctx);
    await store.save();
  },

  async getWorkspaceRoots(): Promise<string[]> {
    const store = await getStore();
    return await store.get<string[]>('workspaceRoots') || [];
  },

  async setWorkspaceRoots(roots: string[]): Promise<void> {
    const store = await getStore();
    await store.set('workspaceRoots', roots);
    await store.save();
  },

  async getDiscoveredProjects(): Promise<WorkspaceProject[]> {
    const store = await getStore();
    return await store.get<WorkspaceProject[]>('discoveredProjects') || [];
  },

  async setDiscoveredProjects(projects: WorkspaceProject[]): Promise<void> {
    const store = await getStore();
    await store.set('discoveredProjects', projects);
    await store.save();
  }
};
