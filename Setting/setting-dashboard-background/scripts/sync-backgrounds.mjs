#!/usr/bin/env node
/**
 * Copy the background artwork from dashboard-background-themes into a system's own folder, and emit the
 * CSS + entry list the engine needs. The background library is the source of truth; nothing loads from it at runtime
 * (each system ships its own copy).
 *
 *   node sync-backgrounds.mjs --out <system>/dash-backgrounds [--src <the background library folder>] [--only id,id] [--prefix dash-backgrounds/] [--key sys:bg]
 *
 * Writes into --out:  <the background library relative paths>  (coast/coast-day.svg, photos/x.webp, photos/thumbs/x.webp, photos/CREDITS.md)
 *                     backgrounds.css        (rules for every copied entry + the "custom" slot)
 *                     backgrounds.json / backgrounds.js (the entries actually copied; .js = `export default [...]`)
 *                     background-boot.js     (module that creates window.BG; needs --key <localStorage key>)
 *                     background-engine.js   (copy of scripts/index.js, so the system needs no path into this library)
 * Exits 1 if a file the manifest names is missing. Prints a warning for photos without a confirmed licence.
 */
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cssFor, entryFiles } from './index.js';

export const DEFAULT_SRC = process.env.BACKGROUNDS_DIR || join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..', 'dashboard-background-themes');

export function syncBackgrounds({ root = DEFAULT_SRC, out, only = null, prefix = 'dash-backgrounds/', key = 'app:bg' } = {}) {
  if (!out) throw new Error('out is required');
  // Git Bash on Windows rewrites an argument like /dash-backgrounds/ into D:/Git/dash-backgrounds/ .
  if (/^[A-Za-z]:[\\/]|^file:|\\/.test(prefix)) throw new Error(`--prefix "${prefix}" looks like a file path, not a URL folder. In Git Bash run with MSYS_NO_PATHCONV=1, or write the prefix without a leading slash.`);
  const src = join(root, 'backgrounds');
  const mf = join(src, 'manifest.json');
  if (!existsSync(mf)) throw new Error('manifest.json not found in ' + src);
  const manifest = JSON.parse(readFileSync(mf, 'utf8'));
  const entries = manifest.entries.filter((e) => !only || only.includes(e.id));
  if (only) for (const id of only) if (!entries.some((e) => e.id === id)) throw new Error('unknown id: ' + id);

  const missing = [], copied = [];
  for (const f of new Set(entries.flatMap(entryFiles))) {
    // animated art lives in the background library/animated/final/ (manifest path "animated/<name>.svg")
    const from = f.startsWith('animated/') ? join(root, 'animated/final', f.slice(9)) : join(src, f);
    if (!existsSync(from)) { missing.push(f); continue; }
    mkdirSync(dirname(join(out, f)), { recursive: true });
    copyFileSync(from, join(out, f));
    copied.push(f);
  }
  if (entries.some((e) => e.kind === 'photo') && existsSync(join(src, 'photos/CREDITS.md'))) {
    copyFileSync(join(src, 'photos/CREDITS.md'), join(out, 'photos/CREDITS.md')); copied.push('photos/CREDITS.md');
  }
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'backgrounds.css'), cssFor(entries, prefix) + '\n', 'utf8');
  writeFileSync(join(out, 'backgrounds.json'), JSON.stringify(entries, null, 2) + '\n', 'utf8');
  // ESM copies so a classic-script app or a no-fetch page can `import` them from a module tag.
  writeFileSync(join(out, 'backgrounds.js'), 'export default ' + JSON.stringify(entries) + ';\n', 'utf8');
  copyFileSync(join(dirname(fileURLToPath(import.meta.url)), 'index.js'), join(out, 'background-engine.js'));
  // Ready-made boot module: <script type="module" src="<prefix>background-boot.js"></script>. Sets window.BG.
  writeFileSync(join(out, 'background-boot.js'), [
    "import { createBackgroundSetting } from './background-engine.js';",
    "import entries from './backgrounds.js';",
    `const bg = createBackgroundSetting({ entries, prefix: ${JSON.stringify(prefix)}, storageKey: ${JSON.stringify(key)} });`,
    "window.BG = bg; bg.restore();",
    "bg.load().then(() => window.dispatchEvent(new Event('bg-ready')));",
    "setInterval(bg.refreshPhase, 600000);",
    "export default bg;", ''].join('\n'), 'utf8');
  return { entries, copied, missing, licenceWarnings: entries.filter((e) => e.licenceOk === false).map((e) => `${e.id}: ${e.licence}`) };
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  const a = process.argv.slice(2), get = (n) => { const i = a.indexOf('--' + n); return i >= 0 ? a[i + 1] : undefined; };
  try {
    const r = syncBackgrounds({ root: get('src') || DEFAULT_SRC, out: get('out'), only: get('only')?.split(','), prefix: get('prefix') || 'dash-backgrounds/', key: get('key') || 'app:bg' });
    console.log(`${r.entries.length} entries, ${r.copied.length} files copied`);
    for (const w of r.licenceWarnings) console.warn('LICENCE: ' + w);
    if (r.missing.length) { console.error('MISSING in the background library: ' + r.missing.join(', ')); process.exit(1); }
  } catch (e) { console.error(e.message); process.exit(1); }
}
