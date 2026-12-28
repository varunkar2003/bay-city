// Eating: diners, small shops, carts, machines and snacks. Nobody goes hungry in Bay City: food only ever gives you something.
import * as THREE from 'three'; import { Human } from './people.js'; import { ITEMS, SNACKS, effect, look, fork, dish, foodMat } from './dishes.js'; import { room } from './interiors.js'; import { Street, PLACES } from './foodstreet.js'; import { Holdup } from './holdup.js';
const V3 = THREE.Vector3, clamp = THREE.MathUtils.clamp, ease = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, LIMIT = 5, FLOOR = 300;
const MENU = { diner: ['burger', 'stack', 'ramen', 'supper', 'bowl', 'pie', 'shake', 'coffee'], dash: ['sandwich', 'donut', 'togo', 'choc', 'crisps', 'jerky', 'zip'], dog: ['dog', 'pretzel', 'lemonade'], cod: ['fish', 'taco', 'ice', 'lemonade'] };
const HI = { diner: ['Welcome to the Pelican! Order here, sit anywhere.', 'Table for you? Order at the counter first.', 'Kitchen is hot, coffee is hotter.'], dash: ['Hi. Donuts are fresh. Mostly.', 'Welcome to Nibble & Dash.', 'If you spill it, you bought it.'] };
const num = (v, lo, hi) => typeof v === 'number' && Number.isFinite(v) ? clamp(v, lo, hi) : 0, own = (o, k) => o && typeof o === 'object' && Object.hasOwn(o, k) ? o[k] : 0;

