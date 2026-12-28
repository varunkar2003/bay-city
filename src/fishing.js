// Fishing from the end of the pier and from a boat that is standing still in open water.
import * as THREE from 'three'; import { PIER, SEA, terrainH } from './layout.js';
import { pressed, held, meter, popup, part, kit, rod as tube, num, own, clamp, money, near } from './minigame.js';
const V3 = THREE.Vector3, damp = THREE.MathUtils.damp, R = Math.random, TAU = Math.PI * 2;
// kg: smallest and biggest; w: how common; rare: how much good conditions help; pull: how hard it fights; h: body height for its length
export const FISH = [
  { id: 'sardine', name: 'Sardine', kg: [.1, .4], w: 30, rare: 0, pull: .10, pay: [8, 20], c: [0x4d6d84, 0xd7dde0], h: .20 },
  { id: 'mackerel', name: 'Mackerel', kg: [.4, 1.6], w: 24, rare: 0, pull: .22, pay: [14, 14], c: [0x1f5a63, 0xdfe5e2], h: .22 },
  { id: 'bass', name: 'Sea Bass', kg: [1, 6], w: 18, rare: .5, pull: .38, pay: [20, 12], c: [0x4c5347, 0xc9c8b6], h: .29 },
  { id: 'snapper', name: 'Red Snapper', kg: [1.5, 9], w: 12, rare: .7, pull: .48, pay: [25, 14], c: [0xb5342c, 0xe9b6a4], h: .38 },
  { id: 'barracuda', name: 'Barracuda', kg: [4, 20], w: 7, rare: 1, pull: .62, pay: [40, 9], c: [0x596a72, 0xd3dadb], h: .15 },
  { id: 'tuna', name: 'Yellowfin Tuna', kg: [15, 90], w: 3.4, rare: 1.3, pull: .78, pay: [100, 6], c: [0x14264a, 0xcfd3d2], fin: 0xd9b21c, h: .29 },
  { id: 'legend', name: 'Old Silver', kg: [110, 190], w: .5, rare: 1.3, pull: 1, pay: [2500, 6], c: [0x8f9ba3, 0xf4f6f5], fin: 0x5d6970, h: .30, legend: 1 }];
export const worth = (f, kg) => Math.round(f.pay[0] + kg * f.pay[1]), length = kg => Math.cbrt(kg / 11), SPOTS = [[1, 474], [-1, 470], [1, 466]].map(([s, z]) => ({ x: PIER.x + s * 1.75, z, yaw: s * Math.PI / 2 })), COOLER = 8;
const show = kg => kg < 10 ? kg.toFixed(1) : Math.round(kg);
// dawn, dusk, rain and deep water bring in the bigger ones
export const luck = (hour, rain, boat, far) => (hour > 4.8 && hour < 8 || hour > 17.5 && hour < 20.8 ? 1.8 : 1) * (1 + .6 * rain) * (boat ? 1.5 : 1) * (.85 + .3 * far);
export function pick(k, r = R()) { const w = FISH.map(f => f.w * k ** f.rare); let t = r * w.reduce((a, b) => a + b, 0); for (let i = 0; i < w.length; i++) if ((t -= w[i]) <= 0) return FISH[i]; return FISH[0]; }

