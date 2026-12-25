// Motorbikes, boats, highway, airport, marina and rooms. Arguments: "ride", "roads" or "rooms" to run one part.
import { launch, T } from './browser.mjs';
const part = process.argv[2] || 'all', want = n => part === 'all' || part === n;
const b = await launch({ defaultViewport: { width: 640, height: 360 } }), p = await b.newPage();
p.on('pageerror', e => { console.log('PAGEERR', e.message); process.exit(1); });
p.on('console', m => ['error', 'warning', 'warn'].includes(m.type()) && /rror|room/.test(m.text()) && console.log('  !', m.text().slice(0, 300)));
await p.goto((process.env.URL || 'http://localhost:5180/') + '?auto=1&q=low&h=12');
await p.waitForFunction('window.READY||window.ERR', { timeout: T(60000), polling: 200 });
const err = await p.evaluate('window.ERR||""');
if (err) { console.log('FAIL  loads ', err.slice(0, 400)); await b.close(); process.exit(1); }

await p.evaluate(() => {
  const g = G, real = g.frame.bind(g); g.frame = () => { }; g.composer.render = () => { }; g.world.cull = () => { }; g.god = true;
  window.out = []; window.ok = (n, c, x = '') => out.push(`${c ? 'PASS' : 'FAIL'}  ${n}  ${x}`);
  window.step = (n, f) => { try { f(); } catch (e) { ok(n + ' threw', false, e.stack.slice(0, 400)); } };
  window.run = (s, f) => { for (let i = 0; i < s * 30; i++) { if (f?.(i / 30) === true) return i / 30; real(1 / 30); } return s; };
  window.key = k => { g.I.h[k] = 1; run(.1); };
  window.tp = (x, z, y = 0) => { const q = g.player; if (q.car) g.exit(); if (q.rb) { q.rise(); q.col.setEnabled(true); } g.over = 0; g.wanted = 0; q.teleport(x, .3, z, y); q.cur = q.prev = null; q.hp = 100; g.camYaw = y; run(.2); };
  const V = g.gift.constructor;
  window.car = (t, x, z, yaw, y = .05) => {
    const L = g.traffic.list; for (const o of L) if (Math.hypot(o.pos.x - x, o.pos.z - z) < 7) { o.rest(false); o.phys.body.setTranslation({ x: 300, y: .5, z: -300 + L.indexOf(o) * 9 }, true); o.touched = true; o.cur = o.prev = null; }
    const v = new V(g, t, x, y, z, yaw); v.keep = v.touched = true; L.push(v); return v;
  };
});

