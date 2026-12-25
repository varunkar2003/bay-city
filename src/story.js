// The story: six linked chapters built from small steps (scenes, places to reach, cars to take, people to beat).
import * as THREE from 'three'; import { Human } from './people.js'; import { Vehicle } from './vehicles.js'; import { HALF, HW, CURB, SEA, AIR, PIER, blockPos, roadPos, hwPath, LINKS } from './layout.js';
const V3 = THREE.Vector3, near = (a, b, r) => Math.hypot(a.x - b.x, a.z - b.z) < r, $ = s => document.querySelector(s);
const WHO = { mara: ['Mara Finch', 'Female_Adult_05'], dez: ['Dez', 'Male_Adult_05'], lin: ['Lin Okada', 'Business_Female_01'], crane: ['Victor Crane', 'Business_Male_02'] };
const HOME = { x: blockPos(3) + 24, z: blockPos(3) + 40.5 }, WEAR = { x: blockPos(4) - 15, z: blockPos(2) + 40.4 }, SHOP = { x: blockPos(2) + 15, z: blockPos(3) + 44 }, YARD = { x: blockPos(2) + 21, z: blockPos(3) + 40.3 }, DOCK = { x: PIER.x, z: PIER.z1 - 6 }, GATE = { x: 484, z: -158 }, PLAZA = { x: blockPos(4), z: blockPos(3) };
export const CHAPTERS = [
  { name: 'New in Town', at: HOME, who: 'mara', pay: 1000, steps: [
    { scene: [['mara', 'You made it. I was starting to think the bus drove into the sea.'], ['you', 'Mara. It has been a while.'], ['mara', 'Six years. The shop is still mine, for now. A man called Victor Crane wants the whole block.'], ['mara', 'My delivery van is parked down the road. Bring it to the shop and we can talk properly.']] },
    { take: 'van', x: roadPos(5) + 7.4, z: blockPos(4) - 6, yaw: 0, paint: 0xe9e9e6, text: 'Get Mara\'s van' }, { drive: { x: WEAR.x, z: WEAR.z + 5 }, text: 'Drive the van to Finch Outfitters' },
    { scene: [['mara', 'Not a scratch. Well, not many.'], ['you', 'So who is Crane?'], ['mara', 'He lends money to people who cannot pay it back, then takes what they own. I signed one of his papers.'], ['mara', 'Go and see Dez at Bay Customs. Tell him I sent you.']], who: 'mara', at: WEAR }] },
  { name: 'Repossession', at: YARD, who: 'dez', pay: 2500, steps: [
    { scene: [['dez', 'Mara\'s friend, right? She says you can drive.'], ['you', 'I can drive.'], ['dez', 'Crane took a car from me last month. An Aurion. It sits in his lot on the west side with an alarm on it.'], ['dez', 'I want it back. The police will not see it my way, so lose them before you come here.']] },
    { take: 'concept', x: blockPos(0) + 4, z: blockPos(1) + 6, yaw: 1.2, paint: 0xe07a08, text: 'Take the Aurion from Crane\'s lot', stars: 2 }, { lose: 1, text: 'Lose the police' }, { drive: SHOP, text: 'Bring the Aurion to Bay Customs' },
    { scene: [['dez', 'There she is. I missed that sound.'], ['you', 'Crane will know it was you.'], ['dez', 'Good. He moves his cash by sea. There are crates off the pier tonight, and nobody watching them.']], who: 'dez', at: YARD }] },
  { name: 'Low Tide', at: DOCK, who: 'dez', pay: 4000, steps: [
    { scene: [['dez', 'Three crates, floating past the pier. His crew picks them up at dawn.'], ['you', 'And we pick them up now.'], ['dez', 'Take one of the boats at the dock. Drive right over a crate and hook it.']] },
    { boat: 1, text: 'Board a boat at the dock' }, { collect: [[-70, 560], [90, 640], [215, 545]], text: 'Pick up the crates' }, { drive: { x: PIER.x, z: PIER.z1 + 24 }, r: 14, text: 'Bring the crates back to the dock', boatToo: 1 },
    { scene: [['dez', 'This is more than money. Look, receipts. Names, dates, every shop he has squeezed.'], ['you', 'Who wrote them?'], ['dez', 'His accountant. Lin Okada. Mara says she lands tonight and wants out.']], who: 'dez', at: DOCK }] },
  { name: 'Arrivals', at: { x: WEAR.x + 6, z: WEAR.z }, who: 'mara', pay: 5000, steps: [
    { scene: [['mara', 'Lin called me. She has the ledger, the real one, and Crane knows it.'], ['mara', 'She is at the airport. Take the exit off the highway and bring her to the safehouse.'], ['you', 'And if Crane\'s people are there first?'], ['mara', 'Then drive faster than they do.']] },
    { meet: 'lin', ...GATE, text: 'Pick up Lin at the airport terminal' }, { scene: [['lin', 'You are Mara\'s friend? Then please, go. He owns two officers and they are looking for me.']], who: 'lin', at: GATE },
    { stars: 3, lose: 1, text: 'Lose Crane\'s police', car: 1 }, { drive: { x: HOME.x - 8, z: HOME.z + 5 }, text: 'Take Lin to the safehouse' },
    { scene: [['lin', 'It is all in here. Every loan, every threat, every payment to the police.'], ['you', 'Will that be enough?'], ['lin', 'Not without his signature. He keeps the originals with him, at the plaza, with five armed men.']], who: 'lin', at: HOME }] },
  { name: 'Hostile Takeover', at: { x: HOME.x + 4, z: HOME.z }, who: 'lin', pay: 7000, steps: [
    { scene: [['lin', 'Five guards around the monument. They will shoot when they see you.'], ['you', 'Then I will see them first.'], ['lin', 'Use cover. Crouch behind the benches and cars, and buy something better than a pistol if you can.']] },
    { fight: [[-9, -9], [9, -8], [-11, 6], [10, 9], [0, 12]], ...PLAZA, text: 'Deal with Crane\'s guards at the plaza' }, { go: { x: PLAZA.x - 6, z: PLAZA.z + 9.5 }, r: 3, text: 'Pick up the signed contracts' },
    { scene: [['crane', 'You are the one who has been stealing from me.'], ['you', 'Returning things, mostly.'], ['crane', 'Keep the paper. I have a plane waiting, and a much faster car than yours.']], who: 'crane', at: { x: PLAZA.x - 8, z: PLAZA.z + 20 } }] },
  { name: 'Last Flight Out', at: { x: SHOP.x + 14, z: YARD.z }, who: 'dez', pay: 15000, steps: [
    { scene: [['dez', 'Crane is on the ring highway. One lap to throw off anyone behind him, then the airport.'], ['you', 'Then he does not get to finish the lap.'], ['dez', 'Take mine. Ram him, shoot his tyres, I do not mind. Just stop that car.']] },
    { take: 'hypercar', x: roadPos(6) + 7.4, z: blockPos(6) - 8, yaw: 0, paint: 0x0b3f8f, text: 'Get Dez\'s Null Zero' }, { chase: 1, text: 'Stop Crane\'s car on the highway' },
    { scene: [['crane', 'All right! All right. You have the ledger, you have the contracts. What do you want?'], ['you', 'The block. Signed back to everyone you took it from.'], ['mara', 'It is over, Victor. Half the city is going to read that ledger tomorrow.'], ['mara', 'Come by the shop later. Your next outfit is on the house. Welcome home.']], who: 'mara', also: 'crane', here: 1 }] }];

