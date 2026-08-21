import { useWorkspaceContext } from '../../core/workspace/WorkspaceContext';
import { useNavigation } from '../../core/NavigationContext';
import { ProjectDashboard } from '../../components/ProjectDashboard';
import { WorkspaceList } from './WorkspaceList';
import { FolderGit2 } from 'lucide-react';

/**
 * Context-aware wrapper that renders ProjectDashboard for the current active project,
 * or shows a prompt to select a project if none is active.
 * Used by the "Workspace Dashboard" command in the command registry.
 */
export function ActiveProjectDashboard() {
  const { activeProject, isLoading } = useWorkspaceContext();
  const { push } = useNavigation();

  if (isLoading) {
    return (
      <div className="flex flex-col h-full w-full items-center justify-center text-textMuted text-sm">
        <div className="animate-pulse flex flex-col items-center gap-4">
          <div className="w-8 h-8 border-2 border-purple-500 border-t-transparent rounded-full animate-spin"></div>
          <div>Loading workspace...</div>
        </div>
      </div>
    );
  }

  if (!activeProject) {
    return (
      <div className="flex flex-col h-full w-full items-center justify-center text-textMain text-center px-6">
        <FolderGit2 size={48} className="text-purple-500/50 mb-6" />
        <h2 className="text-xl font-bold mb-2">No Active Project</h2>
        <p className="text-sm text-textMuted max-w-sm mb-8">
          Select a project first to view its dashboard.
        </p>
        <button
          onClick={() => push({ view: WorkspaceList, title: 'Projects', label: 'Projects' })}
          className="flex items-center justify-center gap-2 px-4 py-2 bg-purple-500/10 hover:bg-purple-500/20 text-purple-400 border border-purple-500/20 rounded-lg text-sm font-medium transition-colors"
        >
          <FolderGit2 size={16} /> Browse Projects
        </button>
      </div>
    );
  }

  return (
    <ProjectDashboard
      projectPath={activeProject.absolutePath}
      projectName={activeProject.name}
      lastActiveTimestamp={activeProject.lastOpened}
      enableAiMemory
    />
  );
}
