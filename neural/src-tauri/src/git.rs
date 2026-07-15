use git2::{Repository, StatusOptions};
use serde::Serialize;

#[derive(Serialize, Default)]
pub struct GitStatusResponse {
    pub is_repo: bool,
    pub repo_name: Option<String>,
    pub branch: Option<String>,
    pub ahead: Option<usize>,
    pub behind: Option<usize>,
    pub modified: Vec<String>,
    pub staged: Vec<String>,
    pub untracked: Vec<String>,
    pub conflicted: Vec<String>,
}

#[tauri::command]
pub fn get_git_status(path: String) -> Result<GitStatusResponse, String> {
    let repo = match Repository::discover(&path) {
        Ok(r) => r,
        Err(_) => return Ok(GitStatusResponse::default()),
    };

    let mut response = GitStatusResponse {
        is_repo: true,
        ..Default::default()
    };

    // Get repo name from workdir
    if let Some(workdir) = repo.workdir() {
        if let Some(file_name) = workdir.file_name() {
            response.repo_name = Some(file_name.to_string_lossy().into_owned());
        }
    }

    // Get branch
    let head = repo.head();
    if let Ok(head_ref) = &head {
        if let Ok(name) = head_ref.shorthand() { // was Some, compiler said Result
            response.branch = Some(name.to_string());
        }
    }

    // Calculate ahead/behind
    if let Ok(head_ref) = &head {
        if let Some(local_oid) = head_ref.target() { // target is Option
            if let Ok(shorthand) = head_ref.shorthand() { // shorthand is Result
                if let Ok(branch) = repo.find_branch(shorthand, git2::BranchType::Local) {
                    if let Ok(upstream) = branch.upstream() {
                        if let Some(upstream_ref) = upstream.into_reference().target() {
                            if let Ok((ahead, behind)) = repo.graph_ahead_behind(local_oid, upstream_ref) {
                                response.ahead = Some(ahead);
                                response.behind = Some(behind);
                            }
                        }
                    }
                }
            }
        }
    }

    // Get statuses
    let mut opts = StatusOptions::new();
    opts.include_untracked(true).recurse_untracked_dirs(true);
    
    if let Ok(statuses) = repo.statuses(Some(&mut opts)) {
        for entry in statuses.iter() {
            let status = entry.status();
            let path = entry.path().unwrap_or("").to_string();
            if path.is_empty() { continue; }

            if status.is_conflicted() {
                response.conflicted.push(path);
            } else {
                if status.is_wt_new() {
                    response.untracked.push(path.clone());
                } else if status.is_wt_modified() || status.is_wt_deleted() || status.is_wt_typechange() || status.is_wt_renamed() {
                    response.modified.push(path.clone());
                }

                if status.is_index_new() || status.is_index_modified() || status.is_index_deleted() || status.is_index_typechange() || status.is_index_renamed() {
                    response.staged.push(path);
                }
            }
        }
    }

    Ok(response)
}

use git2::{DiffOptions, DiffFormat};

#[derive(Serialize)]
pub struct DiffLine {
    pub old_line: Option<u32>,
    pub new_line: Option<u32>,
    pub line_type: String,
    pub content: String,
}

#[tauri::command]
pub fn get_file_diff(repo_path: String, file_path: String, is_staged: bool) -> Result<Vec<DiffLine>, String> {
    let repo = Repository::discover(&repo_path).map_err(|e| e.to_string())?;
    let mut opts = DiffOptions::new();
    opts.pathspec(&file_path);

    let diff = if is_staged {
        let head_tree = repo.head().and_then(|h| h.peel_to_tree()).ok();
        let index = repo.index().map_err(|e| e.to_string())?;
        repo.diff_tree_to_index(head_tree.as_ref(), Some(&index), Some(&mut opts)).map_err(|e| e.to_string())?
    } else {
        let mut index = repo.index().map_err(|e| e.to_string())?;
        repo.diff_index_to_workdir(Some(&mut index), Some(&mut opts)).map_err(|e| e.to_string())?
    };

    let mut lines = Vec::new();

    let _ = diff.print(DiffFormat::Patch, |_delta, _hunk, line| {
        let line_type = match line.origin() {
            '+' => "added",
            '-' => "removed",
            ' ' | '=' => "unchanged",
            _ => return true,
        };

        let content = String::from_utf8_lossy(line.content()).into_owned();

        lines.push(DiffLine {
            old_line: line.old_lineno(),
            new_line: line.new_lineno(),
            line_type: line_type.to_string(),
            content,
        });

        true
    });

    Ok(lines)
}