export class Story {
  constructor(G) { this.G = G; this.m = G.missions.mk('#ffe14d'); this.m.scale.set(1.3, 2.4, 1.3); this.cast = {}; this.foes = []; this.crates = []; this.place(); }
  get n() { return this.G.shop.d.story; }
  get list() { return CHAPTERS; }
  get ch() { return CHAPTERS[this.n]; }
  place() { const c = this.ch; this.m.visible = !!c; if (c) this.m.position.set(c.at.x, CURB + 1.2, c.at.z); }
  blip() { return this.ch ? [{ x: this.ch.at.x, z: this.ch.at.z, c: '#ffe14d', sq: 1 }] : []; }
  person(id, x, z, yaw = 0) { const G = this.G; let h = this.cast[id]; if (!h) { h = this.cast[id] = new Human(G, WHO[id][1]); h.g_ = 0; h.w = Math.random() * 9; } h.pos.set(x, G.life.ground(x, z), z); if (Math.abs(x - PIER.x) < 2.5 && z > PIER.z0 && z < PIER.z1) h.pos.y = .25; h.yaw = yaw; h.group.visible = true; h.place(); return h; }
  clear() { for (const k in this.cast) this.cast[k].remove(); this.cast = {}; for (const h of this.foes) h.gone = true; this.foes = []; for (const c of this.crates) this.G.scene.remove(c.m); this.crates = []; if (this.car && !this.car.dead) { this.car.keep = false; this.car.touched = true; } if (this.prey && !this.prey.dead) { this.prey.keep = false; this.prey.touched = true; this.prey.driver = this.prey.driver === 'npc' ? null : this.prey.driver; this.prey.ai = null; } this.car = this.prey = null; this.scene = null; $('#cine').className = ''; }
  start() { const G = this.G, c = this.ch; if (!c) return; G.missions.cur = { id: 'story', time: 1e9, s: c, pay: c.pay }; this.i = -1; G.hud.big_(c.name, 'Chapter ' + (this.n + 1) + ' of ' + CHAPTERS.length, 'mis'); this.next(); }
  over(win) { this.clear(); if (win) { this.G.shop.d.story++; this.G.shop.save(); } this.place(); }
  next() {
    const G = this.G, c = this.ch, s = this.s = c.steps[++this.i], M = G.missions; this.t = 0; G.hud.obj(''); M.target(null); if (!s) return M.end(true);
    if (s.scene) return this.play(s, c); for (const k in this.cast) if (!s.meet) { this.cast[k].remove(); delete this.cast[k]; }
    if (s.take) { for (const v of [...G.traffic.list]) if (v !== G.player.car && v.driver !== 'net' && Math.hypot(v.pos.x - s.x, v.pos.z - s.z) < 5.5) { if (v.parked) G.traffic.pk.delete(v.parked); v.remove(); G.traffic.list.splice(G.traffic.list.indexOf(v), 1); if (v === G.gift) G.gift = null; } const v = this.car = new Vehicle(G, s.take, s.x, .2, s.z, s.yaw, { paint: s.paint }); v.keep = v.touched = true; G.traffic.list.push(v); M.target({ x: s.x, z: s.z }, 3.5); }
    if (s.drive) M.target(s.drive, s.r || 5.5); if (s.go) M.target(s.go, s.r || 3); if (s.boat) M.target({ x: PIER.x, z: PIER.z1 + 11 }, 6); if (s.stars) G.crime(s.stars - Math.min(G.wanted, s.stars)); if (s.meet) { this.person(s.meet, s.x - 1.5, s.z, -Math.PI / 2); M.target({ x: s.x - 6, z: s.z }, 6); }
    if (s.collect) { const g = new THREE.BoxGeometry(1.5, 1, 1.5), m = new THREE.MeshStandardMaterial({ color: 0xd9701c, roughness: .7 }); this.crates = s.collect.map(([x, z]) => { const o = new THREE.Mesh(g, m); o.position.set(x, SEA, z); o.castShadow = true; G.scene.add(o); return { m: o, x, z }; }); }
    if (s.fight) { this.foes = s.fight.map(([x, z], i) => { const h = G.combat.officer(s.x + x, s.z + z, CURB, ['Business_Male_02', 'Male_Adult_05', 'Male_Adult_01'][i % 3]); h.foe = 1; h.hp = 60; h.yaw = Math.atan2(x, z); return h; }); M.target({ x: s.x, z: s.z }, 14); }
    if (s.chase) { const H = hwPath(), f = G.player.pos, n = 8, q = H[n], v = this.prey = new Vehicle(G, 'wedge', q.x - q.fz * 6.7, .1, q.z + q.fx * 6.7, Math.atan2(q.fx, q.fz), { driver: 'npc', paint: 0x0c0d0f }); v.keep = true; v.name = 'Crane\'s Testa'; v.ai = { hw: 1, n, lane: 1, cruise: 0, panic: true }; G.traffic.extend(v); G.traffic.list.push(v); this.laps = 0; }
  }
  // ----- scenes -----
  play(s, c) {
    const G = this.G, p = G.player; if (p.car) { const v = p.car; v.phys.body.setLinvel({ x: 0, y: 0, z: 0 }, true); v.phys.speed = 0; v.vel.set(0, 0, 0); G.exit(); } if (p.down) { p.rise(); p.col.setEnabled(true); } G.wanted = 0; for (const h of G.people.peds) if (h.cop && !h.foe) h.gone = true; for (const v of G.traffic.list) if (v.siren) { v.siren = false; v.touched = true; v.ai = null; v.driver = null; }
    const at = s.here ? { x: this.prey ? this.prey.pos.x : p.pos.x, z: (this.prey ? this.prey.pos.z : p.pos.z) } : s.at || c.at; let ox = at.x, oz = at.z; if (s.here) { const e = Math.max(Math.abs(ox), -oz) > HALF ? 13.5 : 0; if (Math.abs(ox) > HALF && Math.abs(ox) >= -oz) ox += Math.sign(ox) * -e; else if (-oz > HALF) oz += e; }
    for (const k in this.cast) if (k !== s.who) { this.cast[k].remove(); delete this.cast[k]; } const pier = Math.abs(ox - PIER.x) < 2 && oz > PIER.z0; p.aiming = false; p.crouch = false; p.teleport(ox - 1, (pier ? .25 : G.life.ground(ox - 1, oz)) + .05, oz + .1, Math.PI / 2); p.cur = p.prev = null; p.mv.set(0, 0, 0); p.want = Math.PI / 2; const a = this.person(s.who || c.who, ox + .75, oz, -Math.PI / 2); if (s.also) this.person(s.also, ox + .5, oz - 1.6, -Math.PI / 2 + .6);
    this.scene = { s, k: -1, main: a, x: ox, z: oz, y: a.pos.y }; $('#cine').className = 'on'; for (const q of G.shop.places) q.m.visible = false; this.line();
  }
  line() { const c = this.scene, l = c.s.scene[++c.k]; if (!l) { this.scene = null; $('#cine').className = ''; const p = this.G.player; this.G.camYaw = p.yaw; this.G.camPitch = .12; this.G.cl = undefined; return this.next(); } c.who = l[0]; c.t = 1.9 + l[1].length * .05; c.age = 0; $('#cine b').textContent = l[0] === 'you' ? 'You' : WHO[l[0]][0]; $('#cine span').textContent = l[1]; }
  // camera for scenes: over the listener's shoulder, slowly drifting; the first line opens wide
  shot(cam, dt) {
    const c = this.scene; if (!c) return false; c.age += dt; const you = c.who === 'you', A = this.G.player.pos, B = (this.cast[c.who] || c.main).pos, f = you ? B : A, t = you ? A : B, dx = t.x - f.x, dz = t.z - f.z, L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L, s = you ? -1 : 1, w = c.k === 0 && c.s === this.ch.steps[0]; const d = w ? 2.6 - c.age * .12 : .35, o = w ? 2.3 : .62 + c.age * .012;
    cam.position.set(f.x - ux * d + uz * o * s, c.y + (w ? 1.75 : 1.62), f.z - uz * d - ux * o * s); const T = w ? [(A.x + B.x) / 2, c.y + 1.35, (A.z + B.z) / 2] : [t.x, c.y + 1.52, t.z]; cam.lookAt(...T); cam.fov = w ? 46 : 34; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); return true;
  }
  frame(dt) {
    const G = this.G, p = G.player, M = G.missions, T = performance.now() * .001; for (const k in this.cast) { const h = this.cast[k]; h.w += dt; const talk = this.scene && this.scene.who === k; h.locomotion(0, dt); if (!this.scene) h.yaw = Math.atan2(p.pos.x - h.pos.x, p.pos.z - h.pos.z); h.place(); h.g_ += ((talk ? .85 : 0) - h.g_) * Math.min(1, dt * 5); if (h.g_ > .03) { h.group.updateMatrixWorld(true); const a = Math.sin(h.w * 2.9) * .2, b = Math.sin(h.w * 2.1 + 1) * .18; G.life.arm(h, 'R', [-.25, -.8, .35 + a], [.12 + b, .3 + a, .9], h.g_); G.life.arm(h, 'L', [.25, -.9, .22 - a], [-.1, .05 - a, .9], h.g_ * .7); } }
    const c = this.ch; if (!M.cur) { this.m.visible = !!c && !G.over; this.m.scale.x = this.m.scale.z = 1.25 + .12 * Math.sin(T * 3); if (c && near(p.pos, c.at, p.car ? 5.5 : 2.2) && !M.cool && !G.places.in && !p.down) { if (G.wanted > 0) return 'Lose the police first'; if (G.I.hit('KeyE')) this.start(); return `<k>E</k> Story: ${c.name}`; } return ''; }
    this.m.visible = false; return '';
  }
  // called by Missions while a chapter is running
  run(dt) {
    const G = this.G, p = G.player, v = p.car, s = this.s, M = G.missions; if (!s) return; this.t += dt; if (this.scene) { this.scene.t -= dt; if (this.scene.t <= 0 || this.scene.age > .35 && (G.I.hit('KeyE') || G.I.hit('Space') || G.I.click(0))) this.line(); return; }
    let txt = s.text; const wreck = this.car && this.car.health <= 0; if (wreck) return M.end(false, 'The car was destroyed');
    if (s.take) { if (v === this.car) { if (s.stars) G.crime(s.stars); return this.next(); } M.cur.t = this.car.pos; }
    else if (s.drive) { const need = s.boatToo ? v?.spec.boat : this.car ? v === this.car : true; if (this.car && !need) { txt = 'Get back in the ' + this.car.name; if (M.cur.t !== this.car.pos) M.target(this.car.pos, 3); } else { if (M.cur.t !== s.drive) M.target(s.drive, s.r || 5.5); if (G.wanted > 0 && !s.boatToo) txt = 'Lose the police first'; else if (need && near(p.pos, s.drive, (s.r || 5.5) + 1.5) && (!v || Math.abs(v.speed) < 6)) return this.next(); } }
    else if (s.lose) { if (s.car && !v && this.t < 12) txt = 'Get in a car and lose the police'; if (G.wanted <= 0 && this.t > 2) return this.next(); }
    else if (s.go) { if (!v && near(p.pos, s.go, s.r || 3)) return this.next(); }
    else if (s.meet) { if (near(p.pos, s, 9) && (!v || Math.abs(v.speed) < 3)) return this.next(); }
    else if (s.boat) { if (v?.spec.boat) return this.next(); }
    else if (s.collect) { const L = this.crates.filter(c => c.m.visible); for (const c of L) { c.m.position.y = SEA + .1 + Math.sin(this.t * 1.3 + c.x) * .12; c.m.rotation.y += dt * .2; c.m.rotation.z = Math.sin(this.t + c.z) * .08; if (near(p.pos, c, 4.5)) { c.m.visible = false; G.audio.blip(880); } } const R = this.crates.filter(c => c.m.visible); if (!R.length) return this.next(); R.sort((a, b) => Math.hypot(a.x - p.pos.x, a.z - p.pos.z) - Math.hypot(b.x - p.pos.x, b.z - p.pos.z)); if (M.cur.t !== R[0]) M.target(R[0], 4); txt += ` (${this.crates.length - R.length} of ${this.crates.length})`; }
    else if (s.fight) { const n = this.foes.filter(h => h.hp > 0 && !h.dead).length; if (!n) return this.next(); txt += ` (${n} left)`; if (M.cur.t && near(p.pos, s, 32)) M.target(null); }
    else if (s.chase) { const q = this.prey, d = q.pos.distanceTo(p.pos); M.cur.t = q.pos; M.mark.visible = true; M.mark.position.set(q.pos.x, 2.2, q.pos.z); M.mark.scale.set(2.6, 4.5, 2.6); if (q.ai) { if (!this.off && (d < 60 || this.t > 90)) this.off = true; q.ai.cruise = this.off ? Math.max(13, Math.min(33, 37 - d * .12)) : 0; q.ai.panic = true; if (!q.ai.hw) { const g = q.ai; return M.end(false, 'Crane got away'); } } q.touched = true; txt += ` · his car ${Math.max(0, Math.round((q.health - 25) / .75))}%`; if (q.health <= 25 || !q.driver || q.driver === 'player') { q.driver = q.driver === 'player' ? 'player' : null; q.ai = null; q.health = Math.max(q.health, 12); this.off = false; if (d < 45 && (!v || Math.abs(v.speed) < 12)) return this.next(); txt = 'Stop next to Crane\'s car'; } else if (this.off && d > 420) return M.end(false, 'You lost Crane'); }
    G.hud.obj(txt);
  }
}
