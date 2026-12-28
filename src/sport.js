// The beach gym (three short exercises that make you stronger for good) and a basketball court with a 60 second shoot-out.
import * as THREE from 'three'; import { EDGE, terrainH } from './layout.js';
import { pressed, held, meter, popup, part, box, rod, kit, sign, num, own, clamp, clock, money, near } from './minigame.js';
const V3 = THREE.Vector3, damp = THREE.MathUtils.damp, lerp = THREE.MathUtils.lerp, PI = Math.PI, R = Math.random;

// ----- the ball: plain maths, so shots can be worked out in advance -----
export const COURT = { x: -42, z0: EDGE + 11.5, z1: EDGE + 27, w: 15, y: .1 }, HOOP = { x: COURT.x, y: COURT.y + 3.05, z: EDGE + 25.2, r: .2286 }, BOARD = { z: HOOP.z + .38, w: .9, y0: HOOP.y - .15, y1: HOOP.y + .92 }, BR = .12;
// the green part of the meter is wider than what physics allows: about an eighth of a second
const EASY = .055, G9 = 9.8, H = 1 / 240;
// one small step; returns 'in' as the ball drops through the ring, or what it hit
export function ballStep(b) {
  b.vy -= G9 * H; const y0 = b.y; b.x += b.vx * H; b.y += b.vy * H; b.z += b.vz * H; let out = '';
  const bounce = (nx, ny, nz, d, e) => { b.x += nx * d; b.y += ny * d; b.z += nz * d; const v = b.vx * nx + b.vy * ny + b.vz * nz; if (v < 0) { b.vx -= (1 + e) * v * nx; b.vy -= (1 + e) * v * ny; b.vz -= (1 + e) * v * nz; return -v; } return 0; };
  // the board is a flat box; only its front and edges matter
  if (Math.abs(b.x - HOOP.x) < BOARD.w + BR && b.y > BOARD.y0 - BR && b.y < BOARD.y1 + BR && b.z > BOARD.z - BR && b.z < BOARD.z + .1) { const cx = clamp(b.x, HOOP.x - BOARD.w, HOOP.x + BOARD.w), cy = clamp(b.y, BOARD.y0, BOARD.y1), dx = b.x - cx, dy = b.y - cy, dz = b.z - BOARD.z, d = Math.hypot(dx, dy, dz) || 1; if (d < BR) { if (dz < 0) { if (bounce(dx / d, dy / d, dz / d, BR - d, .62) > .5) out = 'board'; } else if (bounce(0, 0, -1, BR + dz, .5)) out = 'board'; } }
  const dx = b.x - HOOP.x, dz = b.z - HOOP.z, r = Math.hypot(dx, dz) || 1e-6; { const cx = HOOP.x + dx / r * HOOP.r, cz = HOOP.z + dz / r * HOOP.r, ex = b.x - cx, ey = b.y - HOOP.y, ez = b.z - cz, d = Math.hypot(ex, ey, ez) || 1e-6; if (d < BR + .009 && bounce(ex / d, ey / d, ez / d, BR + .009 - d, .55) > .6) out = 'rim'; }
  if (!b.scored && y0 >= HOOP.y - .05 && b.y < HOOP.y - .05 && r < HOOP.r && b.vy < 0) { b.scored = true; b.vx *= .25; b.vz *= .25; b.vy *= .55; return 'in'; }
  const f = Math.abs(b.x - COURT.x) < COURT.w / 2 && b.z < COURT.z1 && b.z > COURT.z0 ? COURT.y : terrainH(b.x, b.z); if (b.y < f + BR && bounce(0, 1, 0, f + BR - b.y, f === COURT.y ? .72 : .2) > .8) out = 'floor'; if (b.y <= f + BR + .01) { const k = 1 - H * 1.2; b.vx *= k; b.vz *= k; } return out;
}
// power 0 to 1 is the same strength from every spot, so a longer shot needs more
export function throwFrom(x, z, power, y = COURT.y + 2.12) { const dx = HOOP.x - x, dz = HOOP.z - z, d = Math.hypot(dx, dz), a = 1.12 - .022 * d, v = 5.4 + power * 6.6; return { x, y, z, vx: dx / d * v * Math.cos(a), vy: v * Math.sin(a), vz: dz / d * v * Math.cos(a) }; }
export function scores(x, z, power) { const b = throwFrom(x, z, power); let clean = true; for (let i = 0; i < 700; i++) { const e = ballStep(b); if (e === 'in') return clean ? 2 : 1; if (e) clean = false; if (e === 'floor') return 0; } return 0; }
// the widest run of strengths that go in
export function zone(x, z) { let best = [0, 0], a = -1; for (let i = 0; i <= 200; i++) { const s = i < 200 && scores(x, z, i / 200); if (s && a < 0) a = i; if (!s && a >= 0) { if (i - a > best[1] - best[0]) best = [a, i]; a = -1; } } return best.map(v => v / 200); }
export const SHOTS = [[0, -4.2, 2], [2.9, -3.3, 2], [-2.9, -3.3, 2], [0, -7.2, 3], [5.4, -4.9, 3], [-5.4, -4.9, 3], [4.6, -1.9, 2], [-4.6, -1.9, 2], [3.6, -6.3, 3], [-3.6, -6.3, 3]].map(([x, z, p]) => ({ x: HOOP.x + x, z: HOOP.z + z, p }));