use std::path::Path;

#[tauri::command]
pub fn stage_file(repo_path: String, file_path: String) -> Result<(), String> {
    let repo = Repository::discover(&repo_path).map_err(|e| e.to_string())?;
    let mut index = repo.index().map_err(|e| e.to_string())?;
    
    // Check if the file is deleted
    let p = Path::new(&repo_path).join(&file_path);
    if p.exists() {
        index.add_path(Path::new(&file_path)).map_err(|e| e.to_string())?;
    } else {
        index.remove_path(Path::new(&file_path)).map_err(|e| e.to_string())?;
    }
    
    index.write().map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn unstage_file(repo_path: String, file_path: String) -> Result<(), String> {
    let repo = Repository::discover(&repo_path).map_err(|e| e.to_string())?;
    let head = repo.head().map_err(|e| e.to_string())?.peel_to_commit().map_err(|e| e.to_string())?;
    repo.reset_default(Some(head.as_object()), [&file_path]).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]   
pub fn stage_all(repo_path: String) -> Result<(), String> {
    let repo = Repository::discover(&repo_path).map_err(|e| e.to_string())?;
    let mut index = repo.index().map_err(|e| e.to_string())?;
    
    index.add_all(["*"], git2::IndexAddOption::DEFAULT, None).map_err(|e| e.to_string())?;
    index.update_all(["*"], None).map_err(|e| e.to_string())?;
    index.write().map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn commit(repo_path: String, message: String) -> Result<(), String> {
    let repo = Repository::discover(&repo_path).map_err(|e| e.to_string())?;
    let mut index = repo.index().map_err(|e| e.to_string())?;
    let oid = index.write_tree().map_err(|e| e.to_string())?;
    let tree = repo.find_tree(oid).map_err(|e| e.to_string())?;

    let sig = repo.signature().map_err(|e| e.to_string())?;

    match repo.head() {
        Ok(head) => {
            let parent = head.peel_to_commit().map_err(|e| e.to_string())?;
            repo.commit(
                Some("HEAD"),
                &sig,
                &sig,
                &message,
                &tree,
                &[&parent],
            ).map_err(|e| e.to_string())?;
        }
        Err(_) => {
            repo.commit(
                Some("HEAD"),
                &sig,
                &sig,
                &message,
                &tree,
                &[],
            ).map_err(|e| e.to_string())?;
        }
    }

    Ok(())
}

#[tauri::command]
pub fn get_staged_diff_string(repo_path: String) -> Result<String, String> {
    let repo = Repository::discover(&repo_path).map_err(|e| e.to_string())?;
    let mut opts = git2::DiffOptions::new();
    
    let head_tree = repo.head().and_then(|h| h.peel_to_tree()).ok();
    let index = repo.index().map_err(|e| e.to_string())?;
    
    let diff = repo.diff_tree_to_index(head_tree.as_ref(), Some(&index), Some(&mut opts)).map_err(|e| e.to_string())?;
    
    let mut diff_str = String::new();
    let _ = diff.print(git2::DiffFormat::Patch, |_delta, _hunk, line| {
        let prefix = match line.origin() {
            '+' => "+",
            '-' => "-",
            ' ' => " ",
            _ => "",
        };
        diff_str.push_str(prefix);
        diff_str.push_str(&String::from_utf8_lossy(line.content()));
        true
    });
    
    Ok(diff_str)
}
