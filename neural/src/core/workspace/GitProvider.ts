import { invoke } from '@tauri-apps/api/core';
import { GitContext } from './types';

// Matches the backend structure returned by git::get_git_status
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

export const GitProvider = {
  async getStatus(repoPath: string): Promise<GitContext> {
    try {
      const gitStat = await invoke<GitStatusResponse>('get_git_status', { path: repoPath });
      
      return {
        isRepo: gitStat.is_repo,
        branch: gitStat.branch,
        modifiedCount: gitStat.modified.length,
        stagedCount: gitStat.staged.length,
        untrackedCount: gitStat.untracked.length,
        conflictedCount: gitStat.conflicted.length,
        ahead: gitStat.ahead,
        behind: gitStat.behind,
        modifiedFiles: gitStat.modified,
        stagedFiles: gitStat.staged,
        untrackedFiles: gitStat.untracked,
        conflictedFiles: gitStat.conflicted
      };
    } catch (err) {
      console.error("Failed to fetch git status:", err);
      return GitProvider.getEmptyContext();
    }
  },

  getEmptyContext(): GitContext {
    return {
      isRepo: false,
      branch: null,
      modifiedCount: 0,
      stagedCount: 0,
      untrackedCount: 0,
      conflictedCount: 0,
      ahead: null,
      behind: null,
      modifiedFiles: [],
      stagedFiles: [],
      untrackedFiles: [],
      conflictedFiles: []
    };
  }
};
