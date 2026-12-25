// Runs every test against a private copy of the game with the online server, three at a time (JOBS changes that). Needs Google Chrome.
import { spawn } from 'node:child_process'; import { T as limit } from './browser.mjs';
const port = process.env.PORT || '8791', url = `http://localhost:${port}/`, only = process.argv.slice(2).map(a => a.replace(/["^]/g, '')), sleep = ms => new Promise(r => setTimeout(r, ms));
const list = ['play street', 'play law', 'net', 'story', 'story pad', 'shop', 'action', 'life', 'menu', 'settings', 'jobs', 'nav', 'places ride', 'places roads', 'places rooms', 'arrest', 'traffic', 'carphysics'].filter(t => !only.length || only.some(o => t.startsWith(o)));
const srv = spawn(process.execPath, ['node_modules/wrangler/bin/wrangler.js', 'dev', '--port', port], { stdio: 'ignore', env: { ...process.env, WRANGLER_HIDE_BANNER: 'true' } });
const stop = () => { if (process.platform === 'win32') spawn('taskkill', ['/PID', srv.pid, '/T', '/F'], { stdio: 'ignore' }); else srv.kill(); };
if (!list.length) { console.log('No test has that name.'); stop(); process.exit(1); }
let up = false; for (let i = 0; i < 60 && !up; i++) { await sleep(500); up = await fetch(url).then(r => r.ok, () => false); }
if (!up) { console.log('The test server did not start. Run "npm install" and "npm run build" first.'); stop(); process.exit(1); }
let bad = 0; const one = t => new Promise(done => { const [f, ...a] = t.split(' '), p = spawn(process.execPath, [`tests/${f}.mjs`, ...a], { env: { ...process.env, URL: url } }); let o = ''; p.stdout.on('data', d => o += d); p.stderr.on('data', d => o += d); const T = setTimeout(() => p.kill(), limit(180000)); p.on('close', c => { clearTimeout(T); if (c) bad++; console.log(`${c ? 'FAIL' : 'ok  '}  ${t}`); if (c) console.log(o.split('\n').filter(l => /FAIL|Error/.test(l)).slice(0, 5).join('\n')); done(); }); });
const work = async () => { while (list.length) await one(list.shift()); }; const n = list.length; await Promise.all(Array.from({ length: +process.env.JOBS || 3 }, work)); stop(); console.log(bad ? `${bad} of ${n} failed` : `All ${n} passed`); process.exitCode = bad ? 1 : 0;