const GYM = { x: -90, z: EDGE + 16.5, y: .1 }, BENCH = { x: GYM.x - 4, z: GYM.z + .4 }, PULL = { x: GYM.x + .6, z: GYM.z + 1, y: 2.42 }, RUN = { x0: -108, x1: -72, z: EDGE + 26.5 };
export const KINDS = { bench: { name: 'Bench press', stat: 'str', n: 9, x: BENCH.x + 1.3, z: BENCH.z, say: 'Hold <k>E</k> to lift, let go in the green' }, pull: { name: 'Pull-ups', stat: 'str', n: 7, x: PULL.x, z: PULL.z - .9, say: 'Press <k>E</k> in the green' }, sprint: { name: 'Sand sprint', stat: 'stam', n: 10, x: RUN.x0, z: RUN.z, say: 'Press <k>E</k> in the green for every stride' } };
const STAT = { str: 'Strength', stam: 'Stamina' };

export class Sport {
  static id = 'sport';
  static clean(v) { return { hoops: Math.floor(num(own(v, 'hoops'), 0, 999)) }; }
  freeze = true;
  constructor(G) { this.G = G; this.s = null; this.balls = []; this.gym(); this.court(); const mk = (x, z, c, s = 1) => { const m = G.missions.mk(c); m.position.set(x, .9, z); m.scale.set(s, 1.5, s); return m; }; this.at = { gym: { x: GYM.x, z: GYM.z - 5.4 }, court: { x: COURT.x, z: COURT.z0 + 1.6 } }; this.marks = [mk(this.at.gym.x, this.at.gym.z, '#7fe0a0'), mk(this.at.court.x, this.at.court.z, '#ff8a3c')]; }
  get d() { return this.G.shop.d.sport; }
  blips() { return [{ ...this.at.gym, c: '#7fe0a0', sq: 1 }, { ...this.at.court, c: '#ff8a3c', sq: 1 }]; }

