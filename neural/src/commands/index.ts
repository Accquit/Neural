import {
  FolderGit2, Bot, GitBranch, Monitor, Settings,
  Clock, Star, Search, LayoutDashboard, RotateCcw,
  BrainCircuit, Code2, HelpCircle, MessageSquare, GitCommit, FileText,
  GitPullRequest, GitMerge, History, CheckSquare,
  ActivitySquare, ClipboardList, Music2, Brain, AppWindow, Power,
  Palette, Keyboard, Puzzle, SlidersHorizontal,
} from 'lucide-react';
import { CommandModule, CategoryDef, CommandCategory } from '../core/types';
import { ProjectManager } from './ProjectManager/ProjectManager';
import { SystemMonitor } from './SystemMonitor/SystemMonitor';
import { ClipboardHistory } from './ClipboardHistory/ClipboardHistory';
import { SpotifyIntegration } from './Spotify/SpotifyIntegration';
import { SpotifyWebDashboard } from './Spotify/SpotifyWebDashboard';
import { FocusMode } from './FocusMode/FocusMode';
import { WorkspaceList } from './Workspace/WorkspaceList';
import { AppsDashboard } from './Apps/AppsDashboard';
import { LocalDev } from './LocalDev';
import { ThemesDashboard } from './Settings/ThemesDashboard';
import { AIProvidersDashboard } from './Settings/AIProviders/AIProvidersDashboard';
import { GitStatus } from './Git/GitStatus';

// ─── Category Definitions ─────────────────────────────────────────────────
export const CATEGORIES: CategoryDef[] = [
  {
    id: 'projects',
    label: 'Projects',
    icon: FolderGit2,
    description: 'Open, search, and manage workspaces',
    color: 'text-blue-400',
  },
  {
    id: 'ai',
    label: 'AI',
    icon: Bot,
    description: 'Workspace memory, code review, and AI tools',
    color: 'text-purple-400',
  },
  {
    id: 'git',
    label: 'Git',
    icon: GitBranch,
    description: 'Status, commits, branches, and history',
    color: 'text-emerald-400',
  },
  {
    id: 'system',
    label: 'System',
    icon: Monitor,
    description: 'Monitor, clipboard, music, and power',
    color: 'text-amber-400',
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: Settings,
    description: 'AI providers, themes, hotkeys, and plugins',
    color: 'text-rose-400',
  },
];

