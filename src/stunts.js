// Stunt jumps with a slow, side-on view and saved records, and small rewards for driving with style anywhere in the city.
import { blockPos, roadPos, EDGE, CURB } from './layout.js';
import { num, own, clamp, money, popup, near } from './minigame.js';
import * as THREE from 'three';
const V3 = THREE.Vector3, PI = Math.PI, STATIC = 0xffff0001, SLOW = .35;
// a car goes up a ramp towards its own front (yaw), from `run` metres back; the ones with `old` have always been there
export const RAMPS = [
  { id: 'leap', name: 'Ring Leap', x: roadPos(2), z: -EDGE - 10.5, yaw: PI, L: 14, H: 4.6, W: 6, y: 0, run: 130 },
  { id: 'hop', name: 'Runway Hop', x: EDGE + 11, z: roadPos(1), yaw: PI / 2, L: 14, H: 4.6, W: 6, y: 0, run: 130 },
  { id: 'final', name: 'Short Final', x: 686, z: -60, yaw: PI, L: 18, H: 5.2, W: 7, y: .02, run: 110 },
  { id: 'jet', name: 'Jet Jump', x: 610, z: -21, yaw: PI / 2, L: 18, H: 5.4, W: 7, y: .02, run: 130 },
  { id: 'sand', name: 'Sandbar', x: 215, z: EDGE + 7.8, yaw: PI / 2, L: 14, H: 3.8, W: 6, y: 0, run: 130 },
  { id: 'yard', name: 'Builder\'s Yard', x: blockPos(5) + 4, z: blockPos(5), yaw: PI / 2, L: 16, H: 4.6, W: 6, y: CURB, run: 33, old: 1 },
  { id: 'twin', name: 'Twin Ramps', x: blockPos(5) - 22, z: blockPos(5) - 14, yaw: 0, L: 12, H: 3, W: 5, y: CURB, run: 36, old: 1 },
  { id: 'lot', name: 'Back Lot', x: blockPos(0), z: blockPos(1), yaw: 0, L: 14, H: 3.6, W: 5, y: CURB, run: 38, old: 1 }];
for (const r of RAMPS) { r.fx = Math.sin(r.yaw); r.fz = Math.cos(r.yaw); }

export class Stunts {
  static id = 'stunts';
  static clean(v) { const o = {}; for (const r of RAMPS) { const q = own(v, r.id), score = Math.round(num(own(q, 'score'), 0, 1e5)); if (score) o[r.id] = { score, dist: num(own(q, 'dist'), 0, 500) }; } return o; }
  constructor(G) { this.G = G; this.ramps = RAMPS; this.fly = this.combo = this.pend = null; this.t = this.dr = this.dp = this.calm = this.air = 0; for (const r of RAMPS) if (!r.old) G.world.ramp(r.x, r.z, r.yaw, r.L, r.H, r.W, r.y); }
  get d() { return this.G.shop.d.stunts; }
  get count() { return Object.keys(this.d).length; }
  blips() { const p = this.G.player.pos, L = []; for (const r of RAMPS) if (near(r, p, 260)) L.push({ x: r.x, z: r.z, c: this.d[r.id] ? '#8f959c' : '#ffb02e' }); return L; }
  // the ramp under a car that is heading up it
  under(v) { const p = v.pos; for (const r of RAMPS) { const dx = p.x - r.x, dz = p.z - r.z; if (dx * dx + dz * dz > 170) continue; const al = dx * r.fx + dz * r.fz, la = dx * r.fz - dz * r.fx; if (Math.abs(la) < r.W / 2 + .4 && al > 0 && al < r.L / 2 + 3 && v.vel.x * r.fx + v.vel.z * r.fz > 10) return r; } return null; }

