import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, statSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createBackgroundSetting, phaseAt, resolveFile, cssFor, earlyScript, entryFiles, CUSTOM_MAX } from '../scripts/index.js';
import { syncBackgrounds, DEFAULT_SRC } from '../scripts/sync-backgrounds.mjs';

const ENTRIES = [
  { id: 'coast', label: 'Living coast', kind: 'scene', files: { dawn: 'coast/coast-dawn.svg', day: 'coast/coast-day.svg', dusk: 'coast/coast-dusk.svg', night: 'coast/coast-night.svg' } },
  { id: 'paper', label: 'Paper', kind: 'scene', files: { light: 'paper/paper-light.svg', dark: 'paper/paper-dark.svg' } },
  { id: 'photo-himalaya', label: 'Himalaya', kind: 'photo', files: 'photos/photo-himalaya.webp', thumb: 'photos/thumbs/photo-himalaya.webp' },
];
const mem = () => { const m = {}; return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: (k) => { delete m[k]; }, m }; };
const rootStub = () => { const a = {}, st = {}; return { a, st, setAttribute: (k, v) => { a[k] = v; }, removeAttribute: (k) => { delete a[k]; }, getAttribute: (k) => a[k] ?? null, style: { setProperty: (k, v) => { st[k] = v; }, removeProperty: (k) => { delete st[k]; } } }; };
const kvStub = () => { const d = {}; return { d, get: async (k) => d[k], put: async (k, v) => { d[k] = v; }, del: async (k) => { delete d[k]; } }; };
const file = (type = 'image/png', size = 1000) => ({ type, size, name: 'x' });
const mk = (o = {}) => {
  const storage = mem(), root = rootStub(), kv = kvStub();
  let n = 0;
  const api = createBackgroundSetting({ entries: ENTRIES, storageKey: 'x:bg', storage, root, kv,
    shrink: async () => ({ blob: ++n }), makeUrl: (b) => 'blob:' + b.blob, freeUrl: () => {}, now: () => new Date(2026, 0, 1, 12), ...o });
  return { api, storage, root, kv };
};

test('phase boundaries', () => {
  const p = (h) => phaseAt(new Date(2026, 0, 1, h));
  assert.deepEqual([4, 5, 7, 8, 16, 17, 19, 20, 23].map(p), ['night', 'dawn', 'dawn', 'day', 'day', 'dusk', 'dusk', 'night', 'night']);
});

test('default is Plain; restore leaves the page unchanged', () => {
  const { api, root } = mk();
  assert.equal(api.current(), '');
  api.restore();
  assert.equal(root.a['data-bg'], undefined);
  assert.equal(root.a['data-bgphase'], 'day');
});

test('set validates, stores, unknown -> Plain; "custom" with no uploads -> Plain', () => {
  const { api, root, storage } = mk();
  assert.equal(api.set('paper'), 'paper');
  assert.equal(storage.m['x:bg'], 'paper');
  assert.equal(api.set('nope'), '');
  assert.equal(api.set('custom'), '');
  assert.equal(root.a['data-bg'], undefined);
});

test('resolveFile: dark+day uses dusk; light/dark pairs; photos use the thumb in pickers', () => {
  assert.equal(resolveFile(ENTRIES[0], { dark: true, phase: 'day' }), 'coast/coast-dusk.svg');
  assert.equal(resolveFile(ENTRIES[0], { dark: false, phase: 'day' }), 'coast/coast-day.svg');
  assert.equal(resolveFile(ENTRIES[0], { phase: 'night' }), 'coast/coast-night.svg');
  assert.equal(resolveFile(ENTRIES[1], { dark: true }), 'paper/paper-dark.svg');
  assert.equal(resolveFile(ENTRIES[2], { thumb: true, prefix: 'p/' }), 'p/photos/thumbs/photo-himalaya.webp');
  assert.equal(resolveFile(ENTRIES[2], { prefix: 'p/' }), 'p/photos/photo-himalaya.webp');
  assert.equal(resolveFile(null), '');
});

