# Setting — settings screens, app shell and notification skills

**14 skill packages** (one folder each)
(an internal task-management app). The prefix shows the group: `setting-` is the Settings screens,
`shell-` is the app frame, `notify-` is notifications.


## Structure of every package

```
<package-name>/
  SKILL.md      description (frontmatter name/description) + porting guide: API, wiring, pitfalls already solved
  package.json  name, version, "test" script
  CHANGELOG.md  change history
  scripts/      framework-free ESM library, no dependencies, no DOM access on import
  reference/    extra detail (schema, SQL, pitfalls) that SKILL.md points to
  tests/        runnable node:test tests
```

**How to use:** read the package's `SKILL.md`, copy `scripts/index.js` into your project, then pass in
`store`, `now`, `t`, etc. through the `createX({...})` factory (see the Wiring section of SKILL.md).

**Verification:** `node --test tests/*.test.mjs` was run in all 14 packages and every one passes
(10 to 17 tests per package). The tests only prove the pure library logic is correct; they do not prove
it has been wired into any application.

## Important note

These packages were written for a task-management app (tasks, daily reports, staff scoring). Configuration
is kept in one shared "settings store", not in Postgres/Supabase. When using them in another project you
must write your own storage layer (`store`) and UI. The packages provide the **logic** only.

---

## The 14 packages

### `shell-` group — app frame

| Package | What it does |
|---|---|
| `shell-sidebar-nav` | Module registry that decides menu order, visibility (adminOnly → master switch → per-role read permission), unread badges, default module, route blocking and the version badge. |
| `shell-layout-switch` | Sidebar ↔ top bar switch (persisted), collapsed rail, mobile drawer; fixes the stuck-scrim bug and the rail collapsing on every menu click. |

### `setting-` group — Settings screens

| Package | What it does |
|---|---|
| `setting-brand` | Logo (max 4 MB; raster images downscaled to 256 px, SVG kept as-is), company name, system name and tagline; an empty value falls back to the default; draws the favicon and tab title. |
| `setting-timezone` | IANA time zone from an allow-list plus a ±720-minute offset, with validation; short labels like `ICT+5m`; lists what is affected when it changes. |
| `setting-language-overrides` | Admin edits UI wording per language as a layer over the shipped dictionary (the original is never lost); empty or identical-to-original values are removed; search, add key, JSON export/import. |
| `setting-sidebar-menu` | Screen to reorder, rename and hide menu modules on a draft, saved in one go; admin-only modules cannot be hidden. Writes the data that `shell-sidebar-nav` reads. |
| `setting-permissions` | Role × module × action (read/create/update/delete) permission matrix per role; on first use it derives grants from existing access so nobody loses access; writes imply read. |
| `setting-staff-master` | Staff list kept separate from login accounts (linked through `empCode`), auto-generated initials for Task IDs, base64 signature, deactivate instead of delete; blocks deleting the last admin or yourself. |
| `setting-team-roles` | Admin-editable Team list (or any enum): self-seeds on first edit, keeps old values through an alias table, blocks deletion while records use a value, migrates records on rename. |
| `setting-dashboard-background` | Per-device background behind the work area: 5 scenes + 3 photos (copied from the background library by a sync script), thumbnail picker, top-bar cycle, Plain default, time-of-day and light/dark aware; "My image" uploads (up to 8, shrunk, device-only, darken slider, delete). |
| `setting-change-log` | Change-history screen: before/after diff, filters by action/module/actor/date, text search, paging, multi-select bulk delete, JSON/CSV export before deleting. |
| `setting-admin-notice` | A single admin notice (280 characters) stored as one setting, shown in red at the top of the notification list, with an expiry (expired notices are no longer returned). |
| `setting-demo-mode` | Sample-data mode: visible to admins only, expiry computed from a stored timestamp (closing the tab cannot leave demo mode stuck), countdown clock, server-side sample data cleanup when turned off. |
| `setting-video-guide` | Guide video: paste a URL (YouTube/Vimeo/Loom converted to embed) or upload up to 200 MB; upload → re-point → delete old file order so a failed save never loses the working video; fresh signed URL on each view. |
| `setting-payment-integrations` | Self-service connection panel for 16 payment providers (Stripe, Square, PayPal, Tyro, eWAY, Airwallex, Pin, Pinch, Zeller, Afterpay, Smartpay, MYOB PayBy, CommBank, NAB, ANZ, Westpac): accurate how-to-connect steps, webhook URL, and a server-verified Test & save (real check for providers with a safe endpoint, honest "Saved" for the rest); secrets stored server-side via RLS-locked table + admin-only RPCs. |

### `notify-` group — notifications

| Package | What it does |
|---|---|
| `notify-sound-alerts` | WebAudio alert sounds per event (4 presets); "missing key = on" rule so deployments keep their old behavior; autoplay unlock; voice selection; chime for everyone but speech only for your own tasks. |
