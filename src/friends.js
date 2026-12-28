// Making friends with people in the street, the phone, and hanging out. All of it is on this player's screen only: nothing is sent online.
import * as THREE from 'three'; import { Human, PEDS } from './people.js'; import { SPECS } from './carphysics.js';
import { N, P as BP, HALF, EDGE, BLOCK, PIER, SEA, LINKS, blockPos, hwPath, terrainH } from './layout.js';
import { NAMES, GREET, COMMON, PERS, DEEP, LINES, WISH, TEXTS, INVITE, MEET, REPLY, GIFT, MEMORY } from './friendtalk.js';
const V3 = THREE.Vector3, clamp = THREE.MathUtils.clamp, damp = THREE.MathUtils.damp, $ = s => document.querySelector(s), pick = a => a[Math.random() * a.length | 0], far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const mix = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const angle = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)), has = (o, k) => typeof k === 'string' && Object.hasOwn(o, k), num = (v, lo, hi, d = 0) => typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d, past = v => { const t = Math.round(num(v, 0, 8e15)); return t > Date.now() ? 0 : t; }, since = t => (Date.now() - t) / 1000;
export const MAX = 6, TWO = 2, SPOTS = [
  { id: 'pier', name: 'the pier', x: PIER.x, z: PIER.z1 - 22, r: 26 }, { id: 'beach', name: 'the beach', x: 0, z: EDGE + 26, r: 30 }, { id: 'plaza', name: 'the plaza', x: blockPos(4), z: blockPos(3) + 24, r: 24 },
  { id: 'park', name: 'the park', x: blockPos(3), z: blockPos(2) + 24, r: 28 }, { id: 'west', name: 'the quiet park', x: blockPos(1), z: blockPos(4) + 24, r: 28 }, { id: 'jets', name: 'the airport', x: 478, z: -158, r: 34 }];
