# Neural

A keyboard-first desktop command center for the project you already have open.

Neural is a small always-on-top window. `Ctrl+Space` shows it, you pick a command, and it hides when you leave. It sits beside the editor: resume a workspace, see git, launch an app, or check what is listening on localhost.

[IDEA.md](IDEA.md) is the product note behind the code. The aim is to start, continue, and finish work from one place, and to spend less time switching contexts. Version 0.1.0 is that idea as a Windows desktop app. The bundle id is `com.kusha.neural`.

<!--
Screens below were captured from `npm run dev` in a browser, at the 640×450
window size in neural/src-tauri/tauri.conf.json. They are the real UI.
Still worth capturing on a Windows desktop, where the Rust backend runs:
the Ctrl+Space overlay on a real desktop, Git Status against a dirty repo,
the Apps grid, Local Development with live ports, and Spotify after login
(including the Ctrl+M quick panel).
-->

## Screens

These were taken from the Vite dev server, framed at the Tauri window size (640×450). The packaged window is frameless and transparent, and it draws this same UI.

### Command palette

![Neural command palette. Continue is selected above Projects, AI, Git, System, and Settings.](docs/assets/launcher.png)

### Continue

![Continue before any workspace folder is added.](docs/assets/continue.png)

### Themes

![Appearance screen listing Neural, AMOLED, Midnight Blue, Frost, and the top of Catppuccin.](docs/assets/themes.png)

### AI providers

![AI providers: Google Gemini as the default, plus OpenAI, Anthropic Claude, and local Ollama. None are configured.](docs/assets/ai-providers.png)

## Features

The list is limited to behavior the UI or the Rust commands actually implement.

### Launcher

- Frameless window, 640×450, always on top, hidden from the taskbar. It starts hidden.
- `Ctrl+Space` shows or hides it and recenters it. The macOS build path registers `Command+Space` instead. Closing the window hides the process. Losing focus hides it. `Esc` at the root hides it.
- Search matches a command's title, description, and keywords. On Windows, installed apps join the same list (fuzzy match on the name). Launching an app hides the window.
- Arrow keys and Enter walk the list. The categories are Projects, AI, Git, System, and Settings.
- `Ctrl+M` opens the Spotify quick panel on the side of the palette.

### Projects

- **Continue** opens the active project in VS Code (`code` must be on `PATH`). With no project yet, it asks you to add a workspace folder. When a project is active it shows the branch, modified and staged counts, and a recommended-action label chosen from those counts. Enter opens the project in VS Code. The label itself is not wired to a separate action.
- **Search Projects** scans folders you add, three levels deep. A directory counts as a project when it contains `.git`, `package.json`, `Cargo.toml`, `pyproject.toml`, `requirements.txt`, `go.mod`, `pubspec.yaml`, `composer.json`, `build.gradle`, `pom.xml`, `Makefile`, or `CMakeLists.txt`. The scan skips dependency and build directories such as `node_modules`, `target`, and `dist`.
- **Recent Projects** keeps the last 10 opened paths.
- The project dashboard guesses a framework (Next.js, Vite / React, Tauri, Rust, Node.js, Go, Python, or Vanilla), and shows the branch, last commit, and up to five modified paths. Those git facts come from the `git` binary. Actions: open VS Code, open a terminal, reveal the folder in Explorer, or resume (VS Code and a terminal together).
- With an AI provider configured, that dashboard asks it for a short profile of the project's README and a workspace memory from the branch, recent commits, modified files, and `TODO.md`.

### Git

Git Status uses libgit2 (`git2`).

- Branch, ahead/behind, and the conflicted, staged, modified, and untracked paths.
- `Space` stages or unstages the selected file. `Ctrl+A` stages everything. `Enter` opens a diff. `Ctrl+Enter` commits, using the signature already configured in that repository.
- `Ctrl+G` in the commit box asks the default AI provider for a conventional commit message from the staged diff.
- In the diff, `Ctrl+E` asks the provider to explain the change. `j` and `k` scroll.

### System