// one metre long, nose towards +z
function fishMesh(f) {
  const g = new THREE.SphereGeometry(.5, 20, 14), p = g.attributes.position, H = f.h, back = new THREE.Color(f.c[0]), belly = new THREE.Color(f.c[1]), c = new THREE.Color(), fin = f.fin ?? f.c[0];
  for (let i = 0; i < p.count; i++) { const z = p.getZ(i), k = z < 0 ? 1 - .82 * (-z * 2) ** 1.7 : 1 - .25 * (z * 2) ** 3; p.setXYZ(i, p.getX(i) * H * .52 * k, p.getY(i) * H * k, z * .86 + .06); } g.computeVertexNormals(); const body = part(g, 0xffffff), q = body.attributes.position, a = body.attributes.color; for (let i = 0; i < q.count; i++) { c.copy(belly).lerp(back, clamp(q.getY(i) / H * 5 + .5, 0, 1)); c.toArray(a.array, i * 3); }
  const flat = (pts, x = 0, r) => { const s = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y))); return part(new THREE.ShapeGeometry(s).rotateY(-Math.PI / 2), fin, x, 0, 0, r); }, e = r => part(new THREE.SphereGeometry(.018, 8, 6), 0x0a0b0c, r * H * .20, H * .10, .37);
  const m = kit([body, flat([[-.34, 0], [-.52, H * .85], [-.44, 0], [-.52, -H * .85]]), flat([[.10, H * .42], [-.06, H * .82], [-.16, H * .36]]), flat([[-.10, -H * .3], [-.2, -H * .66], [-.24, -H * .22]]), flat([[.14, -.01], [-.05, -H * .42], [.04, -.02]], H * .23, [0, 0, .5]), flat([[.14, -.01], [-.05, -H * .42], [.04, -.02]], -H * .23, [0, 0, -.5]), e(1), e(-1)]); m.material = m.material.clone(); m.material.roughness = .32; m.material.metalness = .35; return m;
}

export class Fishing {
  static id = 'fishing';
  static clean(v) { const best = {}, b = own(v, 'best'), c = own(v, 'cooler'); for (const f of FISH) { const q = own(b, f.id), kg = num(own(q, 'kg'), 0, f.kg[1]); if (kg >= f.kg[0]) best[f.id] = { kg, n: Math.floor(num(own(q, 'n'), 1, 1e6, 1)) }; } const cooler = []; if (Array.isArray(c)) for (const q of c) { const f = FISH.find(f => f.id === own(q, 'f')); if (f && cooler.length < COOLER) cooler.push({ f: f.id, kg: num(own(q, 'kg'), ...f.kg, f.kg[0]) }); } return { best, cooler }; }
  freeze = true;
  constructor(G) { this.G = G; this.s = null; this._p = new V3(); this._l = new V3(); this.marks = SPOTS.map(q => { const m = G.missions.mk('#6ec6ff'); m.position.set(q.x, .75, q.z); m.scale.set(.6, 1, .6); return m; }); }
  get d() { return this.G.shop.d.fishing; }
  get list() { return FISH; }
  top() { let b = null; for (const f of FISH) { const q = this.d.best[f.id]; if (q && (!b || q.kg > b.kg)) b = { f, kg: q.kg }; } return b ? `${b.f.name}, ${show(b.kg)} kg` : ''; }
  blips() { return [{ x: PIER.x, z: 470, c: '#6ec6ff', sq: 1 }]; }

  controls() {
    const G = this.G, p = G.player, v = p.car; if (G.missions.cur || G.shop.at || p.down || p.swim || G.places.in) return '';
    if (v) { if (!v.spec.boat || Math.abs(v.speed) > 1.5 || v.health <= 0 || terrainH(v.pos.x, v.pos.z) > SEA - 2.2 || near(v.pos, { x: PIER.x, z: PIER.z1 + 11 }, 24)) return ''; if (G.wanted > 0) return ''; if (G.I.hit('KeyE')) { this.start(null); return ''; } return '<k>E</k> Fish here'; }
    if (p.pos.z < 440 || !near(p.pos, { x: PIER.x, z: 470 }, 14)) return ''; const q = SPOTS.find(q => near(p.pos, q, 1.5)); if (!q) return ''; if (G.wanted > 0) return 'Lose the police first'; if (G.I.hit('KeyE')) { this.start(q); return ''; } if (G.I.hit('KeyG')) { this.book(); return ''; } return '<k>E</k> Fish &nbsp; <k>G</k> Logbook';
  }
  book() {
    const G = this.G, d = this.d; G.shop.open({ id: 'logbook', name: 'Fishing logbook', rows: () => { const C = d.cooler, sum = C.reduce((a, q) => a + worth(FISH.find(f => f.id === q.f), q.kg), 0); return [[C.length ? `Sell the ${C.length} fish in your cooler` : 'Your cooler is empty', -sum, C.length > 0 && (() => { d.cooler = []; G.shop.save(); G.pay(sum); G.audio.cash(); })], ['Grill the smallest one (heals you)', 0, C.length > 0 && G.player.hp < G.stats.hp && (() => { C.sort((a, b) => a.kg - b.kg).shift(); G.player.hp = Math.min(G.stats.hp, G.player.hp + 50); G.shop.save(); })], ...FISH.map(f => { const q = d.best[f.id]; return [q ? `${f.name}: ${show(q.kg)} kg best, ${q.n} caught` : f.legend ? '??? (they say it bites in the rain)' : `${f.name}: not caught yet`, 0, null]; })]; } });
  }