// ----- one person eating one thing -----
const S = new V3(), T = new V3(), D = new V3(), Q = new V3(), E = new V3(), M = new V3(), R = new V3(), O = new V3();
// bend an arm so that the palm arrives at a point in the world
function reach(h, side, to, w) {
  const b = n => h.bone(side + n), up = b('UpperArm'), fo = b('Forearm'), ha = b('Hand'); if (!up || !fo || !ha) return; S.setFromMatrixPosition(up.matrixWorld); E.setFromMatrixPosition(fo.matrixWorld); T.setFromMatrixPosition(ha.matrixWorld); const a = S.distanceTo(E), c = E.distanceTo(T) + .085; D.copy(to).sub(S); const d = clamp(D.length(), Math.abs(a - c) + .03, (a + c) * .995); D.normalize();
  Q.set(side === 'L' ? .55 : -.55, -1, -.15).applyQuaternion(h.group.quaternion); Q.addScaledVector(D, -Q.dot(D)).normalize(); const k = clamp((a * a + d * d - c * c) / (2 * a * d), -1, 1); O.copy(D).multiplyScalar(a * k).addScaledVector(Q, a * Math.sqrt(1 - k * k)); h.point(side + 'UpperArm', side + 'Forearm', O, w); S.add(O).multiplyScalar(-1).add(to); h.point(side + 'Forearm', side + 'Hand', S, w);
}
const X = new V3(1, 0, 0), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();
const CURL = -1;
class Meal {
  // o: root (what the food is drawn in), seat ({ x, z, yaw, px, pz, y } in world metres), bites, gap (seconds for one), loop (never finishes, for guests)
  constructor(h, it, o) { this.h = h; this.it = it; this.o = o; this.t = 0; this.n = 0; const L = look(it.look), add = g => { if (!g) return null; const m = new THREE.Mesh(g, foodMat); m.castShadow = !o.seat; m.visible = false; o.root.add(m); return m; }; this.plated = it.way === 'fork'; this.keep = add(L[0]); this.food = add(L[1]); this.tool = this.plated ? add(fork()[0]) : null; this.tip = this.plated ? new THREE.Mesh(fork()[1], foodMat) : null; if (this.tip) this.tool.add(this.tip); // what is on the fork
    this.grip = o.seat && this.plated ? ['R'] : it.way === 'two' || this.plated || it.look === 'crisps' ? ['R', 'L'] : ['R']; this.hands = {}; this.curl(); this.under = o.seat && it.way !== 'fork' && it.way !== 'sip' ? add(dish()) : null; if (o.seat) { h.eating = true; h.drop = undefined; /* clothes may have changed */ } }
  free() { this.fingers(false); for (const m of [this.keep, this.food, this.tool, this.under]) m?.removeFromParent(); if (this.o.seat) { this.h.eating = false; this.h.model.position.y = 0; } }
  // close the fingers round what is held; the pose they had comes back afterwards
  curl() { for (const s of this.grip) { const h = this.h, a = h.bone(s + 'Finger1'), b = h.bone(s + 'Finger4'); if (!a || !b) continue; const ax = b.position.clone().sub(a.position).normalize(), k = this.plated && s === 'R' ? 1.25 : this.plated ? .25 : .75; this.hands[s] = [1, 2, 3, 4].map(n => { const f = h.bone(s + 'Finger' + n); return f && [f, f.quaternion.clone(), new THREE.Quaternion().setFromAxisAngle(ax, k * CURL)]; }).filter(Boolean); } }
  fingers(on) { for (const s in this.hands) for (const [f, q, c] of this.hands[s]) on ? f.quaternion.copy(c).multiply(q) : f.quaternion.copy(q); }
  get left() { return 1 - this.n / this.o.bites; }
  // moves time on; returns 'bite' at each mouthful and 'done' after the last one
  step(dt) { const { gap, bites, loop } = this.o, u0 = this.t / gap; this.t += dt; const u = this.t / gap; if (this.n < Math.floor(u + .55) && this.n < bites) { this.n++; return 'bite'; } if (u0 < bites && u >= bites) { if (loop) { this.t = -loop * (.5 + Math.random()); this.n = 0; return ''; } return 'done'; } return ''; }
  show(on) { this.on = on; if (!on) for (const m of [this.keep, this.food, this.tool]) if (m) m.visible = false; }
  pose() {
    const h = this.h, { seat, root, gap } = this.o, g = h.group, B = g.quaternion, u = this.t < 0 ? 0 : this.t / gap % 1, up = this.t < 0 ? 0 : ease(u / .3) * (1 - ease((u - .6) / .32)), sip = this.it.way === 'sip', two = this.it.way === 'two', on = this.on !== false;
    if (seat) { const local = g.parent !== h.G.scene; g.position.set(seat.x, FLOOR, seat.z); if (local) g.position.sub(root.position); g.rotation.set(0, seat.yaw, 0); h.pos.set(seat.x, FLOOR, seat.z); h.yaw = seat.yaw; h.model.position.y = 0; h.sit(); g.updateMatrixWorld(true); h.drop ??= FLOOR + .56 - h.bone('Pelvis').getWorldPosition(S).y; h.model.position.y = h.drop; }
    this.fingers(on); g.updateMatrixWorld(true); const W = (v, x, y, z) => v.set(x, y, z).applyQuaternion(B), lip = h.bone('RUpperlip') || h.bone('Head'), at = (m, p, q, s = 1) => { if (!m) return; m.visible = on && s > .02; m.position.copy(p); if (root.isGroup) m.position.sub(root.position); m.quaternion.copy(q); m.scale.setScalar(s); }; lip.getWorldPosition(M); M.add(W(O, .008, h.bone('RUpperlip') ? -.012 : .03, .02)); const base = seat ? FLOOR : h.group.position.y + (h.car ? -.35 : 0); // M: the mouth
    if (this.plated) {
      // the plate is on the table, or in the left hand when standing
      if (seat) R.set(seat.px, FLOOR + seat.y, seat.pz); else { S.setFromMatrixPosition(h.bone('LUpperArm').matrixWorld); R.copy(M).add(W(O, .05, -.36, .22)); } at(this.keep, R, B); at(this.food, R, B, this.left > 0 ? .45 + .55 * this.left : 0); const load = u > .08 && u < .52 && this.t >= 0 && this.n < this.o.bites;
      if (!seat) reach(h, 'L', E.copy(R).add(W(O, .03, -.03, -.03)).clone(), 1); else reach(h, 'L', W(E, .2, .8, .3).add(g.position).setY(FLOOR + .8).clone(), 1); // tip of the fork, then the hand behind it
      const tip = T2.copy(R).add(W(O, -.01 + Math.sin(this.t * 5) * .02 * (1 - up), .06, -.02)).lerp(M, up); const hand = H2.copy(tip).add(W(O, -.075 - .05 * up, .085 - .13 * up, -.07 + .16 * up)); reach(h, 'R', hand, 1); this.tool.visible = on; this.tool.position.copy(tip); if (root.isGroup) this.tool.position.sub(root.position); m4.lookAt(tip, hand, W(O, 0, 1, 0)); this.tool.quaternion.setFromRotationMatrix(m4); this.tip.visible = on && load; return;
    }
    if (this.under) at(this.under, R.set(seat.px, FLOOR + seat.y, seat.pz), B);
    // held in one hand or two; long food points at the mouth, cups tip up
    const long = ['dog', 'taco'].includes(this.it.look), tall = { ice: .07, shake: .1, lemonade: .1, choc: .05, jerky: .06, crisps: .0 }[this.it.look] ?? (sip ? .055 : 0); const rest = seat ? T2.set(seat.px, FLOOR + seat.y + (two ? .16 : .1), seat.pz).add(W(O, two ? 0 : -.1, 0, two ? -.04 : 0)) : T2.copy(M).add(W(O, two ? -.02 : -.14, -.36, .24)); const tilt = sip ? -.95 * up : (tall ? -.35 : -.12) * up, near = H2.copy(M).add(W(O, 0, -Math.cos(tilt) * tall + (sip ? .005 : -.01), .035 + Math.sin(-tilt) * tall + (long ? .055 : sip ? 0 : .012 + (tall ? 0 : .02)))); if (this.it.look === 'crisps') near.add(W(O, 0, -.2, .1)); rest.lerp(near, up); q1.copy(B).multiply(q2.setFromAxisAngle(X, tilt));
    const s = sip ? 1 : clamp(.4 + .6 * this.left, .4, 1); at(this.keep, rest, q1); at(this.food, rest, q1, sip ? 1 : this.left > 0 ? s : 0); const r = two ? .05 : .03; reach(h, 'R', hand2.copy(rest).add(W(O, -r, -.012, -.012)), 1); if (two) reach(h, 'L', hand2.copy(rest).add(W(O, r, -.012, -.012)), 1); else if (seat) reach(h, 'L', W(hand2, .2, .8, .3).add(g.position).setY(FLOOR + .8), 1);
    if (this.it.look === 'crisps' && !seat && !h.car) reach(h, 'L', hand2.copy(M).add(W(O, .02 + .05 * (1 - up), -.03 - .25 * (1 - up), .05 + .12 * (1 - up))), 1);
  }
}
const T2 = new V3(), H2 = new V3(), hand2 = new V3(); const m4 = new THREE.Matrix4();

