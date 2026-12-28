// Extras for driving: dust from loose ground, and a way back to the road for a car that is stuck.
import { AIR, PIER, SEA, terrainH } from './layout.js'; import { lanes } from './nav.js'; import { U } from './materials.js';
export const DUST = [undefined, [.42, .37, .25], [.74, .64, .47], [.55, .46, .33]]; // by surface; paved roads give plain smoke
const HOLD = 1.2, REST = 8;
export class Driving {
  constructor(G) { this.G = G; G.driving = this; this.t = 0; this.cool = 0; this.used = false; }
  // hold the key; letting go starts over
  controls(dt) {
    const G = this.G, v = G.player.car, on = v && G.I.k('KeyU'); this.cool = Math.max(0, this.cool - dt); if (!on) { this.t = 0; this.used = false; return ''; } if (this.used) return '';
    const no = v.spec.air ? 'That only works for cars and boats. Press <k>F</k> to climb out' : v.health <= 0 ? 'This car is finished' : G.wanted > 0 ? 'Not while the police are after you' : this.cool > 0 ? `You can do that again in ${Math.ceil(this.cool)} seconds` : '';
    if (no) { this.used = true; G.audio.blip(220); G.hud.msg(no, 1.8, 'warn'); return ''; }
    this.t += dt; if (this.t < HOLD) { const n = Math.min(5, Math.floor(this.t / HOLD * 6)); G.hud.msg(`${v.spec.boat ? this.G.missions.cur ? 'Back to open water' : 'Back to the dock' : 'Back to the road'} ${'▪'.repeat(n)}${'▫'.repeat(5 - n)}`, .3); return ''; }
    this.used = true; this.t = 0; if (this.free(v)) { this.cool = REST; G.audio.blip(700); G.hud.msg(v.spec.boat ? G.missions.cur ? 'Back in open water' : 'Back at the dock' : 'Back on the road', 1.8); } else { G.audio.blip(220); G.hud.msg(v.spec.boat ? 'No open water near here' : 'No free road near here', 2, 'warn'); } return '';
  }
  // is there room for this car, a little longer and wider than it is? low = height to start looking from, above the ground
  room(v, q, low) {
    const G = this.G, R = G.R, h = v.spec.half, r = Math.hypot(h[0], h[2]) + 1; for (const o of G.traffic.list) if (o !== v && Math.hypot(o.pos.x - q.x, o.pos.z - q.z) < r + o.spec.half[2]) return false; for (const p of G.people.peds) if (Math.hypot(p.pos.x - q.x, p.pos.z - q.z) < r) return false; for (const p of G.net.peers.values()) if (p.S && Math.hypot(p.pos.x - q.x, p.pos.z - q.z) < r) return false;
    let hit = false; G.phys.intersectionsWithShape({ x: q.x, y: low + .7, z: q.z }, { x: 0, y: Math.sin(q.yaw / 2), z: 0, w: Math.cos(q.yaw / 2) }, new R.Cuboid(h[0] + .3, .5, h[2] + .5), () => { hit = true; return false; }, undefined, undefined, undefined, v.phys.body); return !hit;
  }
  spots(v) {
    const p = v.pos, yaw = Math.atan2(v.fwd.x, v.fwd.z), L = [];
    // in a mission the dock may be the finish, so only move to the nearest open water
    if (v.spec.boat && this.G.missions.cur) { for (let r = 0; r <= 160; r += 8) for (let a = 0; a < (r ? 16 : 1); a++) { const x = p.x + Math.cos(a * .3927) * r, z = p.z + Math.sin(a * .3927) * r; if ([[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]].every(([i, j]) => terrainH(x + i, z + j) < SEA - 1.5)) L.push({ x, z, yaw }); } return L; }
    if (v.spec.boat) { for (const z of [22, 30, 38]) for (const x of [-9, 9, -20, 20, -31, 31]) L.push({ x: PIER.x + x, z: PIER.z1 + z, yaw: 0 }); return L; }
    // the airport is all tarmac, so anywhere free will do
    if (p.x > AIR.x0 && p.x < AIR.x1 && p.z > AIR.z0 && p.z < AIR.z1) { for (let r = 0; r <= 48; r += 6) for (let a = 0; a < (r ? 12 : 1); a++) { const x = p.x + Math.cos(a * .5236) * r, z = p.z + Math.sin(a * .5236) * r; if (x > AIR.x0 + 6 && x < AIR.x1 - 6 && z > AIR.z0 + 6 && z < AIR.z1 - 6) L.push({ x, z, yaw }); } if (L.length) return L; }
    for (const reach of [90, 700]) { const l = lanes(p.x, p.z, yaw, reach); if (l.length) return l; } return L;
  }
  free(v) {
    const q = this.spots(v).find(q => this.room(v, q, v.spec.boat ? SEA : 0)); if (!q) return false;
    const b = v.phys.body, O = { x: 0, y: 0, z: 0 }; b.setTranslation({ x: q.x, y: v.spec.boat ? SEA + .2 : v.spec.w.rad + .1, z: q.z }, true); b.setRotation({ x: 0, y: Math.sin(q.yaw / 2), z: 0, w: Math.cos(q.yaw / 2) }, true); b.setLinvel(O, true); b.setAngvel(O, true);
    v.vel.set(0, 0, 0); v.last?.set(0, 0, 0); v.cur = v.prev = null; v.phys.flipped = 0; v.pos.set(q.x, b.translation().y, q.z); this.G.player.pos.copy(v.pos); this.G.focus.copy(v.pos); return true;
  }
  // wheels throw up what they drive on
  frame(dt) {
    const wet = U.wet.value; if (wet > .5) return; const G = this.G;
    for (const v of G.traffic.list) { const g = v.phys.ground, s = Math.abs(v.speed); if (!g || v.frozen || s < 6 || v.phys.air > 0 || !G.near(v.pos, 70) || Math.random() > dt * (g === 1 ? 5 : 16) * Math.min(2, s / 10)) continue; const f = v.fwd, k = Math.random() < .5 ? .8 : -.8; G.puff(v.pos.x - f.x * 1.6 + f.z * k, v.pos.y - .1, v.pos.z - f.z * 1.6 - f.x * k, { c: DUST[g], a: .3 * (1 - wet * 2), s: .45, gr: 2.2, life: 1.4, vx: v.vel.x * .2, vz: v.vel.z * .2 }); }
  }
}
