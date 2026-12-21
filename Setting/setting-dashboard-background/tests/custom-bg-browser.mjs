// Real-browser check for scripts/custom-bg.js: node tests/custom-bg-browser.mjs
// Drives the module through its real DOM (file input, tiles, delete + confirm dialog, dim slider, cycle, reload) in headless Chrome.
import { mkdtempSync, copyFileSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const CHROME = process.env.CHROME || ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].find(existsSync);
if (!CHROME) { console.error('Chrome not found (set CHROME=...)'); process.exit(2); }
const here = fileURLToPath(new URL('..', import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'cbbrowser-'));
copyFileSync(join(here, 'scripts/custom-bg.js'), join(dir, 'custom-bg.js'));
writeFileSync(join(dir, 'index.html'), `<!doctype html><meta charset=utf-8>
<style>html[data-bg="custom"]{--bg-art:var(--custom-bg,none)}#main{width:400px;height:300px;background:var(--bg-art) center/cover no-repeat}</style>
<div id=main></div><div id=picker></div><pre id=out></pre><script src="custom-bg.js"></script>
<script>
const res = JSON.parse(sessionStorage.getItem('res') || '{"checks":{}}'), ok = (k, v) => { res.checks[k] = !!v; }, sleep = (ms) => new Promise(r => setTimeout(r, ms));
const BG = ['', 'coast'];
function setBg(id) { if (!(BG.includes(id) || (id === 'custom' && CustomBg.count()))) id = ''; if (id) document.documentElement.setAttribute('data-bg', id); else document.documentElement.removeAttribute('data-bg'); localStorage.setItem('t:bg', id); }
let toasts = [];
function render() { const cur = document.documentElement.getAttribute('data-bg') || ''; document.getElementById('picker').innerHTML = '<div id=grid>' + CustomBg.tilesHtml(cur) + '</div>' + CustomBg.uploadHtml(cur); }
async function run() {
  { const b = localStorage.getItem('t:bg'); if (b && sessionStorage.getItem('stage') === '2') document.documentElement.setAttribute('data-bg', b); } // what a system's head script does
  await CustomBg.init({ key: 'cbtest', setBg, rerender: render, lang: () => 'en', toast: (m) => toasts.push(m) });
  render();
  const stage = sessionStorage.getItem('stage') || '1';
  if (stage === '2') {
    ok('survives-reload', CustomBg.count() === 1 && document.documentElement.getAttribute('data-bg') === 'custom');
    ok('custom-paints-after-reload', /blob:/.test(getComputedStyle(document.getElementById('main')).backgroundImage));
    ok('dim-restored', /linear-gradient/.test(document.documentElement.style.getPropertyValue('--custom-bg')));
    document.querySelector('[data-cb-del]').click(); await sleep(100);
    ok('confirm-dialog-shown', !!document.querySelector('[role=alertdialog]'));
    document.querySelector('[data-cf=no]').click(); await sleep(50);
    ok('cancel-keeps-image', CustomBg.count() === 1 && !document.querySelector('[role=alertdialog]'));
    document.querySelector('[data-cb-del]').click(); await sleep(50);
    document.querySelector('[data-cf=yes]').click(); await sleep(300);
    ok('delete->plain', CustomBg.count() === 0 && !document.documentElement.hasAttribute('data-bg') && !document.querySelector('[data-cb-use]') && toasts.length > 0);
    return;
  }
  const mkFile = async (w, h, type, name) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'); g.fillStyle = '#c33'; g.fillRect(0, 0, w, h); const b = await new Promise(r => cv.toBlob(r, type)); return new File([b], name, { type }); };
  const upload = async (files) => { const dt = new DataTransfer(); files.forEach(f => dt.items.add(f)); const fi = document.getElementById('cbFile'); fi.files = dt.files; fi.dispatchEvent(new Event('change', { bubbles: true })); await sleep(700); };
  await upload([await mkFile(3000, 2000, 'image/png', 'big.png')]);
  ok('uploaded-and-applied', CustomBg.count() === 1 && document.documentElement.getAttribute('data-bg') === 'custom' && toasts.length === 1);
  const blob = await (await fetch(document.querySelector('[data-cb-use] div').style.backgroundImage.slice(5, -2))).blob();
  const bmp = await createImageBitmap(blob);
  ok('shrunk-to-1920', bmp.width === 1920 && bmp.height === 1280);
  ok('tile+upload-markup', document.querySelectorAll('[data-cb-use]').length === 1 && document.getElementById('cbDim') && document.querySelector('[data-cb-del]'));
  ok('custom-paints', /blob:/.test(getComputedStyle(document.getElementById('main')).backgroundImage));
  const dm = document.getElementById('cbDim'); dm.value = 30; dm.dispatchEvent(new Event('input', { bubbles: true }));
  ok('dim-overlay', /linear-gradient/.test(document.documentElement.style.getPropertyValue('--custom-bg')) && localStorage.getItem('cbtest:bgdim') === '30');
  await upload([new File(['x'], 'a.gif', { type: 'image/gif' })]);
  ok('rejects-gif', CustomBg.count() === 1 && /JPG, PNG/.test(document.getElementById('cbMsg') ? document.getElementById('cbMsg').textContent : toasts.join()));
  ok('cycle', (() => { setBg('coast'); const n = CustomBg.cycle(BG, (x) => 'N:' + x); return /My image 1/.test(n) && document.documentElement.getAttribute('data-bg') === 'custom'; })()
    && (() => { const n = CustomBg.cycle(BG, (x) => 'N:' + x); return n === 'N:' && !document.documentElement.getAttribute('data-bg'); })());
  setBg('custom'); render();
  sessionStorage.setItem('res', JSON.stringify(res)); sessionStorage.setItem('stage', '2'); location.reload();
  return 'reload';
}
run().then(r => { if (r !== 'reload') document.getElementById('out').textContent = 'RESULT' + JSON.stringify(res) + 'END'; }).catch(e => { res.error = String(e && e.stack || e); document.getElementById('out').textContent = 'RESULT' + JSON.stringify(res) + 'END'; });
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
  code = !res.error && Object.values(res.checks).length >= 13 && Object.values(res.checks).every(Boolean) ? 0 : 1;
}
try { rmSync(dir, { recursive: true, force: true }); } catch { /* chrome may hold the profile briefly */ }
process.exit(code);