export class Food {
  static id = 'food';
  static clean(v) { const o = { snacks: {}, shut: {} }; for (const k of SNACKS) { const n = Math.round(num(own(own(v, 'snacks'), k), 0, LIMIT)); if (n) o.snacks[k] = n; } for (const p of PLACES) { const n = num(own(own(v, 'shut'), p.id), 0, 300); if (n > 0) o.shut[p.id] = n; } return o; }
  constructor(G) {
    this.G = G; this.buff = { feet: null, full: null }; this.now = 0; this.slow = 0; this.spare = 0; this.me = null; this.sit = null; this.party = []; this.freeze = true;
    for (const q of PLACES) { const p = { ...q }, kind = p.id.startsWith('dash') ? 'dash' : p.id; p.rows = () => this.rows(kind, p.id); if (!p.outdoor) { p.build = (P, s) => room(P, s, kind, Human); p.hello = HI[kind]; p.closed = () => this.rob.closed(p.id) || ''; } p.m = G.missions.mk(p.c); p.m.position.set(p.x, 1.1, p.z); p.m.scale.set(1.2, 2, 1.2); G.shop.places.push(p); }
    this.street = new Street(G, PLACES); this.rob = new Holdup(this); this.hud = document.createElement('div'); this.hud.id = 'food'; this.hud.style.cssText = 'position:absolute;left:272px;bottom:16px;font-size:14px;display:none;white-space:nowrap'; document.querySelector('#hud').append(this.hud);
  }
  get d() { return this.G.shop.d.food; }
  get busy() { return !!(this.me || this.sit); }
  stats(s) { const { feet, full } = this.buff; if (feet) s.stam *= feet.k; if (full) s.hp += full.k; }