- **System Monitor.** CPU, memory, and network throughput from `sysinfo`, refreshed once a second.
- **Clipboard History.** Text seen on the local clipboard, newest first, capped at 100 distinct entries. Enter copies the selected entry back.
- **Music (OS).** Play, pause, next, and previous through the Windows system media controls. Off Windows the command returns no session.
- **Spotify.** PKCE login in the system browser, then playback, search, playlists, and recently played through the Spotify Web API. Tokens stay in `localStorage`. The quick panel uses Spotify when a session exists, and the Windows media session otherwise. The client reports Spotify development-mode failures (quota, and accounts that are not allowlisted) when the API returns them.
- **Apps.** Windows Start Menu and Desktop shortcuts, plus executables under WindowsApps, with icons, favorites (`Ctrl+F`), and launch counts.
- **Local Development.** Probes a fixed set of localhost ports with `netstat`: `3000`, `3001`, `4173`, `5000`, `5173`, `8000`, `8080`, `8081`, `8501`, `8787`, `9000`, `9090`, `11434`, `27017`, `5432`, `6379`. It names the listener from the process and a short HTTP read (Next.js, Vite, Express, FastAPI, Flask, Django, Ollama, MongoDB, PostgreSQL, Redis, and a few generic runtimes) and can stop the process with `taskkill`.
- **Focus Mode.** A timer: 25 minutes of focus, 5 minutes of break. Space starts and pauses it.

### Settings

- **AI Providers.** Google Gemini, OpenAI, Anthropic Claude, and Ollama. Each one stores a key (or an Ollama URL), a model, and a temperature. You can test the connection and set the default. The built-in default models are `gemini-2.5-flash`, `gpt-4o`, and `claude-3-5-sonnet-20240620`. Ollama defaults to `http://localhost:11434`.
- **Themes.** Neural, AMOLED, Midnight Blue, Frost, Catppuccin, Dracula, and Hacker Green. Arrow keys preview the highlighted theme. Enter saves it. The saved id is the `localStorage` key `neural-theme`.

## Roadmap

These names appear in the UI, or the code is only partly wired. They are not finished features.

- The Git category lists **Commit**, **Push**, **Pull**, **Branches**, and **Commit History** with no view. The category screen marks them "coming soon". Push, pull, branch switching, and history have no backend commands. Staging, diff, and commit already work inside Git Status.
- **Resume Workspace** and **Summarize Changes** are listed the same way. Resume already runs from a project dashboard. There is no summarize command. The diff viewer can explain one file, and the project dashboard can write a workspace memory when a provider is configured.
- Focus Mode's command description says "distraction blocker". The screen is only the timer.
- `Ctrl+L` opens a panel whose content is the text "Left Panel Prototype".
- Spotify is the only registered quick panel. `App.tsx` names git, clipboard, and AI panels as later work.
- Continue renders a local-services list, and `ServiceProvider` always returns an empty array. The port scan that works is the Local Development command.
- `open_in_cursor` is a Rust command. No screen calls it.
- The workspace context can store a current AI task and recent files. No screen writes them. Continue's "Current Objective" line is a fixed placeholder.
- The streaming-responses toggle is saved. Each provider only implements a single `generateText` request.
- The Settings category description mentions hotkeys and plugins. Neither has a screen.

## Tech stack

| Layer | In this repo |
| --- | --- |
| Shell | Tauri 2 (`neural/src-tauri`) |
| Backend | Rust 2021 edition, `git2`, `sysinfo`, `arboard`, the `windows` crate |
| UI | React 19, TypeScript 5.8, Vite 7 |
| Style | Tailwind CSS 4, Framer Motion |
| Persistence | `@tauri-apps/plugin-store`, `localStorage` |

`package.json`, `src-tauri/Cargo.toml`, and `src-tauri/tauri.conf.json` all say version `0.1.0`. The product name in the Tauri config is `neural`. The window title is `Neural`.

## Architecture

The webview renders the palette and the command screens. Desktop work goes through Tauri `invoke`. Model calls and Spotify are ordinary HTTPS from the webview.

