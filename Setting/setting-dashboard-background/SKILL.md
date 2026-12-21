---
name: setting-dashboard-background
description: Port Settings › Background — a per-device picture behind a dashboard's work area, picked from a thumbnail grid (5 scenes + 3 photos, time-of-day and light/dark aware, Plain by default) with a top-bar cycle button, plus "My image" uploads (add up to 8 of the user's own pictures, darken slider, delete) kept on the device only. The artwork is copied from the the background library repo by a sync script. Use when a system needs a background setting, a change/add/delete-background picker, or the same backgrounds as C-12.
---

# Settings › Background

The engine takes its entry list from the background library's `manifest.json`; storage, shrinker and clock are injected.

## 1. The rule

**The choice is one attribute: `<html data-bg="<id>">`.** `''` (no attribute) = Plain, `custom` = one of the user's
uploads. CSS maps id → artwork; JS only validates the id, sets the attribute and saves it. Per device
(localStorage + IndexedDB), never uploaded. Plain is the default, and an unknown id, or `custom` with no uploads,
reads as Plain, never as a broken image.

## 2. Where the images come from: the background library

the `dashboard-background-themes` repository's `backgrounds/` folder is the **only** source of art. Its `manifest.json`
lists every entry (id, label, files, thumb, licence) in picker order. To add or drop a background: change the background library
(files + manifest + `photos/CREDITS.md`), then re-run the sync in each system. **Never** hand-copy images, and
never load art from the background library at runtime (systems are sold standalone; each ships its own copy).

```bash
node scripts/sync-backgrounds.mjs --out <system>/dash-backgrounds            # all 11
node scripts/sync-backgrounds.mjs --out <system>/dash-backgrounds --only coast,paper,reef,karst,koipond   # scenes only
#   --src <folder> (or env BACKGROUNDS_DIR): the dashboard-background-themes folder
#   --prefix <url folder> default dash-backgrounds/ ; path-routed apps: /dash-backgrounds/   (Git Bash: prefix the command with MSYS_NO_PATHCONV=1)
#   --key <localStorage key> for the generated boot module, e.g. ACME_TOUR:work:bg
```
Writes `<out>/<the background library relative paths>` (`coast/coast-day.svg`, `photos/x.webp`, `photos/thumbs/x.webp`,
`photos/CREDITS.md`), `backgrounds.css` (rules for every entry + the `custom` slot), `backgrounds.json` / `backgrounds.js` (entries
actually copied), `background-engine.js` (a copy of `scripts/index.js`, so the system has no path into this library) and
`background-boot.js` (creates `window.BG`; one `<script type="module">` tag). Exits 1 if the manifest names a file that is missing; prints `LICENCE:` for photos without a
confirmed licence. Include `<out>` in the system's build/publish copy-list.

Current set: scenes `coast` `paper` `reef` `karst` `koipond`; photos `photo-matterhorn-lake` (CC BY-SA), `photo-himalaya` (CC BY), `photo-city-river` (Unsplash). Photos with CC BY / CC BY-SA need a credits line under the picker (read `photos/CREDITS.md`).

## 3. API (`scripts/index.js`, zero dependencies)

`createBackgroundSetting({entries, prefix, storageKey, storage, kv, shrink, root, now, isDark, makeUrl, freeUrl})`

| Member | Notes |
|---|---|
| `current()` `set(id)` `ids()` `find(id)` | `ids()` = `['', ...shipped]`; `set` validates and persists |
| `restore()` `refreshPhase()` | boot + every 10 min (dawn 5–8, day 8–17, dusk 17–20, night) |
| `file(id, thumb=true)` | picker thumbnail / art URL for the current theme + phase |
| `load()` | boot: reads uploads from IndexedDB; never throws if IndexedDB is blocked |
| `add(file)` | JPEG/PNG/WebP ≤ 10 MB, max 8; shrunk to ≤ 1920 px WebP q0.85 (redraw drops EXIF). Throws `Error('type'\|'size'\|'full'\|'save')`, map to your messages |
| `use(id)` `remove(id)` `custom` | select / delete an upload; deleting the showing one (or the last one) → Plain |
| `dim()` `setDim(n)` | darken overlay 0–60 on uploads |
| `cycle()` | Plain → shipped → each upload → Plain; returns `{id, n}` for the toast |
| `cssFor(entries, prefix)` `earlyScript(key, ids)` `resolveFile` `entryFiles` `phaseAt` | pure helpers |
| `createIdbKv()` `shrinkImage()` | browser defaults (DB `accdash`, store `kv`, key `customBgs`) |

