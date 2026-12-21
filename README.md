# Essential Skill Files for All Systems

Library of reusable, framework-free skill packages (plain ESM, no dependencies). Each package is both a skill a VS Code + Claude session can load and a
library you can copy into another system. Every folder below has its own `README.md` with the package list.

## Folders

| Folder | Packages | What it is and what it is for |
|---|---|---|
| `Auth` | 5 | Sign-in and access: email login, Google OAuth, password recovery, multi-company routing, role-based permission check. |
| `Data` | 7 | Data layer: record store, realtime sync, offline write queue, file storage, audit log, backup/restore, client error reporting. |
| `Expert` | 2 | Export and output: print-to-PDF and downloadable Word documents. |
| `Header` | 5 | Top-bar controls: clock, global search, language switcher, notification center, theme mode. |
| `Login-Signup-UI` | 1 | Standalone Sign in / Create account screen (plain HTML + CSS + JS, UI only, wire your own auth via events). |
| `Integration` | 6 | Outside services: Gemini AI, cloud translation, Google Drive, GitHub backup, Cloudflare KV, webhooks. |
| `Platform` | 3 | Cross-cutting runtime pieces: i18n engine, date-time picker, unsaved-changes guard. |
| `Setting` | 14 | Settings screens (brand, time zone, permissions, staff, change log, ...), the app shell (sidebar, layout) and notification sounds. |
| `Skill Library` | index | The index of the whole library: how packages are structured, how to read a `SKILL.md`, and how the packages fit together. |


## Where to start

When evaluating a new project, load the `Skill Library` folder first (it is the index), then load only the group folders you need, starting with `Auth`, `Data` and `Platform` as the foundation.
