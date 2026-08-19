import { useEffect, useMemo } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { message } from '@tauri-apps/plugin-dialog';
import { GitBranch, Clock, FolderGit2, Activity, ArrowRight, CheckCircle2, GitMerge, GitCommit, FileEdit, Cpu } from 'lucide-react';
import { useNavigation } from '../../core/NavigationContext';
import { useWorkspaceContext } from '../../core/workspace/WorkspaceContext';
import { Footer } from '../../components/Footer';
import { formatRelativeTime, truncatePath } from '../../lib/utils';
import { WorkspaceList } from '../Workspace/WorkspaceList';

export function Continue() {
  const { pop, push } = useNavigation();
  const { activeProject, git, services, aiContext, isLoading } = useWorkspaceContext();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        pop();
      } else if (e.key === 'Enter') {
        if (activeProject) {
          invoke('open_in_vscode', { path: activeProject.absolutePath }).catch((err) => {
            message(String(err), { title: 'Editor Error', kind: 'error' });
          });
        } else {
          push({ view: () => <WorkspaceList />, title: 'Projects', label: 'Projects' });
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [pop, activeProject, push]);

  const nextAction = useMemo(() => {
    if (git.conflictedCount > 0) return { label: 'Resolve Git Conflicts', icon: <GitMerge size={16} />, color: 'text-rose-400 hover:text-rose-300', bg: 'bg-rose-500/10 hover:bg-rose-500/20 border-rose-500/20' };
    if (git.stagedCount > 0) return { label: 'Commit Staged Changes', icon: <GitCommit size={16} />, color: 'text-emerald-400 hover:text-emerald-300', bg: 'bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-500/20' };
    if (git.modifiedCount > 0) return { label: 'Review Modified Files', icon: <FileEdit size={16} />, color: 'text-amber-400 hover:text-amber-300', bg: 'bg-amber-500/10 hover:bg-amber-500/20 border-amber-500/20' };
    return { label: 'Resume Workspace', icon: <ArrowRight size={16} />, color: 'text-purple-400 hover:text-purple-300', bg: 'bg-purple-500/10 hover:bg-purple-500/20 border-purple-500/20' };
  }, [git]);

  if (isLoading) {
    return (
      <div className="flex flex-col h-full w-full bg-windowBg/40 items-center justify-center text-textMuted text-sm">
        <div className="animate-pulse flex flex-col items-center gap-4">
          <div className="w-8 h-8 border-2 border-purple-500 border-t-transparent rounded-full animate-spin"></div>
          <div>Loading Workspace Context...</div>
        </div>
      </div>
    );
  }

  if (!activeProject) {
    return (
      <div className="flex flex-col h-full w-full bg-windowBg/40 items-center justify-center text-textMain text-center px-6">
        <FolderGit2 size={48} className="text-purple-500/50 mb-6" />
        <h2 className="text-xl font-bold mb-2">Welcome to Neural</h2>
        <p className="text-sm text-textMuted max-w-sm mb-8">
          Add a workspace folder to discover your projects, or open a project directly.
        </p>
        <div className="flex flex-col gap-3 w-full max-w-[240px]">
          <button 
            onClick={() => push({ view: () => <WorkspaceList />, title: 'Projects', label: 'Projects' })}
            className="flex items-center justify-center gap-2 px-4 py-2 bg-purple-500/10 hover:bg-purple-500/20 text-purple-400 border border-purple-500/20 rounded-lg text-sm font-medium transition-colors"
          >
            <FolderGit2 size={16} /> Browse Projects
          </button>
        </div>
      </div>
    );
  }

  const lastActiveStr = formatRelativeTime(activeProject.lastOpened);
  const displayPath = truncatePath(activeProject.absolutePath);

  const isGitClean = git.modifiedCount === 0 && git.stagedCount === 0 && git.conflictedCount === 0 && git.untrackedCount === 0;

  return (
    <div className="flex flex-col h-full w-full bg-windowBg/40 text-textMain">
      
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-5 border-b border-white/5 bg-gradient-to-b from-white/[0.04] to-transparent">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-purple-500/10 border border-purple-500/20 text-purple-400 rounded-xl">
            <FolderGit2 size={24} strokeWidth={2} />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white mb-0.5">{activeProject.name}</h1>
            <p className="text-xs text-textMuted/70 font-mono">{displayPath}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-textMuted/60 flex items-center gap-1.5 mr-2">
            <Clock size={12} /> {lastActiveStr}
          </span>
          <button 
            onClick={() => invoke('open_in_vscode', { path: activeProject.absolutePath }).catch((err) => {
              message(String(err), { title: 'Editor Error', kind: 'error' });
            })}
            className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 text-textMain rounded-lg text-sm font-medium transition-colors border border-white/10"
          >
            Open in Editor <ArrowRight size={14} className="opacity-70" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar p-6">
        <div className="grid grid-cols-12 gap-6 max-w-5xl mx-auto">
          
          {/* Main Column */}
          <div className="col-span-8 flex flex-col gap-6">
            
            {/* Next Action Engine */}
            <div className="bg-black/20 border border-white/5 rounded-xl p-5 relative overflow-hidden flex items-center justify-between group cursor-pointer transition-all hover:bg-black/30">
              <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 blur-3xl rounded-full translate-x-10 -translate-y-10 group-hover:bg-white/10 transition-colors"></div>
              <div>
                <div className="text-[10px] uppercase font-bold tracking-widest text-textMuted mb-1">Recommended Action</div>
                <div className="text-base font-semibold text-textMain">{nextAction.label}</div>
              </div>
              <div className={`p-3 rounded-xl border flex items-center justify-center transition-colors ${nextAction.bg} ${nextAction.color}`}>
                {nextAction.icon}
              </div>
            </div>

            {/* AI Context / Workspace Memory */}
            <div className="bg-black/20 border border-white/5 rounded-xl p-5 shadow-sm">
              <div className="flex items-center gap-2 mb-4 pb-3 border-b border-white/5">
                <BrainIcon />
                <h2 className="text-sm font-semibold">Workspace Memory</h2>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <span className="text-xs text-textMuted font-medium">Current Task</span>
                  <div className="text-sm text-textMain/90 bg-white/5 rounded-md p-2.5 min-h-[44px] flex items-center">
                    {aiContext.currentTask || <span className="text-textMuted/50 italic">No active task defined.</span>}
                  </div>
                </div>
                <div className="flex flex-col gap-1.5">
                  <span className="text-xs text-textMuted font-medium">Current Objective</span>
                  <div className="text-sm text-textMain/90 bg-white/5 rounded-md p-2.5 min-h-[44px] flex items-center">
                    <span className="text-textMuted/50 italic">Waiting for objective...</span>
                  </div>
                </div>
              </div>
              
              <div className="mt-4 flex flex-col gap-1.5">
                <span className="text-xs text-textMuted font-medium">Last AI Interaction</span>
                <div className="text-sm text-textMain/90 bg-white/5 rounded-md p-2.5">
                  {aiContext.lastAction || <span className="text-textMuted/50 italic">No recent AI activity.</span>}
                </div>
              </div>
            </div>
            
          </div>

          {/* Sidebar */}
          <div className="col-span-4 flex flex-col gap-6">
            
            {/* Git Context */}
            <div className="bg-black/20 border border-white/5 rounded-xl p-5">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <GitBranch size={16} className="text-emerald-400" />
                  <h2 className="text-sm font-semibold">Git Status</h2>
                </div>
                <span className="text-[10px] font-mono bg-emerald-500/10 text-emerald-400 px-2 py-0.5 rounded border border-emerald-500/20 truncate max-w-[100px]">
                  {git.branch || 'Unknown'}
                </span>
              </div>
              
              {isGitClean ? (
                <div className="flex flex-col items-center justify-center py-4 text-emerald-400/80 bg-emerald-500/5 rounded-lg border border-emerald-500/10">
                  <CheckCircle2 size={24} className="mb-2 opacity-80" />
                  <span className="text-xs font-medium">Clean working tree</span>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div className={`p-3 rounded-lg border flex flex-col ${git.modifiedCount > 0 ? 'bg-amber-500/10 border-amber-500/20' : 'bg-white/5 border-white/5'}`}>
                    <span className="text-xs text-textMuted mb-1">Modified</span>
                    <span className={`text-lg font-bold ${git.modifiedCount > 0 ? 'text-amber-400' : 'text-textMuted/50'}`}>{git.modifiedCount}</span>
                  </div>
                  <div className={`p-3 rounded-lg border flex flex-col ${git.stagedCount > 0 ? 'bg-emerald-500/10 border-emerald-500/20' : 'bg-white/5 border-white/5'}`}>
                    <span className="text-xs text-textMuted mb-1">Staged</span>
                    <span className={`text-lg font-bold ${git.stagedCount > 0 ? 'text-emerald-400' : 'text-textMuted/50'}`}>{git.stagedCount}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Services */}
            <div className="bg-black/20 border border-white/5 rounded-xl p-5 flex-1 flex flex-col">
              <div className="flex items-center gap-2 mb-4">
                <Activity size={16} className="text-rose-400" />
                <h2 className="text-sm font-semibold">Local Services</h2>
              </div>
              {services.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center py-4 bg-white/[0.02] rounded-lg border border-white/5 border-dashed">
                  <Cpu size={20} className="text-textMuted/40 mb-2" />
                  <span className="text-xs text-textMuted/70 font-medium">No services detected</span>
                  <button className="text-[10px] mt-2 text-rose-400/80 hover:text-rose-400 font-medium tracking-wide uppercase transition-colors">
                    Scan Environment
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {services.map((svc: any) => (
                    <div key={svc.id} className="flex items-center justify-between text-xs bg-white/5 p-2 rounded border border-white/5">
                      <span className="font-medium">{svc.name}</span>
                      <div className="flex items-center gap-1.5">
                        <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></div>
                        <span className="text-emerald-400">Running</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

          </div>
        </div>
      </div>
      
      <Footer hint="Esc to close • Enter to open project" />
    </div>
  );
}

function BrainIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-purple-400">
      <path d="M9.5 2A2.5 2.5 0 0 1 12 4.5v15a2.5 2.5 0 0 1-4.96.44 2.5 2.5 0 0 1-2.96-3.08 3 3 0 0 1-.34-5.58 2.5 2.5 0 0 1 1.32-4.24 2.5 2.5 0 0 1 1.98-3A2.5 2.5 0 0 1 9.5 2Z"/>
      <path d="M14.5 2A2.5 2.5 0 0 0 12 4.5v15a2.5 2.5 0 0 0 4.96.44 2.5 2.5 0 0 0 2.96-3.08 3 3 0 0 0 .34-5.58 2.5 2.5 0 0 0-1.32-4.24 2.5 2.5 0 0 0-1.98-3A2.5 2.5 0 0 0 14.5 2Z"/>
    </svg>
  );
}

export { Continue as ContinueCommandView };
