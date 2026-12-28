// Three street races against four computer drivers. The course is a smooth line along the streets; the drivers follow it with their own
// code (ordinary traffic keeps lanes and stops at lights), overtake, back out when stuck and are put back on the road if all else fails.
import * as THREE from 'three'; import { roadPos, blockPos, hwPath } from './layout.js'; import { Vehicle } from './vehicles.js'; import { U } from './materials.js'; import { num, own, clamp, money, near } from './minigame.js'; import { inUse } from './delivery.js';
const STEP = 4, R = Math.random, ORD = ['', '1st', '2nd', '3rd', '4th', '5th'], time = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
const HWO = 5, CITY = 1.6; // how far right of the middle the line runs

// legs: grid crossings to turn at, 'ring' for the highway, and the point to finish at
const COURSES = {
  sprint: { from: [-238, roadPos(1)], legs: [[3, 1], [3, 3], [5, 3], [5, 5], [2, 5], [2, 2], [4, 2]], to: [roadPos(4), -236], off: [roadPos(4), -340] },
  ring: { from: [roadPos(1) + 26, roadPos(5)], ring: true, to: [-30, roadPos(7)], off: [-150, roadPos(7)] },
  night: { from: [14, roadPos(0)], legs: [[1, 0], [1, 3], [3, 3], [3, 5], [6, 5], [6, 1], [4, 1], [4, 0]], to: [-14, roadPos(0)], off: [-130, roadPos(0)] } };
const right = (dx, dz) => [-dz, dx];
// the middle line as points with a heading, their distance from the start, how sharply they bend and how far a car may drift either side
export function course(id) {
  const C = COURSES[id]; if (C.line) return C.line; const raw = [], corner = (x, z, a, b, r) => { for (let i = 0; i <= 10; i++) { const t = i / 10 * Math.PI / 2, s = Math.sin(t), c = Math.cos(t); raw.push([x - a[0] * r + b[0] * r - b[0] * r * c + a[0] * r * s, z - a[1] * r + b[1] * r - b[1] * r * c + a[1] * r * s, 0]); } };
  const dir = (a, b) => { const x = b[0] - a[0], z = b[1] - a[1], l = Math.hypot(x, z); return [x / l, z / l]; }; let fin;
  if (C.ring) { const o = right(-1, 0), z = C.from[1] + o[1] * CITY, H = hwPath(), side = H.reduce((a, q) => Math.min(a, q.x), 0) + HWO; raw.push([C.from[0], z, 0]); corner(side, z, [-1, 0], [0, -1], 15); let k = H.length - 1; while (!(H[k].x < side && H[k].z < z - 20)) k--; for (; k >= 0; k--) { const q = H[k]; raw.push([q.x + q.fz * HWO, q.z - q.fx * HWO, 1]); } fin = [C.to[0], C.to[1] - CITY]; raw.push([330, C.to[1] - CITY - 1, 0], fin, [C.off[0], fin[1]]); }
  else { const P = [C.from, ...C.legs.map(([i, j]) => [roadPos(i), roadPos(j)]), C.to]; const o0 = right(...dir(P[0], P[1])); raw.push([P[0][0] + o0[0] * CITY, P[0][1] + o0[1] * CITY, 0]); for (let i = 1; i < P.length - 1; i++) { const a = dir(P[i - 1], P[i]), b = dir(P[i], P[i + 1]), p = right(...a), q = right(...b); corner(P[i][0] + (p[0] + q[0]) * CITY, P[i][1] + (p[1] + q[1]) * CITY, a, b, 15); } const d = right(...dir(P.at(-2), P.at(-1))); fin = [C.to[0] + d[0] * CITY, C.to[1] + d[1] * CITY]; raw.push(fin, [C.off[0] + d[0] * CITY, C.off[1] + d[1] * CITY]); }
  // even spacing
  const L = []; let s = 0; for (let i = 1; i < raw.length; i++) { const [ax, az, h] = raw[i - 1], [bx, bz, h2] = raw[i], l = Math.hypot(bx - ax, bz - az); while (L.length * STEP <= s + l) { const t = l ? (L.length * STEP - s) / l : 0; L.push({ x: ax + (bx - ax) * t, z: az + (bz - az) * t, s: L.length * STEP, hw: h && h2 }); } s += l; }
  L.forEach((q, i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; q.fx = (b.x - a.x) / l; q.fz = (b.z - a.z) / l; }); L.forEach((q, i) => { const a = L[Math.max(0, i - 2)], b = L[Math.min(L.length - 1, i + 2)]; q.k = Math.abs(Math.atan2(a.fx * b.fz - a.fz * b.fx, a.fx * b.fx + a.fz * b.fz)) / (STEP * 4); });
  const f = L.slice(L.length >> 1).reduce((b, q) => Math.hypot(q.x - fin[0], q.z - fin[1]) < Math.hypot(b.x - fin[0], b.z - fin[1]) ? q : b); // checkpoints: the middle of every bend, and along the highway
  const cps = []; let i = 6; while (L[i].s < f.s - 50) { if (L[i].k > .03 && !L[i].hw) { let j = i; while (L[j].k > .03) j++; cps.push(L[(i + j) >> 1]); i = j; } else if (L[i].hw && (!cps.length || L[i].s - cps.at(-1).s > 330)) { cps.push(L[i]); } i++; } cps.push(f); return C.line = { L, cps, length: f.s };
}
// how fast a car may go at every point: limited by the bend, and by the braking needed for the next one
const profile = (L, spec, wet) => { const g = 14 * Math.min(2.6, spec.grip) * .36 * (1 - .28 * wet), b = 8.5 * (1 - .25 * wet), v = L.map(q => Math.min(spec.top * .97, Math.sqrt(g / Math.max(q.k, 1e-4)))); for (let i = v.length - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * b * STEP)); return v; };
const nearest = (L, x, z, i, back, on) => { let b = i, d = 1e9; for (let k = Math.max(0, i - back); k <= Math.min(L.length - 1, i + on); k++) { const e = (L[k].x - x) ** 2 + (L[k].z - z) ** 2; if (e < d) { d = e; b = k; } } return b; };