test('cssFor: phase rules, dark rules, custom slot', () => {
  const css = cssFor(ENTRIES.filter((e) => e.kind === 'scene'));
  assert.match(css, /html\[data-bg="coast"\]\[data-bgphase="dusk"\],html\[data-theme="dark"\]\[data-bg="coast"\]\[data-bgphase="day"\]\{--bg-art:url\("dash-backgrounds\/coast\/coast-dusk\.svg"\)/);
  assert.match(css, /html\[data-theme="dark"\]\[data-bg="paper"\]\{--bg-art:url\("dash-backgrounds\/paper\/paper-dark\.svg"\)/);
  assert.match(css, /html\[data-bg="custom"\]\{--bg-art:var\(--custom-bg,none\)/);
});

test('cycle walks Plain -> shipped -> uploads -> Plain', async () => {
  const { api } = mk();
  await api.load();
  const a = await api.add(file()); api.set('');
  const seen = [];
  for (let i = 0; i < 6; i++) seen.push(api.cycle());
  assert.deepEqual(seen.map((s) => s.id), ['coast', 'paper', 'photo-himalaya', 'custom', '', 'coast']);
  assert.equal(seen[3].n, 1);
  assert.ok(a.id);
});

test('upload: type, size and count limits; stored shrunk; used immediately', async () => {
  const { api, kv, root } = mk();
  await api.load();
  await assert.rejects(api.add(file('image/gif')), /type/);
  await assert.rejects(api.add(file('image/png', 11 * 1024 * 1024)), /size/);
  const it = await api.add(file());
  assert.equal(kv.d.customBgs.length, 1);
  assert.equal(api.use(it.id), 'custom');
  assert.equal(root.a['data-bg'], 'custom');
  assert.match(root.st['--custom-bg'], /url\("blob:/);
  for (let i = 1; i < CUSTOM_MAX; i++) await api.add(file());
  await assert.rejects(api.add(file()), /full/);
  assert.equal(api.custom.length, CUSTOM_MAX);
});

test('upload that fails to save is rolled back', async () => {
  const { api, kv } = mk();
  await api.load();
  kv.put = async () => { throw new Error('quota'); };
  await assert.rejects(api.add(file()), /save/);
  assert.equal(api.custom.length, 0);
});

test('darken slider is clamped to 0-60 and added as an overlay', async () => {
  const { api, root } = mk();
  await api.load();
  const it = await api.add(file()); api.use(it.id);
  assert.equal(api.setDim(999), 60);
  assert.equal(api.setDim(-5), 0);
  api.setDim(30);
  assert.match(root.st['--custom-bg'], /^linear-gradient\(rgba\(0,0,0,0\.3\),rgba\(0,0,0,0\.3\)\),url\(/);
});

test('delete: removing the showing upload, or the last one, goes back to Plain; others are kept', async () => {
  const { api, root, kv } = mk();
  await api.load();
  const a = await api.add(file()), b = await api.add(file());
  api.use(a.id);
  assert.equal(await api.remove(a.id), true);
  assert.equal(root.a['data-bg'], undefined, 'was showing -> Plain');
  assert.equal(api.custom.length, 1);
  assert.equal(kv.d.customBgs.length, 1);
  api.use(b.id);
  await api.remove(b.id);
  assert.equal(api.current(), '');
  assert.equal(await api.remove('ghost'), false);
});

test('deleting a non-showing upload leaves the current background alone', async () => {
  const { api, root } = mk();
  await api.load();
  const a = await api.add(file()), b = await api.add(file());
  api.set('paper');
  await api.remove(a.id);
  assert.equal(root.a['data-bg'], 'paper');
  assert.equal(api.custom[0].id, b.id);
});

test('uploads survive a reload; "custom" saved but store emptied reads as Plain', async () => {
  const { api, storage, kv, root } = mk();
  await api.load();
  const it = await api.add(file()); api.use(it.id);
  const again = createBackgroundSetting({ entries: ENTRIES, storageKey: 'x:bg', storage, root: rootStub(), kv, makeUrl: (b) => 'u', freeUrl() {} });
  assert.equal(await again.load(), 1);
  assert.equal(again.active().id, it.id);
  delete kv.d.customBgs;
  const empty = createBackgroundSetting({ entries: ENTRIES, storageKey: 'x:bg', storage, root, kv });
  await empty.load();
  assert.equal(empty.current(), '');
  assert.equal(root.a['data-bg'], undefined);
});

test('blocked IndexedDB: load() does not throw, shipped list still works', async () => {
  const { api } = mk({ kv: { get: async () => { throw new Error('blocked'); }, put: async () => {} } });
  assert.equal(await api.load(), 0);
  assert.equal(api.set('coast'), 'coast');
});

test('earlyScript is valid JS and only accepts listed ids', () => {
  const src = earlyScript('x:bg', ['coast', 'custom']);
  new Function(src);
  assert.match(src, /\^\(coast\|custom\)\$/);
});

// ---- the background library sync: runs against the real the background library checkout when present ---------------------------------------
const hasSrc = existsSync(join(DEFAULT_SRC, 'backgrounds', 'manifest.json'));

test('sync-backgrounds: every file the the background library manifest names exists, copies, emits css+json', { skip: !hasSrc && 'the background library not found' }, () => {
  const out = mkdtempSync(join(tmpdir(), 'bgsync-'));
  try {
    const r = syncBackgrounds({ out });
    assert.deepEqual(r.missing, []);
    assert.equal(r.entries.length, 8);
    for (const e of r.entries) for (const f of entryFiles(e)) assert.ok(statSync(join(out, f)).size > 0, f);
    const css = readFileSync(join(out, 'backgrounds.css'), 'utf8');
    assert.match(css, /data-bg="koipond"/);
    assert.match(css, /data-bg="custom"/);
    for (const e of r.entries) assert.ok(css.includes(`[data-bg="${e.id}"]`), 'css rule for ' + e.id);
    assert.ok(existsSync(join(out, 'background-engine.js')) && existsSync(join(out, 'backgrounds.js')));
    assert.ok(JSON.parse(readFileSync(join(out, 'backgrounds.json'), 'utf8')).some((e) => e.id === 'photo-city-river'));
    assert.deepEqual(r.licenceWarnings, [], 'every shipped photo has a confirmed licence');
    assert.ok(existsSync(join(out, 'photos/CREDITS.md')));
  } finally { rmSync(out, { recursive: true, force: true }); }
});

test('sync-backgrounds: --only copies a subset; unknown id is an error', { skip: !hasSrc && 'the background library not found' }, () => {
  const out = mkdtempSync(join(tmpdir(), 'bgsync-'));
  try {
    const r = syncBackgrounds({ out, only: ['reef'] });
    assert.deepEqual(r.entries.map((e) => e.id), ['reef']);
    assert.ok(!existsSync(join(out, 'photos')));
    assert.throws(() => syncBackgrounds({ out, only: ['nope'] }), /unknown id/);
  } finally { rmSync(out, { recursive: true, force: true }); }
});

test('sync-backgrounds: a prefix mangled into a file path (Git Bash) is refused with a hint', () => {
  for (const prefix of ['D:/Git/dash-backgrounds/', 'C:\\x\\y', 'file:///x/']) {
    assert.throws(() => syncBackgrounds({ out: join(tmpdir(), 'never'), prefix }), /looks like a file path/, prefix);
  }
});

// ---- animated scenes + still thumbnails (2026-12-01) ----
const SCENE = { id: 'reef', kind: 'scene', files: { light: 'reef/reef-light.svg', dark: 'reef/reef-dark.svg' },
  thumbs: { light: 'thumbs/reef-light.webp', dark: 'thumbs/reef-dark.webp' }, animated: { light: 'animated/reef-light.svg', dark: 'animated/reef-dark.svg' } };

test('resolveFile: scene pickers use thumbs, the page art stays the full file', () => {
  assert.equal(resolveFile(SCENE, { dark: true, thumb: true, prefix: 'p/' }), 'p/thumbs/reef-dark.webp');
  assert.equal(resolveFile(SCENE, { dark: false, thumb: false, prefix: 'p/' }), 'p/reef/reef-light.svg');
});

test('entryFiles lists thumbs and animated files; cssFor adds a reduced-motion-guarded animated block', () => {
  const f = entryFiles(SCENE);
  assert.ok(f.includes('thumbs/reef-dark.webp') && f.includes('animated/reef-light.svg'));
  const css = cssFor([SCENE], 'dash-backgrounds/');
  assert.match(css, /@media \(prefers-reduced-motion:no-preference\)\{\nhtml\[data-bganim\]\[data-bg="reef"\]\{--bg-art:url\("dash-backgrounds\/animated\/reef-light\.svg"\)/);
  assert.match(css, /html\[data-theme="dark"\]\[data-bganim\]\[data-bg="reef"\]/);
});

test('animation flag: on by default, saved as key+anim, earlyScript restores it', () => {
  const { api, root, storage } = mk();
  api.restore();
  assert.ok('data-bganim' in root.a);
  api.setAnim(false);
  assert.equal(storage.getItem('x:bganim'), '0');
  assert.equal(api.anim(), false);
  assert.match(earlyScript('x:bg', ['reef']), /x:bganim/);
});

test('darkPhase: dark theme always uses that phase (file + CSS), other scenes keep day->dusk', () => {
  const files = { dawn: 'a/dawn.svg', day: 'a/day.svg', dusk: 'a/dusk.svg', night: 'a/night.svg' };
  const coast = { id: 'coast', files, animated: files, darkPhase: 'night' }, karst = { id: 'karst', files, animated: files };
  for (const ph of ['dawn', 'day', 'dusk', 'night']) assert.match(resolveFile(coast, { dark: true, phase: ph }), /night/);
  assert.match(resolveFile(coast, { dark: false, phase: 'day' }), /day/);
  assert.match(resolveFile(karst, { dark: true, phase: 'day' }), /dusk/);
  const css = cssFor([coast, karst], '');
  assert.match(css, /html\[data-theme="dark"\]\[data-bg="coast"\]\[data-bgphase\]\{--bg-art:url\("a\/night\.svg"\)/);
  assert.match(css, /html\[data-theme="dark"\]\[data-bganim\]\[data-bg="coast"\]\[data-bgphase\]\{--bg-art:url\("a\/night\.svg"\)/);
  assert.doesNotMatch(css, /\[data-bg="coast"\]\[data-bgphase="day"\]/);
  assert.match(css, /\[data-bg="karst"\]\[data-bgphase="day"\]\{--bg-art:url\("a\/dusk\.svg"\)/);
});
