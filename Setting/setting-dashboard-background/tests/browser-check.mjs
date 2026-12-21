// Real-browser check (not part of `npm test`): node tests/browser-check.mjs
// Syncs the real the background library art into a temp folder, serves it, and runs the engine in headless Chrome with a
// private profile (never touches an open Chrome): every entry's art loads and paints, a 3000x2000 PNG is
// shrunk to <=1920 px WebP by the real canvas path, stored in IndexedDB, survives a "reload", and deletes.
import { mkdtempSync, copyFileSync, writeFileSync, readFileSync, rmSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { syncBackgrounds } from '../scripts/sync-backgrounds.mjs';

const CHROME = process.env.CHROME || ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].find(existsSync);
if (!CHROME) { console.error('Chrome not found (set CHROME=...)'); process.exit(2); }
const here = fileURLToPath(new URL('..', import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'bgbrowser-'));
const out = join(dir, 'dash-backgrounds');
const r = syncBackgrounds({ out });
if (r.missing.length) { console.error('missing', r.missing); process.exit(1); }
copyFileSync(join(here, 'scripts/index.js'), join(dir, 'engine.js'));
writeFileSync(join(dir, 'index.html'), `<!doctype html><meta charset=utf-8><link rel=stylesheet href="dash-backgrounds/backgrounds.css">
<style>#main{width:400px;height:300px;background:var(--bg-art) center bottom/cover no-repeat}</style><div id=main></div><pre id=out></pre>
<script type=module>
import { createBackgroundSetting, createIdbKv, earlyScript } from './engine.js';
const res = { checks: {} }, ok = (k, v) => { res.checks[k] = !!v; };
try {
  const entries = await (await fetch('dash-backgrounds/backgrounds.json')).json();
  const scenes = entries.filter(e => e.kind === 'scene');
  const mk = () => createBackgroundSetting({ entries, storageKey: 'test:bg', kv: createIdbKv('bgtest') });
  const bg = mk(); await bg.load();
  ok('plain-default', bg.current() === '' && !document.documentElement.hasAttribute('data-bg'));
  // every entry: thumb/art URL loads, and (scenes) CSS paints a non-none image on #main in light and dark
  const loads = async (u) => { const r = await fetch(u); return r.ok && /image\\//.test(r.headers.get('content-type')); };
  let allLoad = true; for (const e of entries) for (const th of [true, false]) if (!await loads(bg.file(e.id, th))) { allLoad = false; res.bad = bg.file(e.id, th); }
  ok('all-art-loads(' + entries.length + ')', allLoad);
  let paints = true;
  for (const theme of ['light', 'dark']) for (const e of scenes) {
    document.documentElement.setAttribute('data-theme', theme); bg.set(e.id); bg.refreshPhase();
    const bi = getComputedStyle(document.getElementById('main')).backgroundImage;
    if (!/url\\(/.test(bi)) { paints = false; res.bad = e.id + '/' + theme; }
  }
  ok('scenes-paint-light-and-dark', paints);
  document.documentElement.setAttribute('data-theme', 'light'); bg.set('');
  // real upload: 3000x2000 PNG -> shrink -> IDB
  const cv = document.createElement('canvas'); cv.width = 3000; cv.height = 2000; const g = cv.getContext('2d'); g.fillStyle = '#c33'; g.fillRect(0, 0, 3000, 2000);
  const png = await new Promise(r => cv.toBlob(r, 'image/png')); const f = new File([png], 'big.png', { type: 'image/png' });
  const it = await bg.add(f);
  const bmp = await createImageBitmap(it.blob);
  ok('shrunk-to-1920-webp', it.blob.type === 'image/webp' && bmp.width === 1920 && bmp.height === 1280);
  bg.use(it.id);
  ok('custom-paints', /blob:/.test(getComputedStyle(document.getElementById('main')).backgroundImage));
  ok('dim-overlay', (bg.setDim(30), /linear-gradient/.test(document.documentElement.style.getPropertyValue('--custom-bg'))));
  const bg2 = mk(); const n = await bg2.load();
  ok('survives-reload', n === 1 && bg2.current() === 'custom');
  let bad = false; try { await bg.add(new File([png], 'x.gif', { type: 'image/gif' })); } catch (e) { bad = e.message === 'type'; }
  ok('rejects-gif', bad);
  await bg.remove(it.id);
  ok('delete->plain', bg.current() === '' && !document.documentElement.hasAttribute('data-bg') && (await mk().load()) === 0);
  ok('earlyScript-runs', (() => { localStorage.setItem('test:bg', 'coast'); document.documentElement.removeAttribute('data-bg'); new Function(earlyScript('test:bg', ['coast','custom']))(); return document.documentElement.getAttribute('data-bg') === 'coast' && /^(dawn|day|dusk|night)$/.test(document.documentElement.getAttribute('data-bgphase')); })());
} catch (e) { res.error = String(e && e.stack || e); }
document.getElementById('out').textContent = 'RESULT' + JSON.stringify(res) + 'END';
</script>`);

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.md': 'text/plain' };
const srv = createServer((q, s) => {
  const p = join(dir, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!p.startsWith(dir) || !existsSync(p)) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'content-type': types[extname(p)] || 'application/octet-stream' }); s.end(readFileSync(p));
}).listen(0);
const port = srv.address().port;
import { spawn } from 'node:child_process';
const prof = join(dir, 'profile');
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', `--user-data-dir=${prof}`, '--remote-debugging-port=0', `http://127.0.0.1:${port}/`], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let text = '';
try {
  let dbg = '';
  for (let i = 0; i < 100 && !dbg; i++) { await sleep(200); try { dbg = readFileSync(join(prof, 'DevToolsActivePort'), 'utf8').split('\n')[0].trim(); } catch { /* not yet */ } }
  if (!dbg) throw new Error('chrome did not start');
  let pages = [];
  for (let i = 0; i < 50 && !pages.length; i++) { await sleep(200); pages = (await (await fetch(`http://127.0.0.1:${dbg}/json`)).json()).filter((p) => p.type === 'page'); }
  const ws = new WebSocket(pages[0].webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0; const pend = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } };
  const call = (method, params = {}) => new Promise((res) => { pend.set(++id, res); ws.send(JSON.stringify({ id, method, params })); });
  for (let i = 0; i < 100 && !text; i++) {
    await sleep(300);
    const r = await call('Runtime.evaluate', { expression: "document.getElementById('out') && document.getElementById('out').textContent", returnByValue: true });
    text = r.result?.result?.value || '';
  }
  ws.close();
} finally { srv.close(); chrome.kill(); }
const dom = '<pre id="out">' + text + '</pre>';
const m = dom.match(/<pre id="out">RESULT(.*?)END<\/pre>/s);
let code = 1;
if (!m) { console.error('no result in page'); console.error(dom.slice(dom.indexOf('<pre'), dom.indexOf('<pre') + 600)); }
else {
  const res = JSON.parse(m[1]);
  for (const [k, v] of Object.entries(res.checks)) console.log((v ? 'PASS ' : 'FAIL ') + k);
  if (res.error) console.log('ERROR', res.error); if (res.bad) console.log('bad:', res.bad);
  code = !res.error && Object.values(res.checks).length >= 9 && Object.values(res.checks).every(Boolean) ? 0 : 1;
}
try { rmSync(dir, { recursive: true, force: true }); } catch { /* chrome may hold the profile briefly */ }
process.exit(code);
