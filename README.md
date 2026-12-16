<div align="center">

# Neural

A keyboard-first desktop command center for the project you already have open.

**Windows 10 and Windows 11.** Version 0.1.0.

By [Accquit](https://github.com/Accquit)

<img src="docs/assets/launcher.png" alt="Neural command palette. Continue is selected above Projects, AI, Git, System, and Settings." width="640">

Summon it with <kbd>Ctrl</kbd> + <kbd>Space</kbd>. Pick a command. It hides when you leave.

</div>

Neural is a frameless, always-on-top window, 640×450, drawn with a transparent desktop background. It is the place you resume a workspace, read git, launch an app, or see what is listening on localhost, without a trip through the taskbar.

[IDEA.md](IDEA.md) is the product note behind the code: start, continue, and finish work from one surface, and spend less time switching contexts. The bundle id is `com.kusha.neural`.

**This build is Windows-only.** The app launcher, the port scanner, and the media keys call Windows APIs directly, and those modules are not behind a `cfg` gate. macOS and Linux do not compile. Cross-platform support is listed under [Roadmap](#roadmap).

<!--
Screens were captured from `npm run dev` in a browser, at the 640×450 window
size in neural/src-tauri/tauri.conf.json. They are the real UI.
Still worth capturing on a Windows desktop: the Ctrl+Space overlay on a real
desktop, Git Status against a dirty repo, the Apps grid, Local Development
with live ports, and Spotify after login (including the Ctrl+M quick panel).
-->

<table align="center">
  <tr>
    <td align="center" width="33%"><img src="docs/assets/continue.png" alt="Continue before any workspace folder is added." width="280"><br><sub>Continue, before a workspace is added</sub></td>
    <td align="center" width="33%"><img src="docs/assets/themes.png" alt="Appearance screen listing Neural, AMOLED, Midnight Blue, Frost, and the top of Catppuccin." width="280"><br><sub>Themes</sub></td>
    <td align="center" width="33%"><img src="docs/assets/ai-providers.png" alt="AI providers: Google Gemini as the default, plus OpenAI, Anthropic Claude, and local Ollama." width="280"><br><sub>AI providers, none configured</sub></td>
  </tr>
</table>

## Contents

- [Getting started](#getting-started)
- [How the window behaves](#how-the-window-behaves)
- [Keyboard shortcuts](#keyboard-shortcuts)
- [Every command](#every-command)
- [Projects and Continue](#projects-and-continue)
- [Git](#git)
- [System](#system)
- [AI](#ai)
- [Spotify setup](#spotify-setup)
- [Themes](#themes)
- [Where data is stored](#where-data-is-stored)
- [Architecture](#architecture)
- [Build](#build)
- [Troubleshooting](#troubleshooting)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [License](#license)

## Getting started

You need Windows 10 or Windows 11, plus:

- Node.js and npm. The repo does not pin a Node version.
- A Rust toolchain new enough for `neural/src-tauri/Cargo.lock`. Cargo 1.83 cannot parse a dependency that requires edition 2024.
- The Visual C++ build tools, which the `windows` crate needs.
- The WebView2 runtime, which Tauri 2 uses on Windows.
- `git` on `PATH`. The project dashboard shells out to it. Git Status itself uses libgit2.
- `code` on `PATH` if you want Open in VS Code.

From a clone of this repo:

```bash
cd neural
npm install
npm run tauri dev
```

`npm run tauri dev` runs `npm run dev` first. That is Vite on port 1420 with `strictPort`. The window then loads `http://127.0.0.1:1420`.

The first time the window appears it is empty of projects. A first session looks like this:

1. Press `Ctrl+Space` if the window is hidden. `Esc` at the root hides it again.
2. Press Enter on **Continue**, or open **Projects → Search Projects**.
3. Choose **Add Workspace Root** and pick a parent folder such as your code directory. Neural scans three levels down and lists directories that look like projects.
4. Enter on a project. That makes it the active project and opens its dashboard: framework guess, branch, last commit, and quick actions.
5. Enter on **Open in VS Code** or **Resume Workspace**. Resume opens VS Code and a terminal in that folder.
6. Optional: **Settings → AI Providers**, add a key, and Save. Git Status can then draft a commit message, and the project dashboard can write a short memory. Details are under [AI](#ai).
7. Optional: connect Spotify with your own app. Steps are under [Spotify setup](#spotify-setup).

The palette alone, with no Rust process:

```bash
npm run dev
```

Themes, Focus Mode, and the provider forms still render. Anything that calls `invoke` needs `npm run tauri dev`.

## How the window behaves

Configured in `neural/src-tauri/tauri.conf.json` and `neural/src-tauri/src/lib.rs`.

- No title bar, not resizable, always on top, absent from the taskbar. It starts hidden and unfocused.
- `Ctrl+Space` shows it, focuses it, and recenters it on the current monitor using a 640×450 box, so an open side panel does not leave it drifting. Pressing the shortcut again while it is visible and focused hides it.
- Closing the window does not quit. The close handler hides the window and cancels the close. The process keeps running, including the clipboard poll.
- Losing focus hides it. Clicking the empty margin around the palette also hides it.
- `Ctrl+M` toggles the Spotify panel on the right and the window grows to fit it. `Esc` closes that panel and leaves Neural open.
- `Ctrl+L` toggles a left column. **Unfinished.** The column renders the text "Left Panel Prototype".

Search on the root screen matches command titles, descriptions, and keywords. On Windows it also fuzzy-matches installed app names and mixes those into the same list. Launching an app hides the window. The placeholder says "files, AI tools". **Unfinished:** there is no file search.

A command with no `view` is drawn at half opacity. Its subtitle gains "coming soon", and Enter does not open a screen.

## Keyboard shortcuts

Global, from anywhere on the desktop:

| Keys | Action |
| --- | --- |
| `Ctrl+Space` | Show or hide Neural, and recenter it |
| `Ctrl+M` | Toggle the Spotify quick panel |
| `Ctrl+L` | Toggle the left panel (**unfinished**, placeholder only) |

Inside the palette, unless a screen below overrides them:

| Keys | Action |
| --- | --- |
| `↑` `↓` | Move the selection |
| `Enter` | Open the selection |
| `Esc` | Back one level. At the root, with no side panel open, hide the window |
| `Backspace` | In a category with an empty filter, go back |

Per screen:

| Screen | Keys |
| --- | --- |
| Continue | `Enter` opens the active project in VS Code, or **Browse Projects** when none is active. `Esc` back |
| Search Projects | `Enter` adds a root, opens a folder, collapses a root, or opens a project. `Esc` back |
| Recent Projects | `Enter` opens that project's dashboard. `Esc` back |
| Project dashboard | `↑` `↓` then `Enter` runs the selected action. `Esc` back |
| Git Status | `Space` stage or unstage. `Ctrl+A` stage all. `Enter` diff. `Ctrl+Enter` commit. In the commit box, `Enter` commits, `Esc` cancels, `Ctrl+G` drafts a message |
| Diff | `j` `k` or arrows scroll. `Ctrl+E` explains the diff. `Esc` closes the explanation, then goes back |
| Apps | Arrows move. `Tab` switches between favorites and the list. `Enter` launches. `Ctrl+F` pins or unpins. `Esc` back |
| Music (OS) | `Space` toggles play |
| Spotify dashboard | `Enter` plays the selected track or playlist. `Space` toggles playback when the search box is not focused. `Esc` back |
| Spotify panel | Mouse controls. `Esc` closes the panel only |
| Focus Mode | `Space` start or pause. `R` reset. `1` focus (25:00). `2` short break (5:00). `Esc` back |
| System Monitor, Clipboard | `Esc` back. Clipboard: `Enter` copies the selected entry and returns |
| AI Providers | `↑` `↓`, `Enter` opens a provider. `Esc` back |
| Provider form | `Esc` back without an extra confirm. Save and Test Connection are buttons |
| Themes | `↑` `↓` previews the highlighted theme. `Enter` saves it and goes back. `Esc` cancels the preview and goes back |

## Every command

Rows marked **Unfinished** are in the palette and do not run. The category screen labels them "coming soon".

| Command | Where | Status | What it does |
| --- | --- | --- | --- |
| Continue | Root | Works | Last project, git counts, and a recommended-action label. `Enter` opens VS Code |
| Recent Projects | Projects | Works | The last 10 opened paths |
| Search Projects | Projects | Works | Scan workspace roots, or open one folder |
| Workspace Dashboard | Projects | Works | The active project's dashboard |
| Resume Workspace | Projects | **Unfinished** | No screen. The same action exists on a project dashboard |
| Summarize Changes | AI | **Unfinished** | No screen. Diff explain and the project dashboard cover parts of this |
| Git Status | Git | Works | libgit2 status, stage, diff, commit |
| Commit | Git | **Unfinished** | No screen. Committing works inside Git Status |
| Push | Git | **Unfinished** | No command |
| Pull | Git | **Unfinished** | No command |
| Branches | Git | **Unfinished** | No command |
| Commit History | Git | **Unfinished** | No command. The project dashboard shows the last five commits |
| System Monitor | System | Works | CPU, memory, network totals |
| Clipboard History | System | Works | Recent copied text, in memory |
| Music (OS) | System | Works | Windows media keys. Off Windows the command returns no session |
| Spotify | System | Works | Web API playback, search, playlists, recently played |
| Focus Mode | System | Works as a timer | 25:00 focus and 5:00 break. The subtitle says "distraction blocker". **Unfinished:** nothing is blocked |
| Apps | System | Works | Launch installed Windows apps |
| Local Development | System | Works | Probe a fixed set of localhost ports |
| AI Providers | Settings | Works | Keys, models, and a connection test for four providers |
| Themes | Settings | Works | Seven themes, live preview |

The Settings category description mentions hotkeys and plugins. **Unfinished:** neither has a screen.

## Projects and Continue

**Continue** is the first row of the palette.

With no active project it shows "Welcome to Neural" and **Browse Projects**. With one, the header shows the name, a shortened path, and when it was last opened. **Open in Editor** and `Enter` both call `open_in_vscode`.

The body shows:

- A recommended-action label. Conflicts → "Resolve Git Conflicts". Staged files → "Commit Staged Changes". Modified files → "Review Modified Files". Otherwise → "Resume Workspace". **Unfinished:** the card is not clickable. It does not run that action.
- Workspace memory fields. "Current Task" shows a stored task if one was saved. Nothing in the UI writes one. "Current Objective" is the fixed text "Waiting for objective...". "Last AI Interaction" stays empty unless that store field was filled.
- Git counts for the active repo, refreshed every 5 seconds.
- A local-services list. **Unfinished.** `ServiceProvider` always returns an empty array. The scan that works is **Local Development**.

**Search Projects** and the same list opened from Continue:

- **Add Workspace Root** opens a directory picker and remembers the folder.
- **Open Folder** sets that one directory as the active project and opens its dashboard. It does not have to sit under a root.
- Roots group the projects found under them. Enter on a root header collapses it. A hover (or keyboard focus) reveals an × that removes the root.
- Type to filter by name or path.

The scan walks each root three levels deep and stops at the first project. A directory is a project when it contains `.git`, `package.json`, `Cargo.toml`, `pyproject.toml`, `requirements.txt`, `go.mod`, `pubspec.yaml`, `composer.json`, `build.gradle`, `pom.xml`, `Makefile`, or `CMakeLists.txt`. It does not descend into `node_modules`, `target`, `dist`, `build`, `.next`, `__pycache__`, `.venv`, and the other names in `SKIP_DIRS` in `neural/src-tauri/src/lib.rs`. Results are sorted by directory mtime. The active project is dropped on the next launch if its path no longer exists.

**Recent Projects** lists up to 10. Enter opens that project's dashboard.

**Workspace Dashboard** is that same dashboard for whatever project is active. If none is active, it offers Browse Projects.

The dashboard reads the folder with the `git` binary, not libgit2: current branch, last commit, five recent commits, up to five `git status --porcelain` lines, the first 2000 characters of `README.md`, and the first 1000 of `TODO.md`. The framework guess checks, in order, a Next config, a Vite config, `Cargo.toml` (Tauri if `src-tauri` is present), `package.json`, `go.mod`, `requirements.txt`, and otherwise "Vanilla".

Quick actions, each of which then leaves the dashboard:

| Action | What it runs |
| --- | --- |
| Resume Workspace | VS Code and a terminal |
| Open in VS Code | `code <path>`. On Windows this goes through `cmd /C` |
| Open Terminal | `start cmd /K cd <path>` |
| Reveal in Explorer | `explorer <path>` |

`open_in_cursor` exists in Rust and launches `cursor` on `PATH`. **Unfinished:** no screen calls it.

When the dashboard is opened with AI memory enabled (Continue's browse flow, Recent Projects, Search Projects, and Workspace Dashboard all do this), it asks the default provider for two JSON blobs and caches them in `localStorage`:

- A project profile from the README: purpose, architecture, tech stack, workflow. Cached until the README snippet changes.
- A workspace memory: one-sentence summary, working-tree state, next steps, blockers. The prompt includes the profile, branch, up to five modified paths, three commit subjects, and `TODO.md`. Cached until the branch, HEAD hash, or modified-path list changes.

If no provider is configured, the memory card shows a failure state and the rest of the dashboard still works.

## Git

**Git Status** uses libgit2 (`git2`) on the active project's path. It discovers the repo from that directory, so a nested folder still resolves to the work tree.

You get the branch name, ahead/behind against the upstream when there is one, and four lists: conflicted, staged, modified, untracked.

| Keys | Action |
| --- | --- |
| `↑` `↓` | Move through the flattened file list |
| `Space` | Stage a modified or untracked file, or unstage a staged file. Conflicted files are not staged this way |
| `Ctrl+A` | Stage everything (`git2` index add-all, including deletions) |
| `Enter` | Open the diff for a modified or staged file |
| `Ctrl+Enter` | Open the commit box, if something is staged |
| `Ctrl+G` | In the commit box, replace the message with one drafted from the staged diff |
| `Enter` | In the commit box, commit. The signature is the repo's configured `user.name` and `user.email` |
| `Esc` | Close the commit box, or leave the screen |

The drafted message is asked to be a single conventional-commit line (`feat`, `fix`, `refactor`, `docs`, `style`, `perf`, `test`, `build`, `ci`, `chore`) with no explanation around it. You can edit it before Enter.

The diff view prints the patch from libgit2. `Ctrl+E` sends it to the default provider and asks for a short review: what changed, why, risks, and obvious bugs. `j`, `k`, arrows, Page Up, and Page Down scroll. `Esc` closes the review first, then leaves the diff.

Push, pull, branch switching, and a history browser are palette rows only. **Unfinished.**

## System

### System Monitor

CPU percent, used and total memory, and a running total of bytes received and sent across every interface, from `sysinfo`. The screen polls once a second. While the first sample is in flight it says "Gathering telemetry...". That label is this sample, not a product-analytics ping. Neural does not ship an analytics SDK.

### Clipboard History

A background thread reads the clipboard every 500 ms, keeps distinct non-empty strings, newest first, and drops the list at 100. The screen polls that list once a second. Enter writes the selected string back to the clipboard and returns to the previous screen.

The history lives in process memory. It is not written to disk, and it is gone when the process exits. It only contains text copied while Neural is running.

### Music (OS)

Title, artist, and play state from the Windows Global System Media Transport Controls session, polled once a second. `Space` and the on-screen buttons send play, pause, next, and previous. If nothing is playing, the title reads "No Media Playing".

### Apps

A background PowerShell scan reads `.lnk` shortcuts from the Start Menu (per-machine and per-user), the user desktop, and the public desktop, plus `.exe` files directly under `%LOCALAPPDATA%\Microsoft\WindowsApps`. Uninstallers and a few runtime aliases are skipped. Icons are written to the cache, and the list is reloaded from `apps.json`.

The screen shows a favorites grid and a list sorted by launch count, then recency, then name. Search is fuzzy on the name. `Ctrl+F` pins. `Enter` launches through `Start-Process`, falling back to `cmd /C start`. Counts and pins are stored in `apps_stats.json`. The root search box can launch the same apps without opening this screen.

### Local Development

Every 3 seconds, Neural runs `netstat -ano` and probes this fixed port list on `127.0.0.1`:

`3000`, `3001`, `4173`, `5000`, `5173`, `8000`, `8080`, `8081`, `8501`, `8787`, `9000`, `9090`, `11434`, `27017`, `5432`, `6379`.

An open port is named from the process (`mongod`, `postgres`, `redis`, `ollama`) or from a short HTTP `GET /` (Next.js, Vite, Express, FastAPI, Flask, Django, and generic Node, Python, Deno, or Bun). Each card shows port, CPU, memory, pid, and uptime. Hover shows buttons: open the URL, copy it, reveal the working directory, open a terminal there, and `taskkill /F` the pid.

### Focus Mode

A countdown. Focus is 25:00, the short break is 5:00. `Space` starts and pauses, `R` resets, `1` and `2` switch mode. A 15:00 long-break duration exists in the reset function. **Unfinished:** no control selects it, and no other app is blocked. The command subtitle that says "distraction blocker" is ahead of the screen.

## AI

Neural calls one provider at a time, the one marked default. The call is a single non-streaming completion. Three features use it:

| Feature | Where | What is sent |
| --- | --- | --- |
| Commit message | Git Status, `Ctrl+G` | The staged diff |
| Diff review | Diff view, `Ctrl+E` | That file's patch |
| Project profile and workspace memory | Project dashboard | README excerpt, then branch, commits, modified paths, `TODO.md` |

Nothing is sent until you open one of those screens with a provider configured. `AIService` refuses cloud calls with an empty key and tells you to open Settings.

### Configure a provider

**Settings → AI Providers.** Enter opens the form. The list shows Connected or Not Configured after a test, and Default on the selected provider.

On the form:

1. Paste a key (cloud providers) or an endpoint (Ollama).
2. Set the model name. Ollama can fill this from a dropdown after a successful test.
3. Optional: move the temperature slider (0.00 to 2.00). **Unfinished.** The value is saved and the request builders do not send it.
4. Check **Set as default AI provider** if this should be the one Git and the dashboard call.
5. **Test Connection**, then **Save**. `Esc` leaves without saving.

Built-in defaults when you have not saved over them:

| Provider | Default model | Endpoint | How Test Connection checks |
| --- | --- | --- | --- |
| Google Gemini | `gemini-2.5-flash` | Google's Generative Language API | `GET /v1beta/models` with the key |
| OpenAI | `gpt-4o` | `https://api.openai.com/v1` | `GET /v1/models` with a bearer token |
| Anthropic Claude | `claude-3-5-sonnet-20240620` | `https://api.anthropic.com/v1/messages` | A 1-token `POST`. HTTP 401 and 403 count as failure. Other statuses count as connected |
| Ollama | empty until you pick one | `http://localhost:11434` | `GET /api/tags`. No key |

Gemini, OpenAI, and Claude each send one user message and read the text back. Ollama calls `/api/generate` with `stream: false`. Keys stay in `localStorage` on this machine. See [Where data is stored](#where-data-is-stored).

Two toggles on the provider list are saved and not read by those calls. **Unfinished.**

- **Streaming Responses.** No provider implements `streamText`.
- **Workspace Memory.** The project dashboard asks for a memory because the screen passes `enableAiMemory`, not because this toggle is on.

`enableAISuggestions` and `cacheResponses` are fields in the saved settings object with no control and no reader.

## Spotify setup

Use your own Spotify app. Neural logs in with Authorization Code and PKCE. It does not send a client secret. The client id in source is a placeholder for whoever ships a build. Replace it for your own use, and do not commit a new one if the repo is public.

1. Open the [Spotify developer dashboard](https://developer.spotify.com/dashboard) and create an app. The name and description are what Spotify shows on the consent screen.
2. Add this redirect URI:

   `http://127.0.0.1:8000/callback`

   Use `127.0.0.1`, not `localhost`. The dashboard requires a port on a loopback URI. Neural does not listen on 8000. On each login it binds `127.0.0.1` on a port the OS assigns and sends `http://127.0.0.1:<that port>/callback`. Spotify's PKCE rules accept any port on `127.0.0.1` when the path matches a loopback URI you registered, so the path has to be `/callback`. The listener waits 3 minutes, checks the `state` parameter, and exchanges the code.
3. Copy the app's **Client ID**. Leave the client secret unused.
4. In the dashboard, allow the Spotify account you will log in with. If Spotify returns 403, Neural reports that the account is not allowlisted. A quota error is surfaced the same way.
5. In Neural, open **System → Spotify → Advanced Options**, replace the contents of **Custom Client ID** with yours, and press **Connect Account**. The browser opens. After you approve, the dashboard shows now playing, search (songs and playlists, five of each), your playlists, and recently played.

Connect writes the field to `localStorage` key `SPOTIFY_CLIENT_ID` when the field is not empty. An empty field does not clear a previously saved id. A value equal to the built-in constant is treated as no override, and that key is removed. To change the id that ships in a build, replace `DEFAULT_CLIENT_ID` in `neural/src/services/spotify.ts`.

`Ctrl+M` opens the side panel: art, progress, play/pause, previous, next, and up to three upcoming tracks. When Spotify is logged in, the panel also offers shuffle, repeat (off → context → track), and save-to-library. Otherwise it falls back to the Windows media session for play, pause, previous, and next.

Logout is the button on the Spotify dashboard. It drops the access token, refresh token, and expiry. It does not drop a custom client id.

Scopes requested at login: playback state and control, private and collaborative playlists, playlist modify, library read and modify, top tracks, recently played.

## Themes

**Settings → Themes.** Seven themes: Neural (the default), AMOLED, Midnight Blue, Frost, Catppuccin, Dracula, Hacker Green. Arrow keys apply the highlighted theme immediately. Enter stores it and goes back. Esc restores the theme you had when you opened the screen.

The saved id is `localStorage` key `neural-theme`.

## Where data is stored

Neural does not load a `.env` file. There is no `.env.example`.

| Name | Where it is set | What it does |
| --- | --- | --- |
| `TAURI_DEV_HOST` | Environment, optional | If set, Vite points hot reload at this host on port 1421 |
| `LOCALAPPDATA` | Windows environment | Parent of the apps cache. Unset, the code uses `C:\ProgramData` |

Everything else is local to the machine:

| Data | Where |
| --- | --- |
| AI keys, models, temperature, default provider, and the two toggles | WebView `localStorage`: `neural-ai-global`, `neural-ai-provider-gemini`, `neural-ai-provider-openai`, `neural-ai-provider-claude`, `neural-ai-provider-ollama` |
| Project profile and workspace memory caches | `localStorage` keys `proj_mem_<path>` and `ws_mem_<path>` |
| Spotify client id, access token, refresh token, expiry | `localStorage` keys `SPOTIFY_CLIENT_ID`, `SPOTIFY_ACCESS_TOKEN`, `SPOTIFY_REFRESH_TOKEN`, `SPOTIFY_EXPIRES_AT`. The PKCE verifier sits in `sessionStorage` only during login |
| Theme | `localStorage` key `neural-theme` |
| Active project, recent projects, roots, discovered projects, AI task, recent files | Tauri store file `workspace_context.json`, in the app config directory for `com.kusha.neural` |
| App pins and launch counts | Tauri store file `apps_stats.json`, same directory |
| Installed-app list and icons | `%LOCALAPPDATA%\neural\apps_cache\` (`apps.json` and `icons\`) |
| Clipboard history | Process memory only. Not written to disk |

Privacy, as the code behaves:

- Keys and Spotify tokens are in the WebView store, not in the OS keychain. `neural/src/services/spotify.ts` calls that out and names a future move to something like `tauri-plugin-stronghold`. Treat a copy of the WebView profile as a copy of those secrets.
- The clipboard thread can see every text value copied while Neural is running. It keeps 100 of them in RAM and does not persist them.
- The port probe opens TCP connections to `127.0.0.1` and may send `GET /` there. It does not send that data off the machine.
- Model prompts leave the machine only when you have configured a cloud provider and you open commit-message, diff-explain, or the project dashboard. Ollama stays on the endpoint you set, `http://localhost:11434` by default.
- There is no analytics SDK in the dependencies. The words "Gathering telemetry..." on System Monitor mean the first CPU sample has not arrived.

## Architecture

The WebView renders the palette. Desktop work goes through Tauri `invoke`. Model calls and Spotify are ordinary HTTPS from the WebView.

```mermaid
flowchart TB
  UI["React palette and command screens"]
  UI -->|invoke| Rust["Tauri commands in src-tauri/src"]
  Rust --> Git2["git2: status, diff, stage, commit"]
  Rust --> GitCli["git CLI: project dashboard"]
  Rust --> Host["sysinfo, clipboard, Windows media keys, Start Menu, netstat"]
  UI -->|HTTPS| AI["Gemini, OpenAI, Claude, or Ollama"]
  UI -->|PKCE loopback| Spotify["Spotify Web API"]
  UI --> Store["Tauri store and localStorage"]
```

| Layer | In this repo |
| --- | --- |
| Shell | Tauri 2. Window, shortcut, and bundle settings in `neural/src-tauri/tauri.conf.json` |
| Backend | Rust 2021, `git2`, `sysinfo`, `arboard`, the `windows` crate. Authors: Accquit |
| UI | React 19, TypeScript 5.8, Vite 7 |
| Style | Tailwind CSS 4, Framer Motion |
| Persistence | `@tauri-apps/plugin-store`, WebView `localStorage` |

```
IDEA.md                  product notes
README.md                this file
docs/assets/             screenshots of the UI
neural/
  package.json           npm scripts
  src/                   React UI
    commands/            one folder per command screen
    components/          palette, project dashboard
    core/                navigation, themes, AI, workspace state
    quickpanels/         Spotify panel
    services/spotify.ts  Spotify Web API client
  src-tauri/
    tauri.conf.json      window, dev server, bundle
    src/lib.rs           commands, shortcut, clipboard poll, project scan
    src/git.rs           libgit2 status, diff, commit
    src/apps.rs          Start Menu scan
    src/local_dev.rs     localhost port scan
    src/spotify_oauth.rs loopback OAuth listener
```

`reveal_in_explorer` also has branches for Finder and `xdg-open`, and `open_in_terminal` launches Terminal.app when the target is not Windows. Those branches are unused until the Windows-only modules compile behind `cfg`.

## Build

From `neural/`:

```bash
npm run build
npm run preview
npm run tauri build
```

`npm run build` is `tsc && vite build`. Output goes to `neural/dist`. `npm run preview` serves that build. `npm run tauri build` runs `npm run build` first (`beforeBuildCommand`), then bundles the desktop app. The bundle `targets` value is `"all"`. On a non-Windows machine the Rust crate still has to compile, and today it does not.

## Troubleshooting

**The window vanished.** It hides on blur, on `Esc` at the root, and when you close it. Press `Ctrl+Space`. Closing does not exit the process. Stop `neural` from Task Manager if you need it gone.

**`npm run tauri dev` fails before the window opens.** Use a current stable Rust. Cargo 1.83 stops on a dependency that requires edition 2024. The `windows` crate needs the Visual C++ build tools. Another process already bound to port 1420 makes Vite exit, because `strictPort` is on.

**Open in VS Code fails.** The dialog title is "Editor Error". The message says `code` is not on `PATH`.

**Git Status says no repository.** There is no active project, or that folder is not inside a git work tree. Set one from Search Projects or Continue.

**Commit fails.** The repo needs `user.name` and `user.email`. libgit2 uses the repo signature, and an empty message is ignored.

**"AI isn't configured."** Settings → AI Providers, add a key or a running Ollama, Test Connection, Save, and set it as default.

**Spotify: invalid redirect URI.** The registered URI must be a loopback address whose path is `/callback`, for example `http://127.0.0.1:8000/callback`. `localhost` is rejected by Spotify.

**Spotify: timed out.** The loopback listener gives up after 3 minutes.

**Spotify: 403 or quota.** The client repeats Spotify's development-mode errors: the account is not allowlisted, or the app's development quota is exhausted.

**Local Development is empty.** Only the ports listed above are checked, and only on `127.0.0.1`. A server bound to another interface or another port is invisible here.

**Apps list is empty right after launch.** The Start Menu scan runs in the background and writes the cache when it finishes. Open Apps again after it lands.

## Roadmap

In the tree, not done:

- **Windows is the only target.** Cross-platform means gating `apps.rs` and `local_dev.rs`, and giving media keys a backend that is not the Windows SMTC API. The macOS shortcut branch (`Command+Space`) and the Finder / `xdg-open` branches are already sketched.
- Git **Push**, **Pull**, **Branches**, and **Commit History** as commands. Commit as its own palette row.
- **Resume Workspace** and **Summarize Changes** as palette commands. Resume already runs from a project dashboard.
- A real left panel (`Ctrl+L`), and quick panels other than Spotify. `App.tsx` names git, clipboard, and AI as later panels.
- Continue's service list wired to the port scan. Continue's recommended-action card wired to an action. A way to set the current task and the current objective.
- Focus Mode as a distraction blocker, and a control for the 15:00 long break.
- `open_in_cursor` hooked up in the UI.
- Streaming responses, the temperature slider, and the workspace-memory toggle actually changing requests.
- Hotkeys and plugins screens.
- A quit command. Today, closing only hides the process.
- Moving Spotify tokens and AI keys out of `localStorage`.

[IDEA.md](IDEA.md) is the longer filter for a change: it should save time, shorten a context switch, or make the current workspace easier to see.

## Contributing

There is no separate contributing guide and no CI workflow. Open a pull request against `main`.

New commands need to work from the keyboard. A registry entry with no `view` shows up as "coming soon". Add the view in the same change that adds the command. Register your own Spotify app before you work on that screen. Do not commit a client id or an API key.

## License

License: TBD. This repository has no `LICENSE` file.