  // ----- one session -----
  start(q) {
    const G = this.G, p = G.player, v = p.car; G.addons.take(this); p.aiming = false; p.crouch = false; const boat = q ? null : v; if (q) { p.teleport(q.x, .26, q.z, q.yaw); p.cur = p.prev = null; p.mv.set(0, 0, 0); }
    // from a boat, face away from its side
    const yaw = q ? q.yaw : Math.atan2(v.fwd.x, v.fwd.z) - Math.PI / 2; this.s = { k: 'ready', t: 0, boat, yaw, yaw0: yaw, bend: 0, lift: .5, tip: new V3(), hand: new V3(), fl: new V3(), pw: 0, T: 0, mates: [] }; p.want = undefined; G.camYaw = yaw + .45; G.camPitch = .2; G.free = 9;
    this.build(); this.s.box = q && this.cooler(q); const w = G.friends?.with; if (w?.length) for (const h of w.slice(0, 2)) this.s.mates.push({ h, rod: this.rodMesh(), t: 4 + R() * 6 });
    G.hud.msg('Hold <k>E</k>, then let go to cast', 4);
  }
  rodMesh() { const g = new THREE.CylinderGeometry(.004, .013, 2.2, 7, 12).translate(0, 1.1, 0).rotateX(Math.PI / 2), m = kit([part(g, 0x1b2a33), tube(.019, .019, .42, 0xa9865c, 0, 0, -.02, [Math.PI / 2, 0, 0], 9), tube(.042, .042, .05, 0x2a2d30, 0, -.07, .14, [0, 0, Math.PI / 2], 14), tube(.008, .008, .09, 0xc9ccd0, .05, -.07, .14, [0, 0, Math.PI / 2], 6)], this.G.scene); m.base = m.geometry.attributes.position.array.slice(); m.castShadow = true; m.frustumCulled = false; return m; }
  build() {
    const G = this.G; this.rod = this.rodMesh(); this.float = kit([part(new THREE.SphereGeometry(.07, 12, 8, 0, TAU, 0, Math.PI / 2), 0xd22a1e), part(new THREE.SphereGeometry(.07, 12, 8, 0, TAU, Math.PI / 2, Math.PI / 2), 0xf2f0ea), tube(.007, .007, .16, 0xf2f0ea, 0, .1, 0, null, 6)], G.scene); this.float.visible = false;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(20 * 3), 3)); this.line = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xe8eef2, transparent: true, opacity: .75 })); this.line.frustumCulled = false; G.scene.add(this.line);
  }
  cooler(q) { const a = q.yaw + Math.PI / 2; return kit([part(new THREE.BoxGeometry(.48, .25, .3), 0x2b6fa8, 0, .125, 0), part(new THREE.BoxGeometry(.5, .06, .32), 0xeeeeea, 0, .28, 0), part(new THREE.BoxGeometry(.2, .03, .05), 0x2a2d30, 0, .32, 0)], this.G.scene, q.x + Math.sin(a) * .8, .25, q.z + Math.cos(a) * .8); }
  drop(o) { if (!o) return; o.removeFromParent(); o.geometry.dispose(); if (o === this.fish || o === this.line) o.material.dispose(); }
  stop() { this.G.addons.free(this); this.cancel(); }
  cancel() { const s = this.s, G = this.G; if (!s) return; this.s = null; for (const o of [this.rod, this.float, this.line, this.fish, s.box, ...s.mates.map(m => m.rod)]) this.drop(o); this.rod = this.float = this.line = this.fish = null; meter(null); G.hud.obj(''); if (s.boat && G.player.car === s.boat) G.player.group.rotation.set(0, 0, 0); G.free = 0; }
  // where the line meets the water
  aim(pw) { const s = this.s, p = this.G.player.pos, L = 6 + 27 * pw; return [p.x + Math.sin(s.yaw) * L, p.z + Math.cos(s.yaw) * L]; }
  go(k, t = 0) { this.s.k = k; this.s.t = t; if (k !== 'reel' && k !== 'power') meter(null); }

  modal(dt) {
    const G = this.G, s = this.s, I = G.I, p = G.player; if (!s) { G.addons.free(this); return ''; } if (I.hit('KeyX') || s.boat && (p.car !== s.boat || s.boat.health <= 0) || !s.boat && p.car) { this.stop(); return ''; } if (s.boat) Object.assign(s.boat.ctl, { t: 0, s: 0, h: true });
    s.t += dt; const hit = pressed(G), on = held(G), X = ' &nbsp; <k>X</k> Stop', turn = (I.k('KeyA') ? 1 : 0) - (I.k('KeyD') ? 1 : 0); if ((s.k === 'ready' || s.k === 'power') && turn) s.yaw = clamp(s.yaw + turn * dt * .9, s.yaw0 - .8, s.yaw0 + .8); if (!s.boat) p.yaw = s.yaw;
    if (s.k === 'ready') { if (!on) s.free = true; if (on && s.free && s.t > .25) { this.go('power'); s.free = false; } return 'Hold <k>E</k> to cast' + X; }
    if (s.k === 'power') { s.pw = .5 - .5 * Math.cos(s.t * 2.6); meter(s.pw, .75, 1); if (!on) { const [x, z] = this.aim(s.pw); if (terrainH(x, z) > SEA - .4) { G.hud.msg('Aim at the water', 1.5, 'warn'); this.go('ready'); return ''; } s.to = new V3(x, SEA, z); s.from = this.tipPos(new V3()); s.L = s.far = Math.hypot(x - p.pos.x, z - p.pos.z); this.go('fly'); this.float.visible = true; G.audio.noise(.35, 2400, 'bandpass', .12); } return 'Let go to cast' + X; }
    if (s.k === 'fly') { const k = Math.min(1, s.t / (.5 + s.far * .03)); s.fl.lerpVectors(s.from, s.to, k); s.fl.y += Math.sin(k * Math.PI) * (1.5 + s.far * .12); if (k === 1) { this.wait(); this.ring(8); G.audio.noise(.2, 900, 'lowpass', .2); } return X; }
    if (s.k === 'wait') {
      s.fl.set(s.to.x, this.wave(s.to) , s.to.z); for (const n of s.nib) if (s.t > n && s.t < n + .3) { s.fl.y -= .05; if (!s.nibbled) { s.nibbled = true; this.ring(2); } } if (hit) { G.hud.msg('Too early', 1.4, 'warn'); this.go('ready'); this.float.visible = false; s.free = false; return ''; } if (s.t > s.bite) { this.go('bite'); popup('A bite!', '', .9); this.ring(7); G.audio.blip(980); G.audio.noise(.25, 700, 'lowpass', .3); } return 'Wait for the float to dip' + X; }
    if (s.k === 'bite') { const f = s.fish, w = 1 - f.pull * .3; s.fl.set(s.to.x, this.wave(s.to) - .24 - .05 * Math.sin(s.t * 26), s.to.z); s.bend = damp(s.bend, .5, 20, dt); if (hit) { s.T = .42; s.slack = 0; s.L0 = s.L; this.go('reel'); G.audio.blip(660); return ''; } if (s.t > w) { G.hud.msg('It let go. Press <k>E</k> as soon as the float dips', 2.2, 'warn'); this.wait(); } return '<k>E</k> Hook it now!'; }
    if (s.k === 'reel') return this.reel(dt, on) + X;
    if (s.k === 'show') { if (s.t < .5) return ''; const f = s.fish, C = this.d.cooler; if (hit) { const n = worth(f, s.kg); G.pay(n); G.audio.cash(); G.hud.msg('Sold for ' + money(n), 1.6); this.again(); return ''; } if (I.hit('KeyF')) { if (C.length >= COOLER) G.hud.msg('Your cooler is full', 1.6, 'warn'); else { C.push({ f: f.id, kg: s.kg }); G.shop.save(); G.hud.msg(`In the cooler (${C.length} of ${COOLER})`, 1.8); this.again(); } return ''; } return `<k>E</k> Sell for ${money(worth(f, s.kg))} &nbsp; <k>F</k> Keep` + X; } return '';
  }
  again() { this.drop(this.fish); this.fish = null; this.float.visible = false; this.s.free = false; this.go('ready'); this.G.hud.obj(''); }
  wave(q) { const t = performance.now() * .001; return SEA + .03 + Math.sin(q.x * .16 + t * 1.1) * .05 + Math.sin(q.z * .21 + t * .8) * .045; }
  ring(n) { const f = this.s.fl; for (let i = 0; i < n; i++) this.G.puff(f.x + (R() - .5) * .3, SEA + .1, f.z + (R() - .5) * .3, { c: [.85, .92, .95], a: .5, s: .1, gr: .5, vy: 1.6, g: 8, life: .5, sp: 1.2 }); }
  // the fish is chosen when the float settles; `next` lets a test decide
  wait() { const G = this.G, s = this.s, k = luck(G.sky.hour, G.sky.rain, !!s.boat, s.pw), f = s.fish = this.next || pick(k); s.kg = f.kg[0] + (f.kg[1] - f.kg[0]) * R() ** 2.1; s.bite = (3 + R() * 6) / (.6 + .4 * Math.min(2, k)); s.nib = R() < .6 ? [s.bite * .4, s.bite * .7] : [s.bite * .55]; s.nibbled = false; this.go('wait'); }
  // holding winds the line in and tightens it; letting go gives the fish room
  reel(dt, on) {
    const G = this.G, s = this.s, f = s.fish, weak = f.pull * (1 - .3 * (G.stats.str || 0) * 2), run = weak * clamp(.55 + .6 * Math.sin(s.t * 1.7) + .35 * Math.sin(s.t * 4.1 + 1), 0, 1.2); s.run = run;
    s.T = clamp(s.T + (on ? (.32 + run * .55) * Math.min(1, .35 + s.t * .45) : run * .30 - .62) * dt, 0, 1); const good = s.T > .22 && s.T < .82; s.L += (on ? -(good ? 4.6 : 2.2) * (1 - .45 * run) : run * 1.5) * dt; s.bend = damp(s.bend, .25 + s.T * 1.05, 8, dt); meter(s.T, .22, .82, 1 - s.L / s.L0);
    if (on && (s.click = (s.click || 0) - dt) <= 0) { s.click = .09 - s.T * .02; G.audio.noise(.025, 3200, 'bandpass', .06); } const p = G.player.pos, w = Math.sin(s.t * 1.3) * f.pull * .28, a = s.yaw + w, l = Math.max(1.6, s.L); s.fl.set(p.x + Math.sin(a) * l, SEA - .08, p.z + Math.cos(a) * l); if (R() < dt * (3 + run * 9)) this.ring(1 + (run > .6 ? 3 : 0));
    if (s.T >= 1) return this.lost('The line snapped. Let go when it gets tight'); s.slack = s.T < .1 ? s.slack + dt : 0; if (s.slack > 1.4) return this.lost('It shook off the hook. Keep the line tight'); if (s.L > s.L0 + 14) return this.lost('It ran off with all the line'); if (s.L < 1.8) { this.land(); return ''; } return s.T > .82 ? 'Let go!' : s.T < .22 ? 'Hold <k>E</k> to reel in' : 'Keep the line in the green';
  }
  lost(t) { this.G.hud.msg(t, 2.6, 'warn'); this.G.audio.blip(220); this.float.visible = false; this.s.free = false; this.go('ready'); return ''; }
  land() {
    const G = this.G, s = this.s, f = s.fish, b = this.d.best, o = b[f.id], best = !o || s.kg > o.kg; b[f.id] = { kg: best ? s.kg : o.kg, n: (o?.n || 0) + 1 }; G.shop.save(); this.float.visible = false; this.ring(14); this.fish = fishMesh(f); this.fish.scale.setScalar(length(s.kg)); G.scene.add(this.fish); this.go('show');
    G.audio.noise(.4, 800, 'lowpass', .35); G.audio.blip(880); G.hud.obj(`${f.name}, ${show(s.kg)} kg` + (best ? ' <em>New record</em>' : '')); if (f.legend) { G.hud.big_('Old Silver', 'Nobody will believe you', 'win'); G.audio.cash(); } G.addons.emit('caught', { fish: f.id, kg: s.kg }); for (const m of s.mates) G.life.say(m.h, f.legend ? 'No way! That is Old Silver!' : best ? 'Nice catch!' : 'Another one?');
  }

  // ----- what it looks like -----
  tipPos(out) { return out.copy(this.s.tip); }
  // the rod in someone's hands; bend 0 to 1.3 pulls the tip down and forward
  hold(rod, h, yaw, lift, bend, tip, hand) { const b = h.bone('RHand'); b.getWorldPosition(hand); rod.position.copy(hand); rod.rotation.set(-lift, yaw, 0, 'YXZ'); const a = rod.geometry.attributes.position, B = rod.base; for (let i = 0; i < a.count; i++) { const z = Math.max(0, B[i * 3 + 2]) / 2.2, k = z * z * bend; a.array[i * 3 + 1] = B[i * 3 + 1] - k * .85; a.array[i * 3 + 2] = B[i * 3 + 2] - k * bend * .42; } a.needsUpdate = true; rod.updateMatrixWorld(); tip.set(0, -bend * .85, 2.2 - bend * bend * .42).applyMatrix4(rod.matrixWorld); }
  strand(a, b, sag) { const g = this.line.geometry.attributes.position; for (let i = 0; i < 20; i++) { const k = i / 19; g.setXYZ(i, a.x + (b.x - a.x) * k, Math.max(SEA + .05, a.y + (b.y - a.y) * k - sag * 4 * k * (1 - k)), a.z + (b.z - a.z) * k); } g.needsUpdate = true; }
  frame(dt) {
    const G = this.G, s = this.s, p = G.player; if (!s) { const v = Math.abs(p.pos.x - PIER.x) < 60 && p.pos.z > 400 && !G.missions.cur && !G.addons.cur; for (const m of this.marks) m.visible = v; return; } for (const m of this.marks) m.visible = false;
    if (s.boat) { const v = s.boat, q = v.group.quaternion; p.group.position.copy(v.group.position).add(this._o ||= new V3()); this._o.set(0, 0, -.55).applyQuaternion(q); p.group.position.copy(v.group.position).add(this._o); p.group.position.y = v.group.position.y + DECK; p.group.rotation.set(0, s.yaw, 0); p.model.position.y = 0; p.v = 0; p.locomotion(0, dt); }
    const k = s.k, up = k === 'power' ? 1.15 + s.pw * .9 : k === 'fly' ? Math.max(.35, 1.9 - s.t * 7) : k === 'wait' ? .42 : k === 'bite' ? .5 : k === 'reel' ? .75 + .25 * s.T : k === 'show' ? .35 + .95 * Math.min(1, length(s.kg) / 1.1) : .62; s.lift = damp(s.lift, up, k === 'fly' ? 30 : 7, dt); if (k !== 'reel' && k !== 'bite') s.bend = damp(s.bend, k === 'power' ? .12 : k === 'show' ? .3 + .1 * s.fish.pull : .04, 6, dt);
    p.group.updateMatrixWorld(true); const wind = k === 'reel' && held(G) ? s.t * 13 : 0, h = Math.max(0, s.lift - .6) * .45; G.life.arm(p, 'R', [-.18, -.72 + h * .8, .62], [.22, .10 + h, .95]); G.life.arm(p, 'L', [.22, -.72 + h * .6, .66], [-.52, .22 + h + Math.sin(wind) * .1, .92 + Math.cos(wind) * .1]);
    this.hold(this.rod, p, s.yaw, s.lift, s.bend, s.tip, s.hand); const live = k !== 'ready' && k !== 'power';
    if (this.fish) { const L = this.fish.scale.x, y = s.tip.y - .35, f = this._f ||= new V3(); f.set(s.tip.x, y, s.tip.z); this.fish.position.set(s.tip.x, y - L * .5, s.tip.z); this.fish.rotation.set(-Math.PI / 2 + Math.sin(s.t * 9) * .12 * Math.exp(-s.t * .5), s.yaw + 1.2 + Math.sin(s.t * 1.1) * .5, 0, 'YXZ'); this.strand(s.tip, f, 0); } else if (live) { this.float.position.copy(s.fl); this.strand(s.tip, s.fl, k === 'reel' ? .02 : k === 'fly' ? .4 : .5 + s.far * .02); } else { const f = this._f ||= new V3(); f.copy(s.tip); f.y -= .45; this.float.visible = true; this.float.position.copy(f); this.strand(s.tip, f, 0); }
    this.line.visible = true; this.float.visible = !this.fish; this.float.scale.setScalar(live ? 1 + s.far * .07 : 1); /* big enough to see a dip from here */
    s.mates.forEach((m, i) => { if (m.h.dead) { m.rod.visible = false; return; } m.h.group.updateMatrixWorld(true); G.life.arm(m.h, 'R', [-.18, -.72, .62], [.22, .1, .95]); this.hold(m.rod, m.h, m.h.yaw, .55, .05, m.tip ||= new V3(), m.hand ||= new V3()); if ((m.t -= dt) <= 0) { m.t = 14 + R() * 14; G.life.say(m.h, ['Nothing yet.', 'This is the life.', 'I felt something. No. A sandwich bag.', 'My uncle saw Old Silver once.'][R() * 4 | 0]); } });
  }
  // over the shoulder and closer the further the float is; from the water when there is something to show
  shot(cam, dt) {
    const s = this.s, k = s?.k; if (!s || !['fly', 'wait', 'bite', 'reel', 'show'].includes(k)) { this.cam = 0; return false; } const p = this.G.player.group.position, sn = Math.sin(s.yaw), cs = Math.cos(s.yaw), C = this._c ||= new V3(), T = this._t ||= new V3(); let fov;
    if (k === 'show') { const L = length(s.kg); const d = 3.1 + L * .8; C.set(p.x + sn * 1.9 + cs * d, p.y + 1.7, p.z + cs * 1.9 - sn * d); T.set(p.x + sn * 1.05, p.y + 1.35 + L * .12, p.z + cs * 1.05); fov = 50; } else { C.set(p.x - sn * 2.5 - cs * .85, p.y + 2.05, p.z - cs * 2.5 + sn * .85); const m = .75; T.set(p.x + (s.fl.x - p.x) * m, p.y + 1.1 + (SEA - p.y - 1.1) * m, p.z + (s.fl.z - p.z) * m); fov = Math.max(30, 56 - s.far * .8); }
    const first = !this.cam, e = first ? 1 : 1 - Math.exp(-4 * dt); this.cam = 1; if (first) { this._p.copy(cam.position); cam.getWorldDirection(this._l).multiplyScalar(12).add(cam.position); this.fov = cam.fov; } else { this._p.lerp(C, e); this._l.lerp(T, e); this.fov += (fov - this.fov) * e; }
    cam.position.copy(this._p); cam.lookAt(this._l); cam.fov = this.fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); return true;
  }
}
const DECK = -.1;
