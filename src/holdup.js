// Holding up a small shop: aim at the clerk, keep aiming while the till is emptied, then get away. Nobody has to be hurt.
import * as THREE from 'three';
const V3 = THREE.Vector3, STEPS = 7, GAP = 1.15, SHUT = 300, WAIT = 22;
export class Holdup {
  constructor(F) { this.F = F; this.G = F.G; this.on = null; this.luck = Math.random; this.v = new V3(); this.q = new V3(); }
  get shut() { return this.F.d.shut; }
  closed(id) { const t = this.shut[id], o = this.on; return t > 0 && !(o?.k === 'till' && o.r.p.id === id) && `Closed after a robbery. Open again in ${Math.ceil(t / 60)} minute${t > 60 ? 's' : ''}`; }
  aimed(h) { const G = this.G; if (!G.player.aiming) return false; const o = G.cam.position, d = G.cam.getWorldDirection(this.v), c = this.q.set(h.pos.x, h.pos.y + 1.15, h.pos.z).sub(o), k = c.dot(d); if (k < 0 || k > 12) return false; c.addScaledVector(d, -k); return Math.hypot(c.x, c.z) < .5 && Math.abs(c.y) < .85; }
  // the button under the counter: two stars, and the shop shuts to you
  alarm(why) { const G = this.G, o = this.on; if (o.k === 'alarm') return; o.k = 'alarm'; o.t = WAIT; o.ring = 0; if (G.wanted < 2) G.crime(2 - G.wanted); this.shut[o.r.p.id] = SHUT; G.shop.close(); G.shop.save(); G.hud.msg(why, 3, 'warn'); if (o.cash) G.addons.emit('robbed', { place: o.r.p.id, cash: o.cash }); }
  stop() { const o = this.on; if (!o) return; this.on = null; this.G.hud.obj(''); const h = o.r.staff; if (h) h.own = null; }
  frame(dt) {
    const G = this.G, S = this.shut; for (const k in S) if ((S[k] -= dt) <= 0) delete S[k]; const r = G.places.in, o = this.on, p = G.player;
    if (o && (r !== o.r || G.over)) { const away = !G.over; if (away) { if (o.k !== 'alarm') this.alarm('The alarm is ringing. Run!'); G.spot = null; /* the search starts at the door, not up in the room */ } this.stop(); return; }
    if (!r?.till) return; const h = r.staff, fired = p.shootT > 0;
    if (!o) { if (G.missions.cur || !this.aimed(h) || S[r.p.id] > 0) { if (fired && !(S[r.p.id] > 0)) { this.begin(r); this.alarm('The clerk hit the alarm. Get out!'); } return; } this.begin(r); if (this.luck() < .14) { G.life.say(h, 'No. I have rent to pay too!'); this.alarm('The clerk hit the alarm instead. Get out!'); } else G.life.say(h, 'Okay, okay! Take it easy!'); return; }
    // while the stars are fresh nobody forgets about you just because you stay inside
    if (G.wanted > 0) { G.evT = 0; if (G.spot) G.spot.t = 40; } o.w += dt; const y = Math.atan2(p.pos.x - h.pos.x, p.pos.z - h.pos.z); h.yaw += Math.atan2(Math.sin(y - h.yaw), Math.cos(y - h.yaw)) * Math.min(1, dt * 6); h.locomotion(0, dt); h.group.position.set(...h.local); h.group.rotation.y = h.yaw; h.group.updateMatrixWorld(true);
    if (o.k === 'alarm') { o.t -= dt; if ((o.ring -= dt) <= 0) { o.ring = .5; G.audio.tone(1250, 900, .4, 'square', .05); } this.hands(h, o, 0); G.hud.obj(`Get out of the shop <em class="${o.t < 10 ? 'low' : ''}">0:${String(Math.max(0, Math.ceil(o.t))).padStart(2, '0')}</em>`); if (o.t <= 0 && !G.over) { this.stop(); G.wasted(true); } return; }
    if (fired) return this.alarm('The clerk hit the alarm. Get out!'); const aim = this.aimed(h); o.slack = aim ? 0 : o.slack + dt; if (o.slack > 3.2) { G.life.say(h, 'Ha! I pressed the button.'); return this.alarm('You looked away and the clerk hit the alarm. Get out!'); }
    if (aim) o.t += dt; const u = o.t < 1.2 ? 0 : (o.t - 1.2) / GAP % 1; this.hands(h, o, aim ? Math.sin(u * Math.PI) : 0); if (o.t > 1.2 + GAP * (o.n + 1)) { o.n++; const c = 45 + Math.round(this.luck() * 45); o.cash += c; G.pay(c); if (o.n === 1) { this.shut[r.p.id] = SHUT; G.shop.save(); } /* from the first dollar, so reloading does not undo it */ G.audio.cash(); G.audio.noise(.12, 2400, 'highpass', .1); if (o.n === 3) G.life.say(h, 'It is mostly coins, I swear.'); if (o.n >= STEPS) { G.life.say(h, 'That is everything. Please go.'); return this.alarm(`You got $${o.cash}. The alarm is ringing!`); } }
    G.hud.obj(`${aim ? 'Keep aiming at the clerk' : 'Aim at the clerk again'} <em class="${aim ? '' : 'low'}">$${o.cash}</em>`);
  }
  begin(r) { this.on = { r, k: 'till', t: 0, w: 0, n: 0, cash: 0, slack: 0 }; r.staff.own = 'held'; this.G.shop.close(); }
  // both hands up; the right one goes down to the till and back with u
  hands(h, o, u) { const s = Math.sin(o.w * 13) * .03, m = (a, b) => a + (b - a) * u, L = this.G.life; L.arm(h, 'L', [.75, .3 + s, .2], [.05, 1, .1]); L.arm(h, 'R', [m(-.75, -.25), m(.3 - s, -.7), m(.2, .6)], [m(-.05, .1), m(1, -.2), m(.1, .95)]); }
}
