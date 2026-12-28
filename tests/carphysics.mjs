import R from '@dimforge/rapier3d-compat'; import { SPECS, CarBody, AirBody } from '../src/carphysics.js';
await R.init(); let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('  FAIL', m); } };
for (const t of Object.keys(SPECS).filter(t => !SPECS[t].air)) {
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
// aircraft: the helicopter sits still, climbs, holds height and flies forward; planes roll, take off, climb and stall when slow
for (const t of Object.keys(SPECS).filter(t => SPECS[t].air)) {
  const w = new R.World({ x: 0, y: -14, z: 0 }); w.timestep = 1 / 60; w.createCollider(R.ColliderDesc.cuboid(5000, 1, 5000).setTranslation(0, -1, 0).setFriction(1)); const a = new AirBody(R, w, t, 0, 0, 0, 0), c = { on: true, u: 0 };
  const run = (s, th, st, u) => { c.u = u; for (let i = 0; i < s * 60; i++) { a.update(1 / 60, th, st, false, 1, c); w.step(); } }, y = () => a.body.translation().y, d = () => Math.hypot(a.body.translation().x, a.body.translation().z);
  run(5, 0, 0, 0); const rest = a.alt, drift = d(); ok(rest < .2 && drift < .3, t + ' parked ' + rest.toFixed(2) + ' ' + drift.toFixed(2));
  if (a.spec.heli) { run(4, 0, 0, 1); const climb = a.alt; run(3, 0, 0, 0); const h0 = y(); run(3, 0, 0, 0); const hold = Math.abs(y() - h0); run(5, 1, 0, 0); const fwd = a.speed; run(3, 0, 1, 0); const up = a.upY;
    console.log(t.padEnd(9), `climb ${climb.toFixed(0)}m hold ${hold.toFixed(2)}m forward ${(fwd * 3.6) | 0}km/h up ${up.toFixed(2)}`); ok(climb > 15, 'heli climbs'); ok(hold < 1.5, 'heli holds height'); ok(fwd > 15, 'heli flies forward'); ok(up > .8, 'heli stays upright'); }
  else { let roll = 0, n = 0; c.u = 0; while (a.alt < 1 && n++ < 3000) { a.update(1 / 60, 1, 0, false, 1, c); if (a.speed > a.spec.vLift * .8) c.u = 1; w.step(); } roll = d(); run(6, 1, 0, .4); const alt = a.alt, sp = a.speed; run(4, 0, .7, 0); const bank = a.upY, alt2 = a.alt;
    console.log(t.padEnd(9), `takeoff roll ${roll | 0}m climb ${alt | 0}m at ${(sp * 3.6) | 0}km/h turn up ${bank.toFixed(2)} height kept ${(alt2 - alt) | 0}m`); ok(roll > 60 && roll < 450, 'takeoff roll'); ok(alt > 25, 'plane climbs'); ok(bank > .55 && bank < .95, 'plane banks'); ok(alt2 > alt - 25, 'plane holds height in a turn');
    for (let i = 0; i < 1800; i++) { a.thr = 0; a.update(1 / 60, -1, 0, false, 1, { on: true, u: .6 }); w.step(); if (a.stall > .5) break; } ok(a.stall > .5 || a.alt < 1, 'plane stalls when slow'); }
}
console.log(fail ? fail + ' FAILED' : 'ALL PASS'); process.exit(fail ? 1 : 0);