const EVENTS = ['ate', 'drank', 'caught', 'hoops', 'workout', 'raced', 'stunt', 'robbed'], ALLNAMES = [...NAMES.f, ...NAMES.m], WORD = /^[A-Za-z][A-Za-z0-9 '-]{0,27}$/;
const rank = l => l < 25 ? 'New friend' : l < 50 ? 'Friend' : l < 80 ? 'Good friend' : 'Best friend', GAINS = [[25, 'can give you a lift now'], [50, 'gets you ten percent off in shops now'], [80, 'is your best friend now: extra health when you are out together']];
const UP = new V3(0, 1, 0), solid = c => !c.parent()?.isDynamic();

export class Friends {
  static id = 'friends';
  // anything that is not exactly what this file writes is dropped
  static clean(v) {
    const out = []; for (const f of Array.isArray(v) ? v : []) {
      if (!f || typeof f !== 'object' || !ALLNAMES.includes(f.name) || !PEDS.includes(f.look) || !has(PERS, f.per) || out.some(o => o.name === f.name)) continue;
      const mem = (Array.isArray(f.mem) ? f.mem : []).filter(m => m && typeof m === 'object' && has(MEMORY, m.k)).slice(0, 3).map(m => ({ k: m.k, n: Math.round(num(m.n, 0, 9999) * 10) / 10, w: typeof m.w === 'string' && WORD.test(m.w) ? m.w : '' }));
      out.push({ name: f.name, look: f.look, per: f.per, lvl: Math.round(num(f.lvl, 0, 100)), last: past(f.last), gift: past(f.gift), lift: past(f.lift), fix: past(f.fix), sore: f.sore === true, mem }); if (out.length === MAX) break;
    } return out;
  }
  constructor(G) { this.G = G; this.pals = []; this.with = []; this.msgs = []; this.cool = {}; this.later = []; this.freeze = true; this.T = 0; this.t = null; this.g = null; this.ring = null; this.pg = 'home'; this.next = 240 + Math.random() * 240; this.trail = []; this.hush = 0; this.new = 0; this.v = new V3(); }
  get list() { return this.G.shop.d.friends; }
  // not while there is anything more urgent going on
  get calm() { const G = this.G; return !G.missions.cur && G.wanted <= 0 && !G.over && !G.story.scene && !G.player.down && G.player.hp > 0; }
  pal(f) { return this.pals.find(P => P.f === f && P.st !== 'leave'); }
  sync() { this.with = this.pals.filter(P => P.st === 'with' && !P.off).map(P => P.h); }

  // ===== finding places to stand =====
  // height of the ground under a point, on piers, stairs and indoors too
  floor(x, y, z) { const r = this.ray ||= new this.G.R.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 }); r.origin = { x, y: y + .7, z }; const h = this.G.phys.castRay(r, 3.6, false, undefined, 0xffff0001, undefined, undefined, solid); return h ? y + .7 - h.timeOfImpact : this.G.life.ground(x, z); }
  inside(x, z) { return this.G.world.buildings.some(b => Math.abs(b.x - x) < b.w / 2 && Math.abs(b.z - z) < b.d / 2); }
  clear(x, y, z) { const G = this.G; return !G.phys.intersectionWithShape({ x, y: y + 1.02, z }, { x: 0, y: 0, z: 0, w: 1 }, this.cap ||= new G.R.Capsule(.5, .3), undefined, undefined, G.player.col); }
  // a place to put somebody, or null in the street itself, in walls and in the water
  stand(x, z) {
    const g = this.G.life.ground(x, z), e = Math.max(Math.abs(x), Math.abs(z)), pier = Math.abs(x - PIER.x) < 2.4 && z > PIER.z0 && z < PIER.z1, m = v => { const r = ((v + HALF) % BP + BP) % BP; return Math.min(r, BP - r); }; if (e < HALF + 10 && (m(x) < 9.4 || m(z) < 9.4)) return null;
    if (e >= HALF + 10 && (hwPath().some(q => far(q, { x, z }) < 13.5) || LINKS.some(([a, b, c, d]) => x > Math.min(a, c) - 8 && x < Math.max(a, c) + 8 && z > Math.min(b, d) - 8 && z < Math.max(b, d) + 8))) return null;
    const y = this.floor(x, pier ? .25 : g, z); return y < SEA + .9 || !pier && Math.abs(y - g) > .5 || this.inside(x, z) || !this.clear(x, y, z) ? null : { x, y, z };
  }
  // pavement round the nearest block, closest point first; other ground outside the streets
  kerb(x, z, max = 60) {
    const out = []; if (Math.max(Math.abs(x), Math.abs(z)) < HALF + 6) { const i = clamp(Math.floor((x + HALF) / BP), 0, N - 1), j = clamp(Math.floor((z + HALF) / BP), 0, N - 1); for (let s = 0; s < 4; s++) for (let u = -36; u <= 36; u += 3) out.push(this.G.people.pt(i, j, s, u, .6)); }
    else for (let r = 0; r < max; r += 5) for (let a = 0; a < (r ? 10 : 1); a++) out.push({ x: x + Math.cos(a * .628) * r, z: z + Math.sin(a * .628) * r });
    const o = { x, z }; out.sort((a, b) => far(a, o) - far(b, o)); for (const q of out) { const y = this.stand(q.x, q.z); if (y) return y; } return null;
  }
  // somewhere the player cannot see: close for someone who fell behind, further for someone who arrives
  hide(near) {
    const G = this.G, p = G.player, py = p.car ? p.pos.y - .4 : p.pos.y; if (near && !p.car) for (const q of this.trail) if (far(q, p.pos) > 5 && far(q, p.pos) < 26 && Math.abs(q.y - py) < 3 && G.hidden(q.x, q.z) && this.clear(q.x, q.y, q.z)) return { ...q };
    const F = G.cam.getWorldDirection(this.v), back = Math.atan2(-F.x, -F.z); for (let k = 0; k < 36; k++) { const a = back + (Math.random() - .5) * (near && k < 12 ? 1.9 : 3.7), r = (near ? 8 : 18) + Math.random() * (near ? 9 : 20), q = this.stand(p.pos.x + Math.sin(a) * r, p.pos.z + Math.cos(a) * r); if (q && Math.abs(q.y - py) < 2.5 && G.hidden(q.x, q.z) && this.open(p.pos, q, py)) return q; } return null;
  }
  // nothing solid in a straight line between two places, so nobody appears behind a wall
  open(a, b, y) { const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1; return !this.G.phys.castRay(new this.G.R.Ray({ x: a.x, y: y + 1.5, z: a.z }, { x: dx / d, y: 0, z: dz / d }), d, true, undefined, 0xffff0001, this.G.player.col, undefined, solid); }

  // ===== people who are out with you =====
  body(P, x, y, z, yaw = 0) { if (!P.h) { P.h = new Human(this.G, P.f.look); this.adopt(P); } const h = P.h; h.pos.set(x, y, z); h.yaw = yaw; this.on(P); return h; }
  adopt(P) { Object.assign(P.h, { pal: P, i: 0, j: 0, s: 0, u: 0, off: 0, dir: 1, walk: 1.4, hp: 60, fear: 0, idleT: 0, cross: null, act: { k: 'pal', t: 1e9 }, gone: false }); P.hp = 60; }
  // off the street without ending the day out: far behind, in the water, or in a car
  off(P) { const h = P.h, L = this.G.people.peds, i = L.indexOf(h); if (i >= 0) L.splice(i, 1); if (h?.rb) h.rise(); if (h) h.group.visible = false; P.off = true; P.back = .6; this.sync(); }
  on(P) { const h = P.h, L = this.G.people.peds; h.group.visible = true; h.group.rotation.set(0, h.yaw, 0); h.model.position.y = 0; h.act = { k: 'pal', t: 1e9 }; h.best = undefined; h.gT = h.over = h.keep = 0; h.lp = null; h.real = 1; if (!L.includes(h)) L.push(h); P.off = false; P.lost = 0; h.place(); this.sync(); }
  drop(P) { if (P.h?.eating && !P.h.dead) { P.gone = true; return; } if (this.g?.P === P) this.done(); if (this.t?.P === P) this.shut(); if (P.h) { const h = P.h; if (h.line) h.line.t = 0; if (!P.off || P.seat) this.off(P); P.seat = null; h.pal = null; h.remove(); } if (P.cab && !P.cab.dead && P.cab.ai) { P.cab.ai.target = undefined; P.cab.ai.cruise = 12; } P.cab = null; this.pals = this.pals.filter(q => q !== P); this.sync(); }
  // st: come (on the way), meet (waiting at a place), with (hanging out), leave (walking off)
  add(f, st, o = {}) { const L = this.pals.filter(P => P.st !== 'leave'); if (L.length >= TWO || this.pal(f)) return null; for (const P of this.pals) if (P.f === f) this.drop(P); const P = { f, st, h: null, mood: 45, t: 0, off: true, back: 1.5, n: {}, seen: new Set(), said: 6, wt: 7, hp: 60, hits: 0, guns: 0, lost: 0, s: L[0]?.s === 1 ? -1 : 1, ...o }; this.pals.push(P); this.sync(); return P; }
  invite(f) {
    const G = this.G; if (f.sore) return void this.note(f, pick(REPLY.sore)); if ((this.cool[f.name] || 0) > this.T) return void this.note(f, pick(REPLY.soon)); if (!this.calm || G.addons.cur) return void G.hud.msg('Not right now', 2, 'warn'); const P = this.add(f, 'come'); if (!P) return void G.hud.msg('Two friends at a time is plenty', 2.5, 'warn'); this.note(f, pick(REPLY.coming));
    if (!G.net.on && !G.places.in && Math.max(Math.abs(G.player.pos.x), Math.abs(G.player.pos.z)) < HALF && G.traffic.max && Math.random() < .5) this.cab(P); return P;
  }
  // some of them come by taxi: an ordinary one from the traffic that steers towards you
  cab(P) { const G = this.G, v = G.traffic.randomSpawn(45, 150, 'taxi', { target: () => G.player.pos, cruise: 13 }); if (!v) return; P.h = new Human(G, P.f.look); this.adopt(P); P.cab = v; P.t = 0; return v; }
  cabStep(P, dt) {
    const G = this.G, v = P.cab, h = P.h, d = v.pos.distanceTo(G.player.pos), bad = v.dead || v.driver !== 'npc' || v.health <= 0 || v.argue; if (!bad) { this.ride(h, v, { x: -.36, z: -.75 }); h.group.visible = G.near(v.pos, 75); if (d < 26 || P.t > 45) v.ai.cruise = 0; if (P.t < 60 && !(v.ai.cruise === 0 && Math.abs(v.speed) < .8)) return; }
    P.cab = null; h.group.visible = false; if (v.ai) { v.ai.target = undefined; v.ai.cruise = 12; } P.back = .1; if (!bad && d < 60) { const f = v.fwd, x = v.pos.x - f.z * 1.9, z = v.pos.z + f.x * 1.9; this.body(P, x, this.floor(x, v.pos.y, z), z, Math.atan2(-f.z, f.x)); G.audio.door(); }
  }
  // everything decided for one person on the street; People.update calls this instead of their usual life
  step(P, dt) {
    if (P.h.eating) return; // the food file has seated them, and moves them until this ends
    const G = this.G, h = P.h, p = G.player, d = far(h.pos, p.pos); h.act ||= { k: 'pal', t: 1e9 }; h.fear = 0; h.pos.y = h.floor = damp(h.pos.y, this.floor(h.pos.x, h.pos.y, h.pos.z), 14, dt);
    if (this.g?.P === P) return this.gStep(P, dt); if (P.scare > 0) { P.scare -= dt; return this.idle(P, dt, true); }
    if (P.st === 'leave') { P.to ||= this.away(h); if (this.walk(P, P.to.x, P.to.z, P.quick ? 4.6 : 1.7, dt) < 1) P.to = null; return; }
    if (P.st === 'meet' || this.t?.P === P || p.down || G.addons.cur && G.addons.cur !== this) return d < 1.7 && P.st === 'with' && this.t?.P !== P ? this.space(P, dt, 2.2) : this.idle(P, dt);
    if (p.swim || p.car?.spec.boat) { if (!P.wet) { P.wet = true; this.say(P, 'shore'); } return this.idle(P, dt); } P.wet = false;
    if (p.car) return this.toCar(P, p.car, d, dt); P.nose = P.full = false; this.follow(P, d, dt);
  }
  walk(P, x, z, sp, dt) { if (this.G.places.in) P.h.gT = 0; return this.G.life.walk(P.h, x, z, sp, dt); } // indoors nobody climbs over things, or they would end up outside the room
  idle(P, dt, cower) { const h = P.h, p = this.G.player, d = far(h.pos, p.pos), L = this.G.life; h.locomotion(0, dt); if (d > .3 && d < 40) h.yaw += angle(h.yaw, Math.atan2(p.pos.x - h.pos.x, p.pos.z - h.pos.z)) * Math.min(1, dt * 5); h.place(); if (cower) { h.group.updateMatrixWorld(true); L.arm(h, 'R', [-.7, .45, .3], [.5, .7, .1]); L.arm(h, 'L', [.7, .45, .3], [-.5, .7, .1]); } }
  // make room by stepping back, still facing you
  space(P, dt, r) { const h = P.h, p = this.G.player, dx = h.pos.x - p.pos.x, dz = h.pos.z - p.pos.z, d = Math.hypot(dx, dz) || 1; if (d >= r) return this.idle(P, dt); if (!this.G.phys.castRay(new this.G.R.Ray({ x: h.pos.x, y: h.pos.y + .8, z: h.pos.z }, { x: dx / d, y: 0, z: dz / d }), .5, true, undefined, undefined, p.col)) { h.pos.x += dx / d * dt * 1.5; h.pos.z += dz / d * dt * 1.5; } h.locomotion(1, dt); h.yaw += angle(h.yaw, Math.atan2(-dx, -dz)) * Math.min(1, dt * 5); h.place(); }
  // a corner of the block that leads away from the player
  away(h) { const p = this.G.player.pos, a = Math.atan2(h.pos.x - p.x, h.pos.z - p.z), i = clamp(Math.floor((h.pos.x + HALF) / BP), 0, N - 1), j = clamp(Math.floor((h.pos.z + HALF) / BP), 0, N - 1); let b = null; if (Math.max(Math.abs(h.pos.x), Math.abs(h.pos.z)) < HALF) for (let s = 0; s < 4; s++) { const q = this.G.people.pt(i, j, s, 37, 0), k = far(q, p) - far(q, h.pos) * .6; if (far(q, h.pos) > 4 && (!b || k > b.k)) b = { x: q.x, z: q.z, k }; } return b || { x: h.pos.x + Math.sin(a) * 60, z: h.pos.z + Math.cos(a) * 60 }; }
  // beside you while you walk, a step or two away when you stop
  follow(P, d, dt) {
    const G = this.G, p = G.player, h = P.h, v = Math.hypot(p.mv.x, p.mv.z) > .5 ? p.real || 0 : 0; for (const Q of this.pals) if (Q !== P && Q.h && !Q.off && far(Q.h.pos, h.pos) < .75) { h.pos.x += (h.pos.x - Q.h.pos.x || .1) * dt * 1.6; h.pos.z += (h.pos.z - Q.h.pos.z || .1) * dt * 1.6; }
    if (v > .6 && d < 14) { const a = Math.atan2(p.mv.x, p.mv.z); P.hd = P.hd === undefined ? a : P.hd + angle(P.hd, a) * Math.min(1, dt * 3); const fx = Math.sin(P.hd), fz = Math.cos(P.hd), k = P.s * 1.2, tx = p.pos.x - fz * k - fx * .5, tz = p.pos.z + fx * k - fz * .5, dx = tx - h.pos.x, dz = tz - h.pos.z, al = dx * fx + dz * fz, off = Math.hypot(dx, dz); P.go = true;
      if (off > 3) this.walk(P, tx, tz, Math.min(6.9, v + 1 + off * .4), dt); else { const sp = clamp(v + al * 1.4, 0, 6.9); if (sp < .4) this.idle(P, dt); else this.walk(P, tx + fx * 1.8, tz + fz * 1.8, sp, dt); } }
    else { if (d > 2.7) P.go = true; else if (d < 2) P.go = false; if (P.go) this.walk(P, p.pos.x, p.pos.z, d > 7 ? 5 : d > 3.5 ? 2.6 : 1.4, dt); else if (d < 1) this.space(P, dt, 1.15); else this.idle(P, dt); }
    const slow = (h.real = damp(h.real ?? 1, h.lp ? far(h.lp, h.pos) / Math.max(dt, .001) : 1, 3, dt)) < .5; (h.lp ||= new V3()).copy(h.pos); P.lost = d > 22 || d > (G.places.in ? 3.4 : 6) && slow ? P.lost + dt : Math.max(0, P.lost - dt * 2);
    // lost for a while, or inside a building after climbing over something: come back from where nobody is looking
    const lost = P.lost > (d > 45 ? .3 : 4); P.chk = (P.chk || 0) - dt; if (!lost) { if (P.chk > 0) return; P.chk = 1; if (h.pos.y > 200 || !this.inside(h.pos.x, h.pos.z)) return; } const q = G.places.in ? this.trail.find(t => far(t, p.pos) > 1 && far(t, p.pos) < 3) : this.hide(true); if (q) { h.pos.set(q.x, q.y, q.z); this.on(P); if (d > 20) this.say(P, 'back'); } else if (d > 70) this.off(P); else P.lost -= 1;
  }

  // ----- cars -----
  // free seats: two in sports cars, vans and the like, four in ordinary cars; none on bikes, boats and aircraft
  seats(v) { const s = v.spec, x = s.seat?.[0] ?? .36; return s.bike || s.boat || s.air || v.type === 'police' ? [] : [{ x: -x, z: 0 }, ...['sedan', 'hatch', 'suv'].includes(v.base) ? [{ x: -x, z: -.75 }, { x, z: -.75 }] : []]; }
  free(v) { return this.seats(v).find(s => !this.pals.some(P => P.seat?.v === v && P.seat.s.x === s.x && P.seat.s.z === s.z)); }
  toCar(P, v, d, dt) {
    const h = P.h, sp = Math.abs(v.speed), s = v.health > 0 && !P.out && this.free(v); if (!s) { if (!P.full) { P.full = true; this.say(P, 'full'); } if (d > 60) this.off(P); else this.idle(P, dt); return; } const f = v.fwd, a = Math.sign(s.x) * (v.spec.half[0] + .62), b = s.z + .15, q = { x: v.pos.x + f.z * a + f.x * b, z: v.pos.z - f.x * a + f.z * b }, D = far(h.pos, q);
    if (sp > 5 && d > 9 || d > 34) { if (!P.nose) { P.nose = true; this.say(P, 'wait'); } P.lost += dt; if (d > 60 || P.lost > 14) this.off(P); else if (d < 34 && sp < 9) this.walk(P, q.x, q.z, 6, dt); else this.idle(P, dt); return; }
    P.dt = P.dv === v ? (P.dt || 0) + dt : 0; P.dv = v; if (sp < 2.5 && (D < .8 || P.dt > 5 && d < 5)) this.board(P, v, s); else this.walk(P, q.x, q.z, D > 5 ? 5 : D > 1.5 ? 2.8 : 1.6, dt);
  }
  board(P, v, s) { const h = P.h; this.off(P); P.seat = { v, s }; P.off = false; P.dt = P.lost = 0; P.dv = null; P.nose = false; P.vh = v.health; h.group.visible = true; this.G.audio.door(); this.sync(); this.say(P, v.hero && !P.n.car ? 'car' : 'getin'); if (v.hero && !P.n.car) this.happen('car', {}, P); }
  // sitting, hands in the lap; the seat is measured from the middle of the car like the driver's
  ride(h, v, s) {
    const q = v.group.quaternion, c = v.spec, low = c.hero ? -.17 : 0, o = this.v.set(s.x, -.12 + (c.h - 1.44) * .5 + low - .28, -.12 + s.z).applyQuaternion(q); h.group.quaternion.copy(q); h.model.position.y = 0; h.group.position.copy(v.group.position).add(o); h.pos.set(h.group.position.x, v.pos.y, h.group.position.z); h.yaw = Math.atan2(v.fwd.x, v.fwd.z); h.sit(); h.group.updateMatrixWorld(true);
    if (this.G.near(v.pos, 30)) { const L = this.G.life; for (const [S, x] of [['L', 1], ['R', -1]]) { h.point(S + 'Thigh', S + 'Calf', this.v.set(x * .1, .04, 1).applyQuaternion(q)); h.point(S + 'Calf', S + 'Foot', this.v.set(0, -.6, .8).applyQuaternion(q)); } L.arm(h, 'R', [-.16, -.86, .42], [.18, -.12, .95]); L.arm(h, 'L', [.16, -.86, .42], [-.18, -.12, .95]); }
  }
  unboard(P, quiet) {
    const G = this.G, { v, s } = P.seat, h = P.h, f = v.fwd; P.seat = null; let q = null; if (!v.dead && !v.sunk) for (const [m, b] of [[1, s.z], [1, s.z - .9], [-1, s.z], [1, s.z + 1.2]]) { const a = Math.sign(s.x) * m * (v.spec.half[0] + .62), x = v.pos.x + f.z * a + f.x * b, z = v.pos.z - f.x * a + f.z * b, y = this.floor(x, v.pos.y, z); if (far({ x, z }, G.player.pos) > .7 && y > SEA - .3 && Math.abs(y - v.pos.y) < 1.4 && this.clear(x, y, z)) { q = { x, y, z }; break; } }
    // boxed in on both sides: get out where the player did, at the back or the front
    const p = G.player, L = v.spec.half[2] + .75; if (!q && !v.dead && !v.sunk && !p.car && far(p.pos, v.pos) < 9) { const yaw = Math.atan2(f.x, f.z), c = Math.cos(yaw), n = Math.sin(yaw), near = []; for (const e of [-L, L]) for (const w of [0, .85, -.85]) near.push({ x: v.pos.x + n * e + c * w, z: v.pos.z + c * e - n * w }); for (let k = 0; k < 8; k++) near.push({ x: p.pos.x + Math.sin(k * .785) * 1.3, z: p.pos.z + Math.cos(k * .785) * 1.3 }); near.sort((a, b) => far(a, p.pos) - far(b, p.pos)); q = near.map(o => ({ ...o, y: this.floor(o.x, p.pos.y, o.z) })).find(o => far(o, p.pos) > .7 && o.y > SEA - .3 && Math.abs(o.y - p.pos.y) < 1.4 && this.clear(o.x, o.y, o.z) && this.open(p.pos, o, p.pos.y) && this.pals.every(O => O === P || !O.h || O.off || O.seat || far(O.h.pos, o) > .6)) || null; }
    P.off = true; h.group.visible = false; P.back = .2; if (q) { h.pos.set(q.x, q.y, q.z); h.yaw = Math.atan2(f.x, f.z); this.on(P); G.audio.door(); if (!quiet) this.say(P, 'getout'); } else this.sync();
  }
  carStep(P, dt) {
    const p = this.G.player, { v, s } = P.seat, sp = Math.abs(v.speed), F = p.car === v && v.health > 0 && !v.dead; if (v.dead || v.sunk) return this.unboard(P, true); this.ride(P.h, v, s); const hit = P.vh - v.health; P.vh = v.health; if (hit > 3 && F) { this.mood(P, { joker: 1, petrolhead: -3 }[P.f.per] ?? -5); this.say(P, 'crash', 1); }
    if (!F || P.st === 'leave' || P.out) { if (sp < 3.6) { const l = P.st === 'leave'; this.unboard(P, l || P.out); if (l) P.to = null; } return; }
    if (sp > 38) { if ((P.fast = (P.fast || 0) + dt) > 1 && !P.n.speed) this.happen('speed', { n: Math.round(sp * 3.6) }, P); } else if (sp < 30) P.fast = 0; P.air = (P.air || 0) - dt; if (v.pos.y > 2.2 && sp > 9 && Math.max(Math.abs(v.pos.x), v.pos.z) < HALF && P.air <= 0) { P.air = 9; this.say(P, 'air', 1); }
  }

  // ----- what they say and how they feel -----
  say(P, k, now) { const L = LINES[k], M = LINES[P.f.per]?.[k], A = M ? [...L, ...M, ...M] : L; let t = pick(A); if (t === P.last) t = pick(A); P.last = t; this.speak(P, t, now); }
  speak(P, t, now) { const h = P.h; if (!h || P.off && !P.seat || !now && this.hush > 0 && this.pals.length > 1) return; if (h.line) { if (!now) return; h.line.e.textContent = t; } else this.G.life.say(h, t); if (h.line) this.hush = h.line.t = 1.7 + t.length * .045; P.said = 11 + Math.random() * 11; }
  mood(P, n) { P.mood = clamp(P.mood + n, 0, 100); }
  feel(P) { const m = P.mood; return m > 85 ? 'is having the best day' : m > 65 ? 'is having a great time' : m > 42 ? 'is happy to be here' : m > 25 ? 'has had better days' : 'is not enjoying this'; }
  remember(f, k, n = 0, w = '') { f.mem = [{ k, n: Math.round(num(+n, 0, 9999) * 10) / 10, w: typeof w === 'string' && WORD.test(w) ? w : '' }, ...f.mem.filter(m => m.k !== k)].slice(0, 3); this.G.shop.save(); }
  // something happened that friends may enjoy; `only` limits it to one of them
  happen(ev, d, only) {
    d ||= {}; const word = o => typeof o === 'string' ? o : typeof o?.name === 'string' ? o.name : ''; for (const P of this.pals) if (P.st === 'with' && !P.off && (!only || P === only)) {
      const like = PERS[P.f.per].likes.includes(ev), n = P.n[ev] = (P.n[ev] || 0) + 1; if (ev === 'robbed') { this.mood(P, P.f.per === 'joker' ? 3 : -14); this.say(P, 'robbed', 1); continue; }
      let add = (like ? 16 : 7) / (1 + (n - 1) * .6); if (ev === 'speed' && !like) add = P.f.per === 'joker' ? 4 : -4; const wish = P.wish === ev; if (wish) { P.wish = null; add += 14; } this.mood(P, add); const L = ev === 'speed' ? 'fast' : ev; if (has(LINES, L)) this.say(P, L, 1); if (add > 9 && ev !== 'five') this.G.hud.msg(`${P.f.name} ${wish ? 'got their wish' : 'loved that'}`, 2);
      const kg = num(+d.kg, 0, 999); if (has(MEMORY, ev) && (n === 1 || ev === 'caught' && kg > (P.kg || 0))) { if (ev === 'caught') P.kg = kg; this.remember(P.f, ev, { caught: kg, hoops: d.score, raced: d.place }[ev] ?? d.n, word(d.name) || word(d.fish) || word(d.item) || word(d.w)); } }
  }
  gain(f, n) { const a = f.lvl, b = f.lvl = clamp(Math.round(a + n), 0, 100); for (const [l, t] of GAINS) if (a < l && b >= l) this.later.push({ t: 4.5, m: `${f.name} ${t}` }); this.G.shop.save(); return b - a; }
  begin(P) {
    P.st = 'with'; P.t = 0; P.go = false; this.sync(); this.say(P, 'hello', 1); this.G.hud.msg(`You are out with ${P.f.name}`, 2.5); this.G.audio.blip(780);
    // one wish for the day, only for things this version of the game has
    const F = this.G.addons.list.map(a => a.constructor.id), ok = k => ['ate', 'drank'].includes(k) ? F.includes('food') : ['hoops', 'workout', 'caught', 'raced', 'stunt'].includes(k) ? F.some(i => i && i !== 'food' && i !== 'friends') : has(WISH, k); P.wish = pick(PERS[P.f.per].likes.filter(ok)) || pick(['bench', 'photo', 'scenic']); P.wt = 8;
  }
  // why: end, tired, mission, scared, hurt, clinic, dead
  bye(P, why) {
    const G = this.G, f = P.f; if (P.st === 'leave') return; if (P.h?.eating) { P.why = why; return; } if (this.t?.P === P) this.shut(); if (this.g?.P === P) this.done(); if (P.st !== 'with') { if (P.off || !P.h) return this.drop(P); P.st = 'leave'; P.t = 0; P.to = null; return; }
    let g = why === 'scared' ? -4 : why === 'hurt' ? 0 : clamp(Math.round((P.mood - 35) / 5), -2, 13); if (P.t < 45) g = Math.min(g, 1); else if (Date.now() - f.last < 6e5) g = Math.min(g, Math.ceil(g / 2)); if (why === 'clinic' || why === 'dead') g = clamp(g, 0, 4); if (P.t >= 45) f.last = Date.now(); const n = this.gain(f, g); this.cool[f.name] = this.T + 60;
    this.say(P, { end: P.mood > 42 ? 'bye' : 'meh', hurt: 'angry', dead: 'meh' }[why] || why, 1); G.hud.msg(`${f.name}: friendship ${f.lvl} of 100${n ? ` (${n > 0 ? '+' : ''}${n})` : ''}`, 3.5); if (['end', 'tired'].includes(why) && P.mood >= 65 && f.lvl >= 20 && P.t >= 45 && since(f.gift) >= 900) this.gift(P);
    P.st = 'leave'; P.quick = why === 'scared' || why === 'hurt'; P.t = 0; P.to = null; P.why = null; this.sync(); if (P.off && !P.seat || !P.h || G.places.in) this.drop(P);
  }
  gift(P) { const G = this.G, f = P.f, p = G.player, food = p.hp < G.stats.hp - 15; f.gift = Date.now(); G.shop.save(); if (food) p.hp = Math.min(G.stats.hp, p.hp + 40); else { G.pay(30 + f.lvl); G.audio.cash(); } this.speak(P, food ? GIFT.lunch : GIFT.cash, 1); this.later.push({ t: 3.6, m: food ? `${f.name} gave you lunch` : `${f.name} gave you $${30 + f.lvl}` }); }
  // hurt since the last frame? work out whether it was the player; friends get up again, whatever happened
  check(P) {
    const G = this.G, h = P.h, p = G.player, dmg = P.hp - h.hp; if (dmg <= 0) return; h.hp = P.hp = Math.max(6, h.hp); const you = p.punchT > 0 || p.shootT > 0 || p.car && Math.abs(p.car.speed) > 1.2 && far(p.pos, h.pos) < 7;
    if (you) { P.f.sore = true; this.gain(P.f, -clamp(dmg * .35, 4, 14)); G.addons.emit('hurtFriend', { name: P.f.name }); this.say(P, 'hurt', 1); this.mood(P, -30); if (P.st === 'leave') return; if (P.st !== 'with' || dmg >= 18 || ++P.hits > 1) { P.st = 'with'; P.why = 'hurt'; } else G.hud.msg(`You hurt ${P.f.name}. Say sorry`, 3, 'warn'); } else { this.mood(P, -5); this.say(P, 'ouch', 1); if (h.hp < 16 && P.st === 'with') P.why = 'clinic'; }
  }

  // ===== every frame =====
  frame(dt) {
    const G = this.G, p = G.player; this.T += dt; if (!this.ears) { this.ears = true; for (const e of EVENTS) G.addons.on(e, d => this.happen(e, d)); } this.hush = Math.max(0, this.hush - dt);
    for (let i = this.later.length - 1; i >= 0; i--) { const l = this.later[i]; if ((l.t -= dt) <= 0 && !G.over) { this.later.splice(i, 1); if (l.f) this.note(l.f, l.m); else G.hud.msg(l.m, 3.5); } }
    if (G.over && G.shop.at) G.shop.close(); if (this.t) this.tStep(dt); this.look(dt); if (this.ring) this.ringStep(dt); else if (!this.pals.length && this.list.length && !this.t && this.calm && !G.shop.at && !G.addons.cur && !G.places.in && (this.next -= dt) <= 0) this.contact();
    if (!this.pals.length) { if (this.trail.length) this.trail.length = 0; if (this.g) this.gPose(dt); this.w = Math.ceil(G.wanted); this.room = G.places.in; return; }
    if (p.car) this.trail.length = 0; else if (!p.down && !p.swim && p.ground) { const l = this.trail[this.trail.length - 1]; if (!l || far(l, p.pos) > 1.4) { this.trail.push({ x: p.pos.x, y: p.pos.y, z: p.pos.z }); if (this.trail.length > 14) this.trail.shift(); } }
    const room = G.places.in || null; if (room !== (this.room || null)) { this.room = room; this.trail.length = 0; for (const P of this.pals) P.move = true; } for (const P of this.pals) if (P.move && !P.h?.eating) { P.move = false; if (P.st !== 'meet' && !P.seat && !P.cab && P.h) { this.off(P); P.back = .7; P.enter = !room; } }
    const w = Math.ceil(G.wanted), up = w > (this.w || 0), safe = !w && this.w > 0; this.w = w; const gun = p.shootT > 0 && !this.pop; this.pop = p.shootT > 0; for (const P of [...this.pals]) this.palStep(P, dt, w, up, safe, gun); if (this.g) this.gPose(dt);
  }
  palStep(P, dt, w, up, safe, gun) {
    const G = this.G, p = G.player, h = P.h, per = P.f.per; P.t += dt; if (h?.dead) { P.h = null; P.off = true; P.back = 1; return; } if (P.gone && !h?.eating) return this.drop(P); if (G.over) { if (h?.eating) { P.why = 'dead'; return; } if (P.st === 'with') { this.later.push({ t: 4, f: P.f, m: pick(REPLY.hospital) }); this.bye(P, 'dead'); } if (this.pals.includes(P)) this.drop(P); return; } if (G.missions.cur && P.st !== 'leave') { this.bye(P, 'mission'); if (!this.pals.includes(P)) return; }
    if (P.cab) return this.cabStep(P, dt); if (P.seat) this.carStep(P, dt); else if (h && !P.off) { this.check(P); P.hp = h.hp = Math.min(60, h.hp + dt); }
    if (P.st === 'leave') { if (P.off && !P.seat || G.places.in || P.seat && P.t > 9 || !P.seat && !h.down && (P.t > 25 || far(h.pos, p.pos) > 55 || P.t > 2.5 && !h.line && far(h.pos, p.pos) > 8 && G.hidden(h.pos.x, h.pos.z))) this.drop(P); return; }
    if (P.why && !h?.down && !h?.eating) return this.bye(P, P.why); if (P.off) return this.returns(P, dt); if (P.st !== 'with') return this.arrive(P, dt, w); if (h.down) return;
    // ----- hanging out -----
    const out = !P.seat, d = far(h.pos, p.pos), tough = per === 'joker' || per === 'petrolhead'; if (gun && d < 40) { this.mood(P, -6); if (!(P.scare > 0)) { P.guns++; P.scare = 2.2; this.say(P, 'gun', 1); } if (P.guns > (tough ? 3 : 2)) return this.bye(P, 'scared'); }
    P.aimT = (P.aimT || 0) - dt; if (p.aiming && out && d < 12 && P.aimT <= 0) { const f = G.cam.getWorldDirection(this.v), dx = h.pos.x - p.pos.x, dz = h.pos.z - p.pos.z; if ((dx * f.x + dz * f.z) / (d * Math.hypot(f.x, f.z)) > .985) { P.aimT = 8; this.mood(P, -3); this.say(P, 'aim', 1); } }
    if (w) { P.hot = true; this.mood(P, -dt * .35); if (up) this.say(P, 'police', 1); if (w >= (tough ? 4 : 3)) { if (out) return this.bye(P, 'scared'); if (!P.out) { P.out = true; this.say(P, 'letout', 1); } } } else { if (safe && P.hot) { P.hot = false; this.mood(P, 8); this.say(P, 'safe', 1); this.remember(P.f, 'escape'); } P.out = false; }
    if ((P.wt -= dt) <= 0 && P.wish) { P.wt = 1e9; this.speak(P, WISH[P.wish], 1); } if (P.mood < 72) this.mood(P, dt / 14); if (P.mood < 4) return this.bye(P, 'scared'); if (P.t > 720 && !w && !this.g && this.t?.P !== P) return this.bye(P, 'tired');
    if ((P.sc = (P.sc || 0) - dt) <= 0) { P.sc = 1; if (!G.places.in && (!p.car || Math.abs(p.car.speed) < 13)) for (const s of SPOTS) if (!P.seen.has(s.id) && far(s, p.pos) < s.r) { P.seen.add(s.id); this.happen(s.id === 'beach' && PERS[per].likes.includes('swim') ? 'swim' : 'scenic', { w: s.name }, P); if (s.id === 'beach') this.say(P, 'beach', 1); } }
    P.bp = (P.bp || 0) - dt; if (out && d < .55 && p.real > 1 && P.bp <= 0) { P.bp = 12; this.say(P, 'bump'); } if ((P.said -= dt) <= 0 && this.t?.P !== P && !h.line) this.say(P, this.topic(P));
    if (out && h.line && !h.eating && this.g?.P !== P && !(P.scare > 0) && h.v < 2.5) { P.w = (P.w || 0) + dt; h.group.updateMatrixWorld(true); const s = Math.sin(P.w * 3.1) * .22, c = Math.sin(P.w * 2.2 + 1) * .18; P.gw = damp(P.gw || 0, .8, 6, dt); G.life.arm(h, 'R', [-.25, -.8, .35 + s], [.15 + c, .25 + s, .9], P.gw); } else P.gw = 0;
  }
  topic(P) { const G = this.G, p = G.player, r = Math.random(), h = G.sky.hour; if (G.wanted > 0) return 'police'; if (G.addons.cur && G.addons.cur !== this) return 'watch'; if (this.g) return 'bench'; if (G.places.in) return 'room'; if (r < .22 && G.sky.rain > .4) return 'rain'; if (r < .42 && (h > 21 || h < 5)) return 'night'; if (r < .5 && p.pos.z > EDGE + 9) return 'beach'; if (P.seat) return Math.abs(p.car?.speed || 0) > 27 ? 'fast' : 'drive'; return (p.real || 0) > 5 ? 'run' : (p.real || 0) > .6 ? 'walk' : 'idle'; }
  // back from out of sight, once the player is somewhere a person can walk to
  returns(P, dt) {
    const G = this.G, p = G.player, v = p.car, y = p.pos.y; if ((P.back -= dt) > 0) return; P.back = .5; if (P.st === 'meet') { const s = P.at, d = far(s, p.pos); if (P.t > 420) { this.note(P.f, pick(REPLY.late)); return this.drop(P); } if (d < 80 && (d > 40 || G.hidden(s.x, s.z)) || d < 12) this.body(P, s.x, s.y, s.z, Math.random() * 6); return; } if (p.swim || p.down || G.places.busy || v && (Math.abs(v.speed) > 3 || v.spec.boat || v.spec.air)) return;
    const beside = (o, L, yaw) => { for (const [a, b] of L) { const x = o.x + a, z = o.z + b; if (Math.hypot(x - p.pos.x, z - p.pos.z) > .75 && this.clear(x, y, z)) { this.body(P, x, y, z, yaw); return true; } } };
    if (G.places.in) { if (beside(G.places.in.door || p.pos, [[.6, -.2], [-.6, -.2], [.6, -1], [-.6, -1], [0, 0], [1.1, -.6], [-1.1, -.6]], Math.PI) && P.st === 'with') this.say(P, 'room'); return; }
    if (P.enter) { P.enter = false; if (beside(p.pos, [[1.3, .1], [-1.3, .1], [1.3, 1], [-1.3, 1]], p.yaw)) return; } const q = this.hide(P.st === 'with'); if (q) { this.body(P, q.x, q.y, q.z, Math.atan2(p.pos.x - q.x, p.pos.z - q.z)); if (P.st === 'with') this.say(P, 'back'); P.miss = 0; } else if ((P.miss = (P.miss || 0) + 1) > 24 && P.st === 'come') { this.note(P.f, 'I cannot get to you there. Call me from the street!'); this.drop(P); }
  }
  arrive(P, dt, w) { const p = this.G.player, h = P.h, d = far(h.pos, p.pos), sp = p.car ? Math.abs(p.car.speed) : 0; if (h.down) return; if (P.st === 'meet' && d > 110) return this.off(P); if (w >= 3 && d < 40) return this.bye(P, 'scared'); if (d < (p.car ? 6.5 : 3.2) && Math.abs(h.pos.y - p.pos.y) < 3 && !p.down && sp < 3) { if (P.st === 'meet') P.mood += 8; this.begin(P); } else if (P.st === 'come' && (d > 120 || P.t > 80 && d > 30)) { P.t = 0; this.off(P); } }

  // ===== talking =====
  controls() {
    const G = this.G, p = G.player, I = G.I, S = G.shop; if (S.at) { if (S.at.look === 'phone' && I.hit('KeyP')) S.close(); return ''; } if (I.hit('KeyP')) { if (G.missions.cur) G.hud.msg('Finish what you are doing first', 2, 'warn'); else if (!p.down) this.phone(this.ring ? 'call' : 'home'); return ''; }
    if (this.ring && !G.addons.said) return `<k>P</k> Answer ${this.ring.f.name}`; if (p.car || p.down || p.aiming || p.swim || G.wanted > 0 || G.missions.cur || G.missions.hint || G.addons.said || G.places.busy || this.marker(p.pos)) return ''; const h = this.facing(); if (!h) return ''; if (I.hit('KeyE')) { this.greet(h); return ''; }
    const c = G.nearestCar(); return `<k>E</k> ${h.pal ? h.pal.f.name : 'Talk'}` + (c ? ` &nbsp; <k>F</k> ${c.driver === 'npc' ? 'Steal' : 'Drive'} ${c.name}` : '');
  }
  // standing on a marker or by a door: that comes first
  marker(q) { const G = this.G, r = G.places.in; if (r) return far(q, r.door) < 1.2 || far(q, r.use) < 1.6; return G.shop.places.some(s => far(s, q) < 2.5) || G.missions.starts.some(s => far(s, q) < 2.2) || !!G.story.ch && far(G.story.ch.at, q) < 2.4; }
  facing() { const p = this.G.player, fx = Math.sin(p.yaw), fz = Math.cos(p.yaw); let b = null, m = 2.1; for (const h of this.G.people.peds) { const dx = h.pos.x - p.pos.x, dz = h.pos.z - p.pos.z, d = Math.hypot(dx, dz); if (d >= m || d < .1 || (dx * fx + dz * fz) / d < .6 || Math.abs(h.pos.y - p.pos.y) > 1 || h.cop || h.down || h.gone || h.hp <= 0 || h.fear > 0 || h.cross || h.talked || h.eating || ['argue', 'hands'].includes(h.act?.k) || (h.pal ? h.pal.st !== 'with' || h.pal.scare > 0 : !PEDS.includes(h.name))) continue; m = d; b = h; } return b; }
  greet(h) {
    const G = this.G; if (h.pal) return this.hang(h.pal); if (h.act) G.life.stop(h); h.act = { k: 'look', t: 1e9, w: 0 }; h.cross = null; h.per ||= pick(Object.keys(PERS)); const A = PERS[h.per], T = mix(A.turns), t = this.t = { h, act: h.act, per: h.per, name: pick(NAMES[h.name.includes('Female') ? 'f' : 'm'].filter(n => !this.list.some(f => f.name === n))), score: 0, turn: 0, w: 0, text: pick(A.open), qs: [T[0], Math.random() < .5 ? pick(COMMON) : T[1]] };
    const g0 = pick(GREET.filter(g => g[1][h.per] === 2)); t.opts = mix([g0, ...mix(GREET.filter(g => g !== g0)).slice(0, 2)]).map(g => this.opt(g, r => this.turn(r + ' ' + A.intro.replace('{n}', t.name)))); this.menu('Someone new'); G.audio.blip(620); return t;
  }
  menu(name) { this.G.shop.open({ id: 'talk', name, look: 'talk', text: () => this.t?.text || '', rows: () => (this.t?.opts || []).map(o => [o[0], 0, o[1]]) }); this.at = this.G.shop.at; }
  // one answer: adds its score, then goes on with their reply
  opt([label, s, reply], then) { const t = this.t, k = typeof s === 'number' ? s : s[t.per] ?? 1; return [label, () => { t.score += k; t.last = k; this.G.audio.blip([300, 560, 760][k]); then(reply); }, k]; }
  turn(reply) {
    const t = this.t, A = PERS[t.per], q = t.qs[t.turn++]; if (this.at) this.at.name = t.name; if (q) { t.text = reply + '\n' + q[0]; t.opts = mix(q.slice(1)).map(o => this.opt(o, r => this.turn(r))); return; }
    const bye = ['Say goodbye', () => this.shut()], full = this.list.length >= MAX; t.over = true; if (t.score >= 4) { t.text = reply + '\n' + A.yes; t.opts = [[full ? 'Swap numbers (your phone holds six friends)' : 'Swap numbers', full ? undefined : () => this.befriend()], bye]; } else { t.text = reply + '\n' + (t.score > 1 ? 'Well, it was nice to meet you. See you around.' : A.no); t.opts = [bye]; }
  }
  befriend() {
    const t = this.t, G = this.G; if (this.list.length >= MAX || this.list.some(f => f.name === t.name)) return; const f = { name: t.name, look: t.h.name, per: t.per, lvl: 6 + t.score * 2, last: 0, gift: 0, lift: 0, fix: 0, sore: false, mem: [] }; this.list.push(f); G.shop.save(); G.audio.cash(); G.hud.msg(`${f.name} is in your phone now. Press <k>P</k> to call`, 4); t.text = 'There. I am under "do not answer". Only joking.';
    t.opts = [['Want to hang out now?', () => { const h = t.h, P = this.calm && this.add(f, 'with', { h }); if (!P) return this.shut(); this.shut(true); G.life.stop(h); this.adopt(P); this.on(P); this.begin(P); }], ['See you soon', () => this.shut()]]; return f;
  }
  // the talk is over, whatever the reason; the other person goes on with their day
  shut(kept) { const t = this.t, G = this.G; if (!t) return; this.t = null; if (G.shop.at && G.shop.at === this.at) G.shop.close(); this.at = null; if (t.P || kept) return; const h = t.h; h.talked = true; if (h.act === t.act) { G.life.stop(h); if (!h.down && !h.dead && !h.gone) G.life.rejoin(h); } }
  tStep(dt) {
    const G = this.G, t = this.t, h = t.h, p = G.player; t.w += dt; if (G.shop.at !== this.at || p.car || p.down || G.over || G.wanted > 0 || h.down || h.eating || h.dead || h.gone || h.fear > 0 || far(h.pos, p.pos) > 3.8 || !t.P && h.act !== t.act) return this.shut();
    if (!h.line) { h.group.updateMatrixWorld(true); const s = Math.sin(t.w * 2.7) * .18, c = Math.sin(t.w * 1.9 + 1) * .15; G.life.arm(h, 'R', [-.25, -.85, .3 + s], [.12 + c, .15 + s, .9], .75); } if (!(p.real > .5)) { p.want = undefined; p.yaw += angle(p.yaw, Math.atan2(h.pos.x - p.pos.x, h.pos.z - p.pos.z)) * Math.min(1, dt * 6); }
  }

  // ----- what you can do together -----
  hang(P) {
    const G = this.G, f = P.f, act = fn => () => { G.shop.close(); fn(); }; G.shop.open({ id: 'pal', name: f.name, look: 'talk', text: () => `${f.name} ${this.feel(P)}.` + (P.wish && P.wt > 1e8 ? `\n"${WISH[P.wish]}"` : ''), rows: () => {
      if (P.st !== 'with' || P.off || P.h.down || P.h.eating || far(P.h.pos, G.player.pos) > 6) { G.shop.close(); return []; } const out = [], s = this.bench(), v = this.tune(P); if (f.sore) out.push(['Say sorry', 0, act(() => this.sorry(P))]); out.push(['Talk', 0, () => this.chat(P)], ['High five', 0, act(() => this.start('five', P))], ['Dance', 0, act(() => this.start('dance', P))], ['Take a photo together', 0, act(() => this.start('photo', P))], [s ? 'Sit down together' : 'Sit down (no free bench here)', 0, s && act(() => this.start('bench', P, { s }))]);
      if (!G.places.in) out.push(['Where shall we go?', 0, act(() => this.where(P))]); if (v) out.push([`Ask ${f.name} to fix the ${v.name}`, 0, act(() => { f.fix = Date.now(); G.shop.save(); v.health = 100; v.dirt = 0; v.fixed?.(); this.say(P, 'fixed', 1); G.audio.door(); })]); out.push(['Say goodbye', 0, act(() => this.bye(P, 'end'))]); return out; } });
  }
  tune(P) { const f = P.f, G = this.G; if (f.lvl < (f.per === 'petrolhead' ? 40 : 65) || since(f.fix) < 1200) return null; const v = G.nearestCar(7); return v && v.touched && !v.driver && v.health < 92 ? v : null; }
  chat(P) { const t = this.t = { h: P.h, P, per: P.f.per, name: P.f.name, score: 0, w: 0 }, D = P.f.lvl >= 15 ? [...DEEP, ...PERS[P.f.per].turns] : PERS[P.f.per].turns, L = D.filter(q => !(P.asked ||= new Set()).has(q)), q = pick(L.length ? L : D), n = P.n.talk = (P.n.talk || 0) + 1; P.asked.add(q); t.text = q[0]; t.opts = mix(q.slice(1)).map(o => this.opt(o, r => { this.mood(P, [-4, 3, 8][t.last] / (1 + n * .25)); t.text = r; t.opts = [['Keep talking', () => this.chat(P)], ['Let us go', () => this.shut()]]; })); this.menu(P.f.name); }
  where(P) { const M = this.G.missions, p = this.G.player.pos, L = SPOTS.filter(s => !P.seen.has(s.id)), s = [...L.length ? L : SPOTS].sort((a, b) => far(a, p) - far(b, p))[0]; M.way = { x: s.x, z: s.z }; M.gps(); this.speak(P, `How about ${s.name}?`, 1); this.G.hud.msg(`The way to ${s.name} is on your map`, 3); }
  sorry(P, f = P.f) { f.sore = false; if (P) { P.hits = 0; this.mood(P, 12); this.say(P, 'thanks', 1); } else this.note(f, pick(REPLY.sorry)); this.gain(f, 2); }
  // two free places on one bench, or at one table
  bench() { const G = this.G, p = G.player.pos; if (G.places.in || Math.abs(p.y - .15) > .6) return null; let b = null, m = 9; for (const s of G.world.seats) { if (s.by || s.k.gone) continue; const d = far(s, p); if (d < m) { const o = G.world.seats.find(q => q !== s && q.k === s.k && !q.by); if (o) { m = d; b = [s, o]; } } } return b; }

  // ===== gestures, photos and rides: these take over the controls for a moment =====
  start(k, P, o = {}) {
    const G = this.G, p = G.player; if (P && (P.off || P.seat || P.h.down || P.h.eating) || p.car || p.down || this.g) return null; G.addons.take(this); p.aiming = p.crouch = false; const g = this.g = { k, P, t: 0, ...o }; if (!P) return g; const h = P.h; P.scare = 0; g.yaw = Math.atan2(h.pos.x - p.pos.x, h.pos.z - p.pos.z);
    if (k === 'five' || k === 'dance') { const r = k === 'five' ? .92 : 1.75; g.to = { x: p.pos.x + Math.sin(g.yaw) * r, z: p.pos.z + Math.cos(g.yaw) * r }; }
    if (k === 'photo') { const y = g.yaw = G.camYaw + Math.PI, c = Math.cos(y) * .62, s = -Math.sin(y) * .62, m = this.open(p.pos, { x: p.pos.x + c * 1.4, z: p.pos.z + s * 1.4 }, p.pos.y - .7) ? 1 : -1; g.to = { x: p.pos.x + c * m, z: p.pos.z + s * m }; }
    if (k === 'bench') { const [s, o2] = g.s; s.by = p; o2.by = h; g.from = { x: p.pos.x, z: p.pos.z }; } return g;
  }
  modal() { const g = this.g, I = this.G.I; this.G.player.aiming = false; /* combat.controls sets it once more after start() */ if (!g) { this.G.addons.free(this); return ''; } if (g.k !== 'dance' && g.k !== 'bench') return ''; if (g.t > .6 && (I.hit('KeyE') || I.hit('KeyX') || I.hit('KeyG'))) { this.done(); return ''; } return `<k>E</k> ${g.k === 'dance' ? 'Stop dancing' : 'Stand up'}`; }
  cancel() { this.done(); }
  done() {
    const g = this.g, G = this.G, p = G.player, h = g?.P?.h; if (!g) return; this.g = null; G.addons.free(this); p.model.position.y = 0; if (h && !h.down && !h.eating) h.model.position.y = 0;
    if (g.k === 'bench') { const s = g.s[1]; for (const q of g.s) q.by = null; if (h && !h.down && !h.dead && !h.eating && !g.P.off) { h.pos.x = s.x + Math.sin(s.yaw) * .55; h.pos.z = s.z + Math.cos(s.yaw) * .55; } } if (g.k === 'photo') { G.cl = undefined; $('#snap').style.opacity = 0; } if (g.k === 'trip') { G.places.fade.style.opacity = 0; if (!g.went && g.pay) G.pay(g.pay); }
  }
  gStep(P, dt) { const g = this.g, h = P.h; if (g.k === 'bench') { const s = g.s[1]; h.pos.x = s.x; h.pos.z = s.z; h.pos.y = h.floor = .15; h.yaw = s.yaw; h.locomotion(0, dt); return h.place(); } const k = Math.min(1, dt * 7), dx = g.to.x - h.pos.x, dz = g.to.z - h.pos.z; h.pos.x += dx * k; h.pos.z += dz * k; h.locomotion(Math.min(1.6, Math.hypot(dx, dz) * 7), dt); h.yaw += angle(h.yaw, g.k === 'photo' ? g.yaw : g.yaw + Math.PI) * Math.min(1, dt * 9); h.place(); }
  // put a hand on a point: shoulder and elbow worked out from the lengths of the arm
  reach(h, S, T, w = 1) { const A = S + 'UpperArm', B = S + 'Forearm', C = S + 'Hand', at = n => h.bone(n).getWorldPosition(new V3()), a = at(A), b = at(B), L = a.distanceTo(b), M = b.distanceTo(at(C)), d = T.clone().sub(a), D = clamp(d.length(), .12, L + M - .005); d.normalize(); const co = clamp((L * L + D * D - M * M) / (2 * L * D), -1, 1), pole = UP.clone().negate().addScaledVector(d, d.y).normalize(); h.point(A, B, d.clone().multiplyScalar(co).addScaledVector(pole, Math.sqrt(1 - co * co)), w); h.point(B, C, a.addScaledVector(d, D).sub(at(B)), w); }
  gPose(dt) {
    const g = this.g, G = this.G, p = G.player, P = g.P, h = P?.h, L = G.life, t = g.t += dt; if (g.k === 'trip') return this.trip(g); if (p.car || !h || h.dead || h.eating || P.off || h.down || P.st !== 'with') return this.done(); const Y = (x, y, z, q) => new V3(x, y, z).applyQuaternion(q);
    if (g.k !== 'bench') { p.want = undefined; p.yaw += angle(p.yaw, g.yaw) * Math.min(1, dt * 10); p.place(); p.group.updateMatrixWorld(true); h.group.updateMatrixWorld(true); }
    if (g.k === 'five') {
      const up = clamp((t - .35) / .4, 0, 1) * clamp((1.55 - t) / .35, 0, 1), s = up * up * (3 - 2 * up), c = Math.sin(clamp((t - .75) / .2, 0, 1) * Math.PI / 2), m = new V3((p.pos.x + h.pos.x) / 2, p.pos.y + 1.52 + .12 * s, (p.pos.z + h.pos.z) / 2); if (up > 0) for (const q of [p, h]) this.reach(q, 'R', m.clone().add(Y(-.12, .1, -.3, q.group.quaternion).multiplyScalar(1 - c)).add(Y(0, 0, -.07, q.group.quaternion)), s);
      if (t > .93 && !g.hit) { g.hit = true; G.audio.noise(.09, 1900, 'bandpass', .6); G.audio.noise(.05, 4200, 'highpass', .3); this.happen('five', {}, P); } if (t > 1.6) this.done(); }
    else if (g.k === 'dance') {
      const b = t * 2.05 * Math.PI, n = Math.floor(t * 2.05), e = Math.min(1, t * 2); if (!g.said && t > 1) { g.said = true; this.happen('dance', {}, P); } if (n !== g.beat) { g.beat = n; const f = [220, 262, 330, 294][n % 4]; G.audio.tone(130, 45, .16, 'sine', .4); if (n % 2) G.audio.noise(.08, 1800, 'bandpass', .22); G.audio.tone(f, f, .22, 'triangle', .1); }
      for (const [q, o, st] of [[p, 0, 1], [h, Math.PI, { joker: 2, athlete: 1, petrolhead: 1 }[P.f.per] || 0]]) { const s = Math.sin(b + o), c = Math.cos(b / 2 + o), dip = (.5 - .5 * Math.cos(b * 2)) * .055 * e, Q = q.group.quaternion; q.group.position.x += Math.cos(q.yaw) * s * .05 * e; q.group.position.z -= Math.sin(q.yaw) * s * .05 * e; q.group.rotation.y = q.yaw + s * .28 * e; q.model.position.y = -dip; q.group.updateMatrixWorld(true);
        for (const [S, x, i] of [['L', 1, 0], ['R', -1, Math.PI]]) { const k = Math.sin(b + o + i), bend = .32 + dip * 3; q.point(S + 'Thigh', S + 'Calf', Y(x * .16 + s * .06, -1, bend * .55 + k * .1, Q), e); q.point(S + 'Calf', S + 'Foot', Y(x * .02, -1, -bend * .5, Q), e); if (st === 0) L.arm(q, S, [x * .55, -.6 + k * .2, .5], [-x * .25 + c * .3, .55 + k * .35, .7], e); else if (st === 1) L.arm(q, S, [x * .7, -.15 + k * .3, .45], [x * .1, 1, .25 + k * .2], e); else L.arm(q, S, [x * .85, .1 + k * .45, .2], [x * .5, k > 0 ? .8 : -.7, .4], e); } } if (t > 14 || G.wanted > 0) this.done(); }
    else if (g.k === 'photo') {
      const k = clamp((t - .5) / .4, 0, 1), c = Math.cos(g.yaw), n = Math.sin(g.yaw), side = Math.sign((h.pos.x - p.pos.x) * c - (h.pos.z - p.pos.z) * n) || 1, E = $('#snap'); // each waves with the arm on the outside
      if (k) for (const [q, s] of [[p, -side], [h, side]]) L.arm(q, s > 0 ? 'L' : 'R', [s * .75, -.3, .35], [s * .1 + Math.sin(t * 6) * .12 * (q === h), 1, .3], k); if (t > 2 && !g.hit) { g.hit = true; E.style.transition = 'none'; E.style.opacity = .9; G.audio.noise(.05, 3800, 'highpass', .5); G.audio.noise(.06, 1500, 'bandpass', .4); this.happen('photo', { w: SPOTS.find(q => far(q, p.pos) < q.r + 6)?.name || (p.pos.z > EDGE ? 'the coast' : 'the side of the road') }, P); } else if (t > 2.05) { E.style.transition = 'opacity .6s'; E.style.opacity = 0; } if (t > 3.6) this.done(); }
    else {
      const e = Math.min(1, t / .45); g.s.forEach((s, i) => { const q = i ? h : p, n = i ? 'dh' : 'dp'; if (!i) { q.want = undefined; q.pos.set(g.from.x + (s.x - g.from.x) * e, .15, g.from.z + (s.z - g.from.z) * e); q.yaw = s.yaw; q.place(); if (e < 1) return; } q.model.position.y = 0; q.sit(); q.group.updateMatrixWorld(true); g[n] ??= .71 - q.bone('Pelvis').getWorldPosition(this.v).y; q.model.position.y = g[n]; q.group.updateMatrixWorld(true); const a = i && h.line ? .5 + Math.sin(t * 3) * .2 : 0; L.arm(q, 'R', [-.2, -.85, .42], [.1, -.22 + a, .95]); L.arm(q, 'L', [.2, -.85, .42], [-.1, -.22, .95]); });
      if (!g.said && t > 1) { g.said = true; this.happen('bench', {}, P); } if (t < 40) this.mood(P, dt * .35); if (g.s.some(s => s.k.gone) || G.wanted > 0) this.done(); }
  }
  // the photo is taken from in front of you both
  shot(cam) { const g = this.g; if (!g || g.k !== 'photo' || g.t < .35) return false; const p = this.G.player.pos, h = g.P.h.pos, x = (p.x + h.x) / 2, z = (p.z + h.z) / 2, c = Math.cos(g.yaw), s = Math.sin(g.yaw); cam.position.set(x + s * 2.5 + c * .25, p.y + 1.5, z + c * 2.5 - s * .25); cam.lookAt(x, p.y + 1.28, z); cam.fov = 44; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); return true; }

  // ===== rides =====
  fare(w) { return Math.round((15 + far(w, this.G.player.pos) * .06) / 5) * 5; }
  // where a taxi would let you out for the current waypoint; worked out once per waypoint
  get stop() { const w = this.G.missions.way; if (this.dw !== w) { this.dw = w; this.dq = w && this.kerb(w.x, w.z); } return this.dq; }
  // why a ride cannot be ordered, or ''
  noRide() { const G = this.G, p = G.player, w = G.missions.way; return !this.calm ? 'not now' : p.car ? 'leave your car first' : p.swim ? 'get out of the water first' : G.places.in || G.places.busy ? 'go outside first' : !w ? 'set a waypoint on the map first' : !this.stop ? 'no road there' : far(w, p.pos) < 40 ? 'you are nearly there' : ''; }
  go(pay, by) { const G = this.G, to = this.stop, way = G.missions.way; G.shop.close(); const g = to && this.start('trip', null, { pay, by, to, way }); if (!g) { if (pay) G.pay(pay); return null; } G.places.fade.style.opacity = 1; G.audio.door(); return g; }
  trip(g) {
    const G = this.G, p = G.player, q = g.to; if (!g.went && g.t > .45) { g.went = true; this.trail.length = 0; p.teleport(q.x, q.y + .05, q.z, Math.atan2(g.way.x - q.x, g.way.z - q.z)); p.cur = p.prev = null; p.mv.set(0, 0, 0); p.want = undefined; G.camYaw = p.yaw; G.camPitch = .12; G.cl = undefined; G.focus.copy(p.pos); if (G.missions.way === g.way) G.missions.way = null; G.missions.gps(); for (const P of this.pals) if (P.st === 'with' && !P.h?.eating) { this.off(P); P.enter = true; P.back = .1; } }
    if (g.t > 1) G.places.fade.style.opacity = 0; if (g.t > 1.25) { G.audio.door(); this.done(); G.hud.msg(g.by ? `${g.by.name} dropped you off` : 'You have arrived', 2.5); }
  }
  // the closest free kerbside space, out of sight if there is one
  space_() { const G = this.G, p = G.player.pos, i0 = Math.floor((p.x + HALF) / BP), j0 = Math.floor((p.z + HALF) / BP), h = BLOCK / 2 + 1.15; let b = null; for (let i = Math.max(0, i0 - 1); i <= Math.min(N - 1, i0 + 1); i++) for (let j = Math.max(0, j0 - 1); j <= Math.min(N - 1, j0 + 1); j++) for (let s = 0; s < 4; s++) for (let u = -27; u <= 27; u += 9) { const [nx, nz] = [[0, 1], [1, 0], [0, -1], [-1, 0]][s], x = blockPos(i) + nx * h + nz * u, z = blockPos(j) + nz * h - nx * u, d = Math.hypot(x - p.x, z - p.z); if (d < 4 || d > 90 || G.traffic.list.some(v => Math.hypot(v.pos.x - x, v.pos.z - z) < 6)) continue; const k = d + (G.hidden(x, z) ? 0 : 25); if (!b || k < b.k) b = { x, z, yaw: Math.atan2(nx, nz) + Math.PI / 2, k }; } return b; }
  valet(c) { const G = this.G, q = this.space_(); if (!q) { G.pay(50); return G.hud.msg('There is no free space near you', 2.5, 'warn'); } G.shop.fetch(c, { id: 'kerb', x: q.x, z: q.z - 3.4, yaw: q.yaw }); G.missions.way ||= { x: q.x, z: q.z }; G.hud.msg('Your car is at the kerb. It is marked on your map', 3.5, 'car'); }

  // ===== phone =====
  phone(pg) { this.pg = pg; this.f = pg === 'call' ? this.ring.f : null; this.G.shop.open({ id: 'phone', name: 'Phone', look: 'phone', text: () => this.ptext(), rows: () => this.prows() }); this.G.audio.blip(880); }
  ago(f) { const d = Math.floor((Date.now() - f.last) / 864e5); return !f.last ? 'You have not been out yet.' : d < 1 ? 'You were out together today.' : d === 1 ? 'You were out together yesterday.' : `You were last out ${d} days ago.`; }
  ptext() {
    const f = this.f, g = this.pg; if (g === 'friend' && f) return `${PERS[f.per].name}. ${rank(f.lvl)}, ${f.lvl} of 100.\n${f.sore ? 'Still upset with you.' : this.ago(f)}\nLikes ${PERS[f.per].good}.` + f.mem.slice(0, 2).map(m => '\n' + MEMORY[m.k](m.n, m.w) + '.').join(''); if (g === 'remove' && f) return `Remove ${f.name}? You will lose their number for good.`; if (g === 'call') return this.ring ? `"${this.ring.text}"` : '';
    if ((g === 'friends' || g === 'hang') && !this.list.length) return 'Nobody here yet. Walk up to people in the street and talk to them.'; if (g === 'msgs') return this.msgs.length ? this.msgs.map(m => `${m.name}, ${m.at}\n${m.text}`).join('\n\n') : 'No messages.'; if (g === 'cars' && !this.G.shop.d.cars.length) return 'You have no saved cars. Keep one at the safehouse first.'; return '';
  }
  prows() {
    const G = this.G, L = this.list, to = (pg, f) => () => { this.pg = pg; if (f) this.f = f; G.audio.blip(700); }, back = pg => ['Back', 0, to(pg)], state = f => ({ with: ' (with you)', meet: ' (waiting)', come: ' (on the way)' }[this.pal(f)?.st] || ''); if (this.f && !L.includes(this.f)) { this.f = null; this.pg = 'home'; }
    const f = this.f, g = this.pg; G.shop.at.name = { friends: 'Friends', hang: 'Hang out', msgs: 'Messages', skills: 'Skills', serv: 'Services', cars: 'Bring my car' }[g] || (g !== 'home' && f?.name) || 'Phone';
    const come = f => { const P = this.pal(f); return [P?.st === 'with' ? `Say goodbye to ${f.name}` : P ? `Tell ${f.name} not to come` : `Call ${f.name}`, 0, () => { G.shop.close(); P ? this.bye(P, 'end') : this.invite(f); }]; };
    if (g === 'friends') return [...L.map(f => [f.name + state(f), 0, to('friend', f)]), back('home')]; if (g === 'hang') return [...L.map(come), back('home')];
    if (g === 'friend') { const P = this.pal(f), why = this.noRide() || (since(f.lift) < 300 ? 'busy, try later' : f.sore ? 'upset with you' : ''), out = f.sore ? [['Say sorry', 0, () => this.sorry(P?.st === 'with' && !P.off ? P : null, f)]] : []; out.push(come(f), [f.lvl < 25 ? 'Ask for a lift (friendship 25)' : why ? `Ask for a lift (${why})` : 'Ask for a lift to your waypoint', 0, f.lvl >= 25 && !why && (() => { if (this.go(0, f)) { f.lift = Date.now(); G.shop.save(); } })], ['Send a message', 0, () => { this.pg = 'msgs'; this.note(f, pick(Math.random() < .5 ? REPLY.hey : [...TEXTS.any, ...TEXTS[f.per]])); }], ['Remove friend', 0, to('remove')], back('friends')); return out; }
    if (g === 'remove') return [['Yes, remove', 0, () => { const P = this.pals.find(q => q.f === f); if (P) this.drop(P); L.splice(L.indexOf(f), 1); G.shop.save(); if (this.ring?.f === f) this.ring = null; this.f = null; this.pg = 'friends'; G.hud.msg(`${f.name} is no longer in your phone`, 2.5); }], ['No, keep', 0, to('friend')]];
    if (g === 'call' && this.ring) { const r = this.ring; return [[r.spot ? 'I will meet you there' : 'Yes, come over', 0, () => { this.ring = null; G.shop.close(); this.cool[r.f.name] = 0; r.spot ? this.meet(r.f, r.spot) : this.invite(r.f); }], ['Maybe another time', 0, () => { this.ring = null; G.shop.close(); }]]; }
    if (g === 'msgs') return [back('home')]; if (g === 'skills') { let r = []; try { r = (G.skills?.rows?.(G.shop) || []).filter(Array.isArray).slice(0, 8); } catch (e) { console.warn(e); } return [...r, back('home')]; } const v = G.player.car;
    if (g === 'serv') { const why = this.noRide(), pay = why ? 0 : this.fare(G.missions.way), cost = v ? Math.ceil(90 + (100 - v.health) * 9) : 0; return [[why ? `Taxi (${why})` : 'Taxi to your waypoint', pay, !why && (() => this.go(pay))], [v ? 'Bring my car (leave this one first)' : 'Bring my car', 0, !v && this.calm && !G.places.in && to('cars')], [!v ? 'Mechanic (sit in the car first)' : v.health > 98 ? 'Mechanic (not needed)' : `Mechanic for the ${v.name}`, v && v.health <= 98 ? cost : 0, v && v.health > 0 && v.health <= 98 && Math.abs(v.speed) < 2 && this.calm && (() => { v.health = 100; v.dirt = 0; v.fixed?.(); G.audio.door(); G.hud.msg('Fixed in record time', 2.5, 'car'); })], back('home')]; }
    if (g === 'cars') return [...G.shop.d.cars.slice(0, 8).map(c => [SPECS[c.type].name, 50, !v && this.calm && (() => this.valet(c))]), back('serv')];
    return [[`Friends (${L.length} of ${MAX})`, 0, to('friends')], ['Hang out', 0, L.length > 0 && to('hang')], [`Messages${this.new ? ` (${this.new} new)` : ''}`, 0, () => { this.pg = 'msgs'; this.new = 0; }], ...G.skills?.rows ? [['Skills', 0, to('skills')]] : [], ['Services', 0, to('serv')]];
  }
  // a message from a friend: kept in the phone and shown for a moment
  note(f, text) { this.msgs.unshift({ name: f.name, text, at: $('#clock').textContent }); this.msgs.length = Math.min(this.msgs.length, 4); if (this.G.shop.at?.look !== 'phone' || this.pg !== 'msgs') { this.new = Math.min(9, this.new + 1); this.G.hud.msg(`${f.name}: ${text}`, 4.5); } this.G.audio.blip(990); }
  contact() { const p = this.G.player.pos, L = this.list.filter(f => !f.sore && (this.cool[f.name] || 0) <= this.T), f = pick(L), r = Math.random(), S = r < .72 ? [] : SPOTS.filter(s => far(s, p) > 60 && far(s, p) < 520); this.next = 280 + Math.random() * 300; if (!f) return; if (r < .45) return this.note(f, pick([...TEXTS.any, ...TEXTS[f.per], ...TEXTS[f.per]])); this.call(f, pick(S)); }
  call(f, spot) { return this.ring = { f, spot, t: 10, b: 0, text: spot ? pick(MEET).replace('{p}', spot.name) : pick(INVITE) }; }
  ringStep(dt) { const r = this.ring, G = this.G, open = G.shop.at?.look === 'phone' && this.pg === 'call'; if (!this.calm || G.addons.cur || !this.list.includes(r.f)) { this.ring = null; if (open) G.shop.close(); return; } if (open) { r.seen = true; return; } if (r.seen) { this.ring = null; return; } r.t -= dt; if ((r.b -= dt) <= 0) { r.b = 1.5; const A = G.audio; if (A.on) [0, .12, .24, .36].forEach((o, i) => { const f = i % 2 ? 1320 : 1050; A.tone(f, f, .1, 'sine', .1, A.c.currentTime + o); }); G.hud.msg(`${r.f.name} is calling`, 1.6); } if (r.t <= 0) { this.ring = null; this.note(r.f, pick(REPLY.missed)); } }
  meet(f, s) { const at = this.kerb(s.x, s.z, 24); if (!at) return this.invite(f); const P = this.add(f, 'meet', { at }), M = this.G.missions; if (!P) return null; M.way = { x: at.x, z: at.z }; M.gps(); this.G.hud.msg(`${f.name} is waiting at ${s.name}`, 3); return P; }
  // you hold the phone while it is open, unless your hands are busy
  look(dt) { const G = this.G, p = G.player, on = G.shop.at?.look === 'phone'; if (on) { const e = $('#shop'), c = $('#clock').textContent; if (e.dataset.clock !== c) e.dataset.clock = c; } this.up = damp(this.up || 0, on && !p.car && !p.down && !p.swim && !p.aiming && (p.real || 0) < 4 ? 1 : 0, 9, dt); if (this.up > .05 && !p.car && !p.down) { p.group.updateMatrixWorld(true); G.life.arm(p, 'R', [-.24, -.78, .5], [.36, .42, .85], this.up); G.life.hold(p, this.up > .5); if (this.up > .5) { const q = p.phone.position; q.x += .05; q.y += .02; q.z += .05; } } else if (p.phone?.visible) G.life.hold(p, false); }

  // ===== what other files ask =====
  stats(s) { if (this.pals.some(P => P.st === 'with' && !P.off && P.f.lvl >= 80)) s.hp += 15; }
  // a good friend beside you gets you ten percent off in every shop
  deal(rows) { const G = this.G; if (!this.with.length || !G.shop.at || G.shop.at.look) return rows; const P = this.pals.find(P => P.st === 'with' && !P.off && P.f.lvl >= 50); if (!P) return rows; if (!P.dl && rows.some(r => r[1] > 0)) { P.dl = true; this.say(P, 'deal', 1); } return rows.map(r => r[1] > 0 ? [r[0], Math.ceil(r[1] * .9), r[2]] : r); }
  blips() { const out = []; for (const P of this.pals) { if (P.st === 'leave' || P.seat) continue; const q = P.st === 'meet' ? P.at : P.cab ? P.cab.pos : P.off ? null : P.h.pos; if (q) out.push({ x: q.x, z: q.z, c: '#7ee08a' }); } return out; }
}
