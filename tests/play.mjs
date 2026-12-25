// Gameplay test: runs the real game with rendering stubbed, so minutes of play take seconds.
// Usage: node tests/play.mjs street | law     (two independent halves, safe to run together)
import { launch, T } from './browser.mjs';
const part = process.argv[2] || 'street';
const b = await launch({ args: ['--autoplay-policy=no-user-gesture-required'], defaultViewport: { width: 800, height: 450 } });
const p = await b.newPage(), log = new Set();
p.on('console', m => ['error', 'warn'].includes(m.type()) && log.add(m.text().slice(0, 300)));
p.on('pageerror', e => { console.log('PAGEERR', e.message); process.exit(1); });
await p.goto((process.env.URL || 'http://localhost:5180/') + '?auto=1&q=low&h=12');
await p.waitForFunction('window.READY||window.ERR', { timeout: T(40000), polling: 200 });

const r = await p.evaluate(part => {
  const g = G, out = [], ok = (n, c, x = '') => out.push(`${c ? 'PASS' : 'FAIL'}  ${n}  ${x}`);
  const real = g.frame.bind(g); g.frame = () => { }; g.composer.render = () => { }; g.world.cull = () => { };
  const run = (s, f) => { for (let i = 0; i < s * 30; i++) { f?.(i / 30); real(1 / 30); } };
  const key = k => g.I.h[k] = 1, hold = (k, v) => g.I.d[k] = v ? 1 : 0, pl = g.player, T = g.traffic;
  const tp = (x, z, y) => { if (pl.car) g.exit(); if (pl.rb) { pl.rise(); pl.col.setEnabled(true); } pl.teleport(x, .2, z, y); pl.cur = pl.prev = null; g.camYaw = y; g.wanted = 0; pl.hp = 100; };
  const put = (v, x, z, yaw) => { v.touched = true; v.rest(false); const b = v.phys.body, o = { x: 0, y: 0, z: 0 }; b.setTranslation({ x, y: .5, z }, true); b.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, true); b.setLinvel(o, true); b.setAngvel(o, true); v.cur = v.prev = null; v.health = 100; v.dirt = 0; };
  const step = (name, f) => { try { f(); } catch (e) { ok(name + ' threw', false, e.stack.slice(0, 300)); } };

  if (part === 'street') {
    step('walking', () => {
      const w0 = pl.pos.clone(); g.camYaw = Math.PI / 2; hold('KeyW', 1); run(3); const walk = pl.pos.distanceTo(w0);
      hold('ShiftLeft', 1); const w1 = pl.pos.clone(); run(3); const spr = pl.pos.distanceTo(w1); hold('KeyW', 0); hold('ShiftLeft', 0);
      ok('walk + sprint', walk > 4 && spr > walk * 1.5, `${walk.toFixed(1)}m walking, ${spr.toFixed(1)}m sprinting, 3s each`);
      run(.5); const y0 = pl.pos.y; let top = 0; key('Space'); run(1.2, () => top = Math.max(top, pl.pos.y));
      ok('jump', top - y0 > .6 && Math.abs(pl.pos.y - y0) < .1, (top - y0).toFixed(2) + 'm');
    });
    step('traffic', () => {
      tp(57, 45, Math.PI); g.god = true; let crashes = 0; const oc = g.onCrash; g.onCrash = function (...a) { crashes++; return oc.apply(g, a); };
      const st = new Map(T.list.filter(v => v.driver === 'npc').map(v => [v, [v.pos.clone(), 0, 0]]));
      run(60, () => { for (const [v, a] of st) if (!v.dead) { a[1] += a[0].distanceTo(v.pos); a[2] += 1 / 30; a[0].copy(v.pos); } }); g.onCrash = oc;
      const ds = [...st.values()].filter(a => a[2] > 5).map(a => +(a[1] / a[2]).toFixed(1)); ok('traffic drives', ds.filter(d => d > 1.2).length >= ds.length * .7, 'average m/s while present: ' + ds.join(' '));
      ok('traffic rarely crashes', crashes < 8, crashes + ' bumps');
      const m = q => Math.abs(((q + 364 + 52) % 104) - 52), off = T.list.filter(v => v.driver === 'npc' && Math.min(m(v.pos.x), m(v.pos.z)) > 9.5).length;
      ok('traffic stays on roads', off <= 1, off + ' off road'); { const L = g.people.peds, w = L.filter(h => h.v > .5).length, busy = L.filter(h => h.v <= .5 && h.act).length; ok('people walk or are busy, not frozen', w > 0 && w + busy >= L.length * .5, `${w} walking, ${busy} busy, of ${L.length}`); }
    });
    step('own car', () => {
      const car = g.gift; tp(57, 45, Math.PI); car.keep = true; put(car, 57, 40, Math.PI); pl.teleport(59, .2, 40, 0); run(.3); key('KeyF'); run(.2);
      ok('F enters car', pl.car === car, pl.car?.name); hold('KeyW', 1); let vm = 0; run(4, () => vm = Math.max(vm, car.speed)); hold('KeyW', 0);
      ok('car accelerates', vm > 15, (vm * 3.6 | 0) + ' km/h'); hold('KeyS', 1); run(3); hold('KeyS', 0); hold('Space', 1); run(2); hold('Space', 0); key('KeyF'); run(.4); ok('F leaves car', !pl.car);
    });
    step('steal', () => {
      tp(57, 45, Math.PI); const npc = T.list.filter(v => v.driver === 'npc' && !v.siren).sort((a, c) => a.pos.distanceTo(pl.pos) - c.pos.distanceTo(pl.pos))[0];
      pl.teleport(npc.pos.x + npc.fwd.z * 1.7, .2, npc.pos.z - npc.fwd.x * 1.7, 0); run(.05); key('KeyF'); run(.1); ok('steal occupied car', pl.car && pl.car.touched, `${pl.car?.name}, wanted ${g.wanted.toFixed(2)}`);
    });
    // the stolen car may be a slow van, or a motorbike that throws its rider: crashes are tested in your own car, on a clear road
    const own = () => { if (pl.car !== g.gift) { if (pl.car) g.exit(); run(.2); put(g.gift, 57, 45, Math.PI); tp(59, 45, Math.PI); run(.5); g.enter(g.gift); run(.1); } /* get in from beside it: the game goes by where you were on foot for a moment */ for (let i = T.list.length - 1; i >= 0; i--) { const v = T.list[i]; if (v !== g.gift && !v.keep && !v.parked && (v.driver === 'npc' || v.touched)) { v.remove(); T.list.splice(i, 1); } } }; // the stolen car too, or it may stand in the way
    step('hit pedestrian', () => {
      own(); put(pl.car, 57, 45, Math.PI); const h = g.people.peds.find(q => !q.down && !q.cop);
      h.pos.set(57, 0, 33); h.cross = { x: 57, z: 30, i: h.i, j: h.j, s: h.s, u: 0, len: 9 }; h.fear = 0; h.walk = .01; hold('KeyW', 1); const w = g.wanted; run(2.5, () => { if (!h.down && !h.dead) h.pos.set(57, 0, 33); /* does not step aside */ }); hold('KeyW', 0);
      ok('ped knocked down + wanted rises', (h.down || h.dead) && g.wanted > w, `wanted ${w.toFixed(1)} -> ${g.wanted.toFixed(1)}`);
    });
    step('props', () => {
      own(); const k = [...g.world.knock.values()].flat().find(q => q.kind === 'hydrant'), d0 = g.world.debris.length; put(pl.car, k.x, k.z + 9, Math.PI); hold('KeyW', 1); run(1.6); hold('KeyW', 0);
      ok('hydrant smashed', g.world.debris.length > d0 && g.world.fountains.some(f => f.big));
    });
  } else {
    step('police', () => {
      tp(57, 45, Math.PI); g.god = true; g.wanted = 3; let mc = 0, near = 1e9;
      run(28, () => { g.wanted = Math.max(g.wanted, 2.5); const c = T.list.filter(v => v.siren); mc = Math.max(mc, c.length); for (const q of c) near = Math.min(near, q.pos.distanceTo(pl.pos)); });
      ok('police spawn and reach you', mc >= 2 && near < 14, `${mc} cars, closest ${near.toFixed(1)}m`);
      g.god = false; pl.hp = 100; let bust = 0, t = 0; while (t < 60 && !bust) { run(1, () => { if (g.over) bust = 1; }); t++; } run(5); ok('busted/wasted + respawn', bust && !g.over && pl.hp > 0, `hp ${pl.hp | 0}, wanted ${g.wanted.toFixed(1)}, after ${t}s`);
    });
    step('lose police', () => {
      tp(-300, -300, 0); g.god = true; g.wanted = 1; let lost = 0;
      run(70, () => { for (const v of T.list) if (v.siren && v.pos.distanceTo(pl.pos) < 90) put(v, 300, 300, 0); if (g.wanted <= 0) lost = 1; }); ok('can lose police', lost);
    });
    step('shooting', () => {
      tp(57, 45, Math.PI); run(1); const s = g.people.peds.find(q => !q.down) || g.people.spawn(6, 60); s.fear = 0; s.idleT = 99; s.cross = null; g.I.mb[2] = 1; g.camYaw = Math.PI; g.camPitch = 0;
      run(4, () => { if (s.down) return; s.pos.set(57, 0, 35); const c = g.cam.position; g.camYaw = Math.atan2(57 - c.x, 35 - c.z); g.camPitch = Math.atan2(c.y - 1.1, 10.5); g.I.mh[0] = 1; }); g.I.mb[2] = 0; ok('aim + shoot', s.down || s.hp <= 0, `hp ${s.hp}`);
    });
    for (const id of ['deliver', 'race', 'heat', 'boost']) step('mission ' + id, () => {
      const m = g.missions, q = m.starts.find(x => x.id === id), $0 = g.money; m.cool = 0; g.over = 0; g.god = true; tp(q.x, q.z, 0); run(.2); key('KeyE'); run(.1); const began = m.cur?.id === id;
      if (id === 'deliver' || id === 'race') for (let i = 0; i < 14 && m.cur; i++) { pl.teleport(m.cur.t.x, .2, m.cur.t.z, 0); pl.cur = pl.prev = null; run(.15); }
      if (id === 'heat') { g.wanted = 3; run(.2); g.wanted = 0; run(.2); }
      if (id === 'boost') { const T0 = T.list.filter(x => x.hero); for (const x of T0) x.health = 0; let v, t = 0; while (t++ < 20 && !(v = T.list.find(x => x.hero && x.health > 35))) run(.5); put(v, 57, 45, 0); g.enter(v); run(.2); const c = m.cur.gar; put(v, c.x, c.z, 0); run(.6); }
      ok('mission ' + id, began && !m.cur && g.money > $0, `started ${began}, $${$0 | 0} -> $${g.money | 0}`);
    });
    step('stability', () => {
      tp(57, 45, 0); const t0 = performance.now(); run(40); const nan = T.list.some(v => !isFinite(v.pos.x));
      ok('no NaN, counts bounded', !nan && T.list.length < 60 && g.phys.bodies.len() < 160, `${T.list.length} cars ${g.phys.bodies.len()} bodies, ${((performance.now() - t0) / 1200).toFixed(1)} ms/frame CPU`);
    });
  }
  return out;
}, part);
r.forEach(l => console.log(l)); console.log('err', await p.evaluate('window.ERR||"none"')); [...log].slice(0, 5).forEach(l => console.log('  !', l));
await b.close(); process.exit(r.some(l => l.startsWith('FAIL')) ? 1 : 0);