export class Racer {
  constructor(G, line, type, s, lat, pace, paint) { this.G = G; this.L = line.L; this.pace = pace; this.i = Math.round(s / STEP); this.lat = this.want = lat; const p = this.at(this.i, lat); const v = this.v = new Vehicle(G, type, p.x, .05, p.z, Math.atan2(p.fx, p.fz), { driver: 'racer', paint }); v.keep = v.touched = v.loan = true; G.traffic.list.push(v); this.top = profile(line.L, v.spec, U.wet.value); this.s = s; this.still = this.far = this.rev = this.think = 0; this.mark = s; }
  at(i, lat) { const q = this.L[clamp(i, 0, this.L.length - 1)]; return { x: q.x - q.fz * lat, z: q.z + q.fx * lat, fx: q.fx, fz: q.fz }; }
  // gap: metres ahead of the player; go is false on the grid
  drive(dt, gap, go = true) {
    const v = this.v, c = v.ctl, G = this.G, L = this.L; if (this.out || v.driver !== 'racer') { this.out = true; return; } v.health = Math.max(v.health, 40); const p = v.pos, f = v.fwd, sp = v.speed; this.i = nearest(L, p.x, p.z, this.i, 4, 12); const q = L[this.i]; this.s = q.s + (p.x - q.x) * q.fx + (p.z - q.z) * q.fz; const me = -(p.x - q.x) * q.fz + (p.z - q.z) * q.fx; if (!go) { c.t = 0; c.s = 0; c.h = true; return; }
    if ((this.think -= dt) <= 0) { this.think = .12 + R() * .05; this.choose(me, sp); }
    this.lat += clamp(this.want - this.lat, -dt * (3 + sp * .12), dt * (3 + sp * .12)); const bend = L[Math.min(L.length - 1, this.i + 3)].k > .03 ? .45 : 1, a = this.at(this.i + Math.max(2, Math.round((5 + Math.abs(sp) * .5) / STEP)), this.lat * bend), dx = a.x - p.x, dz = a.z - p.z, ang = Math.atan2(dx * f.z - dz * f.x, dx * f.x + dz * f.z);
    // a mild pull towards the player's own speed keeps the race close
    const help = clamp(this.pace - gap * .0016, .8, 1.06), end = (L.length - 1 - this.i) * STEP; let want = Math.min(this.top[Math.min(L.length - 1, this.i + 1 + Math.round(sp * .12 / STEP))] * help, Math.sqrt(Math.max(0, end - 6) * 10)); if (Math.abs(ang) > .5) want = Math.min(want, 9); const free = want; if (this.block < want) want = this.block;
    if (this.rev > 0) { this.rev -= dt; c.t = -.9; c.s = -Math.sign(ang) * .9; c.h = false; return; } this.still = free > 4 && Math.abs(sp) < 1.3 ? this.still + dt : 0; if (this.still > (want < 4 ? 2.4 : 1.2)) { this.still = 0; this.rev = 1.1; }
    if (this.s > this.mark + 9) { this.mark = this.s; this.far = 0; } else if (end > 25 && (this.far += dt) > 7 || Math.abs(me) > 18 || v.phys.flipped > 1.6 || p.y < -3) this.reset();
    const e = want - sp; c.s = clamp(ang * (2.6 - Math.min(1.1, sp * .025)), -1, 1); c.t = clamp(e * (e > 0 ? .6 : .32), -1, 1); if (Math.abs(sp) > 9 && v.phys.slip > .55 && c.t > 0) c.t *= .5; c.h = want < .5 && sp < 1;
  }
  // which side of the road is free: look at everything ahead and take the clearest line
  choose(me, sp) {
    const G = this.G, L = this.L, p = this.v.pos, q = L[this.i], hw = q.hw, lo = hw ? -2.6 : -5.2, hi = hw ? 2.8 : 3.4, bad = this.bad ||= new Float32Array(7), W = 7, x = k => lo + (hi - lo) * k / (W - 1); bad.fill(0); this.block = 1e9; const list = this.near ||= []; list.length = 0;
    for (const o of G.traffic.list) { if (o.phys === this.v.phys || o.pos.y > 4) continue; const dx = o.pos.x - p.x, dz = o.pos.z - p.z; if (dx * dx + dz * dz > 3600 || dx * this.v.fwd.x + dz * this.v.fwd.z < -5) continue; const j = nearest(L, o.pos.x, o.pos.z, this.i, 2, 15), t = L[j], la = -(o.pos.x - t.x) * t.fz + (o.pos.z - t.z) * t.fx, al = t.s - this.s + (o.pos.x - t.x) * t.fx + (o.pos.z - t.z) * t.fz, wide = Math.abs(o.fwd.x * t.fx + o.fwd.z * t.fz) < .7 ? 3.4 : 2.25; if (al < -5 || Math.abs(la) > 10) continue; if (al < 4.5) { for (let k = 0; k < W; k++) if (la > me ? x(k) > la - 2.5 : x(k) < la + 2.5) bad[k] += 9; if (al < 1) continue; } /* leave room for whoever is alongside */ const vo = o.vel.x * t.fx + o.vel.z * t.fz, ttc = Math.max(0, al - 4.8) / Math.max(.5, sp - vo), side = (o.vel.x * -t.fz + o.vel.z * t.fx) * Math.min(1.5, ttc); if (ttc > 3.2) continue; for (let k = 0; k < W; k++) { const d = Math.min(Math.abs(x(k) - la), Math.abs(x(k) - la - side)); if (d < wide) bad[k] += (3.4 - ttc) * (4 - d); } list.push(la, wide, ttc, Math.max(0, vo), al); }
    let b = 0, m = 1e9; for (let k = 0; k < W; k++) { const c = bad[k] + Math.abs(x(k) - me) * .28 + Math.abs(x(k)) * .10; if (c < m) { m = c; b = k; } } this.want = x(b); for (let k = 0; k < list.length; k += 5) if (Math.abs(me - list[k]) < list[k + 1] - .15 && list[k + 2] < 1.15 && Math.abs(this.want - list[k]) > 0) this.block = Math.min(this.block, list[k + 3] + Math.max(0, list[k + 4] - 6) * .7);
  }
  // back on the road where there is room
  reset() { const G = this.G, v = this.v; for (let n = 0; n < 12; n++) { const i = clamp(this.i + (n % 6), 0, this.L.length - 1), a = this.at(i, n % 2 ? -1.5 : 1.5); if (G.traffic.list.some(o => o !== v && near(o.pos, a, 6)) || near(G.player.pos, a, 7)) continue; place(v, a.x, a.z, Math.atan2(a.fx, a.fz), 6); this.i = i; this.far = this.still = this.rev = 0; this.mark = this.L[i].s; this.lat = this.want = 0; return true; } this.far = 4; return false; }
}
// stand a car somewhere exactly
export function place(v, x, z, yaw, sp = 0, y = 0) { const b = v.phys.body, O = { x: 0, y: 0, z: 0 }; v.rest(false); b.setTranslation({ x, y: y + v.spec.w.rad + .1, z }, true); b.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }, true); b.setLinvel({ x: Math.sin(yaw) * sp, y: 0, z: Math.cos(yaw) * sp }, true); b.setAngvel(O, true); v.phys.flipped = 0; v.phys.speed = sp; v.cur = v.prev = v.last = null; v.vel.set(Math.sin(yaw) * sp, 0, Math.cos(yaw) * sp); v.age = 0; v.pos.set(x, y + v.spec.w.rad + .1, z); }

