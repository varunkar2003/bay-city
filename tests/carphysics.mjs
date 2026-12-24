import R from '@dimforge/rapier3d-compat'; import { SPECS, CarBody } from '../src/carphysics.js';
await R.init(); let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('  FAIL', m); } };
for (const t of Object.keys(SPECS)) {
  const mk = () => { const w = new R.World({ x: 0, y: -14, z: 0 }); w.timestep = 1 / 60; w.createCollider(R.ColliderDesc.cuboid(3000, 1, 3000).setTranslation(0, -1, 0).setFriction(1)); const c = new CarBody(R, w, t, 0, .2, 0, 0); return [w, c]; };
  let [w, c] = mk(); const run = (s, th, st, hb) => { for (let i = 0; i < s * 60; i++) { c.update(1 / 60, th, typeof st === 'function' ? st(i) : st, hb); w.step(); } };
  run(2, 0, 0); const p = c.body.translation(), rest = p.y - c.spec.w.rad, drift = Math.hypot(p.x, p.z);
  let t100 = 0; for (let i = 0; i < 1200; i++) { c.update(1 / 60, 1, 0); w.step(); if (!t100 && c.speed > 27.8) t100 = i / 60; } const top = c.speed, yaw = Math.abs(c.fwd.x);
  const z0 = c.body.translation().z, v0 = c.speed; let n = 0; while (c.speed > 1 && n++ < 1200) { c.update(1 / 60, -1, 0); w.step(); } const stop = c.body.translation().z - z0;
  [w, c] = mk(); run(1, 0, 0); while (c.speed < 12 && n++ < 9000) { c.update(1 / 60, 1, 0); w.step(); } let a0 = Math.atan2(c.fwd.x, c.fwd.z), turned = 0; for (let i = 0; i < 120; i++) { c.update(1 / 60, .4, 1); w.step(); const a = Math.atan2(c.fwd.x, c.fwd.z); turned += Math.atan2(Math.sin(a - a0), Math.cos(a - a0)); a0 = a; } const up1 = c.upY;
  [w, c] = mk(); run(5, 1, 0); run(1.5, 1, i => i < 45 ? 1 : -1); const up2 = c.upY; [w, c] = mk(); run(1, 0, 0); run(2, -1, 0); const rev = c.speed;
  console.log(t.padEnd(9), `rest ${rest.toFixed(3)} drift ${drift.toFixed(2)} 0-100 ${t100.toFixed(1)}s top ${(top * 3.6) | 0}km/h yaw ${yaw.toFixed(2)} brake ${(v0 * 3.6) | 0}->0 ${stop | 0}m turn ${(turned * 57.3 / 2) | 0}deg/s up ${up1.toFixed(2)}/${up2.toFixed(2)} rev ${rev.toFixed(1)}`);
  ok(Math.abs(rest) < .06, 'ride height'); ok(drift < .3, 'parked drift'); ok(t100 > 1.5 && t100 < 16, '0-100'); ok(yaw < .1, 'pulls'); ok(turned > .6, 'turns left (+)'); ok(up1 > .85 && up2 > .7, 'rolls over'); ok(rev < -2, 'reverse'); ok(v0 * v0 / 2 / stop > 8.5, 'brakes ' + (v0 * v0 / 2 / stop).toFixed(1));
}
console.log(fail ? fail + ' FAILED' : 'ALL PASS'); process.exit(fail ? 1 : 0);