if (want('ride')) await p.evaluate(() => {
  const g = G, T = g.traffic, pl = g.player;
  step('bike', () => {
    T.max = 0; for (let i = T.list.length - 1; i >= 0; i--) if (T.list[i].driver === 'npc') { T.list[i].remove(); T.list.splice(i, 1); } /* a clear road: nobody steers round what is ahead */ tp(57, 60); const v = car('bike', 57, 330, Math.PI); g.enter(v); g.I.d = { KeyW: 1 }; let top = 0, tilt = 1;
    run(6, () => { top = Math.max(top, v.speed); tilt = Math.min(tilt, v.phys.upY ?? 1); }); ok('motorbike accelerates and stays up', top > 24 && tilt > .9 && pl.car === v, `${(top * 3.6) | 0} km/h, upright ${tilt.toFixed(2)}`);
    g.I.d = { KeyA: 1 }; let lean = 0; run(.7, () => { lean = Math.min(lean, v.lean); }); ok('leans into a left turn', lean < -.2, lean.toFixed(2)); g.I.d = { KeyS: 1 }; run(3); g.I.d = {}; if (pl.car) g.exit();
    tp(57, 325); const w = car('bike', 57, 330, Math.PI / 2); g.enter(w); g.I.d = { KeyW: 1 }; g.god = false; pl.hp = 100; const t = run(9, () => pl.car !== w); g.I.d = {}; ok('hitting a wall throws you off', pl.car !== w && pl.hp < 100, `after ${t.toFixed(1)}s, hp ${pl.hp | 0}`); g.god = true; run(4);
  });
  step('riders', () => {
    tp(57, 45); const v = T.spawn('bike', 4, 6, 2, 1, 30); if (!v) return ok('NPC rider', false, 'no room');
    run(3); ok('NPC bikes have a rider', !!v.rider && Math.abs(v.rider.pos.x - v.pos.x) < 1 && v.speed > 2, v.speed.toFixed(1));
    const h = v.rider; g.enter(v); run(1); ok('stealing one throws the rider off', pl.car === v && !v.rider && h.down && g.people.peds.includes(h)); g.exit();
  });
  step('boat', () => {
    tp(52, 480); run(3); const b = g.places.boats.filter(Boolean); ok('three boats float at the dock', b.length === 3 && b.every(v => Math.abs(v.pos.y + 1.6) < .5 && v.phys.upY > .95), b.map(v => v.pos.y.toFixed(2)).join(' '));
    const v = b[1]; pl.teleport(v.pos.x, -1.1, v.pos.z - 2.6, 0); pl.cur = pl.prev = null; run(.5); ok('can stand on the dock', pl.pos.y > -1.7 && pl.pos.y < -1, pl.pos.y.toFixed(2));
    key('KeyF'); ok('F boards a boat', pl.car?.spec.boat, pl.car?.name || g.nearestCar()?.name || 'none near'); if (!pl.car) g.enter(v);
    const w = pl.car; g.I.d = { KeyW: 1 }; let top = 0, low = 1, sunk = 0; run(9, t => { g.I.d.KeyD = t > 3 && t < 5 ? 1 : 0; top = Math.max(top, w.speed); low = Math.min(low, w.phys.upY); if (w.pos.y < -3 || w.pos.y > .8) sunk++; }); g.I.d = {};
    ok('boat planes, turns and stays afloat', top > 14 && low > .7 && !sunk && pl.car === w && w.health > 60, `${(top * 3.6) | 0} km/h, tilt ${low.toFixed(2)}, health ${w.health | 0}, at ${w.pos.x | 0},${w.pos.z | 0}`);
    run(4); if (pl.car) g.exit(); run(1.5); const lv = []; run(3, () => { lv.push(pl.pos.y); }); const x0 = pl.pos.x, z0 = pl.pos.z; g.I.d = { KeyW: 1 }; run(3); g.I.d = {}; const far = Math.hypot(pl.pos.x - x0, pl.pos.z - z0), lo = Math.min(...lv), hi = Math.max(...lv); ok('you float and swim after leaving it', pl.hp > 0 && pl.swim && lo > -3.4 && hi < -2.6 && far > 3, `feet at ${lo.toFixed(2)} to ${hi.toFixed(2)}, swam ${far.toFixed(1)}m`);
    pl.knock({ x: 2, y: 3, z: 0 }); run(2); const fl = pl.pos.y; run(3); ok('being knocked into the sea floats you too', fl > -4 && fl < -1.2 && !pl.down && pl.swim, `${fl.toFixed(2)} then ${pl.pos.y.toFixed(2)}`);
    const q = g.places.boats.find(o => o && !o.dead); pl.teleport(q.pos.x, -2.9, q.pos.z - 2.6, 0); pl.cur = pl.prev = null; run(.6); const bn = g.nearestCar(); ok('a swimmer can climb into a boat', !!bn?.spec.boat, bn?.name || 'none near');
    const D = g.places.berths[0]; pl.teleport(52 + 20.5, -2.9, 484 + 11, 0); pl.cur = pl.prev = null; g.camYaw = -Math.PI / 2; g.I.d = { KeyW: 1 }; run(5); g.I.d = {}; ok('a swimmer can walk up the dock ramp', !pl.swim && pl.pos.y > -1.6, `${pl.pos.x.toFixed(1)},${pl.pos.y.toFixed(2)},${pl.pos.z.toFixed(1)}`);
  });
});

