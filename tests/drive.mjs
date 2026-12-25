// How the cars feel, without a browser: slides that can be held and left, wet roads, weight, damage, landings, and the way back to the road.
import R from '@dimforge/rapier3d-compat'; import { SPECS, CarBody } from '../src/carphysics.js'; import { surface, blockPos, roadPos, EDGE, HW, HALF, AIR, PIER } from '../src/layout.js'; import { lanes, snap } from '../src/nav.js';
await R.init(); let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, x); }, TYPES = Object.keys(SPECS).filter(t => !SPECS[t].boat), D = 180 / Math.PI;
// a car on flat ground at a speed (km/h); drive(throttle, steer, handbrake, seconds, each step)
function car(type, kmh = 0, set = {}, more) {
  const w = new R.World({ x: 0, y: -14, z: 0 }); w.timestep = 1 / 60; w.createCollider(R.ColliderDesc.cuboid(3000, 1, 3000).setTranslation(0, -1, 0).setFriction(1)); more?.(w); const c = new CarBody(R, w, type, 0, .05, 0, 0); c.pull = 1; Object.assign(c, set); let last = 0;
  const o = { c, w, turned: 0, drive(t, s, h, sec, f) { for (let i = 0; i < Math.round(sec * 60); i++) { c.update(1 / 60, t, s, h); w.step(); const y = Math.atan2(c.fwd.x, c.fwd.z); o.turned += Math.atan2(Math.sin(y - last), Math.cos(y - last)) * D; last = y; if (f?.(i / 60) === true) break; } return o; }, get v() { const l = c.body.linvel(); return Math.hypot(l.x, l.z) * 3.6; }, get slip() { const l = c.body.linvel(), f = c.fwd; return -Math.atan2(l.x * f.z - l.z * f.x, l.x * f.x + l.z * f.z) * D; }, get p() { return c.body.translation(); } };
  o.drive(0, 0, false, .7); if (kmh) o.drive(1, 0, false, 40, () => o.v >= kmh); return o;
}
const T = {}, wide = (o, m) => Math.max(m, o.v > 12 ? Math.abs(o.slip) : 0);
for (const t of TYPES) {
  const r = T[t] = {}; let o = car(t, 72), m = 0;
  o.drive(0, 1, true, 50 / 60, () => { m = wide(o, m); }).drive(0, 0, false, 2, () => { m = wide(o, m); }); r.flick = m; r.left = o.v;
  o = car(t, 72); o.drive(1, 1, true, .6).drive(1, 1, false, .6); let lo = 1e9, hi = -1e9; o.drive(1, 1, false, 1.4, () => { lo = Math.min(lo, o.slip); hi = Math.max(hi, o.slip); }); r.lo = lo; r.hi = hi; r.dv = o.v; r.deg = o.c.drift; let back = 0; o.drive(1, 0, false, 2, s => { if (Math.abs(o.slip) > 5) back = s; }); r.back = back; const h0 = o.turned; o.drive(1, 0, false, 1); r.after = Math.abs(o.turned - h0);
  o = car(t, 72); o.drive(1, 1, true, .6).drive(1, 1, false, .8); back = 0; o.drive(1, -1, false, 2, s => { back = s; return o.slip < 5; }); r.out = back;
  const turn = (wet, th) => { const o = car(t, 72, { wet }); let m = 0; o.turned = 0; o.drive(th, 1, false, 1, () => { m = wide(o, m); }); return [o.turned, m]; }; [r.yaw, r.s0] = turn(0, .4);[r.tuck] = turn(0, 0);[r.yawWet, r.s1] = turn(1, .4);[, r.s2] = turn(1, 1);
  const stop = set => { const o = car(t, 80, set), z = o.p.z; o.drive(-1, 0, false, 12, () => o.c.speed < .5); return o.p.z - z; }; r.dry = stop({}); r.wet = stop({ wet: 1 }); r.sand = stop({ ground: 2 });
  let n = 0; o = car(t); o.drive(1, 0, false, 40, s => { n = s; return o.p.z > 400; }); r.t400 = n;
  console.log(t.padEnd(9), `flick ${r.flick.toFixed(0)}° keeps ${r.left.toFixed(0)}  slide ${r.lo.toFixed(0)}-${r.hi.toFixed(0)}° at ${r.dv.toFixed(0)} km/h, out in ${r.back.toFixed(2)}s, countered ${r.out.toFixed(2)}s  turn ${r.yaw.toFixed(0)}°/s (off the gas ${r.tuck.toFixed(0)}, wet ${r.yawWet.toFixed(0)})  slip ${r.s0.toFixed(0)}° wet ${r.s2.toFixed(0)}°  stop ${r.dry.toFixed(0)}m wet x${(r.wet / r.dry).toFixed(2)} sand x${(r.sand / r.dry).toFixed(2)}  400 m ${r.t400.toFixed(1)}s`);
}
const all = (n, f) => { const l = TYPES.filter(t => !f(T[t], t)); ok(n, !l.length, l.join(', ')); };
all('a handbrake flick never spins the car', r => r.flick < 65 && r.left > 38);
all('a slide holds one steady angle', (r, t) => r.lo > (t === 'van' || t === 'bike' ? 18 : 24) && r.hi < 52 && r.hi - r.lo < 8);
all('a slide keeps most of its speed', r => r.dv > 45); all('straightening up ends it', r => r.back < .9 && r.after < 6); all('steering out ends it at once', r => r.out < .7);
all('phys.drift is that angle', r => r.deg > r.lo - 4 && r.deg < r.hi + 4);
all('plain steering does not slide on a dry road', r => r.s0 < 10); all('a wet road slides, without a spin', r => r.s2 > r.s0 + 3 && r.s2 < 25);
all('wet stopping takes 1.25 to 1.55 times as far', r => r.wet / r.dry > 1.25 && r.wet / r.dry < 1.55); all('lifting off tucks the nose in', r => r.tuck > r.yaw * 1.04);
const slow = { sedan: 14.7, hatch: 15.6, suv: 15.1, van: 17, coupe: 11.8, concept: 9.9, hypercar: 9.1, offroad: 12.7, wedge: 10.7, bike: 10.1 }; all('no car is slower than it used to be', (r, t) => r.t400 < slow[t] + .15);
ok('cars differ: the hypercar hangs its tail out, the van stays tidy', T.hypercar.hi > T.van.hi + 15 && T.hypercar.dry < T.van.dry * .85 && T.hypercar.yaw > T.van.yaw * 1.3); ok('the off-roader copes best off the road and in the rain, the bike worst', TYPES.every(t => t === 'offroad' || T.offroad.sand / T.offroad.dry < T[t].sand / T[t].dry && T.offroad.wet / T.offroad.dry < T[t].wet / T[t].dry && T.bike.wet / T.bike.dry >= T[t].wet / T[t].dry));

