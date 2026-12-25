// Plays every chapter by script, then checks progress is saved. "pad" checks the controller and sound instead.
import { launch, T } from './browser.mjs';
const part = process.argv[2] || 'story', b = await launch({ args: ['--autoplay-policy=no-user-gesture-required'], defaultViewport: { width: 640, height: 360 } }), p = await b.newPage();
p.on('pageerror', e => { console.log('PAGEERR', e.message); process.exit(1); });
const load = async () => {
  await p.goto((process.env.URL || 'http://localhost:5180/') + '?auto=1&q=low&h=12'); await p.waitForFunction('window.READY||window.ERR', { timeout: T(60000), polling: 200 });
  const e = await p.evaluate('window.ERR||""'); if (e) { console.log('FAIL  loads ', e.slice(0, 400)); await b.close(); process.exit(1); }
  await p.evaluate(() => {
    const g = G, real = g.frame.bind(g); g.frame = () => { }; g.composer.render = () => { }; g.world.cull = () => { }; g.god = true; g.traffic.max = 4; window.out = []; window.ok = (n, c, x = '') => out.push(`${c ? 'PASS' : 'FAIL'}  ${n}  ${x}`);
    window.run = (s, f) => { for (let i = 0; i < s * 30; i++) { if (f?.(i / 30) === true) return i / 30; real(1 / 30); } return s; }; window.key = k => { g.I.h[k] = 1; run(.1); };
    window.put = (o, x, z, yaw = 0) => { if (o === g.player) { if (o.rb) { o.rise(); o.col.setEnabled(true); } o.teleport(x, .3, z, yaw); o.cur = o.prev = null; } else { o.rest(false); const B = o.phys.body, O = { x: 0, y: 0, z: 0 }; B.setTranslation({ x, y: o.spec.boat ? -1.6 : .5, z }, true); B.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, true); B.setLinvel(O, true); B.setAngvel(O, true); o.cur = o.prev = o.last = null; o.vel.set(0, 0, 0); } run(.1); };
  });
};
await load();
if (part === 'story') {
  const chapters = await p.evaluate(() => G.story.list.length); for (let n = 0; n < chapters; n++) await p.evaluate(n => {
    const g = G, st = g.story, pl = g.player; try {
      if (pl.car) g.exit(); g.over = 0; g.wanted = 0; g.missions.cool = 0; pl.hp = 100; if (pl.down) { pl.rise(); pl.col.setEnabled(true); } const c = st.ch, log = [], cash = g.money; put(pl, c.at.x, c.at.z); key('KeyE'); if (!g.missions.cur) return ok(c.name, false, 'did not start');
      let guard = 0, lines = 0; while (g.missions.cur && guard++ < 60) {
        const s = st.s, i = st.i; if (st.scene) { log.push('scene'); if (!document.querySelector('#cine.on')) log.push('NOTEXT'); run(.5); key('KeyE'); lines++; continue; }
        if (s.take) { log.push('take'); const v = st.car; put(pl, v.pos.x + 2.2, v.pos.z); g.enter(v); run(.3); }
        else if (s.lose) { log.push('lose ' + Math.ceil(g.wanted)); if (s.stars && Math.ceil(g.wanted) < s.stars) log.push('NOSTARS'); run(2.2); g.wanted = 0; run(.3); }
        else if (s.drive) { log.push('drive'); g.wanted = 0; const v = pl.car || st.car; if (v) { if (!pl.car) g.enter(v); put(v, s.drive.x, s.drive.z); } else put(pl, s.drive.x, s.drive.z); run(.4); }
        else if (s.boat) { log.push('boat'); put(pl, 52, 470); run(2.5); const v = g.places.boats.find(q => q && !q.dead); g.enter(v); run(.3); }
        else if (s.collect) { log.push('collect'); for (const [x, z] of s.collect) { put(pl.car, x, z); run(.4); } }
        else if (s.meet) { log.push('meet'); put(pl, s.x - 5, s.z); run(.4); }
        else if (s.fight) { log.push('fight ' + st.foes.length); g.god = false; pl.hp = 100; put(pl, s.x, s.z + 24, Math.PI); let hurt = 0; run(20, () => { hurt = Math.max(hurt, 100 - pl.hp); if (hurt || g.over) return true; }); g.god = true; g.over = 0; if (!hurt) log.push('GUARDS PASSIVE'); if (pl.down) pl.rise(), pl.col.setEnabled(true); if (!g.missions.cur) { log.push('died'); break; } for (const h of st.foes) { h.hp = 0; if (!h.down) h.knock({ x: 0, y: 1, z: 1 }); } run(.4); }
        else if (s.go) { log.push('go'); put(pl, s.go.x, s.go.z); run(.4); }
        else if (s.chase) { log.push('chase'); const q = st.prey; if (!pl.car) g.enter(st.car); put(pl.car, 380, 367, Math.PI / 2); let top = 0; const tr = []; let k = 0; run(12, () => { if (st.scene || !pl.car) return true; if (k++ % 45 === 0) tr.push(`${q.pos.x | 0},${q.pos.z | 0} ${(q.speed * 3.6) | 0}km/h ${q.health | 0}%`); top = Math.max(top, q.speed); const f = q.fwd; if (q.pos.distanceTo(pl.pos) > 35) put(pl.car, q.pos.x - f.x * 14, q.pos.z - f.z * 14, Math.atan2(f.x, f.z)); }); log.push(`fled at ${(top * 3.6) | 0}`); if (top < 12) log.push('NOFLIGHT'); if (st.scene) log.push('CRASHED ITSELF ' + tr.join(' | ')); if (g.missions.cur) { q.health = 20; run(3); if (!st.scene && pl.car) { put(pl.car, q.pos.x - 6, q.pos.z - 6); run(1); } } }
        if (g.missions.cur && st.i === i && !st.scene) { log.push(`STUCK at ${i} ${JSON.stringify(s).slice(0, 60)} obj=${document.querySelector('#obj').textContent}`); break; }
      }
      const bad = log.some(l => /[A-Z]{5}/.test(l)); ok(`chapter ${n + 1}: ${c.name}`, g.shop.d.story === n + 1 && !g.missions.cur && !bad && g.money - cash >= c.pay - 900, `+$${Math.round(g.money - cash)}, ${lines} lines, ${log.filter(l => l !== 'scene').join(' > ')}`); if (g.missions.cur) g.missions.end(false); g.shop.d.story = n + 1; run(.5);
    } catch (e) { ok(`chapter ${n + 1} threw`, false, e.stack.slice(0, 500)); g.shop.d.story = n + 1; }
  }, n);
  await p.evaluate(() => { ok('marker goes away when the story is done', !G.story.ch && !G.story.blip().length); G.shop.d.story = 3; G.shop.save(); }); (await p.evaluate('out')).forEach(l => console.log(l)); const f1 = (await p.evaluate('out')).some(l => l.startsWith('FAIL'));
  await load(); await p.evaluate(() => { { const L = G.story.list, n = L.length; L.push(L[0]); G.shop.d.story = n + 1; G.shop.save(); G.shop.load(); ok('a finished extra chapter stays finished', G.shop.d.story === n + 1, `${G.shop.d.story} of ${n + 1}`); L.pop(); G.shop.d.story = 3; G.shop.save(); } ok('progress survives a reload', G.shop.d.story === 3, G.story.ch.name); const c = G.story.ch; put(G.player, c.at.x, c.at.z); key('KeyE'); for (let i = 0; i < 5; i++) { run(.5); key('KeyE'); } const on = !!G.missions.cur; G.story.i = -1; if (G.story.scene) G.story.scene = null; G.player.knock({ x: 3, y: 3, z: 0 }); run(.2); G.story.next(); run(.3); const A = G.player.pos, B = G.story.cast.mara?.pos; ok('a scene works even if you were knocked over', !G.player.down && B && Math.abs(Math.hypot(A.x - B.x, A.z - B.z) - 1.75) < .3, B && Math.hypot(A.x - B.x, A.z - B.z).toFixed(2) + 'm apart'); while (G.story.scene) G.story.line(); run(.2); key('KeyX'); run(.2); ok('X abandons a chapter cleanly', on && !G.missions.cur && !G.story.scene && G.shop.d.story === 3 && !Object.keys(G.story.cast).length); }); if (f1) await p.evaluate(() => out.push('FAIL  see above'));
} else {
  await p.evaluate(() => {
    const g = G, pl = g.player, pad = { connected: true, mapping: 'standard', id: 'Xbox test pad', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ value: 0 })) }; navigator.getGamepads = () => [pad]; const set = (i, v) => { pad.buttons[i].value = v; }, tap = i => { set(i, 1); run(.07); set(i, 0); run(.07); };
    put(pl, 57, 60, Math.PI); g.camYaw = Math.PI; const z = pl.pos.z; pad.axes[1] = -1; run(1); pad.axes[1] = 0; ok('left stick walks', z - pl.pos.z > 1.5, (z - pl.pos.z).toFixed(1) + 'm'); const y = g.camYaw; pad.axes[2] = 1; run(.4); pad.axes[2] = 0; ok('right stick looks round', Math.abs(g.camYaw - y) > .4, (g.camYaw - y).toFixed(2));
    set(6, 1); run(.4); const m = g.combat.mags[0]; set(7, 1); run(.1); set(7, 0); run(.1); ok('triggers aim and fire', pl.aiming && g.combat.mags[0] === m - 1); set(6, 0); run(.2);
    const v = g.gift; put(v, 57, 200, Math.PI); put(pl, 59.2, 200); tap(3); ok('Y gets in the car', pl.car === v); set(7, 1); run(2.5); const s = v.speed; pad.axes[0] = -.6; run(.5); ok('trigger drives, stick steers', s > 8 && v.phys.steer > .02, `${(s * 3.6) | 0} km/h, steer ${v.phys.steer.toFixed(2)}`); set(7, 0); pad.axes[0] = 0; set(6, 1); run(2.5); set(6, 0); tap(3); ok('Y gets out again', !pl.car);
    const q = g.shop.places.find(x => x.id === 'wear'); g.money = 1000; g.wanted = 0; put(pl, q.x, q.z); run(.2); ok('hints show pad buttons', /<k>A<\/k>/.test(document.querySelector('#hint').innerHTML), document.querySelector('#hint').textContent); tap(0); const o = [!!g.shop.at, g.pad.sel]; tap(13); o.push(!!g.shop.at, g.pad.sel, document.querySelectorAll('#shop div')[1]?.textContent); tap(0); ok('d-pad and A buy from a menu', g.shop.d.skin === 'Male_Adult_01', g.shop.d.skin + ' ' + JSON.stringify(o) + ' $' + Math.round(g.money)); tap(1); ok('B closes the menu', !g.shop.at);
  });
  await p.evaluate(() => G.audio.start()); const n = await p.waitForFunction('G.audio.streetR', { timeout: T(15000) }).then(() => 1, () => 0); await p.evaluate(n => {
    const a = G.audio; ok('all recordings load', n && Object.keys(a.rec).length === 9 && a.engR && a.heli, Object.keys(a.rec || {}).join(' ')); const v = G.gift; if (!G.player.car) G.enter(v); v.health = 100; run(.5); a.shot(1, 'rifle'); a.heliV = 1; run(.2);
    ok('sound settings are valid numbers', a.on && [a.streetR.g.gain, a.engR[0].g.gain, a.engR[0].s.playbackRate, a.heli.g.gain, a.city.g.gain].every(x => Number.isFinite(x.value)), a.engR.map(e => e.s.playbackRate.value.toFixed(2)).join(' '));
  }, n);
}
const r = await p.evaluate('out'); if (part === 'story') r.splice(0, 0); r.forEach(l => console.log(l)); console.log('err', await p.evaluate('window.ERR||"none"')); await b.close(); process.exit(r.some(l => l.startsWith('FAIL')) ? 1 : 0);