const race = (id, name, c, x, z, fee, prize, cars, loan, info, when) => ({ pay: prize[0], fee, prize, cars, loan, when, marker: { id, name, c, x, z, info: `${info} Entry ${money(fee)}, first prize ${money(prize[0])}.` },
  begin(M, c) {
    const G = M.G, p = G.player, no = t => { M.cur = null; M.cool = 2; document.querySelector('#big').className = ''; G.hud.msg(t, 3, 'warn'); }; if (G.over || p.down) return no('Get back on your feet first'); if (when && !when(G.sky.hour)) return no('This one runs at night. Come back between 8 pm and 5 am'); if (G.wanted > 0) return no('Lose the police first'); if (G.money < fee) return no(`You need ${money(fee)} to enter`); G.pay(-fee); G.races.sweep(true);
    const line = course(id), T = G.traffic, B = line.L; Object.assign(c, { wait: true, line, t0: 0, count: 4.4, i: 0, s: 0, away: 0, racers: [], max: T.max }); T.max = Math.min(T.max, 6); if (p.car?.spec.boat || p.car?.spec.air) G.exit();
    // five places on the grid; the player starts fourth. Move up if another player's car, or one the player parked, is in the way
    const slot = (k, o) => { const i = Math.round((o + 30 - k * 6.6) / STEP), q = B[clamp(i, 0, B.length - 1)], l = k % 2 ? 1.9 : -2; return { s: i * STEP, l, x: q.x - q.fz * l, z: q.z + q.fx * l, yaw: Math.atan2(q.fx, q.fz) }; }; const free = f => [0, 6, 12, 18, 24, 30, 36, 42, 48, 54, 60].find(o => [0, 1, 2, 3, 4].every(k => { const a = slot(k, o); return !T.list.some(v => v !== p.car && f(v) && near(v.pos, a, 6.5)); })); const o = free(inUse) ?? free(v => v.driver === 'net') ?? 0;
    const S = [0, 1, 2, 3, 4].map(k => slot(k, o)); for (const a of S) T.clear(a.x, a.z, 6.5); const a = S[3]; let v = p.car; if (v) place(v, a.x, a.z, a.yaw); else { v = new Vehicle(G, loan, a.x, .05, a.z, a.yaw, { paint: 0xe07a08 }); v.touched = v.keep = v.loan = true; /* the shops will not buy or store it */ T.list.push(v); c.loan = v; G.enter(v); } c.car = v; c.grid = a; v.health = Math.max(v.health, 60); G.camYaw = a.yaw; G.camPitch = .15; G.focus.copy(v.pos);
    const PAINT = [0x0b3f8f, 0xd6b20a, 0x0e6b4b, 0xdedede]; [0, 1, 2, 4].forEach((k, n) => c.racers.push(new Racer(G, line, cars[n], S[k].s, S[k].l, [1.0, .965, .93, .985][n], PAINT[n]))); c.i = Math.round(a.s / STEP); c.s = a.s; M.target(line.cps[0], 9);
  },
  step(M, c, dt) {
    const G = M.G, p = G.player, v = c.car, line = c.line, L = line.L, N = line.cps.length; if (v.dead || v.health <= 0) { M.end(false, 'Your car is a wreck'); return ''; }
    if (c.count > 0) { const b = Math.ceil(c.count); c.count -= dt; const n = Math.ceil(c.count); if (n !== b && n <= 3) { G.hud.big_(n > 0 ? n : 'Go!', '', n > 0 ? 'mis' : 'win'); n > 0 ? G.audio.blip(440) : G.audio.tone(880, 880, .5, 'sine', .2); } for (const r of c.racers) r.drive(dt, 0, false); if (c.count > 0) { const B = v.phys.body, l = B.linvel(), t = B.translation(); B.setLinvel({ x: 0, y: l.y, z: 0 }, true); B.setAngvel({ x: 0, y: 0, z: 0 }, true); B.setTranslation({ x: c.grid.x, y: t.y, z: c.grid.z }, true); v.vel.set(0, l.y, 0); return 'Get ready'; } }
    c.t0 += dt; if (p.car !== v) { if (c.t !== v.pos) M.target(v.pos, 3); c.away += dt; if (c.away > 20) { M.end(false, 'You left the race'); return ''; } } else { if (c.away) c.away = 0; if (c.t !== line.cps[c.n]) M.target(line.cps[c.n], 9); }
    c.i = nearest(L, v.pos.x, v.pos.z, c.i, 8, 14); const q = L[c.i]; c.s = clamp(q.s + (v.pos.x - q.x) * q.fx + (v.pos.z - q.z) * q.fz, c.n ? line.cps[c.n - 1].s - 5 : 0, line.cps[c.n].s); let place = 1; for (const r of c.racers) { r.drive(dt, r.s - c.s); if (!r.done && r.s >= line.length) r.done = c.t0; if (r.done || r.s > c.s && !r.out) place++; } c.place = place;
    if (p.car === v && near(v.pos, line.cps[c.n], 12)) { if (++c.n < N) { G.audio.blip(880); M.target(line.cps[c.n], 9); } else { this.finish(M, c, place); return ''; } }
    const b = G.shop.d.races[id].best; return p.car !== v ? `Get back in the car <em class="low">${Math.ceil(20 - c.away)}</em>` : `${ORD[place]} of 5 &nbsp; Checkpoint ${c.n + 1} / ${N} <em>${time(c.t0)}</em>` + (b ? ` &nbsp; Best ${time(b)}` : '');
  },
  finish(M, c, place) {
    const G = M.G, d = G.shop.d.races[id], t = c.t0, best = !d.best || t < d.best, win = place <= 3; if (best) d.best = t; if (place === 1) d.wins++; G.shop.save(); G.skills?.gain('drive', [0, 6, 4, 2.5, 1, .5][place]); c.pay = prize[place - 1]; c.time = 0; const txt = `${ORD[place]} place, ${time(t)}${best ? ', your best time' : ''}`; M.end(win, txt); if (win) G.hud.big_(place === 1 ? 'You won' : ORD[place] + ' place', `${time(t)}${best ? ', your best time' : ''} &nbsp; +${money(c.pay)}`, 'win'); G.addons.emit('raced', { place, id }); for (const h of G.friends?.with || []) G.life.say(h, place === 1 ? 'First! Did you see that?' : win ? 'On the podium!' : 'Next time.');
  },
  clean(c) { if (!c.racers) return; const G = c.car.G; G.traffic.max = c.max; if (c.loan && !c.loan.dead) c.loan.keep = false; G.races.leave(c.racers); c.racers = []; } });

