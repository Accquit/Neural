import { LucideIcon } from 'lucide-react';
import React from 'react';

export type CommandCategory =
  | 'root'
  | 'projects'
  | 'ai'
  | 'git'
  | 'system'
  | 'settings'
  | 'apps';

export interface SystemStats {
  cpu_usage: number;
  total_memory: number;
  used_memory: number;
  network_rx: number;
  network_tx: number;
}

export interface AppEntry {
  name: string;
  executable_path: string;
  shortcut_path: string;
  icon_path: string;
  launch_count: number;
  last_launched: number | null;
}

export interface CommandModule {
  id: string;
  title: string;
  description?: string;
  category: CommandCategory;
  keywords?: string[];
  icon: LucideIcon;
  iconUrl?: string;
  shortcut?: string[];
  /** If set, renders this React component. If absent, the category list handles navigation. */
  view?: React.FC;
  /** If true, the command is executed as an action (no view push) */
  action?: () => void;
}

export interface CategoryDef {
  id: CommandCategory;
  label: string;
  icon: LucideIcon;
  description: string;
  color: string; // tailwind accent class
}
