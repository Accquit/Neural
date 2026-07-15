import { useState, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { GitBranch, FileEdit, CheckCircle2, HelpCircle, AlertTriangle, ArrowUp, ArrowDown, Sparkles, Loader2 } from 'lucide-react';
import { Footer } from '../../components/Footer';
import { useNavigation } from '../../core/NavigationContext';
import { GitDiffViewer } from './GitDiffViewer';
import { cn } from '../../lib/utils';
import { AIService } from '../../core/ai/AIService';

interface GitStatusResponse {
  is_repo: boolean;
  repo_name: string | null;
  branch: string | null;
  ahead: number | null;
  behind: number | null;
  modified: string[];
  staged: string[];
  untracked: string[];
  conflicted: string[];
}

interface Project {
  name: string;
  path: string;
  updated_at: number;
}

export function GitStatus() {
  const [status, setStatus] = useState<GitStatusResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeRepoPath, setActiveRepoPath] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const { pop, push } = useNavigation();

  const [isCommitOpen, setIsCommitOpen] = useState(false);
  const [commitMessage, setCommitMessage] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [isGeneratingCommit, setIsGeneratingCommit] = useState(false);

  const generateAICommit = async () => {
    if (!activeRepoPath || isGeneratingCommit) return;
    setIsGeneratingCommit(true);
    setCommitMessage("Generating...");
    
    try {
      const diffString = await invoke<string>('get_staged_diff_string', { repoPath: activeRepoPath });
      
      if (!diffString || diffString.trim() === '') {
        setCommitMessage("");
        setToastMsg("No staged changes to generate a message for.");
        setIsGeneratingCommit(false);
        return;
      }
      
      const prompt = `You are an expert developer. Generate a concise Conventional Commit message based on the following diff. 
Do not include any explanations, markdown formatting, or quotes. Output ONLY the commit message itself.
Use one of the standard prefixes: feat, fix, refactor, docs, style, perf, test, build, ci, chore.

Diff:
${diffString}`;
      
      const response = await AIService.generateText(prompt);
      let msg = response.text.trim();
      
      msg = msg.replace(/^```(\w+)?\n/, '').replace(/\n```$/, '').trim();
      msg = msg.replace(/^["'](.*)["']$/, '$1');
      
      setCommitMessage(msg);
    } catch (err: any) {
      console.error(err);
      setCommitMessage("");
      setToastMsg("Failed to generate AI commit: " + err.message);
    } finally {
      setIsGeneratingCommit(false);
    }
  };

  const loadStatus = async () => {
    try {
      const scanPaths = ['d:\\comeback\\new projs'];
      const projects = await invoke<Project[]>('scan_projects', { basePaths: scanPaths });
      
      if (projects.length > 0) {
        const currentProject = projects[0];
        setActiveRepoPath(currentProject.path);
        const gitStat = await invoke<GitStatusResponse>('get_git_status', { path: currentProject.path });
        setStatus(gitStat);
      } else {
        setStatus({
          is_repo: false,
          repo_name: null,
          branch: null,
          ahead: null,
          behind: null,
          modified: [],
          staged: [],
          untracked: [],
          conflicted: []
        });
      }
    } catch (err) {
      console.error("Failed to load git status:", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadStatus();
    
    // Auto-refresh every 2 seconds to keep it live
    const interval = setInterval(loadStatus, 2000);
    return () => clearInterval(interval);
  }, []);

  const flattenedFiles = status ? [
    ...status.conflicted.map(f => ({ file: f, category: 'Conflicted' })),
    ...status.staged.map(f => ({ file: f, category: 'Staged' })),
    ...status.modified.map(f => ({ file: f, category: 'Modified' })),
    ...status.untracked.map(f => ({ file: f, category: 'Untracked' }))
  ] : [];

  useEffect(() => {
    if (toastMsg) {
      const t = setTimeout(() => setToastMsg(null), 3000);
      return () => clearTimeout(t);
    }
  }, [toastMsg]);

  useEffect(() => {
    const handleKeyDown = async (e: KeyboardEvent) => {
      if (isCommitOpen) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setIsCommitOpen(false);
          setCommitMessage('');
        } else if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          if (commitMessage.trim() && activeRepoPath && !isGeneratingCommit) {
            try {
              await invoke('commit', { repoPath: activeRepoPath, message: commitMessage.trim() });
              setIsCommitOpen(false);
              setCommitMessage('');
              setToastMsg("Committed successfully");
              loadStatus();
            } catch (err) {
              console.error(err);
              setToastMsg("Commit failed");
            }
          }
        } else if (e.ctrlKey && e.key.toLowerCase() === 'g') {
          e.preventDefault();
          generateAICommit();
        }
        return; // Don't process other keys when dialog is open
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        pop();
        return;
      }

      if (e.ctrlKey && e.key === 'Enter') {
        e.preventDefault();
        if (status?.staged && status.staged.length > 0) {
          setIsCommitOpen(true);
        } else {
          setToastMsg("Nothing staged to commit");
        }
        return;
      }

      if (e.ctrlKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        if (activeRepoPath) {
          await invoke('stage_all', { repoPath: activeRepoPath });
          loadStatus();
          setToastMsg("Staged all changes");
        }
        return;
      }
      
      if (flattenedFiles.length > 0) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          setActiveIndex(i => Math.min(i + 1, flattenedFiles.length - 1));
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          setActiveIndex(i => Math.max(i - 1, 0));
        } else if (e.key === ' ') {
          e.preventDefault();
          const activeItem = flattenedFiles[activeIndex];
          if (activeItem && activeRepoPath) {
            if (activeItem.category === 'Modified' || activeItem.category === 'Untracked') {
              await invoke('stage_file', { repoPath: activeRepoPath, filePath: activeItem.file });
              loadStatus();
            } else if (activeItem.category === 'Staged') {
              await invoke('unstage_file', { repoPath: activeRepoPath, filePath: activeItem.file });
              loadStatus();
            }
          }
        } else if (e.key === 'Enter') {
          e.preventDefault();
          const activeItem = flattenedFiles[activeIndex];
          if (activeItem && (activeItem.category === 'Modified' || activeItem.category === 'Staged')) {
            if (activeRepoPath) {
              push({
                view: () => <GitDiffViewer repoPath={activeRepoPath!} filePath={activeItem.file} isStaged={activeItem.category === 'Staged'} />,
                title: activeItem.file,
                label: 'Diff'
              });
            }
          }
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pop, push, flattenedFiles, activeIndex, activeRepoPath, isCommitOpen, commitMessage, status, isGeneratingCommit]);

  // Adjust activeIndex if items change and it goes out of bounds
  useEffect(() => {
    if (flattenedFiles.length > 0 && activeIndex >= flattenedFiles.length) {
      setActiveIndex(Math.max(0, flattenedFiles.length - 1));
    }
  }, [flattenedFiles.length, activeIndex]);

  if (isLoading && !status) {
    return (
      <div className="flex flex-col h-full w-full bg-windowBg/40">
        <div className="flex items-center px-4 h-[52px] border-b border-border/60 shrink-0 mt-1 gap-3">
          <GitBranch size={16} strokeWidth={2} className="text-textMain/70 shrink-0" />
          <span className="text-[13px] font-semibold text-textMain/80">Git Status</span>
        </div>
        <div className="flex-1 flex items-center justify-center">
          <div className="text-[13px] text-textMuted animate-pulse">Scanning repository...</div>
        </div>
        <Footer hint="Escape to go back" />
      </div>
    );
  }

  if (!status?.is_repo) {
    return (
      <div className="flex flex-col h-full w-full bg-windowBg/40">
        <div className="flex items-center px-4 h-[52px] border-b border-border/60 shrink-0 mt-1 gap-3">
          <GitBranch size={16} strokeWidth={2} className="text-textMain/70 shrink-0" />
          <span className="text-[13px] font-semibold text-textMain/80">Git Status</span>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center opacity-70">
          <GitBranch size={48} strokeWidth={1} className="text-textMuted/50 mb-4" />
          <div className="text-[14px] text-textMain font-medium">No Git repository detected.</div>
          <div className="text-[12px] text-textMuted mt-1">The current workspace is not tracked by Git.</div>
        </div>
        <Footer hint="Escape to go back" />
      </div>
    );
  }

  let currentOffset = 0;
  const renderFileList = (title: string, Icon: any, color: string, files: string[]) => {
    if (files.length === 0) return null;
    const startIndex = currentOffset;
    currentOffset += files.length;

    return (
      <div className="mb-6" key={title}>
        <div className={`flex items-center gap-2 mb-3 ${color}`}>
          <Icon size={14} strokeWidth={2.5} />
          <h4 className="text-[11px] font-bold uppercase tracking-wider">{title}</h4>
          <div className="bg-white/10 px-1.5 py-0.5 rounded text-[9px] font-mono leading-none ml-1">{files.length}</div>
        </div>
        <div className="space-y-1">
          {files.map((file, idx) => {
            const globalIndex = startIndex + idx;
            const isActive = globalIndex === activeIndex;
            return (
              <div 
                key={file}
                onClick={() => {
                  setActiveIndex(globalIndex);
                  if (title === 'Modified' || title === 'Staged') {
                    if (activeRepoPath) {
                      push({
                        view: () => <GitDiffViewer repoPath={activeRepoPath} filePath={file} isStaged={title === 'Staged'} />,
                        title: file,
                        label: 'Diff'
                      });
                    }
                  }
                }}
                className={cn(
                  'flex items-center px-3 py-1.5 rounded-lg border text-[12px] font-mono transition-colors duration-100 cursor-pointer',
                  isActive ? 'bg-white/10 border-white/20 text-textMain' : 'bg-white/5 border-white/5 text-textMain/80 hover:bg-white/10'
                )}
              >
                <span className={`mr-3 font-bold ${color}`}>{title === 'Modified' ? 'M' : title === 'Staged' ? '✓' : title === 'Conflicted' ? '!' : '?'}</span>
                <span className="truncate">{file}</span>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full w-full bg-windowBg/40">
      <div className="flex items-center justify-between px-4 h-[52px] border-b border-border/60 shrink-0 mt-1">
        <div className="flex items-center gap-3">
          <GitBranch size={16} strokeWidth={2} className="text-emerald-400 shrink-0" />
          <span className="text-[13px] font-semibold text-textMain/80">{status.repo_name || 'Repository'}</span>
        </div>
        {status.branch && (
          <div className="flex items-center gap-3 px-3 py-1 bg-emerald-500/10 border border-emerald-500/20 rounded-md">
            <span className="text-[12px] font-medium text-emerald-400">{status.branch}</span>
            {(status.ahead || status.behind) ? (
              <div className="flex items-center gap-2 border-l border-emerald-500/30 pl-3">
                {status.ahead ? (
                  <div className="flex items-center gap-1 text-[11px] text-emerald-400/80 font-mono">
                    <ArrowUp size={12} /> {status.ahead}
                  </div>
                ) : null}
                {status.behind ? (
                  <div className="flex items-center gap-1 text-[11px] text-rose-400/80 font-mono">
                    <ArrowDown size={12} /> {status.behind}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar p-6">
        
        {/* Summary Stats */}
        <div className="grid grid-cols-4 gap-3 mb-8">
          <div className="flex flex-col bg-white/5 border border-white/5 rounded-xl p-3">
            <span className="text-[11px] text-textMuted font-medium mb-1">Modified</span>
            <span className="text-lg font-semibold text-amber-400/90">{status.modified.length}</span>
          </div>
          <div className="flex flex-col bg-white/5 border border-white/5 rounded-xl p-3">
            <span className="text-[11px] text-textMuted font-medium mb-1">Staged</span>
            <span className="text-lg font-semibold text-emerald-400/90">{status.staged.length}</span>
          </div>
          <div className="flex flex-col bg-white/5 border border-white/5 rounded-xl p-3">
            <span className="text-[11px] text-textMuted font-medium mb-1">Untracked</span>
            <span className="text-lg font-semibold text-blue-400/90">{status.untracked.length}</span>
          </div>
          <div className="flex flex-col bg-white/5 border border-white/5 rounded-xl p-3">
            <span className="text-[11px] text-textMuted font-medium mb-1">Conflicted</span>
            <span className="text-lg font-semibold text-rose-400/90">{status.conflicted.length}</span>
          </div>
        </div>

        {status.modified.length === 0 && status.staged.length === 0 && status.untracked.length === 0 && status.conflicted.length === 0 && (
          <div className="flex flex-col items-center justify-center py-12 opacity-50">
            <CheckCircle2 size={32} className="text-emerald-400 mb-3" />
            <span className="text-[13px] font-medium text-textMain">Working tree clean</span>
          </div>
        )}

        {renderFileList("Conflicted", AlertTriangle, "text-rose-400", status.conflicted)}
        {renderFileList("Staged", CheckCircle2, "text-emerald-400", status.staged)}
        {renderFileList("Modified", FileEdit, "text-amber-400", status.modified)}
        {renderFileList("Untracked", HelpCircle, "text-blue-400", status.untracked)}

      </div>

      <Footer hint="Esc: back • Enter: diff • Space: stage/unstage • Ctrl+A: stage all • Ctrl+Enter: commit" />

      {isCommitOpen && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-[#1A1A1A] border border-white/10 rounded-xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-white/5 bg-white/[0.02]">
              <h3 className="text-sm font-semibold text-textMain">Commit Changes</h3>
            </div>
            <div className="p-4">
              <input
                autoFocus
                type="text"
                value={commitMessage}
                onChange={(e) => setCommitMessage(e.target.value)}
                placeholder="Commit message..."
                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-textMain placeholder:text-textMuted/50 focus:outline-none focus:border-emerald-500/50"
              />
            </div>
            <div className="px-4 py-3 border-t border-white/5 bg-white/[0.02] flex justify-between items-center text-xs">
              <div className="flex items-center gap-4">
                <span className="text-textMuted">Esc to cancel</span>
                <button 
                  onClick={generateAICommit}
                  disabled={isGeneratingCommit}
                  className="flex items-center gap-1.5 text-purple-400 hover:text-purple-300 font-medium transition-colors disabled:opacity-50"
                >
                  {isGeneratingCommit ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
                  Generate with AI (Ctrl+G)
                </button>
              </div>
              <button 
                onClick={async () => {
                  if (commitMessage.trim() && activeRepoPath && !isGeneratingCommit) {
                    try {
                      await invoke('commit', { repoPath: activeRepoPath, message: commitMessage.trim() });
                      setIsCommitOpen(false);
                      setCommitMessage('');
                      setToastMsg("Committed successfully");
                      loadStatus();
                    } catch (err) {
                      console.error(err);
                      setToastMsg("Commit failed");
                    }
                  }
                }}
                disabled={isGeneratingCommit}
                className="px-3 py-1.5 bg-emerald-500/20 text-emerald-400 font-medium rounded hover:bg-emerald-500/30 transition-colors disabled:opacity-50"
              >
                Commit (Enter)
              </button>
            </div>
          </div>
        </div>
      )}

      {toastMsg && (
        <div className="absolute bottom-16 left-1/2 -translate-x-1/2 px-4 py-2 bg-emerald-500 text-white text-xs font-semibold rounded-full shadow-lg">
          {toastMsg}
        </div>
      )}
    </div>
  );
}