  frame(dt) {
    const G = this.G, v = G.player.car; this.t += dt; if (!v || v.spec.boat || v.spec.air || G.over || v.health <= 0) { if (this.fly) this.land(null); this.lose(); this.on = null; this.dr = this.air = 0; this.pend = null; this.slow(false); return; }
    const B = v.phys, up = B.grounded > 0; if (this.last !== v) { this.last = v; this.hp = v.health; } const hurt = this.hp - v.health; this.hp = v.health; if (hurt > 12) this.lose(true);
    if (this.fly) return this.flight(v, dt, hurt); const r = this.under(v); if (r && up) { this.on = r; this.onT = this.t; }
    if (this.on && !up && this.t - this.onT < .25) { const w = v.pos; this.fly = { r: this.on, v, x: w.x, z: w.z, y: w.y, t: 0, top: 0, spin: 0, hurt: 0, down: 0, side: 0 }; this.on = null; this.air = 0; this.slow(!G.net.on); G.audio.noise(.8, 500, 'bandpass', .2); return; } if (this.on && this.t - this.onT > .3) this.on = null;
    this.style(v, dt, up, hurt);
  }
  slow(on) { if (on === !!this.slowed) return; this.slowed = on; this.G.slow = on ? SLOW : 1; }

  // ----- in the air -----
  flight(v, dt, hurt) {
    const f = this.fly, G = this.G, w = v.phys.body.angvel(), p = v.pos; f.t += dt; if (!f.dist || f.wait > .5) f.hurt += Math.max(0, hurt); /* the landing itself, not what is driven into later */ if (G.net.on || f.v !== v) this.slow(false); if (f.v !== v) return this.land(null);
    if (!f.dist) { f.top = Math.max(f.top, p.y - f.y); f.spin += Math.hypot(w.x, w.y, w.z) * dt; const touch = v.phys.grounded >= 2 || Math.abs(v.vel.y) < .8 && f.t > .5 && p.y < f.y; f.down = touch ? f.down + dt : 0; if (f.down > .08 && f.t > .2 || f.t > 6) { f.dist = Math.max(.1, Math.hypot(p.x - f.x, p.z - f.z)); f.wait = .8; this.slow(false); } return; }
    if ((f.wait -= dt) <= 0) this.land(v);
  }
  land(v) {
    const f = this.fly, G = this.G; this.fly = null; this.slow(false); if (!v || f.t > 6.8) return; const spin = Math.max(0, f.spin * 57.3 - 45), clean = v.phys.upY > .7 && f.hurt < 18, score = Math.round((f.dist * 10 + f.top * 25 + spin * .7) * (clean ? 1 : .4)), r = f.r, o = this.d[r.id]; if (f.dist < 7) return;
    const txt = `${f.dist.toFixed(1)} m far, ${(f.top + r.H * .5).toFixed(1)} m up${spin > 60 ? `, ${Math.round(spin / 10) * 10}° of spin` : ''}`; G.addons.emit('stunt', { score, id: r.id, clean }); if (!clean) { G.hud.big_('Rough landing', txt, 'bad'); return; }
    let pay = 0; if (!o) pay = 500; else if (score > o.score * 1.02) pay = 100; if (!o || score > o.score) { this.d[r.id] = { score, dist: f.dist }; G.shop.save(); } if (pay) { G.pay(pay); G.audio.cash(); G.skills?.gain('drive', o ? .4 : 3); } const all = !o && this.count === RAMPS.length; if (all) G.pay(5000);
    G.hud.big_(all ? 'Every jump landed' : pay ? r.name : 'Clean landing', `${txt}<br>${score} points${pay ? `, +${money(pay + (all ? 5000 : 0))}` : `, your best is ${this.d[r.id].score}`}${o ? '' : ` &nbsp; Jumps ${this.count} of ${RAMPS.length}`}`, pay ? 'win' : 'mis'); for (const h of G.friends?.with || []) G.life.say(h, 'We were flying!');
  }
  // from the side the view is clear on, moving along with the car
  shot(cam, dt) {
    const f = this.fly, G = this.G; if (!f || f.dist && f.wait < .35) { this.cam = 0; return false; } const v = f.v, p = v.group.position, r = f.r, O = this._o ||= new V3(), D = this._d ||= new V3(); O.set(p.x, p.y + .6, p.z); const free = s => { D.set(r.fz * s * 12 + r.fx * 4, 1.6, -r.fx * s * 12 + r.fz * 4); const L = D.length(); D.divideScalar(L); const h = G.phys.castRay(new G.R.Ray(O, D), L, true, undefined, STATIC, undefined, v.phys.body, c => !c.parent()?.isDynamic()); return h ? h.timeOfImpact - .4 : L; };
    f.side ||= free(1) >= free(-1) ? 1 : -1; const L = Math.max(3, free(f.side)), C = this._c ||= new V3(); C.copy(O).addScaledVector(D, L); C.y = Math.max(C.y, 1); if (!this.cam) { this.cam = 1; this.k = L; cam.position.copy(C); } else cam.position.lerp(C, 1 - Math.exp(-14 * dt / (G.slow || 1))); cam.lookAt(O); cam.fov = 48; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); return true;
  }

  // ----- driving with style -----
  style(v, dt, up, hurt) {
    const B = v.phys, sp = Math.hypot(v.vel.x, v.vel.z), G = this.G; if (this.combo && (this.combo.t -= dt) <= 0) this.cash();
    const a = B.drift !== undefined ? Math.abs(B.drift) : Math.atan2(Math.abs(B.lateral || 0), Math.abs(v.speed)) * 57.3; if (hurt > 12) this.dr = 0; /* a hard handbrake turn alone can cost a little */ if (a > 13 && a < 110 && sp > 9 && B.grounded > 1) { this.dr += dt; this.calm = 0; } else if (this.dr && (this.calm += dt) > .35) { if (this.dr > .55) this.award('Drift', Math.min(20, this.dr * 8)); this.dr = 0; }
    if (!up) { if (!this.air) { this.y0 = this.y1 = v.pos.y; this.hp0 = v.health; } this.air += dt; this.y1 = Math.max(this.y1, v.pos.y); } else { if (this.air > .75 && this.air < 6 && B.upY > .6 && this.y1 - v.pos.y > .8 && this.hp0 - v.health < 6) this.award(`Air ${this.air.toFixed(1)} s`, Math.min(20, this.air * 8)); this.air = 0; }
    const q = this.pend; if (q && (q.t -= dt) <= 0) { this.pend = null; if (q.hp - v.health < 1) this.award('Near miss', 5); } if (sp < 13 || this.pend) return; const f = v.fwd;
    for (const o of G.traffic.list) { if (o === v || !o.driver || o.spec.boat || o.spec.air || this.t - (o.miss ?? -9) < 6) continue; const dx = o.pos.x - v.pos.x, dz = o.pos.z - v.pos.z; if (dx * dx + dz * dz > 30 || Math.abs(dx * f.x + dz * f.z) > 3 || Math.abs(o.pos.y - v.pos.y) > 1.5) continue; const w = Math.abs(o.fwd.x * f.x + o.fwd.z * f.z), gap = Math.abs(dx * f.z - dz * f.x) - v.spec.half[0] - o.spec.half[0] * w - o.spec.half[2] * Math.sqrt(Math.max(0, 1 - w * w)); if (gap > 1.05 || gap < -.2 || Math.hypot(v.vel.x - o.vel.x, v.vel.z - o.vel.z) < 11) continue; o.miss = this.t; this.pend = { t: .35, hp: v.health }; return; }
  }
  award(name, n) { const c = this.combo ||= { n: 0, sum: 0, t: 0 }; c.n++; c.sum += n; c.t = 3; popup(name, c.n > 1 ? `x${c.n}` : '', 1.6); this.G.audio.blip(620 + Math.min(6, c.n) * 70); }
  lose(show) { if (!this.combo) return; if (show && this.combo.n > 1) popup('Combo lost', '', 1.2); this.combo = null; }
  cash() { const c = this.combo, G = this.G; this.combo = null; const got = G.skills.street(Math.round(Math.min(60, c.sum * (1 + .25 * (c.n - 1))))); if (got) { G.skills.gain('drive', got * .012); popup(`+${money(got)}`, c.n > 1 ? `${c.n} in a row` : '', 1.4); } }
}