export const RACES = {
  sprint: race('sprint', 'City Sprint', '#ff7ad1', -238, blockPos(1) - 40.4, 200, [1500, 700, 350], ['coupe', 'sedan', 'hatch', 'coupe'], 'coupe', 'Everyday cars, tight corners.'),
  ring: race('ring', 'Ring Road Run', '#ff7ad1', blockPos(0) + 20, blockPos(4) + 40.4, 500, [4000, 1800, 800], ['wedge', 'concept', 'wedge', 'hypercar'], 'concept', 'One fast lap round the city. Keep right on the highway.'),
  night: race('night', 'After Dark', '#ff7ad1', 14, blockPos(0) - 40.4, 1000, [9000, 4000, 1800], ['concept', 'wedge', 'coupe', 'wedge'], 'wedge', 'Supercars downtown.', h => h >= 20 || h < 5) };

export class Races {
  static id = 'races';
  static clean(v) { const o = {}; for (const id in RACES) { const q = own(v, id); o[id] = { best: num(own(q, 'best'), 0, 3600), wins: Math.floor(num(own(q, 'wins'), 0, 1e6)) }; } return o; }
  constructor(G) { this.G = G; this.old = []; }
  // after a race the others drive on and are taken away once nobody is looking
  leave(L) { for (const r of L) { r.pace = .5; this.old.push({ r, t: 9 }); } }
  sweep(all) { const G = this.G, T = G.traffic.list; for (let k = this.old.length - 1; k >= 0; k--) { const { r, t } = this.old[k], v = r.v; if (v.dead || r.out) { v.keep = false; this.old.splice(k, 1); continue; } if (!all && t > -80 && (t > 6 || !G.hidden(v.pos.x, v.pos.z) && near(v.pos, G.player.pos, 120))) continue; const i = T.indexOf(v); if (i >= 0) T.splice(i, 1); v.remove(); this.old.splice(k, 1); } }
  frame(dt) { if (!this.old.length) return; for (const o of this.old) { o.t -= dt; o.r.drive(dt, 0); } this.sweep(false); }
}