```mermaid
flowchart TB
  UI["React palette and command views"]
  UI -->|invoke| Rust["Tauri commands in src-tauri/src"]
  Rust --> Git2["git2: status, diff, stage, commit"]
  Rust --> GitCli["git CLI: project dashboard"]
  Rust --> Host["sysinfo, clipboard, Windows media keys, Start Menu, netstat"]
  UI -->|HTTPS| AI["Gemini, OpenAI, Claude, or Ollama"]
  UI -->|PKCE| Spotify["Spotify Web API"]
  UI --> Store["Tauri store and localStorage"]
```

## Prerequisites

- Windows. See [Platforms](#platforms).
- Node.js and npm. The repo does not pin a Node version.
- A Rust toolchain new enough for the crates in `neural/src-tauri/Cargo.lock`. Cargo 1.83 cannot parse a dependency that requires edition 2024.
- The Visual C++ build tools, which the `windows` crate needs when compiling on Windows.
- The WebView2 runtime, which Tauri 2 uses on Windows.
- `git` on `PATH` for the project dashboard. Git Status uses libgit2 and does not shell out.
- `code` on `PATH` for "Open in VS Code".

## Install and run

From `neural/`:

```bash
npm install
npm run tauri dev
```

`beforeDevCommand` in `tauri.conf.json` is `npm run dev`. That starts Vite on port 1420 with `strictPort`, and the window loads `http://127.0.0.1:1420`.

The palette alone, without the Rust process:

```bash
npm run dev
```

Commands that call `invoke` do nothing useful in a plain browser. Themes, Focus Mode, and the AI provider screens do not need the host.

## Build

```bash
npm run build
npm run preview
npm run tauri build
```

`npm run build` is `tsc && vite build`. Output goes to `neural/dist`. `npm run preview` serves that build. `npm run tauri build` runs `npm run build` first (`beforeBuildCommand`), then bundles the desktop app. The bundle `targets` value is `"all"`.

## Configuration

Neural does not load a `.env` file, and the repo has no `.env.example`.

| Name | Where | What it does |
| --- | --- | --- |
| `TAURI_DEV_HOST` | environment, optional | When set, Vite sends HMR to this host on port 1421. |
| `LOCALAPPDATA` | environment, Windows | Parent directory for the scanned-apps cache (`neural/apps_cache`). Unset, the code uses `C:\ProgramData`. |

Secrets are typed into the app, not supplied as environment variables.

- AI settings are `localStorage` keys `neural-ai-global` and `neural-ai-provider-*`.
- Spotify tokens are `localStorage` keys `SPOTIFY_ACCESS_TOKEN`, `SPOTIFY_REFRESH_TOKEN`, and `SPOTIFY_EXPIRES_AT`. A custom client id is `SPOTIFY_CLIENT_ID`. If that key is absent, the client uses the constant in `neural/src/services/spotify.ts`.
- The active project, recent projects, workspace roots, and discovered projects are in the Tauri store file `workspace_context.json`. App favorites and launch counts are in `apps_stats.json`.

## Platforms

Windows is the OS this crate is written to build on.

`neural/src-tauri/src/apps.rs` and `local_dev.rs` import `std::os::windows` and shell out to PowerShell, `netstat`, and `taskkill` with no `cfg` gate. Media controls call the Windows Global System Media Transport Controls API and are stubbed off Windows.

`reveal_in_explorer` has branches for Finder and `xdg-open`, and `open_in_terminal` launches Terminal.app when the target is not Windows. Those branches stay unused until the Windows-only modules compile behind `cfg`.

## Project structure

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
    src/lib.rs           commands, shortcut, clipboard poll
    src/git.rs           libgit2 status, diff, commit
    src/apps.rs          Start Menu scan
    src/local_dev.rs     localhost port scan
    src/spotify_oauth.rs loopback OAuth listener
```

## Contributing

This repo has no contributing guide and no CI workflow. Open a pull request against `main`.

[IDEA.md](IDEA.md) is the filter for a change: it should save time, shorten a context switch, or make the current workspace easier to see. New commands need to work from the keyboard. A registry entry with no `view` is shown as "coming soon". Add the view in the same change that adds the command.

## License

License: TBD. This repository has no `LICENSE` file.