{ let o = car('sedan', 72), m = 0; o.drive(0, 1, true, 3, () => { m = Math.max(m, Math.abs(o.slip)); }); ok('holding the handbrake with full lock and no power does turn it round', m > 120, m.toFixed(0) + '°');
  o = car('coupe', 72); m = 0; o.drive(1, 1, true, 4, () => { m = wide(o, m); }); ok('with power on, a held handbrake keeps sliding', m < 60, m.toFixed(0) + '°');
  o = car('coupe', 90); o.drive(1, 1, true, .5).drive(1, 1, false, .5); const a = o.slip; o.drive(1, -1, true, 1.2); const b = o.slip; ok('slides can be linked left to right', a > 15 && b < -15, `${a.toFixed(0)}° then ${b.toFixed(0)}°`); o.drive(1, 0, false, 1.5); ok('and still left', Math.abs(o.slip) < 5);
  for (const wet of [0, 1]) { const l = TYPES.filter(t => { const o = car(t, 0, { wet }); let m = 0; o.drive(1, 0, false, 5); for (const s of [1, -1, 1, -1]) o.drive(1, s, false, .5, () => { m = wide(o, m); }); return m > 40 || o.c.upY < .8; }); ok(`fast swerving ${wet ? 'in the rain' : 'in the dry'} neither spins nor rolls`, !l.length, l.join(', ')); }
  o = car('sedan', 60); let k = 0; const h = o.turned; o.drive(.3, 0, false, 3); k = Math.abs(o.turned - h); const d = car('sedan', 60, { health: 15 }), h2 = d.turned; d.drive(.3, 0, false, 3); const dk = Math.abs(d.turned - h2); ok('a wreck pulls gently to one side', k < 1 && dk > 3 && dk < 25, `${dk.toFixed(0)}° in 3 s`);
  const full = car('sedan'), hurt = car('sedan', 0, { health: 10 }); full.drive(1, 0, false, 5); hurt.drive(1, 0, false, 5); ok('and has lost power', hurt.v < full.v * .85 && hurt.v > full.v * .4, `${hurt.v | 0} against ${full.v | 0} km/h`); }