  // ----- buying -----
  rows(kind, id) {
    const shut = this.rob.closed(id); if (shut) return [[shut, 0]]; const inn = this.G.places.in, table = kind === 'diner' && inn?.kind === 'diner'; if (table && !this.table()) return [['Every table is taken', 0]];
    return MENU[kind].map(k => { const it = ITEMS[k], n = this.d.snacks[k] || 0; return it.snack ? [`${it.n} to carry (${n} of ${LIMIT}): ${effect(it)}`, it.c, n < LIMIT && (() => this.stock(k))] : [`${it.n}: ${effect(it, table)}`, it.c, !this.busy && (() => table ? this.dine(k) : this.eat(k))]; });
  }
  bar() { const it = ITEMS.noodles, s = ITEMS.barsoda, G = this.G, low = G.player.hp + this.now < G.stats.hp && !this.busy; return [[`${it.n} (full health)`, it.c, low && (() => this.eat('noodles'))], [`${s.n} (some health)`, s.c, low && (() => this.eat('barsoda'))]]; }
  stock(k) { const S = this.d.snacks; S[k] = Math.min(LIMIT, (S[k] || 0) + 1); this.G.shop.save(); if (!this.told) { this.told = true; this.G.hud.msg('Press <k>Z</k> to eat a snack, also in a car', 3.5); } }

  // ----- what food does -----
  // a weaker bonus never cuts a better one short: it waits in `then` and takes over for the time it has left
  bonus(k, v) { const b = this.buff[k]; if (!b || b.t < 30 || (k === 'feet' ? v.k < b.k : v.k > b.k)) { v.then = b; this.buff[k] = v; } else if (v.t > b.t) { v.then = b.then; b.then = v; } }
  mouthful(it, share) { this.now += (it.hp || 0) * share; this.slow += (it.slow || 0) * share; }
  finish(it, table) { const t = (it.min || 0) * 60; this.now += this.spare; this.spare = 0; if (it.feet) this.bonus('feet', { k: it.feet, t }); if (table && it.full) this.bonus('full', { k: it.full, t }); this.G.addons.emit(it.way === 'sip' ? 'drank' : 'ate', { item: it.id, name: it.n }); }
  sound(it) { const A = this.G.audio, r = Math.random(); if (it.way === 'sip') { A.noise(.16, 1100 + r * 300, 'bandpass', .07); A.tone(230, 130, .09, 'sine', .07); } else if (['crisps', 'taco', 'donut'].includes(it.look)) { A.noise(.09, 2600 + r * 900, 'bandpass', .14); A.noise(.05, 4200, 'highpass', .05); } else A.noise(.08, 700 + r * 500, 'lowpass', .16); }

  // ----- standing up, walking about, or at the wheel -----
  eat(k) { if (this.busy) return false; const it = ITEMS[k], G = this.G, big = it.way === 'fork' || it.way === 'two'; this.me = new Meal(G.player, it, { root: G.scene, bites: 3, gap: it.snack ? .85 : big ? 1.15 : 1.05 }); G.shop.close(); return true; }
  // swallow: you get the rest of it; otherwise it is gone (dropped)
  end(swallow) { const m = this.me; if (!m) return; this.me = null; if (swallow) { this.mouthful(m.it, m.left); this.finish(m.it, false); } m.free(); }
  snack() {
    const G = this.G, p = G.player, S = this.d.snacks, have = SNACKS.filter(k => S[k] > 0); if (p.down || p.swim || G.over || G.shop.at) return; if (!have.length) return G.hud.msg('No snacks. Nibble & Dash sells some to carry', 2); if (this.busy) return;
    const need = G.stats.hp - p.hp - this.now - this.slow, heal = k => (ITEMS[k].hp || 0) + (ITEMS[k].slow || 0), food = have.filter(k => !ITEMS[k].feet).sort((a, b) => heal(b) - heal(a)); // the biggest one that is not wasted, or a drink for tired legs
    const k = need > 3 && (food.find(k => heal(k) <= need + 6) || food.at(-1)) || have.includes('zip') && !this.buff.feet && 'zip'; if (!k) return G.hud.msg(have.includes('zip') ? 'Save it for later: you already have quick feet' : 'You feel great. Save it for later', 2); if (!--S[k]) delete S[k]; G.shop.save(); this.eat(k);
  }