## 4. Wiring

Fast path (no bundler step, works for classic-script apps:
```html
<script>/* <head>, before first paint: output of earlyScript('sys:bg', [...ids, 'custom']) */</script>
<link rel="stylesheet" href="dash-backgrounds/backgrounds.css">
<script type="module" src="dash-backgrounds/background-boot.js"></script>   <!-- sets window.BG, fires 'bg-ready' -->
```
Or by hand in your own module:
```js
import { createBackgroundSetting } from './dash-backgrounds/background-engine.js';
import entries from './dash-backgrounds/backgrounds.js';
const bg = createBackgroundSetting({ entries, storageKey: 'sys:bg' });
bg.restore(); await bg.load(); setInterval(bg.refreshPhase, 600000);
toggleBtn.onclick = () => { const r = bg.cycle(); toast(name(r)); };
// picker: radiogroup of ['', ...bg.ids().slice(1)] with bg.file(id) thumbs, then bg.custom tiles each with a 🗑
// button (confirm dialog -> bg.remove), a file input -> for each file bg.add(f) then bg.use(last.id), a range input -> bg.setDim
```
```css
html[data-bg] #mainWrap{background:var(--bg-art) var(--bg-pos)/var(--bg-size) no-repeat;background-attachment:var(--bg-attach)}  /* work area only */
@media (forced-colors:active),(prefers-contrast:more),print{html[data-bg] #mainWrap{background-image:none}}
```

## 5. Persisted state

| Where | Key | Value |
|---|---|---|
| localStorage | `<key>` / `<key>customid` / `<key>dim` | picked id / which upload / darken % |
| IndexedDB `accdash` › `kv` | `customBgs` | `[{id, blob}]` (the uploads) |

## 6. Pitfalls already solved

1. **Art on `body`/sidebar/top bar** makes the shell unreadable: paint the work area only.
2. **Restoring after paint flashes Plain**: run the early script in `<head>`.
3. **Photos expose translucent areas the scenes hid** (grids, tinted alerts, headings): add 92 % opaque plates; tinted boxes use the `::before` trick.
4. **Document-scrolling apps** need `background-attachment: fixed`, or `cover` stretches over the whole page.
5. **Path-routed apps** (`/c/<company>/…`): pass `--prefix '/dash-backgrounds/'`, or URLs resolve to the HTML fallback.
6. **Thumbnails depend on theme and phase**: re-render the picker after a theme change.
7. **Uploads**: always shrink (a 16 MP photo in IndexedDB is slow to paint); revoke object URLs on delete; a user-chosen image can be any brightness, hence the darken slider.
8. **Standalone**: no image is read from the background library or another system at runtime.
9. **Git Bash rewrites `--prefix /dash-backgrounds/` into `D:/Git/dash-backgrounds/`** (every URL then 404s). The script refuses a drive-letter/`file:` prefix; use `MSYS_NO_PATHCONV=1`.
10. **Vite apps**: do not `import` the synced files from an inline module in `index.html` (Vite tries to bundle `public/` files and fails with UNRESOLVED_IMPORT, even with `import()` + `@vite-ignore`). Load `background-boot.js` through a plain `src` tag; it is copied untouched from `public/`.
11. **Per-scene fallback colour** (`--bg-fill`) is not in the manifest; the area is transparent until the image loads. Add `bgFill` to the the background library manifest if wanted.
12. **Replacing an older picker**: delete its per-scene CSS rules and its i18n keys for dropped photos, update the early-script id regex (`custom` and the new photo ids), and re-sync (old art names like `coastfull-day.svg` no longer exist).

## 7. Test

- `npm test` — 17 unit tests (phase, validation, cycle, upload limits/rollback, dim, delete rules, reload, blocked IndexedDB, CSS output) and the the background library sync against the real checkout (every manifest file exists, copies, licence warnings surfaced).
- `npm run test:browser` — headless Chrome with a private profile: every entry's art loads, scenes paint in light and dark, a real 3000×2000 PNG is shrunk to 1920×1280 WebP, stored in IndexedDB, survives a reload, a GIF is rejected, delete returns to Plain, the early script runs.
- Live check of a real system (picker markup, plates, contrast): `dashboard-background-picker` skill in `skill_06.10.26`.

## Animated scenes + thumbnails
- Scene entries in the background library `manifest.json` have `thumbs` (stills in `backgrounds/thumbs/`) and `animated` (looping SVGs in `animated/final/`). Re-run the sync; the CSS, engine and files follow.
- UI: one checkbox in the Background card: `BG.setAnim(this.checked)`, checked state `BG.anim()`. Default on; the CSS block is inside `prefers-reduced-motion:no-preference`, so reduced-motion users keep the static art.
- Weight: koi pond is about 2.9 MB per theme and reef about 1.9 MB; they only download when picked. Re-render thumbnails after the art changes (headless Chrome screenshot, 640x400, `center bottom/cover`, WebP q82).

## "My image" for systems that carry the picker inline
`scripts/custom-bg.js` is the "My image" upload feature as one dependency-free classic script, `window.CustomBg`, for systems whose
picker is inline code . It owns the IndexedDB store
(own DB `dashbg_<key>`, so it never clashes with the system's), shrink to <= 1920 px WebP, tiles with 🗑, file input, darken
slider, its own confirm dialog and 5-language text (en/ko/vi/zh/ja, falls back to en). Wire it in 7 steps:
1. Copy `scripts/custom-bg.js` to `<system>/dash-backgrounds/custom-bg.js`; add `<script src="dash-backgrounds/custom-bg.js"></script>` right after the early head script.
2. Early head script regex: add `|custom`.
3. CSS: `html[data-bg="custom"]{--bg-art:var(--custom-bg,none)}` (add `--bg-size:cover;--bg-pos:center` if the system's work-area rule reads them).
4. `setBg(id)`: also accept `'custom'` when `window.CustomBg && CustomBg.count()`.
5. Picker: `CustomBg.tilesHtml(cur)` inside the thumbnail grid, `CustomBg.uploadHtml(cur)` right after it (it spans the grid row).
6. Cycle button (if any): `const name = CustomBg.cycle(BG_PRESETS, bgName)` instead of `setBg(next)`.
7. Once, after `setBg` is defined: `CustomBg.init({ key:'<unique prefix>', setBg, rerender: <redraw the picker>, toast: <optional>, lang: <optional>, style:{surface,text,border,brand,muted} })`.
`lang` defaults to i18next, then a numeric `lang` (0 ko, 1 en, 2 vi, 3 zh, 4 ja), then `<html lang>`. Systems with `let lang` or their own language variable pass it.
Test: `node tests/custom-bg-browser.mjs` (13 checks: upload, shrink, dim, gif rejected, cycle, reload, confirm/cancel/delete).

## Dark mode uses night
Manifest entry field `"darkPhase": "night"` (set on `coast` and `karst`): in dark theme the scene always shows that phase's art, in every phase, static and animated, and the picker thumbnail follows. Without it a phase scene keeps the old rule (dark + day = dusk). `cssFor`/`resolveFile` honour it; inline systems carry `html[data-theme="dark"][data-bg="<id>"][data-bgphase]{...night...}` (4 attributes beat the 3-attribute phase rules) and `bgFile()` returns `thumbs/<id>-night.webp` when dark.