// jumps: off a ramp like the ones in the stunt park
for (const [n, v0] of [['a jump', 80], ['a big jump', 125]]) { const l = [], seen = []; for (const t of TYPES) {
  const o = car(t, 0, {}, w => { const V = []; for (const [x, y, z] of [[-3, 0, -7], [3, 0, -7], [-3, 0, 7], [3, 0, 7], [-3, 3.4, 7], [3, 3.4, 7]]) V.push(x, y, z); w.createCollider(R.ColliderDesc.convexHull(new Float32Array(V)).setTranslation(0, 0, 400).setFriction(.9)); });
  o.drive(1, 0, false, 40, () => o.v >= Math.min(v0, SPECS[t].top * 3.3)); const b = o.c.body, p = o.p; b.setTranslation({ x: 0, y: p.y, z: 380 }, true); let air = 0, hops = 0, was = 0, up = 1, high = 0, landed = 0; o.drive(.5, 0, false, 7, s => { const a = o.c.air; air = Math.max(air, a); if (was > .25 && !a) landed = landed || s; if (landed && s > landed + .15) high = Math.max(high, o.p.y - SPECS[t].w.rad); if (was > .25 && !a) hops++; was = a; up = Math.min(up, o.c.upY); });
  seen.push(`${air.toFixed(1)}s${high > .4 ? ' hop ' + high.toFixed(1) + 'm' : ''}`); if (air < .4 || up < .6 || high > 1.1 || o.c.upY < .95 || o.c.air) l.push(`${t} air ${air.toFixed(2)} up ${up.toFixed(2)} hop ${high.toFixed(1)}`); } ok(`${n} is timed, lands upright and settles`, !l.length, l.join('; ') || seen.join(' ')); }
{ const o = car('sedan'); o.c.body.setRotation({ x: 0, y: 0, z: 1, w: 0 }, true); o.c.body.setTranslation({ x: 0, y: 1.2, z: 0 }, true); o.drive(0, 0, false, 3); ok('lying on its roof is not flying', o.c.air === 0 && o.c.upY < 0); }

// what is under the wheels
const spots = { road: [roadPos(3), 10, 0], pavement: [blockPos(3) + 41, blockPos(3), 0], 'park lawn': [blockPos(3) + 8, blockPos(2) + 28, 1], 'park path': [blockPos(3) + 19, blockPos(2), 3], beach: [-60, EDGE + 25, 2], countryside: [HALF + 30, 0, 1], 'west highway': [-HW + 5, 0, 0], 'north highway': [40, -HW - 5, 0], 'highway bend': [HW - 45 + 45 * Math.SQRT1_2, -HW + 45 - 45 * Math.SQRT1_2, 0], 'south slip road': [HALF + 20, HALF, 0], 'airport road': [AIR.x0 - 20, 2 * 104 - HALF, 0], runway: [AIR.rx, 0, 0], pier: [PIER.x, PIER.z0 + 30, 0] };
const wrong = Object.entries(spots).filter(([, [x, z, g]]) => surface(x, z) !== g).map(([n, [x, z]]) => n + ' ' + surface(x, z)); ok('every place has the right ground', !wrong.length, wrong.join(', '));
{ let s = 0, worst = 0, r = 7; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647, out = []; for (let i = 0; i < 300; i++) { const x = -430 + rnd() * 900, z = -430 + rnd() * 880, yaw = rnd() * 6.28, L = lanes(x, z, yaw, 200), q = L[0], n = snap(x, z); if (!q) { out.push([x | 0, z | 0]); continue; } worst = Math.max(worst, q.d - n.d); if (L.slice(0, 12).some(q => surface(q.x, q.z)) || Math.abs(Math.cos(q.yaw - yaw)) > .3 && Math.cos(q.yaw - yaw) < 0 && L[0].d < L[1].d - 9) s++; } ok('from anywhere there are lanes close by, all of them road', !out.length && !s && worst < 40, `${out.length} without, ${s} off the road, at most ${worst.toFixed(0)}m further than the nearest road`); }
const t0 = performance.now(); let q = 0; for (let i = 0; i < 1e6; i++) q += surface(i % 900 - 450, i % 877 - 430); ok('asking about the ground is cheap', performance.now() - t0 < 900, (performance.now() - t0).toFixed(0) + ' ns each');
console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