  // ----- at a table -----
  table() { const r = this.G.places.in; if (!r?.seats) return null; const n = 1 + this.friends().length, L = r.seats.filter(t => !t.by); return L.find(t => t.at.length >= n) || L[0]; }
  friends() { const L = this.G.friends?.with; return Array.isArray(L) ? L.filter(h => h && h.group && !h.dead && !h.down) : []; }
  dine(k) { const G = this.G, r = G.places.in, t = this.table(); if (!t || this.busy) return; t.by = G.player; this.spare = 0; this.sit = { r, t, k, s: 'in', w: 0, hurt: G.player.lastHurt }; G.shop.close(); G.places.fade.style.opacity = 1; G.addons.take(this); }
  begin() {
    const s = this.sit, G = this.G, { r, t } = s, it = ITEMS[s.k], p = G.player; s.s = 'eat'; p.aiming = p.crouch = false; p.teleport(r.x + t.stand[0], FLOOR + .05, r.z + t.stand[1], t.at[0].yaw); p.cur = p.prev = null; p.mv.set(0, 0, 0); p.want = undefined;
    const seat = q => ({ ...q, x: r.x + q.x, z: r.z + q.z, px: r.x + q.px, pz: r.z + q.pz }); this.party = [p, ...this.friends()].slice(0, t.at.length).map((h, i) => new Meal(h, it, { root: G.scene, seat: seat(t.at[i]), bites: 6, gap: 1.3 + i * .13 })); G.audio.noise(.1, 3000, 'bandpass', .06); G.audio.tone(1800, 1700, .12, 'sine', .04); G.places.fade.style.opacity = 0; if (r.staff) G.life.say(r.staff, 'Enjoy!');
  }
  leave() { const s = this.sit, G = this.G; if (!s) return; this.spare = 0; for (const m of this.party) { const h = m.h, i = this.party.indexOf(m); m.free(); if (i) { h.pos.set(s.r.x + s.t.stand[0] * .75, FLOOR, s.r.z + s.t.stand[1] + i * .7); h.place(); } } this.party = []; s.t.by = null; this.sit = null; G.places.fade.style.opacity = 0; const p = G.player; if (s.s !== 'in' && !p.down && !p.car && p.pos.y > 250) { p.cur = p.prev = null; p.pos.set(s.r.x + s.t.stand[0], FLOOR, s.r.z + s.t.stand[1]); p.yaw = p.want = G.camYaw = s.r.z + s.t.stand[1] < s.r.use.z + 1 ? 0 : Math.PI; G.camPitch = .1; p.place(); } G.cl = undefined; }
  modal(dt) {
    const s = this.sit, G = this.G, p = G.player; if (!s || G.places.in !== s.r) { G.addons.drop(); return ''; } s.w += dt; if (s.s === 'in') { if (s.w > .3) this.begin(); return ''; }
    const me = this.party[0]; if (p.lastHurt < .5 && s.w > .6) { G.hud.msg('You were interrupted', 1.5, 'warn'); G.addons.drop(); return ''; } const skip = G.I.hit('KeyE');
    if (skip || s.s === 'out') { if (s.s !== 'out') { this.mouthful(me.it, me.left); this.finish(me.it, true); s.s = 'out'; } G.addons.free(this); this.leave(); return ''; }
    for (const m of this.party) { const e = m.step(dt); if (m !== me) continue; if (e === 'bite') { this.mouthful(m.it, 1 / m.o.bites); this.sound(m.it); } if (e === 'done') { this.finish(m.it, true); s.s = 'out'; } } return `<k>E</k> Finish your ${me.it.way === 'sip' ? 'drink' : 'meal'}`;
  }
  cancel() { this.leave(); }

