// Starts Bay City on this computer: sets itself up the first time, then serves the game to this computer only.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { execSync, spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const home = path.dirname(fileURLToPath(import.meta.url)), root = path.join(home, 'dist'), port = +(process.env.PORT || 5190), url = `http://localhost:${port}/`;
if (+process.versions.node.split('.')[0] < 22) { console.error(`Bay City needs Node.js 22 or newer (you have ${process.versions.node}). Get it from https://nodejs.org`); process.exit(1); }
// newest change among the game's own files, so an updated copy rebuilds itself
const newest = f => { const s = fs.statSync(f); return s.isDirectory() ? Math.max(0, ...fs.readdirSync(f).map(n => newest(path.join(f, n)))) : s.mtimeMs; };
const run = c => execSync(c, { cwd: home, stdio: 'inherit' }), page = path.join(root, 'index.html');
try {
  if (!['vite', 'three', '@dimforge/rapier3d-compat'].every(m => fs.existsSync(path.join(home, 'node_modules', m)))) { console.log('First run: downloading what the game needs...'); run('npm install --omit=dev --no-audit --no-fund'); }
  if (!fs.existsSync(page) || Math.max(...['src', 'public', 'index.html'].map(f => newest(path.join(home, f)))) > fs.statSync(page).mtimeMs) { console.log('Building the game...'); run('npm run build'); }
} catch { console.error('\nSetup did not finish. Check your internet connection and try again.'); process.exit(1); }
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', glb: 'model/gltf-binary', wasm: 'application/wasm', json: 'application/json', jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', svg: 'image/svg+xml', wav: 'audio/wav', ogg: 'audio/ogg' };
const open = () => { if (process.env.NO_OPEN) return; const [c, a] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : [process.platform === 'darwin' ? 'open' : 'xdg-open', [url]]; spawn(c, a, { stdio: 'ignore', detached: true }).on('error', () => { }).unref(); };
http.createServer((q, r) => {
  let f; try { f = path.normalize(path.join(root, decodeURIComponent(new URL(q.url, url).pathname))); } catch { r.writeHead(400); return r.end(); }
  if (f !== root && !f.startsWith(root + path.sep)) { r.writeHead(403); return r.end(); }
  if (f.endsWith(path.sep) || f === root) f = path.join(f, 'index.html');
  fs.stat(f, (e, s) => { if (e || !s.isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': T[path.extname(f).slice(1)] || 'application/octet-stream', 'Content-Length': s.size, 'Cache-Control': 'no-cache' }); fs.createReadStream(f).pipe(r); });
}).on('error', e => { if (e.code === 'EADDRINUSE') { console.log('Already running, opening ' + url); open(); } else throw e; })
  .listen(port, '127.0.0.1', () => { console.log(`\nBay City is running at ${url}\nKeep this window open while you play. Close it to quit.`); open(); });