if (want('roads')) await p.evaluate(() => {
  const g = G, T = g.traffic, pl = g.player;
  step('highway', () => {
    T.max = 6; tp(427, 50); let n = 0, top = 0, off = 0, back = null; const seen = new Set();
    run(30, () => { const L = T.list.filter(v => v.ai?.hw); n = Math.max(n, L.length); for (const v of L) { seen.add(v); if (v.age > 4) top = Math.max(top, v.speed); const x = Math.abs(v.pos.x); if (x > 200 && Math.abs(v.pos.z) < 300 && (x < 409 || x > 433)) off++; } });
    ok('traffic uses the highway at speed', n >= 2 && top > 15, `${n} cars, up to ${(top * 3.6) | 0} km/h`); ok('it stays on the road', !off, off + ' off-road samples');
    tp(-400, 300); run(35, () => { for (const o of T.list) if (o.ai?.hw > 0 && o.pos.x < -380 && o.pos.z > 0) seen.add(o); for (const o of seen) if (o.ai && !o.ai.hw && !o.dead) { back = o; return true; } }); ok('highway cars rejoin the city streets', !!back, back ? `at ${back.pos.x | 0},${back.pos.z | 0}` : `${seen.size} followed`);
  });
  step('loop', () => {
    T.max = 0; tp(380, 340); const v = car('sedan', 382, 366, Math.PI / 2); v.driver = 'npc'; v.ai = { hw: 1, n: 1, lane: 0, cruise: 24 }; T.extend(v); let mx = 0;
    const t = run(120, () => { pl.teleport(v.pos.x + 30, 60, v.pos.z + 30, 0); pl.cur = pl.prev = null; pl.vy = 0; mx = Math.max(mx, Math.abs(v.pos.y - .35)); return !v.ai?.hw; });
    ok('the whole highway loop can be driven', v.ai && !v.ai.hw && v.health > 90 && mx < .5, `${t.toFixed(0)}s, health ${v.health | 0}, height change ${mx.toFixed(2)}, at ${v.pos.x | 0},${v.pos.z | 0}`);
  });
  step('airport', () => {
    tp(600, -80); run(1); const y = pl.pos.y, v = car('coupe', 700, 50, Math.PI); g.enter(v); g.I.d = { KeyW: 1 }; let top = 0, bump = 0; run(8, () => { top = Math.max(top, v.speed); bump = Math.max(bump, Math.abs(v.pos.y - .35)); }); g.I.d = {};
    ok('runway is flat and fast', Math.abs(y) < .1 && top > 30 && bump < .35 && v.health > 95, `${(top * 3.6) | 0} km/h, bump ${bump.toFixed(2)}, health ${v.health | 0}`);
    tp(480, -170); const w = car('sedan', 440, -153, Math.PI / 2); g.enter(w); g.I.d = { KeyW: 1 }; run(2.2); g.I.d = {}; ok('airport road is smooth', w.pos.x > 446 && w.health > 95, `x ${w.pos.x | 0}`); g.exit();
  });
  step('end', () => { tp(57, 45); run(4); ok('steady afterwards', g.phys.bodies.len() < 170 && T.list.every(v => isFinite(v.pos.x)), g.phys.bodies.len() + ' bodies'); });
});

if (want('rooms')) for (const id of ['safe', 'wear', 'arms', 'bar']) {
  await p.evaluate(id => { const q = G.shop.places.find(x => x.id === id); G.money = 5000; tp(q.x, q.z); G.player.hp = 50; key('KeyG'); }, id);
  const went = await p.waitForFunction('!!G.places.in', { timeout: 12000, polling: 100 }).then(() => 1, () => 0);
  if (!went) { await p.evaluate(id => ok('enter ' + id, false), id); continue; }
  await p.evaluate(id => step(id, () => {
    const g = G, r = g.places.in, pl = g.player; run(1); const y = pl.pos.y; pl.teleport(r.use.x, 300.05, r.use.z, Math.PI); pl.cur = pl.prev = null; run(.5); const stand = Math.abs(pl.pos.y - 300) < .15; key('KeyE');
    const rows = document.querySelectorAll('#shop div').length, m = g.money; if (id === 'bar' || id === 'arms') key('Digit1'); const bought = m - g.money; g.shop.close(); g.I.d = { KeyW: 1 }; run(4); g.I.d = {}; const inside = Math.abs(pl.pos.y - 300) < 1.2;
    pl.teleport(r.door.x, 300.05, r.door.z, 0); pl.cur = pl.prev = null; run(.3); key('KeyE'); run(.5);
    ok(`${id}: enter, use the counter, leave`, Math.abs(y - 300) < .2 && stand && rows > 0 && inside && !g.places.in && pl.pos.y < 1 && (id !== 'bar' || bought === 25 && pl.hp === 100), `${rows} choices, spent $${bought}, ${r.people.length} people`);
  }), id);
}
const r = await p.evaluate('out'); r.forEach(l => console.log(l)); console.log('err', await p.evaluate('window.ERR||"none"'));
await b.close(); process.exit(r.some(l => l.startsWith('FAIL')) ? 1 : 0);