  controls(dt) {
    const G = this.G, I = G.I, p = G.player; if (I.hit('KeyZ')) this.snack(); let hint = '';
    if (this.me) { if (!G.missions.hint) { if (I.hit('KeyE')) this.end(true); else hint = `<k>E</k> Finish the ${this.me.it.way === 'sip' ? 'drink' : 'food'}`; } return hint; }
    const m = !p.car && !p.down && !G.places.in && !G.missions.hint && this.street.near(p.pos); if (m) { hint = `<k>E</k> Buy a soda, $${ITEMS.soda.c}`; if (I.hit('KeyE') && G.shop.buy(ITEMS.soda.c)) { G.audio.thud(.4); this.eat('soda'); } } return hint;
  }
  frame(dt) {
    const G = this.G, p = G.player, top = G.stats.hp; this.street.frame(dt); this.rob.frame(dt);
    // at a table, health above the maximum is kept until the meal raises that maximum
    if (this.now > 0) { if (p.hp > 0) { if (this.sit) this.spare += Math.max(0, p.hp + this.now - top); p.hp = Math.min(top, p.hp + this.now); } this.now = 0; } if (this.slow > 0) { const n = Math.min(this.slow, dt * 2.6, this.sit ? Math.max(0, top - p.hp) : 9); this.slow -= n; if (p.hp <= 0) this.slow = 0; else p.hp = Math.min(top, p.hp + n); }
    if (p.hp <= 0 || G.over) { this.buff.feet = this.buff.full = null; this.slow = 0; } for (const k in this.buff) { let b = this.buff[k]; for (let q = b; q; q = q.then) q.t -= dt; while (b && b.t <= 0) b = b.then; this.buff[k] = b || null; }
    const m = this.me; if (m) { const e = m.step(dt), car = p.car; if (p.down || p.hp <= 0 || G.over || G.story.scene || p.swim) this.end(false); else if (p.aiming || p.punchT > 0 || m.car !== undefined && m.car !== car) this.end(true); else { m.car = car; if (e === 'bite') { this.mouthful(m.it, 1 / m.o.bites); this.sound(m.it); } if (e === 'done') { this.end(true); } else { m.show(p.meshes[0].visible); m.pose(); } } }
    for (const q of [...this.party]) if (q.h.dead) { q.free(); this.party.splice(this.party.indexOf(q), 1); } else q.pose(); const r = G.places.in; if (r?.seats) this.guests(r, dt); this.line(dt);
  }
  // guests at the tables, shoppers and the cook
  guests(r, dt) {
    for (const h of r.people) { if (!h.own || h.own === 'held') continue; h.w += dt; if (h.own === 'eat') { const m = h.meal ||= new Meal(h, ITEMS[['ramen', 'burger', 'coffee', 'pie', 'bowl', 'stack'][r.people.indexOf(h) % 6]], { root: r.g, seat: { ...h.at, x: r.x + h.at.x, z: r.z + h.at.z, px: r.x + h.at.px, pz: r.z + h.at.pz }, bites: 9, gap: 2.4 + (h.w % 1), loop: 6 }); m.step(dt); m.pose(); continue; }
      h.locomotion(0, dt); h.group.position.set(...h.local); h.group.rotation.y = h.yaw + Math.sin(h.w * .31) * .16; h.group.updateMatrixWorld(true); const s = Math.sin(h.w * (h.own === 'cook' ? 4 : .9)), c = Math.cos(h.w * (h.own === 'cook' ? 4 : .7)); if (h.own === 'cook') { this.G.life.arm(h, 'R', [-.2, -.7, .6], [.1 + s * .25, -.15, .9 + c * .1]); this.G.life.arm(h, 'L', [.3, -.8, .4], [-.1, 0, .9]); } else { this.G.life.arm(h, 'R', [-.2, -.6 + Math.max(0, s) * .5, .5], [.05, .2 + s * .2, .9]); this.G.life.arm(h, 'L', [.15, -1, .1], [-.1, -.6, .6]); } }
  }
  // friends are posed by their own feature too, so sit them down again just before the picture is taken
  shot(cam, dt) {
    const s = this.sit; if (!s || s.s !== 'eat') return false; for (let i = 1; i < this.party.length; i++) this.party[i].pose(); const { r, t } = s, a = Math.sin(s.w * .16) * .35, q = this.party[0].o.seat; cam.position.set(r.x + t.cam[0], FLOOR + t.cam[1], r.z + t.cam[2] - .4 + a); T2.set((q.x + r.x + t.at[1].x) / 2, FLOOR + .98, (q.z * 2 + r.z + t.at[1].z) / 3); cam.lookAt(T2); cam.fov = 44; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); return true;
  }
  line(dt) { if ((this.lt = (this.lt || 0) - dt) > 0) return; this.lt = .25; const { feet, full } = this.buff, t = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, n = SNACKS.reduce((a, k) => a + (this.d.snacks[k] || 0), 0), L = []; if (feet) L.push(`Quick feet ${t(feet.t)}`); if (full) L.push(`Well fed +${full.k} ${t(full.t)}`); if (this.slow > 1 && this.G.player.hp < this.G.stats.hp) L.push('Healing'); if (n) L.push(`<k>Z</k>Snacks ${n}`); const h = this.G.hud.keys(L.join(' &nbsp; ')); if (h !== this.h_) { this.h_ = h; this.hud.innerHTML = h; this.hud.style.display = h ? 'block' : 'none'; } }
}
