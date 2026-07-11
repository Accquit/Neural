import { useState, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { ProjectDashboard } from '../../components/ProjectDashboard';
import { useNavigation } from '../../core/NavigationContext';

export function Continue() {
  const [project, setProject] = useState<{ path: string; name: string; updated_at: number } | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const { pop } = useNavigation();

  useEffect(() => {
    async function loadLastProject() {
      try {
        const scanPaths = ['d:\\comeback\\new projs'];
        const projects = await invoke<any[]>('scan_projects', { basePaths: scanPaths });
        if (projects.length > 0) {
          setProject(projects[0]);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    }
    loadLastProject();
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        pop();
      }
    };
    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [pop]);

  if (isLoading) {
    return (
      <div className="flex flex-col h-full w-full bg-windowBg/40 items-center justify-center text-textMuted text-sm">
        Locating workspace...
      </div>
    );
  }

  if (!project) {
    return (
      <div className="flex flex-col h-full w-full bg-windowBg/40 items-center justify-center text-textMuted text-sm">
        No recent workspace found.
      </div>
    );
  }

  return (
    <ProjectDashboard
      projectPath={project.path}
      projectName={project.name}
      lastActiveTimestamp={project.updated_at}
      enableAiMemory={true}
    />
  );
}

// Legacy alias
export { Continue as ContinueCommandView };
