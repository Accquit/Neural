import { useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { GitBranch, Clock, FolderGit2, Play, Activity, Sparkles, ArrowRight } from 'lucide-react';
import { useNavigation } from '../../core/NavigationContext';
import { useWorkspaceContext } from '../../core/workspace/WorkspaceContext';
import { Footer } from '../../components/Footer';

export function Continue() {
  const { pop } = useNavigation();
  const { activeProject, git, services, aiContext, isLoading } = useWorkspaceContext();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        pop();
      } else if (e.key === 'ArrowDown') {
        // Handle navigation if needed
      } else if (e.key === 'Enter') {
        if (activeProject) {
          invoke('open_in_vscode', { path: activeProject.absolutePath }).catch(console.error);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [pop, activeProject]);

  if (isLoading || !activeProject) {
    return (
      <div className="flex flex-col h-full w-full bg-windowBg/40 items-center justify-center text-textMuted text-sm">
        <div className="animate-pulse flex flex-col items-center gap-4">
          <div className="w-8 h-8 border-2 border-purple-500 border-t-transparent rounded-full animate-spin"></div>
          <div>Loading Workspace Context...</div>
        </div>
      </div>
    );
  }

  // Formatting Last Active
  const lastActiveStr = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric', minute: 'numeric',
    month: 'short', day: 'numeric'
  }).format(new Date(activeProject.lastOpened));

  return (
    <div className="flex flex-col h-full w-full bg-windowBg/40 text-textMain">
      
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-5 border-b border-white/5 bg-white/[0.02]">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-purple-500/20 text-purple-400 rounded-xl">
            <FolderGit2 size={24} strokeWidth={2} />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white">{activeProject.name}</h1>
            <p className="text-xs text-textMuted/80 font-mono mt-1">{activeProject.absolutePath}</p>
          </div>
        </div>
        <button 
          onClick={() => invoke('open_in_vscode', { path: activeProject.absolutePath }).catch(console.error)}
          className="flex items-center gap-2 px-4 py-2 bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 rounded-lg text-sm font-semibold transition-colors border border-purple-500/20"
        >
          Resume Workspace <ArrowRight size={14} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar p-6">
        <div className="grid grid-cols-12 gap-6 max-w-5xl mx-auto">
          
          {/* Main Column */}
          <div className="col-span-8 flex flex-col gap-6">
            
            {/* Git Context */}
            <div className="bg-black/20 border border-white/5 rounded-xl p-5 shadow-sm">
              <div className="flex items-center gap-2 mb-4">
                <GitBranch size={16} className="text-emerald-400" />
                <h2 className="text-sm font-semibold">Git Context</h2>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div className="bg-white/5 rounded-lg p-3">
                  <div className="text-xs text-textMuted mb-1">Branch</div>
                  <div className="text-sm font-mono font-medium text-emerald-300 truncate">{git.branch || 'Unknown'}</div>
                </div>
                <div className="bg-white/5 rounded-lg p-3">
                  <div className="text-xs text-textMuted mb-1">Status</div>
                  <div className="text-sm font-medium">
                    {git.modifiedCount} modified, {git.stagedCount} staged
                  </div>
                </div>
                <div className="bg-white/5 rounded-lg p-3">
                  <div className="text-xs text-textMuted mb-1">Sync</div>
                  <div className="text-sm font-medium text-amber-300/80">
                    {git.ahead ? `↑${git.ahead}` : ''} {git.behind ? `↓${git.behind}` : ''} 
                    {!git.ahead && !git.behind ? 'Up to date' : ''}
                  </div>
                </div>
              </div>
            </div>

            {/* AI Context */}
            <div className="bg-black/20 border border-white/5 rounded-xl p-5 shadow-sm relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-purple-500/10 blur-3xl rounded-full translate-x-10 -translate-y-10"></div>
              <div className="flex items-center gap-2 mb-3 relative z-10">
                <Sparkles size={16} className="text-purple-400" />
                <h2 className="text-sm font-semibold">Current Task</h2>
              </div>
              <div className="relative z-10 text-sm text-textMain/80 leading-relaxed bg-white/[0.03] border border-white/5 p-4 rounded-lg">
                {aiContext.currentTask ? aiContext.currentTask : "No active task identified. AI context is ready."}
              </div>
            </div>
            
          </div>

          {/* Sidebar */}
          <div className="col-span-4 flex flex-col gap-6">
            
            {/* Session Info */}
            <div className="bg-black/20 border border-white/5 rounded-xl p-5">
              <div className="flex items-center gap-2 mb-4">
                <Clock size={16} className="text-blue-400" />
                <h2 className="text-sm font-semibold">Session</h2>
              </div>
              <div className="text-sm text-textMuted/90 flex items-center gap-2">
                Last active: <span className="text-textMain font-medium">{lastActiveStr}</span>
              </div>
            </div>

            {/* Services */}
            <div className="bg-black/20 border border-white/5 rounded-xl p-5 flex-1">
              <div className="flex items-center gap-2 mb-4">
                <Activity size={16} className="text-rose-400" />
                <h2 className="text-sm font-semibold">Services</h2>
              </div>
              {services.length === 0 ? (
                <div className="text-xs text-textMuted/60 italic flex flex-col items-center justify-center py-6 gap-2">
                  <Play size={16} className="opacity-50" />
                  No local services running
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {services.map((svc: any) => (
                    <div key={svc.id} className="flex items-center justify-between text-xs bg-white/5 p-2 rounded">
                      <span>{svc.name}</span>
                      <span className="text-emerald-400">Running</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

          </div>
        </div>
      </div>
      
      <Footer hint="Esc to close • Enter to resume workspace in VS Code" />
    </div>
  );
}

export { Continue as ContinueCommandView };
