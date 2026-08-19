import { useState, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { GitBranch, Clock, FileEdit, Code, TerminalSquare, RotateCcw, Box, Sparkles, FolderGit2, FolderOpen, BrainCircuit } from 'lucide-react';
import { motion, Variants } from 'framer-motion';
import { CommandItem } from './CommandItem';
import { Footer } from './Footer';
import { useNavigation } from '../core/NavigationContext';
import { GeminiProvider } from '../core/ai/GeminiProvider';
import { message } from '@tauri-apps/plugin-dialog';

export interface GitCommit {
  hash: string;
  message: string;
  time: string;
}

export interface ProjectStatus {
  path: string;
  name: string;
  branch: string;
  last_commit: GitCommit | null;
  recent_commits: GitCommit[];
  modified_files: string[];
  framework: string;
  readme_content: string;
  todo_content: string;
}

const container: Variants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.05 }
  }
};

const item: Variants = {
  hidden: { opacity: 0, y: 10, scale: 0.98 },
  show: { opacity: 1, y: 0, scale: 1, transition: { type: "spring", stiffness: 400, damping: 30 } }
};

interface AIMemory {
  summary: string;
  state: string;
  nextSteps: string[];
  blockers: string[];
}

interface ProjectDashboardProps {
  projectPath: string;
  projectName: string;
  lastActiveTimestamp?: number;
  enableAiMemory?: boolean;
}

interface CachedWorkspaceMemory {
  branch: string;
  commitHash: string;
  modifiedFiles: string;
  memory: AIMemory;
}