// ─── Command Registry ─────────────────────────────────────────────────────
export const COMMAND_REGISTRY: CommandModule[] = [

  // ── Projects ──────────────────────────────────────────────────────────
  {
    id: 'recent-projects',
    title: 'Recent Projects',
    description: 'Jump back to recently opened workspaces',
    category: 'projects',
    keywords: ['recent', 'workspace', 'history', 'open'],
    icon: Clock,
    view: ProjectManager,
  },
  {
    id: 'search-projects',
    title: 'Search Projects',
    description: 'Find any project on your machine',
    category: 'projects',
    keywords: ['find', 'search', 'browse'],
    icon: Search,
    view: ProjectManager,
  },
  {
    id: 'favorites',
    title: 'Favorite Projects',
    description: 'Your pinned workspaces',
    category: 'projects',
    keywords: ['pin', 'star', 'bookmark', 'favorite'],
    icon: Star,
  },
  {
    id: 'workspace-dashboard',
    title: 'Workspace Dashboard',
    description: 'Full control panel for the active project',
    category: 'projects',
    keywords: ['dashboard', 'workspace', 'status', 'git', 'framework'],
    icon: LayoutDashboard,
    view: WorkspaceList,
  },
  {
    id: 'resume-workspace',
    title: 'Resume Workspace',
    description: 'Open VS Code + terminal for last project',
    category: 'projects',
    keywords: ['resume', 'continue', 'vscode', 'open', 'terminal'],
    icon: RotateCcw,
  },

  // ── AI ─────────────────────────────────────────────────────────────────
  {
    id: 'workspace-memory',
    title: 'Workspace Memory',
    description: 'AI analysis of your current project state',
    category: 'ai',
    keywords: ['memory', 'analyze', 'summary', 'context', 'ai'],
    icon: BrainCircuit,
  },
  {
    id: 'review-code',
    title: 'Review Code',
    description: 'Get AI feedback on modified files',
    category: 'ai',
    keywords: ['review', 'code', 'feedback', 'check', 'quality'],
    icon: Code2,
  },
  {
    id: 'explain-error',
    title: 'Explain Error',
    description: 'Paste an error and get a clear explanation',
    category: 'ai',
    keywords: ['error', 'explain', 'debug', 'fix', 'help'],
    icon: HelpCircle,
  },
  {
    id: 'ai-chat',
    title: 'AI Chat',
    description: 'Chat with your AI assistant',
    category: 'ai',
    keywords: ['chat', 'ask', 'question', 'assistant'],
    icon: MessageSquare,
  },
  {
    id: 'generate-commit',
    title: 'Generate Commit Message',
    description: 'AI-generated commit from staged changes',
    category: 'ai',
    keywords: ['commit', 'generate', 'message', 'git', 'staged'],
    icon: GitCommit,
  },
  {
    id: 'summarize-changes',
    title: 'Summarize Changes',
    description: 'Natural language summary of recent diffs',
    category: 'ai',
    keywords: ['summarize', 'changes', 'diff', 'summary'],
    icon: FileText,
  },

  // ── Git ─────────────────────────────────────────────────────────────────
  {
    id: 'git-status',
    title: 'Git Status',
    description: 'Working tree status and staged files',
    category: 'git',
    keywords: ['status', 'changes', 'dirty', 'clean'],
    icon: CheckSquare,
    view: GitStatus,
  },
  {
    id: 'git-commit',
    title: 'Commit',
    description: 'Stage and commit changes',
    category: 'git',
    keywords: ['commit', 'save', 'stage', 'push'],
    icon: GitCommit,
  },
  {
    id: 'git-push',
    title: 'Push',
    description: 'Push commits to remote',
    category: 'git',
    keywords: ['push', 'upload', 'remote', 'origin'],
    icon: GitPullRequest,
  },
  {
    id: 'git-pull',
    title: 'Pull',
    description: 'Pull latest changes from remote',
    category: 'git',
    keywords: ['pull', 'fetch', 'sync', 'update', 'remote'],
    icon: GitMerge,
  },
  {
    id: 'git-branches',
    title: 'Branches',
    description: 'View, switch, and create branches',
    category: 'git',
    keywords: ['branch', 'switch', 'checkout', 'new'],
    icon: GitBranch,
  },
  {
    id: 'git-history',
    title: 'Commit History',
    description: 'Browse recent commit log',
    category: 'git',
    keywords: ['history', 'log', 'commits', 'timeline'],
    icon: History,
  },

  // ── System ─────────────────────────────────────────────────────────────
  {
    id: 'system-monitor',
    title: 'System Monitor',
    description: 'CPU, RAM, and network utilization',
    category: 'system',
    keywords: ['cpu', 'ram', 'memory', 'network', 'usage', 'monitor', 'performance'],
    icon: ActivitySquare,
    view: SystemMonitor,
  },
  {
    id: 'clipboard',
    title: 'Clipboard History',
    description: 'Search and paste recent clipboard items',
    category: 'system',
    keywords: ['clipboard', 'copy', 'paste', 'history'],
    icon: ClipboardList,
    view: ClipboardHistory,
  },
  {
    id: 'music',
    title: 'Music (OS)',
    description: 'Universal media controls (SMTC)',
    category: 'system',
    keywords: ['music', 'media', 'play', 'pause', 'song', 'universal', 'os'],
    icon: Music2,
    view: SpotifyIntegration,
  },
  {
    id: 'spotify-web',
    title: 'Spotify',
    description: 'Full native Spotify experience',
    category: 'system',
    keywords: ['spotify', 'music', 'play', 'playlist', 'search', 'listen'],
    icon: Music2,
    view: SpotifyWebDashboard,
  },
  {
    id: 'focus-mode',
    title: 'Focus Mode',
    description: 'Pomodoro timer and distraction blocker',
    category: 'system',
    keywords: ['focus', 'pomodoro', 'timer', 'break', 'productivity'],
    icon: Brain,
    view: FocusMode,
  },
  {
    id: 'app-launcher',
    title: 'Apps',
    description: 'Launch any installed application',
    category: 'system',
    keywords: ['launch', 'app', 'open', 'application', 'run', 'search'],
    icon: AppWindow,
    view: AppsDashboard,
  },
  {
    id: 'power-actions',
    title: 'Power Actions',
    description: 'Sleep, restart, shut down, or lock',
    category: 'system',
    keywords: ['power', 'sleep', 'restart', 'shutdown', 'lock', 'hibernate'],
    icon: Power,
  },
  {
    id: 'local-dev',
    title: 'Local Development',
    description: 'Discover and manage active local services',
    category: 'system',
    keywords: ['local', 'dev', 'localhost', 'port', 'server', 'docker', 'database', 'process'],
    icon: Code2,
    view: LocalDev,
  },

  // ── Settings ───────────────────────────────────────────────────────────
  {
    id: 'ai-providers',
    title: 'AI Providers',
    description: 'Configure Gemini, OpenAI, Ollama, and more',
    category: 'settings',
    keywords: ['ai', 'gemini', 'openai', 'ollama', 'api', 'key', 'provider'],
    icon: Bot,
    view: AIProvidersDashboard,
  },
  {
    id: 'themes',
    title: 'Themes',
    description: 'Customize colors and appearance',
    category: 'settings',
    keywords: ['theme', 'color', 'dark', 'light', 'appearance', 'ui'],
    icon: Palette,
    view: ThemesDashboard,
  },
  {
    id: 'hotkeys',
    title: 'Hotkeys',
    description: 'Configure global and local keyboard shortcuts',
    category: 'settings',
    keywords: ['hotkey', 'shortcut', 'keyboard', 'keybind'],
    icon: Keyboard,
  },
  {
    id: 'plugins',
    title: 'Plugins',
    description: 'Browse and install Neural plugins',
    category: 'settings',
    keywords: ['plugin', 'extension', 'install', 'addon'],
    icon: Puzzle,
  },
  {
    id: 'preferences',
    title: 'Preferences',
    description: 'General application preferences',
    category: 'settings',
    keywords: ['preferences', 'general', 'config', 'settings'],
    icon: SlidersHorizontal,
  },
];

// ─── Helpers ──────────────────────────────────────────────────────────────

export function getCommandsByCategory(cat: CommandCategory): CommandModule[] {
  return COMMAND_REGISTRY.filter(c => c.category === cat);
}

export function searchCommands(query: string): CommandModule[] {
  if (!query.trim()) return [];
  const q = query.toLowerCase();
  return COMMAND_REGISTRY.filter(cmd => {
    const haystack = [cmd.title, cmd.description ?? '', ...(cmd.keywords ?? [])].join(' ').toLowerCase();
    return haystack.includes(q);
  });
}