  // ----- the places -----
  gym() {
    const G = this.G, S = G.scene, { x, z, y } = GYM, st = 0x3a4046, red = 0xb3261d, pad = 0x17191c, wood = 0x9a7448, lt = 0xb9bec2, solid = (X, Y, Z, a, b, c) => G.places.solid(X, Y, Z, a, b, c), g = this.set = new THREE.Group(); S.add(g);
    const P = []; for (let i = 0; i < 9; i++) P.push(box(14, .1, .97, i % 2 ? 0x8d6a43 : wood, x, y - .05, z - 4 + i)); P.push(box(14.2, .5, 9.2, 0x5d4a34, x, y - .36, z)); solid(x, y - .5, z, 7.1, .5, 4.6);
    // bench with its rack; the lifter's head is towards the road
    const B = BENCH; P.push(box(.34, .09, 1.35, pad, B.x, y + .43, B.z), box(.06, .4, .06, st, B.x, y + .2, B.z + .5), box(.5, .06, .06, st, B.x, y + .03, B.z + .5), box(.06, .06, 1.2, st, B.x, y + .3, B.z)); for (const s of [-1, 1]) P.push(box(.07, 1.12, .07, red, B.x + s * .62, y + .56, B.z - .62), box(.07, .06, .5, st, B.x + s * .62, y + .03, B.z - .62), box(.05, .1, .14, st, B.x + s * .62, y + 1.12, B.z - .56)); P.push(box(1.2, .07, .07, red, B.x, y + .3, B.z - .62)); solid(B.x, y + .24, B.z, .2, .24, .68); for (const s of [-1, 1]) solid(B.x + s * .62, y + .56, B.z - .62, .06, .56, .1);
    // pull-up frame and a ladder side
    const q = PULL; for (const X of [-1.25, 1.25]) { P.push(box(.1, 2.6, .1, red, q.x + X, y + 1.3, q.z), box(.12, .06, 1.1, st, q.x + X, y + .03, q.z)); solid(q.x + X, y + 1.3, q.z, .08, 1.3, .08); } P.push(rod(.022, .022, 2.5, lt, q.x, q.y, q.z, [0, 0, PI / 2])); P.push(rod(.03, .03, 2.5, red, q.x + 2.38, y + 1.25, q.z)); for (let i = 0; i < 6; i++) P.push(rod(.018, .018, 1.12, lt, q.x + 1.82, y + .5 + i * .36, q.z, [0, 0, PI / 2])); solid(q.x + 2.38, y + 1.3, q.z, .06, 1.3, .06);
    // dumbbells on a rack, kettlebells, two tyres
    const D = x + 5.4; P.push(box(.5, .05, 2.6, st, D, y + .42, z), box(.5, .05, 2.6, st, D, y + .82, z)); for (const s of [-1.25, 1.25]) P.push(box(.5, .9, .06, st, D, y + .45, z + s)); for (let i = 0; i < 5; i++) for (const [h, k] of [[.42, 1], [.82, .75]]) { const Z = z - 1 + i * .5, r = (.07 + i * .008) * k; P.push(rod(.018, .018, .3, lt, D, y + h + r + .03, Z, [0, 0, PI / 2], 8), rod(r, r, .11, pad, D - .12, y + h + r + .03, Z, [0, 0, PI / 2], 6), rod(r, r, .11, pad, D + .12, y + h + r + .03, Z, [0, 0, PI / 2], 6)); } solid(D, y + .45, z, .28, .45, 1.3);
    for (const [X, Z, r] of [[2.6, -3.2, .13], [3.05, -3.3, .15], [3.55, -3.2, .17]]) P.push(part(new THREE.SphereGeometry(r, 14, 10), pad, x + X, y + r * .92, z + Z), part(new THREE.TorusGeometry(r * .62, .018, 8, 18, PI), lt, x + X, y + r * 1.6, z + Z)); P.push(part(new THREE.TorusGeometry(.52, .2, 12, 26), 0x1c1d1f, x - 5.8, y + .2, z + 2.9, [PI / 2, 0, 0]), part(new THREE.TorusGeometry(.52, .2, 12, 26), 0x222326, x - 5.75, y + .56, z + 2.85, [PI / 2, 0, 0])); solid(x - 5.8, y + .38, z + 2.9, .55, .38, .55);
    // sign over the way in
    for (const s of [-1, 1]) { P.push(box(.14, 3.4, .14, wood, x + s * 2.6, y + 1.7, z - 4.4)); solid(x + s * 2.6, y + 1.5, z - 4.4, .08, 1.5, .08); } P.push(box(5.5, .95, .1, 0x23303a, x, y + 2.95, z - 4.4)); const a = sign(5.3, .8, ['BAY BEACH GYM'], '#20303b', '#f0e6cf'); a.position.set(x, y + 2.95, z - 4.48); a.rotation.y = PI; g.add(a);
    // the sprint lane: flags at both ends and a rope on the sand
    for (const X of [RUN.x0, RUN.x1]) for (const s of [-1, 1]) { const Z = RUN.z + s * 1.4, h = terrainH(X, Z); P.push(rod(.03, .03, 2.2, 0xe8e6df, X, h + 1, Z)); P.push(box(.5, .34, .015, X === RUN.x0 ? 0x2f8f57 : red, X + .26, h + 1.9, Z)); } for (const s of [-1, 1]) for (let i = 0; i < 18; i++) { const X = RUN.x0 + i * 2 + 1, Z = RUN.z + s * 1.4; P.push(box(2.02, .03, .05, 0xd8d2c2, X, terrainH(X, Z) + .02, Z)); }
    g.add(kit(P)); const pl = (X, r, c) => rod(r, r, .05, c, X, 0, 0, [0, 0, PI / 2], 22); this.bar = kit([rod(.014, .014, 2.05, lt, 0, 0, 0, [0, 0, PI / 2]), ...[-1, 1].flatMap(s => [pl(s * .78, .22, pad), pl(s * .84, .22, red), pl(s * .9, .15, pad), rod(.026, .026, .06, lt, s * .95, 0, 0, [0, 0, PI / 2])])]); g.add(this.bar); this.rack();
  }
  rack() { this.bar.position.set(BENCH.x, GYM.y + 1.2, BENCH.z - .56); this.bar.rotation.set(0, 0, 0); }
  court() {
    const G = this.G, { x, z0, z1, w, y } = COURT, L = z1 - z0, zc = (z0 + z1) / 2, g = this.crt = new THREE.Group(); G.scene.add(g); G.places.solid(x, y - .6, zc, w / 2, .6, L / 2);
    const c = document.createElement('canvas'), k = 68; c.width = w * k; c.height = L * k; const t = c.getContext('2d'), X = v => (w / 2 + v) * k, Z = v => (v - z0) * k, hz = HOOP.z; t.fillStyle = '#2f6d74'; t.fillRect(0, 0, c.width, c.height); for (let i = 0; i < 5000; i++) { t.fillStyle = i % 2 ? '#ffffff0a' : '#0000000d'; t.fillRect(R() * c.width, R() * c.height, 3, 3); } t.strokeStyle = '#efeade'; t.lineWidth = 5; t.fillStyle = '#b5552f'; t.fillRect(X(-2.45), Z(hz - 4.22), 4.9 * k, (4.22 + 1.5) * k); t.strokeRect(X(-2.45), Z(hz - 4.22), 4.9 * k, (4.22 + 1.5) * k); t.beginPath(); t.arc(X(0), Z(hz - 4.22), 1.8 * k, PI, 0); t.stroke(); t.beginPath(); const a = Math.asin(6.6 / 6.75); t.moveTo(X(-6.6), Z(hz + 1.5)); t.lineTo(X(-6.6), Z(hz - Math.cos(a) * 6.75)); t.arc(X(0), Z(hz), 6.75 * k, -PI / 2 - a, -PI / 2 + a); t.lineTo(X(6.6), Z(hz + 1.5)); t.stroke(); t.strokeRect(X(-7.2), Z(z0 + .3), 14.4 * k, (hz + 1.5 - z0 - .3) * k);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 6; const top = new THREE.Mesh(new THREE.PlaneGeometry(w, L).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ map, roughness: .85 })); top.position.set(x, y + .004, zc); top.receiveShadow = true; g.add(top);
    const st = 0x4a5157, P = [box(w + .1, 1.2, L + .1, 0xa8a49a, x, y - .6, zc), rod(.09, .11, 3.6, st, x, y + 1.8, HOOP.z + 1.5), box(.1, .1, 1.15, st, x, y + 3.4, HOOP.z + .95), box(.07, .07, 1.2, st, x, y + 2.95, HOOP.z + .95, [.55, 0, 0]), box(1.8, 1.07, .045, 0xf1f1ec, x, (BOARD.y0 + BOARD.y1) / 2, BOARD.z + .03)]; for (const h of [.22, .66]) P.push(box(.62, .04, .01, 0xc4392b, x, HOOP.y + h, BOARD.z + .002)); for (const s of [-1, 1]) P.push(box(.04, .48, .01, 0xc4392b, x + s * .29, HOOP.y + .44, BOARD.z + .002), box(.04, 1.07, .01, 0xc4392b, x + s * .88, (BOARD.y0 + BOARD.y1) / 2, BOARD.z + .002)); P.push(part(new THREE.TorusGeometry(HOOP.r, .012, 8, 28), 0xe2521c, x, HOOP.y, HOOP.z, [PI / 2, 0, 0]), box(.16, .05, .17, 0xe2521c, x, HOOP.y - .01, HOOP.z + .3)); G.places.solid(x, y + 1.8, HOOP.z + 1.5, .12, 1.8, .12);
    // two benches to watch from
    for (const s of [-1, 1]) { const bx = x + s * (w / 2 - .5); P.push(box(.4, .07, 2.4, 0x9a7448, bx, y + .45, z0 + 4), box(.3, .42, .08, st, bx, y + .21, z0 + 3.1), box(.3, .42, .08, st, bx, y + .21, z0 + 4.9)); G.places.solid(bx, y + .24, z0 + 4, .2, .24, 1.2); }
    g.add(kit(P)); this.net = new THREE.Mesh(new THREE.CylinderGeometry(HOOP.r, .13, .42, 12, 4, true).translate(0, -.21, 0), new THREE.MeshBasicMaterial({ color: 0xf0eee8, wireframe: true, transparent: true, opacity: .8 })); this.net.position.set(x, HOOP.y, HOOP.z); g.add(this.net);
    this.bg = new THREE.SphereGeometry(BR, 20, 14); const n = document.createElement('canvas'); n.width = 128; n.height = 64; const u = n.getContext('2d'); u.fillStyle = '#d0641f'; u.fillRect(0, 0, 128, 64); u.strokeStyle = '#2a1508'; u.lineWidth = 2; for (const X of [0, 32, 64, 96, 128]) { u.beginPath(); u.moveTo(X, 0); u.lineTo(X, 64); u.stroke(); } u.beginPath(); u.moveTo(0, 32); u.lineTo(128, 32); u.stroke(); const bt = new THREE.CanvasTexture(n); bt.colorSpace = THREE.SRGBColorSpace; this.bm = new THREE.MeshStandardMaterial({ map: bt, roughness: .75 });
  }

  // ----- walking up -----
  controls() {
    const G = this.G, p = G.player; if (G.missions.cur || G.shop.at || p.car || p.down || p.swim || p.pos.z < EDGE + 8 || p.pos.x > -30 || p.pos.x < -112) return ''; let k = near(p.pos, this.at.gym, 1.7) ? 'gym' : near(p.pos, this.at.court, 1.7) ? 'court' : ''; if (!k) for (const n in KINDS) if (near(p.pos, KINDS[n], 1.3)) k = n; if (!k) return ''; if (G.wanted > 0) return 'Lose the police first';
    const hit = G.I.hit('KeyE'); if (k === 'gym') { if (hit) this.menu(); return '<k>E</k> Bay Beach Gym'; } if (k === 'court') { if (hit) this.shootout(); return '<k>E</k> Shoot-out, 60 seconds'; } if (!G.skills.d.left) return 'You are worn out. Train again tomorrow'; if (hit) this.train(k); return `<k>E</k> ${KINDS[k].name}`;
  }
  menu() { const G = this.G; G.shop.open({ id: 'gym', name: 'Bay Beach Gym', rows: S => S.page === 'skills' ? [...G.skills.rows(), ['Back', 0, () => { S.page = null; }]] : [...Object.keys(KINDS).map(k => [`${KINDS[k].name} (${STAT[KINDS[k].stat].toLowerCase()})`, 0, G.skills.d.left > 0 && (() => { S.close(); this.train(k); })]), [G.skills.d.left ? `You can train ${G.skills.d.left} more time${G.skills.d.left > 1 ? 's' : ''} today` : 'You are worn out. Train again tomorrow', 0, null], ['Skills and records', 0, () => { S.page = 'skills'; }]], ...this.at.gym }); }
  begin(s) { const G = this.G, p = G.player; G.addons.take(this); p.aiming = p.crouch = false; p.want = undefined; p.mv.set(0, 0, 0); this.s = { t: 0, reps: 0, a: 0, ...s }; pressed(G); }
  put(x, y, z, yaw) { const p = this.G.player; p.teleport(x, y, z, yaw); p.cur = p.prev = null; }
  stop() { this.G.addons.free(this); this.cancel(); }
  cancel() {
    const s = this.s, G = this.G, p = G.player; if (!s) return; this.s = null; meter(null); popup(''); G.hud.obj(''); this.rack(); p.group.rotation.set(0, p.yaw, 0); p.model.position.y = 0; for (const b of [...this.balls]) this.pop(b); if (s.ball) { s.ball.removeFromParent(); s.ball = null; } G.cl = undefined;
    if (!p.car && !p.down) { const k = s.kind; if (k && k !== 'sprint') this.put(KINDS[k].x, GYM.y + .02, KINDS[k].z, 0); else if (k) p.v = 0; G.camYaw = p.yaw; }
  }

  // ----- exercises -----
  train(kind) {
    const K = KINDS[kind], G = this.G; if (!G.skills.d.left) return G.hud.msg('You are worn out. Train again tomorrow', 2, 'warn'); this.begin({ kind, k: 0, up: false, v: 2.5, d: 0, ph: 0, miss: 0, lo: .84, hi: .96, wait: .6 });
    if (kind === 'bench') this.put(BENCH.x, GYM.y + .5, BENCH.z + .1, 0); if (kind === 'pull') this.put(PULL.x, GYM.y + .02, PULL.z, PI); if (kind === 'sprint') this.put(RUN.x0, terrainH(RUN.x0, RUN.z) + .02, RUN.z, PI / 2); G.hud.msg(K.say, 4);
  }
  modal(dt) {
    const G = this.G, s = this.s; if (!s || G.player.car) { this.stop(); return ''; } if (G.I.hit('KeyX')) { this.stop(); return ''; } s.t += dt; const hit = pressed(G), on = held(G); if (s.hoops) return this.shoot(dt, hit, on); if (s.end) { if (s.t > s.end) this.stop(); return ''; } if ((s.wait -= dt) > 0) return '<k>X</k> Stop'; return this[s.kind + '_'](dt, hit, on) + ' &nbsp; <k>X</k> Stop';
  }
  rep(ok, t) { const G = this.G; popup(t, '', .8); G.audio.blip(ok ? 760 : 240); if (ok) G.audio.noise(.12, 500, 'lowpass', .12); }
  // hold to push the bar up, let go near the top
  bench_(dt, hit, on) {
    const s = this.s; if (!on) s.free = true; if (s.up) { if (on) { s.k = Math.min(1.02, s.k + dt * (1.25 - .5 * s.k - .03 * s.reps)); if (s.k >= 1.02) { s.up = s.free = false; this.rep(false, 'Too far'); s.miss++; } } else { s.up = false; if (s.k > s.lo && s.k < s.hi) { s.reps++; this.rep(true, `${s.reps}`); } else { s.miss++; this.rep(false, s.k <= s.lo ? 'Too low' : 'Too far'); } } } else { s.k = Math.max(0, s.k - dt * 1.7); if (on && s.free && s.k < .08) { s.up = true; s.free = false; } }
    meter(s.k, s.lo, s.hi, 1 - s.t / 26); this.G.hud.obj(`Bench press ${s.reps} / 8`); if (s.reps >= 8 || s.t > 26 || s.miss >= 6) this.done(s.reps / 8); return '<k>E</k> Hold to lift, let go in the green';
  }
  // the needle swings; press as it crosses the green part
  pull_(dt, hit) {
    const s = this.s; s.a = Math.max(0, s.a - dt / .95); s.ph += dt * (2.5 + s.reps * .12); const v = .5 - .5 * Math.cos(s.ph), w = .13 - s.reps * .006, lo = .5 - w, hi = .5 + w; if (hit && s.a <= .12) { if (v > lo && v < hi) { s.reps++; s.a = 1; this.rep(true, `${s.reps}`); } else { s.miss++; s.a = .35; this.rep(false, 'Slipped'); } } meter(v, lo, hi, 1 - s.miss / 3); this.G.hud.obj(`Pull-ups ${s.reps} / 8`); if (s.reps >= 8 && s.a < .1 || s.miss >= 3 || s.t > 30) this.done(s.reps / 8); return '<k>E</k> Pull in the green';
  }
  // one press for each stride; good rhythm builds speed
  sprint_(dt, hit) {
    const s = this.s, p = this.G.player; s.ph += dt * (1.35 + s.v * .06); if (s.ph >= 1) { s.ph -= 1; if (!s.did) s.v = Math.max(2.5, s.v - .9); s.did = false; } if (hit && !s.did) { s.did = true; const d = s.ph; if (d > .62 && d < .9) { s.v = Math.min(8.2, s.v + 1.15); s.reps++; this.G.audio.blip(700 + s.v * 30); } else { s.v = Math.max(2.5, s.v - 1.1); this.G.audio.blip(230); } } s.v = Math.max(2.5, s.v - dt * .25);
    s.d += s.v * dt; const x = Math.min(RUN.x1, RUN.x0 + s.d); this.put(x, terrainH(x, RUN.z) + .02, RUN.z, PI / 2); if (R() < dt * s.v * 1.5) this.G.puff(x - .3, p.pos.y + .05, RUN.z, { c: [.7, .62, .45], a: .35, s: .15, gr: .8, life: .5 }); meter(s.ph, .62, .9, s.d / 36); this.G.hud.obj(`Sand sprint <em>${s.t.toFixed(1)} s</em>`); if (s.d >= 36) this.done(clamp((13.2 - s.t) / 5.6, .1, 1)); return '<k>E</k> Press in the green';
  }
  done(score) {
    const G = this.G, s = this.s, K = KINDS[s.kind], S = G.skills; meter(null); s.end = s.t + 1.6; if (score < .2) { G.hud.big_('Not today', 'Try again when you are ready', 'bad'); return; } S.d.left--; const g = S.gain(K.stat, K.n * score), o = s.kind === 'pull' ? S.gain('stam', 2 * score) : 0; G.hud.big_(score > .95 ? 'Perfect set' : score > .6 ? 'Good work' : 'Done', `${STAT[K.stat]} +${g.toFixed(1)}${o ? `, stamina +${o.toFixed(1)}` : ''}`, 'win'); G.audio.blip(880); G.addons.emit('workout', { kind: s.kind, score }); for (const h of G.friends?.with || []) G.life.say(h, ['Looking strong!', 'One more! No? Fine.', 'My turn tomorrow.'][R() * 3 | 0]);
  }

  // ----- basketball -----
  shootout() { this.begin({ hoops: true, left: 60, score: 0, streak: 0, i: 0, n: 0, fired: 0, made: 0, state: 'go', turn: 6 }); this.spot(0, true); this.G.hud.msg('Hold <k>E</k>, let go in the green', 4); }
  newBall(x, y, z) { const m = new THREE.Mesh(this.bg, this.bm); m.castShadow = true; m.position.set(x, y, z); this.G.scene.add(m); return m; }
  pop(b) { b.m.removeFromParent(); this.balls.splice(this.balls.indexOf(b), 1); }
  spot(i, now) { const s = this.s, q = SHOTS[i % SHOTS.length], p = this.G.player; s.i = i; s.q = q; s.n = 0; const z = zone(q.x, q.z); s.mid = (z[0] + z[1]) / 2; s.half = (z[1] - z[0]) * .45; s.zone = [s.mid - EASY, s.mid + EASY]; s.from = now ? null : { x: p.pos.x, z: p.pos.z }; s.state = now ? 'aim' : 'go'; s.m = 0; if (now) this.put(q.x, COURT.y + .02, q.z, Math.atan2(HOOP.x - q.x, HOOP.z - q.z)); }
  shoot(dt, hit, on) {
    const G = this.G, s = this.s, p = G.player, q = s.q; if (s.t > .8 && s.left > 0) s.left = Math.max(0, s.left - dt); G.hud.obj(`Score ${s.score}${s.streak > 1 ? ` · streak ${s.streak}` : ''} <em class="${s.left < 10 ? 'low' : ''}">${clock(Math.ceil(s.left))}</em>`);
    if (s.left <= 0) { meter(null); s.charge = 0; s.over = (s.over || 0) + dt; if (s.over > .1 && !this.balls.some(b => b.live) || s.over > 3) this.finish(); return ''; }
    if (s.state === 'go') { const d = Math.hypot(q.x - s.from.x, q.z - s.from.z); s.m = Math.min(1, s.m + dt * 5.2 / Math.max(1, d)); const y = Math.atan2(q.x - s.from.x, q.z - s.from.z); this.put(lerp(s.from.x, q.x, s.m), COURT.y + .02, lerp(s.from.z, q.z, s.m), y); if (s.m >= 1) { s.state = 'aim'; s.free = false; } return '<k>X</k> Stop'; }
    const face = Math.atan2(HOOP.x - q.x, HOOP.z - q.z); p.yaw += Math.atan2(Math.sin(face - p.yaw), Math.cos(face - p.yaw)) * Math.min(1, dt * 14); s.cool = Math.max(0, (s.cool || 0) - dt); if (!on) s.free = true;
    if (s.charge) { s.ph += dt; s.pw = .5 - .5 * Math.cos(s.ph * 1.6); meter(s.pw, ...s.zone, s.left / 60); if (!on) { s.charge = 0; { const o = s.pw - s.mid; this.release(q, Math.abs(o) < EASY ? s.mid + o / EASY * s.half : s.pw, true); } s.cool = .55; meter(null); s.fired++; s.follow = .5; if (++s.n >= 3) s.next = .5; } } else { if (on && s.free && !s.cool && !s.next) { s.charge = 1; s.ph = 0; s.free = false; } else if (!s.next) meter(0, ...s.zone, s.left / 60); if (s.next && (s.next -= dt) <= 0) { s.next = 0; this.spot(s.i + 1); } }
    // a friend takes a shot now and then
    const w = G.friends?.with; if (w?.length && (s.turn -= dt) <= 0) { s.turn = 6 + R() * 4; const h = w[R() * w.length | 0], d = near(h.pos, HOOP, 11.5) && h.pos.z > COURT.z0 - 1 && Math.abs(h.pos.x - COURT.x) < COURT.w / 2 && h.pos.z < HOOP.z - .8; if (d) { const z = zone(h.pos.x, h.pos.z); this.release({ x: h.pos.x, z: h.pos.z }, (z[0] + z[1]) / 2 + (R() < .55 ? 0 : .08), false); } G.life.say(h, d ? 'Watch this one.' : 'Come on, you can do it!'); }
    return `Hold <k>E</k> and let go in the green &nbsp; <k>X</k> Stop`;
  }
  release(q, pw, mine) { const G = this.G, b = { ...throwFrom(q.x, q.z, pw), live: true, mine, p: q.p, acc: 0, t: 0, clean: true, m: this.newBall(q.x, 2.2, q.z) }; this.balls.push(b); G.audio.noise(.09, 700, 'lowpass', .12); return b; }
  landed(b) { const s = this.s; b.live = false; if (s && b.mine && !b.scored) s.streak = 0; }
  basket(b) { const G = this.G, s = this.s; this.sw = 1; G.audio.noise(.22, 3600, 'bandpass', .22); b.live = false; if (!b.mine || !s) return; s.streak++; s.made++; const extra = Math.min(3, s.streak - 1), n = b.p + extra; s.score += n; popup(`+${n}`, extra ? `Streak ${s.streak}` : b.clean ? 'Nothing but net' : '', 1.1); G.audio.blip(700 + extra * 110); if (!s.next && s.state === 'aim' && !s.charge) s.next = .15; if (s.streak === 4) for (const h of G.friends?.with || []) G.life.say(h, 'You cannot miss!'); }
  finish() {
    const G = this.G, s = this.s, d = this.d, best = s.score > d.hoops, S = G.skills.d; let pay = s.score >= 50 ? 400 : s.score >= 35 ? 250 : s.score >= 20 ? 120 : s.score >= 10 ? 40 : 0; if (S.hoops <= 0) pay = 0; if (pay) { S.hoops--; G.pay(pay); G.audio.cash(); } if (best) d.hoops = s.score; G.shop.save(); G.hud.big_(best ? 'New best: ' + s.score : 'Score ' + s.score, `${s.made} of ${s.fired} shots${pay ? ', +' + money(pay) : ''}`, s.score >= 10 ? 'win' : 'mis'); G.addons.emit('hoops', { score: s.score }); for (const h of G.friends?.with || []) G.life.say(h, best ? 'New record!' : 'Rematch?'); this.stop();
  }

  // ----- every frame, after people have been posed -----
  frame(dt) {
    const G = this.G, s = this.s, p = G.player, f = G.focus, vis = f.z > EDGE - 130 && f.x < 90 && f.x > -240; this.set.visible = this.crt.visible = vis; const free = vis && !s && !G.missions.cur && !G.addons.cur; for (const m of this.marks) m.visible = free; if (!vis && !s) return;
    if (this.sw > 0) { this.sw = Math.max(0, this.sw - dt * 2.4); const k = Math.sin(this.sw * 12) * this.sw * .25; this.net.scale.set(1 + k, 1 + this.sw * .25 - k, 1 + k); }
    for (const b of [...this.balls]) { b.acc += dt; b.t += dt; while (b.acc >= H) { b.acc -= H; const e = ballStep(b); if (!e) continue; if (e === 'in') this.basket(b); else { if (e === 'floor') { if (b.live) this.landed(b); if (b.t < 5) G.audio.thud(.12); } else { b.clean = false; if (b.t - (b.clang || 0) > .06) { b.clang = b.t; e === 'rim' ? G.audio.tone(410, 330, .16, 'triangle', .12) : G.audio.noise(.1, 420, 'lowpass', .25); } } } } b.m.position.set(b.x, b.y, b.z); b.m.rotation.x -= b.vz * dt * 3; b.m.rotation.z -= b.vx * dt * 3; if (b.t > 6) this.pop(b); }
    if (!s || p.down || p.car) return; const g = p.group; if (s.hoops) return this.poseHoops(dt, s, p, g); this['pose_' + s.kind](dt, s, p, g);
  }
  // a bone turned towards a direction given in the character's own space
  limb(h, a, b, x, y, z, w = 1) { h.point(a, b, (this._v ||= new V3()).set(x, y, z).applyQuaternion(h.group.quaternion), w); }
  pose_bench(dt, s, p, g) {
    s.show = damp(s.show ?? 0, s.end ? 1 : s.k, 22, dt); const k = s.show, y = GYM.y; g.rotation.set(-PI / 2, 0, 0); g.position.set(BENCH.x, y + .60, BENCH.z + .98); p.model.position.y = 0; g.updateMatrixWorld(true);
    for (const [L, q] of [['L', 1], ['R', -1]]) { this.limb(p, L + 'Thigh', L + 'Calf', q * .28, -1, .06); this.limb(p, L + 'Calf', L + 'Foot', q * .05, -.12, -1); this.limb(p, L + 'UpperArm', L + 'Forearm', q * lerp(.95, .28, k), lerp(-.35, -.05, k), lerp(-.25, 1, k)); this.limb(p, L + 'Forearm', L + 'Hand', q * lerp(.06, .16, k), lerp(.08, .02, k), 1); }
    const a = p.bone('LHand').getWorldPosition(this._a ||= new V3()), b = p.bone('RHand').getWorldPosition(this._b ||= new V3()); this.bar.position.set(BENCH.x, (a.y + b.y) / 2 + .07, (a.z + b.z) / 2); this.bar.rotation.z = s.up ? Math.sin(s.t * 23) * .004 * s.reps : 0;
  }
  pose_pull(dt, s, p, g) {
    const k = s.show = damp(s.show ?? 0, s.end || s.a <= 0 ? 0 : Math.max(0, Math.sin((1 - s.a) * PI)) ** .7, 16, dt), sw = Math.sin(s.t * 2.1) * .05 * (1 - k); g.rotation.set(sw, PI, 0); g.position.set(PULL.x, GYM.y, PULL.z); p.model.position.y = 0; g.updateMatrixWorld(true);
    for (const [L, q] of [['L', 1], ['R', -1]]) { this.limb(p, L + 'UpperArm', L + 'Forearm', q * lerp(.34, .75, k), lerp(1, -.62, k), lerp(.10, .3, k)); this.limb(p, L + 'Forearm', L + 'Hand', q * lerp(.08, -.12, k), 1, lerp(.02, -.1, k)); this.limb(p, L + 'Thigh', L + 'Calf', q * .06, -1, .12 + .25 * k); this.limb(p, L + 'Calf', L + 'Foot', q * .03, -1, -.45 - .3 * k); }
    // hang from the hands: move the body until they meet the bar
    const a = p.bone('LHand').getWorldPosition(this._a ||= new V3()), b = p.bone('RHand').getWorldPosition(this._b ||= new V3()); g.position.x += PULL.x - (a.x + b.x) / 2; g.position.y += PULL.y - .05 - (a.y + b.y) / 2; g.position.z += PULL.z - (a.z + b.z) / 2; g.updateMatrixWorld(true);
  }
  legs(dt, s, p, v) { p.v = v; p.ph = s.leg ?? p.ph; p.locomotion(v, dt); s.leg = p.ph; }
  pose_sprint(dt, s, p) { this.legs(dt, s, p, s.end || s.wait > 0 ? 0 : s.v); }
  poseHoops(dt, s, p, g) {
    const run = s.state === 'go' && s.left > 0 ? 5.2 : 0; this.legs(dt, s, p, run); g.updateMatrixWorld(true); s.follow = Math.max(0, (s.follow || 0) - dt); const c = s.lift = damp(s.lift || 0, s.charge ? 1 : 0, 9, dt), fo = clamp(s.follow * 4, 0, 1), hasBall = s.left > 0 && !s.follow && !s.next;
    if (c > .02 && !s.follow) { p.model.position.y = -.10 * c; for (const [L, x] of [['L', .12], ['R', -.12]]) { this.limb(p, L + 'Thigh', L + 'Calf', x, -.9, .42, c); this.limb(p, L + 'Calf', L + 'Foot', x * .4, -1, -.4, c); } } else p.model.position.y = 0;
    if (fo > 0) { this.limb(p, 'RUpperArm', 'RForearm', -.16, .85, .55, fo); this.limb(p, 'RForearm', 'RHand', .06, .95, .32, fo); this.limb(p, 'LUpperArm', 'LForearm', .22, .6, .75, fo); this.limb(p, 'LForearm', 'LHand', .05, .95, .2, fo); }
    else if (hasBall) { this.limb(p, 'RUpperArm', 'RForearm', -.34, lerp(-.95, .30, c), lerp(.25, .85, c)); this.limb(p, 'RForearm', 'RHand', .30, lerp(.18, .95, c), lerp(.9, .06, c)); this.limb(p, 'LUpperArm', 'LForearm', .34, lerp(-.95, .22, c), lerp(.25, .85, c)); this.limb(p, 'LForearm', 'LHand', -.34, lerp(.18, .95, c), lerp(.9, .10, c)); }
    if (hasBall) { s.ball ||= this.newBall(0, 0, 0); const a = p.bone('LHand').getWorldPosition(this._a ||= new V3()), b = p.bone('RHand').getWorldPosition(this._b ||= new V3()), y = p.yaw; s.ball.position.set((a.x + b.x) / 2 + Math.sin(y) * .10, (a.y + b.y) / 2 + .07 + c * .05, (a.z + b.z) / 2 + Math.cos(y) * .10); } else if (s.ball) { s.ball.removeFromParent(); s.ball = null; }
  }
  // ----- camera -----
  shot(cam, dt) {
    const s = this.s; if (!s || this.G.player.car) return false; const p = this.G.player.pos, C = this._c ||= new V3(), T = this._t ||= new V3(), first = !s.cam; s.cam = 1; let fov = 48;
    if (s.hoops) { const q = s.q, d = Math.hypot(HOOP.x - q.x, HOOP.z - q.z), ux = (HOOP.x - q.x) / d, uz = (HOOP.z - q.z) / d; C.set(q.x - ux * 3.3 - uz * .75, COURT.y + 2.15, q.z - uz * 3.3 + ux * .75); T.set(lerp(q.x, HOOP.x, .72), COURT.y + 2.15, lerp(q.z, HOOP.z, .72)); fov = 58; }
    else if (s.kind === 'bench') { C.set(BENCH.x + 2.1 + Math.sin(s.t * .2) * .3, 1.75, BENCH.z + 2.0); T.set(BENCH.x - .05, .85, BENCH.z - .15); } else if (s.kind === 'pull') { C.set(PULL.x - 1.7 + Math.sin(s.t * .2) * .3, 1.7, PULL.z - 3.4); T.set(PULL.x, 1.65, PULL.z); } else { C.set(p.x + 1.4, p.y + 1.5, RUN.z - 4.6); T.set(p.x + .5, p.y + .95, RUN.z); }
    const k = first ? 1 : 1 - Math.exp(-(s.kind === 'sprint' ? 12 : 5) * dt); (this._p ||= new V3()).lerp(C, k); (this._l ||= new V3()).lerp(T, k); cam.position.copy(this._p); cam.lookAt(this._l); cam.fov = fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); return true;
  }
}
