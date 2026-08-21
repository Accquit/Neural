import { useState, useEffect } from 'react';
import { Clock, Code, FolderGit2 } from 'lucide-react';
import { CommandItem } from '../../components/CommandItem';
import { Footer } from '../../components/Footer';
import { useNavigation } from '../../core/NavigationContext';
import { useWorkspaceContext } from '../../core/workspace/WorkspaceContext';
import { ProjectDashboard } from '../../components/ProjectDashboard';
import { truncatePath, formatRelativeTime } from '../../lib/utils';
import { WorkspaceProject } from '../../core/workspace/types';

export function RecentProjects() {
  const { recentProjects, setActiveProject } = useWorkspaceContext();
  const { pop, push } = useNavigation();
  const [activeIndex, setActiveIndex] = useState(0);

  const totalItems = recentProjects.length;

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
        if (recentProjects[activeIndex]) {
          handleSelectProject(recentProjects[activeIndex]);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [activeIndex, pop, totalItems, recentProjects]);

  const handleSelectProject = async (project: WorkspaceProject) => {
    await setActiveProject(project.absolutePath);
    push({
      view: () => <ProjectDashboard projectPath={project.absolutePath} projectName={project.name} enableAiMemory />,
      title: project.name,
      label: project.name,
    });
  };

  return (
    <div className="flex flex-col h-full w-full bg-windowBg/40">
      <div className="flex items-center gap-3 px-5 py-4 border-b border-border/60 shrink-0 mt-1">
        <Clock size={18} className="text-textMuted/70" />
        <h2 className="text-[15px] font-semibold text-textMain tracking-tight">Recent Projects</h2>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar p-2">
        {recentProjects.length > 0 ? (
          recentProjects.map((project, idx) => {
            const isActive = activeIndex === idx;
            return (
              <CommandItem
                key={project.absolutePath}
                id={project.absolutePath}
                title={project.name}
                subtitle={`${truncatePath(project.absolutePath)} • ${formatRelativeTime(project.lastOpened)}`}
                icon={Code}
                active={isActive}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => handleSelectProject(project)}
              />
            );
          })
        ) : (
          <div className="px-4 py-12 text-center">
            <FolderGit2 size={32} className="text-textMuted/30 mx-auto mb-3" />
            <p className="text-sm text-textMuted mb-1">No recent projects</p>
            <p className="text-xs text-textMuted/60">
              Projects you open will appear here.
            </p>
          </div>
        )}
      </div>

      <Footer hint="↑↓ navigate • ↵ open project • Esc back" />
    </div>
  );
}