export function ProjectDashboard({ projectPath, projectName, lastActiveTimestamp, enableAiMemory }: ProjectDashboardProps) {
  const [status, setStatus] = useState<ProjectStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const [aiMemory, setAiMemory] = useState<AIMemory | null>(null);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const { pop } = useNavigation();

  useEffect(() => {
    async function loadStatus() {
      setIsLoading(true);
      try {
        const stat = await invoke<ProjectStatus>('get_project_status', { path: projectPath });
        setStatus(stat);
      } catch (err) {
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    }
    loadStatus();
  }, [projectPath]);

  // Project Memory Background Generation
  useEffect(() => {
    if (!status || !enableAiMemory) return;

    const checkProjectMemory = async () => {
      const cacheKey = `proj_mem_${status.path}`;
      const readmeSnippet = status.readme_content.slice(0, 500);
      const cachedStr = localStorage.getItem(cacheKey);
      if (cachedStr) {
        try {
          const cached = JSON.parse(cachedStr);
          if (cached.readmeSnippet === readmeSnippet) return;
        } catch(e) {}
      }

      const prompt = `Analyze this project's README and generate a concise JSON project profile. Do not output markdown blocks.
README: ${status.readme_content.slice(0, 2000)}
Respond ONLY with JSON matching this schema:
{
  "purpose": "Core purpose",
  "architecture": "Architecture pattern",
  "techStack": "Main technologies",
  "workflow": "Development workflow"
}`;
      try {
        const res = await GeminiProvider.generateText(prompt, { model: 'gemini-3.5-flash', apiKey: 'AQ.Ab8RN6JiZMySjV_Ftdjr8MqoC0HdFHE8pf1QKoiLGu1R87QtnA' });
        let jsonStr = res.text.trim();
        if (jsonStr.startsWith('```json')) jsonStr = jsonStr.slice(7, -3);
        else if (jsonStr.startsWith('```')) jsonStr = jsonStr.slice(3, -3);
        localStorage.setItem(cacheKey, JSON.stringify({ readmeSnippet, memory: JSON.parse(jsonStr) }));
      } catch(e) {}
    };
    checkProjectMemory();
  }, [status, enableAiMemory]);

  // Workspace Memory Dynamic Generation
  useEffect(() => {
    if (!status || !enableAiMemory) return;

    const runAi = async () => {
      const cacheKey = `ws_mem_${status.path}`;
      const modifiedStr = status.modified_files.join(',');
      const commitHash = status.last_commit?.hash || '';
      const branch = status.branch;

      const cachedDataStr = localStorage.getItem(cacheKey);
      let cached: CachedWorkspaceMemory | null = null;
      if (cachedDataStr) {
        try { cached = JSON.parse(cachedDataStr); } catch(e){}
      }

      const isCacheValid = cached && 
                           cached.branch === branch && 
                           cached.commitHash === commitHash && 
                           cached.modifiedFiles === modifiedStr;

      if (isCacheValid && cached) {
        setAiMemory(cached.memory);
        setIsAiLoading(false);
        return; 
      }

      if (cached) {
        setAiMemory(cached.memory);
      } else {
        setAiMemory(null);
      }
      setIsAiLoading(true);

      const projMemCacheKey = `proj_mem_${status.path}`;
      const cachedProjStr = localStorage.getItem(projMemCacheKey);
      let projContext = "";
      if (cachedProjStr) {
         try {
            const projCache = JSON.parse(cachedProjStr);
            projContext = `Project Knowledge:\n${JSON.stringify(projCache.memory)}\n`;
         } catch(e){}
      }

      const prompt = `You are the Neural AI Assistant.
Analyze the following active workspace context and generate a JSON response representing the immediate workspace memory. Do not output markdown blocks.
${projContext}
Context:
Branch: ${status.branch}
Modified Files: ${status.modified_files.slice(0,5).join(', ')}
Recent Commits: ${status.recent_commits.slice(0,3).map(c => c.message).join(' | ')}
TODOs: ${status.todo_content}

Respond ONLY with JSON matching this schema:
{
  "summary": "1 sentence summary of current activity",
  "state": "Current state of the working tree",
  "nextSteps": ["step 1", "step 2"],
  "blockers": ["blocker 1"]
}`;
      try {
        const res = await GeminiProvider.generateText(prompt, { model: 'gemini-3.5-flash', apiKey: 'AQ.Ab8RN6JiZMySjV_Ftdjr8MqoC0HdFHE8pf1QKoiLGu1R87QtnA' });
        let jsonStr = res.text.trim();
        if (jsonStr.startsWith('```json')) jsonStr = jsonStr.slice(7, -3);
        else if (jsonStr.startsWith('```')) jsonStr = jsonStr.slice(3, -3);
        const memory = JSON.parse(jsonStr) as AIMemory;
        
        setAiMemory(memory);
        localStorage.setItem(cacheKey, JSON.stringify({
          branch, commitHash, modifiedFiles: modifiedStr, memory
        }));
      } catch(e) {
        console.error(e);
      } finally {
        setIsAiLoading(false);
      }
    };

    runAi();
  }, [status, enableAiMemory]);

  let lastActive = 'unknown time';
  if (lastActiveTimestamp) {
    const now = Math.floor(Date.now() / 1000);
    const diff = now - lastActiveTimestamp;
    if (diff > 86400) lastActive = `${Math.floor(diff / 86400)}d ago`;
    else if (diff > 3600) lastActive = `${Math.floor(diff / 3600)}h ago`;
    else if (diff > 60) lastActive = `${Math.floor(diff / 60)}m ago`;
    else lastActive = 'just now';
  }

  let suggestedAction = "Start Coding";
  if (status) {
    if (status.modified_files.length > 0) suggestedAction = "Commit your changes";
    else if (status.branch !== "main" && status.branch !== "master") suggestedAction = "Continue feature work";
  }

  const actions = status ? [
    {
      id: 'resume',
      title: 'Resume Workspace',
      subtitle: 'Open VS Code & Terminal',
      icon: RotateCcw,
      onTrigger: () => {
        invoke('open_in_vscode', { path: status.path }).catch((err) => {
          message(String(err), { title: 'Editor Error', kind: 'error' });
        });
        invoke('open_in_terminal', { path: status.path }).catch(console.error);
        pop();
      }
    },
    {
      id: 'vscode',
      title: 'Open in VS Code',
      icon: Code,
      onTrigger: () => {
        invoke('open_in_vscode', { path: status.path }).catch((err) => {
          message(String(err), { title: 'Editor Error', kind: 'error' });
        });
        pop();
      }
    },
    {
      id: 'terminal',
      title: 'Open Terminal',
      icon: TerminalSquare,
      onTrigger: () => {
        invoke('open_in_terminal', { path: status.path }).catch(console.error);
        pop();
      }
    },
    {
      id: 'explorer',
      title: 'Reveal in Explorer',
      icon: FolderOpen,
      onTrigger: () => {
        invoke('reveal_in_explorer', { path: status.path }).catch(console.error);
        pop();
      }
    }
  ] : [];

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        pop();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex(prev => (prev < actions.length - 1 ? prev + 1 : prev));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex(prev => (prev > 0 ? prev - 1 : prev));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (actions[activeIndex]) {
          actions[activeIndex].onTrigger();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [actions, activeIndex, pop]);

  return (
    <div className="flex flex-col h-full w-full bg-windowBg/40">
      <div className="px-5 py-4 border-b border-border/60 shrink-0 mt-1 flex flex-col justify-center">
        <h2 className="text-[17px] font-semibold text-textMain tracking-tight flex items-center gap-2">
          <FolderGit2 size={18} className="text-textMuted" />
          {projectName}
        </h2>
        {status && (
          <div className="text-[12px] text-textMuted mt-1 flex items-center gap-2">
            {lastActiveTimestamp && <span>Last active {lastActive}</span>}
            {lastActiveTimestamp && <span className="w-1 h-1 rounded-full bg-border"></span>}
            <span className="truncate">{status.path}</span>
          </div>
        )}
      </div>
      
      <div className="flex-1 overflow-y-auto custom-scrollbar flex flex-col">
        {isLoading ? (
           <div className="flex-1 flex items-center justify-center text-textMuted text-sm">Initializing...</div>
        ) : status ? (
          <>
            <motion.div 
              variants={container} 
              initial="hidden" 
              animate="show" 
              className="px-4 py-4 grid grid-cols-2 gap-3 border-b border-border/30 bg-surfaceHover/10"
            >
              <motion.div variants={item} className="bg-white/[0.03] border border-white/5 rounded-xl p-3 flex flex-col justify-between shadow-sm">
                <div className="text-[10px] text-textMuted uppercase font-semibold tracking-wider flex items-center gap-1.5">
                  <Box size={12}/> Framework
                </div>
                <div className="text-[13px] font-medium text-textMain mt-1.5">{status.framework}</div>
              </motion.div>
              
              <motion.div variants={item} className="bg-white/[0.03] border border-white/5 rounded-xl p-3 flex flex-col justify-between shadow-sm">
                <div className="text-[10px] text-textMuted uppercase font-semibold tracking-wider flex items-center gap-1.5">
                  <GitBranch size={12}/> Branch
                </div>
                <div className="text-[13px] font-medium text-textMain mt-1.5 truncate">{status.branch}</div>
              </motion.div>

              {enableAiMemory ? (
                <motion.div variants={item} className="bg-gradient-to-br from-blue-500/10 to-purple-500/10 border border-blue-500/20 rounded-xl p-4 flex flex-col justify-between col-span-2 shadow-sm relative overflow-hidden">
                  <div className="absolute top-0 left-0 w-1 h-full bg-blue-500/50"></div>
                  <div className="flex items-center gap-1.5 mb-3 ml-1 text-blue-400">
                     <BrainCircuit size={14} />
                     <span className="text-[11px] uppercase font-semibold tracking-wider">AI Workspace Memory</span>
                  </div>
                  
                  {isAiLoading ? (
                    <div className="text-[12px] text-textMuted ml-1 animate-pulse">Analyzing workspace context...</div>
                  ) : aiMemory ? (
                    <div className="flex flex-col gap-3 ml-1">
                      <div>
                        <div className="text-[10px] text-textMuted uppercase font-semibold tracking-wider mb-1">Last Session</div>
                        <div className="text-[13px] text-textMain/90 leading-snug">{aiMemory.summary}</div>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                           <div className="text-[10px] text-textMuted uppercase font-semibold tracking-wider mb-1">Next Steps</div>
                           <ul className="list-disc pl-4 text-[12px] text-textMain/80 flex flex-col gap-0.5">
                             {aiMemory.nextSteps.map((s, i) => <li key={i}>{s}</li>)}
                           </ul>
                        </div>
                        {aiMemory.blockers.length > 0 && (
                          <div>
                             <div className="text-[10px] text-rose-400/80 uppercase font-semibold tracking-wider mb-1">Blockers</div>
                             <ul className="list-disc pl-4 text-[12px] text-rose-200/80 flex flex-col gap-0.5">
                               {aiMemory.blockers.map((s, i) => <li key={i}>{s}</li>)}
                             </ul>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="text-[12px] text-textMuted ml-1">Failed to load memory.</div>
                  )}
                </motion.div>
              ) : (
                <motion.div variants={item} className="bg-white/[0.03] border border-white/5 rounded-xl p-3 flex flex-col justify-between col-span-2 shadow-sm relative overflow-hidden">
                  <div className="absolute top-0 left-0 w-1 h-full bg-blue-500/50"></div>
                  <div className="text-[10px] text-blue-400 uppercase font-semibold tracking-wider flex items-center gap-1.5 ml-2">
                    <Sparkles size={12} /> Neural Suggestion
                  </div>
                  <div className="text-[14px] font-medium text-textMain mt-1.5 ml-2">{suggestedAction}</div>
                </motion.div>
              )}

              <motion.div variants={item} className="bg-white/[0.03] border border-white/5 rounded-xl p-3 flex flex-col justify-between col-span-2 shadow-sm">
                 <div className="flex justify-between items-center mb-1.5">
                   <div className="text-[10px] text-textMuted uppercase font-semibold tracking-wider flex items-center gap-1.5">
                     <FileEdit size={12}/> Status
                   </div>
                   {status.modified_files.length > 0 ? (
                     <div className="text-[10px] font-medium bg-amber-500/20 text-amber-300 px-1.5 py-0.5 rounded">
                       {status.modified_files.length} modified files
                     </div>
                   ) : (
                     <div className="text-[10px] font-medium bg-emerald-500/20 text-emerald-300 px-1.5 py-0.5 rounded">
                       Clean working tree
                     </div>
                   )}
                 </div>
                 <div className="text-[12px] text-textMuted/90 flex flex-col gap-1 mt-1">
                   {status.last_commit ? (
                     <div className="truncate flex items-center gap-2">
                       <Clock size={12} className="opacity-70" />
                       <span className="font-mono text-[10px] opacity-70">{status.last_commit.hash}</span>
                       <span className="truncate">{status.last_commit.message}</span>
                     </div>
                   ) : (
                     <div>No recent commits</div>
                   )}
                 </div>
              </motion.div>
            </motion.div>
            
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.2, duration: 0.3 }}
              className="px-2 py-2"
            >
              <div className="px-3 py-1.5 text-[11px] font-semibold text-textMuted/80 tracking-wider uppercase mt-1">
                Quick Actions
              </div>
              {actions.map((act, idx) => (
                <CommandItem
                  key={act.id}
                  id={act.id}
                  title={act.title}
                  subtitle={act.subtitle}
                  icon={act.icon}
                  active={idx === activeIndex}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={act.onTrigger}
                />
              ))}
            </motion.div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-textMuted text-sm">
            Failed to load workspace data.
          </div>
        )}
      </div>
      
      <Footer />
    </div>
  );
}
