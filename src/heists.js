// Heists: long jobs in phases that a whole online room can play as one crew.
// Each player still runs their own guards and police (as with everything else online); the crew shares which phase it is on,
// the loot it has taken, and the payout, which is split evenly.
import * as THREE from 'three'; import { Vehicle } from './vehicles.js'; import { blockPos, roadPos, CURB, SEA, PIER } from './layout.js';
const near = (a, b, r) => Math.hypot(a.x - b.x, a.z - b.z) < r, V3 = THREE.Vector3, Y = 300, money = n => '$' + Math.round(n).toLocaleString('en-US');
const SKINS = ['Business_Male_02', 'Male_Adult_05', 'Male_Adult_01', 'Construction_Male_01'];
// the bank: a street door, and a hall with a vault high above the city (like the other rooms)
const BANK = { x: blockPos(2) - 10, z: blockPos(2) + 40.4 }, LOCKUP = { x: blockPos(2) + 21, z: blockPos(3) + 40.3 }, DROP = { x: 260, z: 820 }, GOLD = { x: 585, z: 25 };

// only re-aim when the target changes, so the route isn't worked out again every frame
const tg = (M, t, r) => { if (M.cur.t !== t) M.target(t, r); };
function guards(G, c, at, pts, y, hp = 70) { for (const [x, z] of pts) { const gy = y ?? G.life.ground(at.x + x, at.z + z), h = G.combat.officer(at.x + x, at.z + z, gy, SKINS[c.foes.length % SKINS.length]); h.foe = 1; h.hp = hp; h.yaw = Math.atan2(-x, -z); if (y !== undefined) h.y0 = y; c.foes.push(h); } }
const alive = c => c.foes.filter(h => h.hp > 0 && !h.dead && !h.gone).length;
function bags(G, c, at, list, y) { const m = c.bagM ||= new THREE.MeshStandardMaterial({ color: 0x1f2a22, roughness: .8 }), s = c.strapM ||= new THREE.MeshStandardMaterial({ color: 0x9a8a5a, roughness: .5, metalness: .4 }); for (const [x, z, a] of list) { const g = new THREE.Group(), b = new THREE.Mesh(new THREE.CapsuleGeometry(.2, .45, 4, 10).rotateZ(Math.PI / 2), m), t = new THREE.Mesh(new THREE.TorusGeometry(.14, .02, 6, 16, Math.PI), s); t.position.y = .18; b.castShadow = true; g.add(b, t); g.position.set(at.x + x, (y ?? G.life.ground(at.x + x, at.z + z)) + .2, at.z + z); g.rotation.y = Math.random() * 3; G.scene.add(g); c.bags.push({ g, a, x: at.x + x, z: at.z + z, y: g.position.y }); } }
function dropBags(G, c) { for (const b of c.bags) { G.scene.remove(b.g); b.g.traverse(o => o.geometry?.dispose()); } c.bags = []; }

// ----- the bank hall and vault, built once -----
function bankRoom(G) {
  if (G._bank) return G._bank; const P = G.places, g = new THREE.Group(), x = BANK.x, z = BANK.z, W = 16, D = 22, H = 5.2, mat = (c, e = .55, r = .6, m = 0) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: e, roughness: r, metalness: m });
  const add = (geo, m, X, Yy, Z, ry = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(X, Yy, Z); o.rotation.y = ry; o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const marble = mat(0xd8d2c4, .5, .25), wall = mat(0xb7a88a, .45, .8), wood = mat(0x5b3a22, .35, .5), brass = mat(0xb08a3c, .35, .3, .8), steel = mat(0x8a8f96, .35, .35, .9), dark = mat(0x2a2c30, .3, .6), green = mat(0x2f6a3a, .45, .7), light = new THREE.MeshBasicMaterial({ color: 0xfff1d0 });
  add(new THREE.BoxGeometry(W, .2, D + 12), marble, 0, -.1, -(D + 12) / 2); add(new THREE.BoxGeometry(W, .2, D + 12), wall, 0, H + .1, -(D + 12) / 2);
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(.3, H, D + 12), wall, s * W / 2, H / 2, -(D + 12) / 2); add(new THREE.BoxGeometry(W, H, .3), wall, 0, H / 2, .15); add(new THREE.BoxGeometry(W, H, .3), steel, 0, H / 2, -D - 12);
  // the vault wall with its round door, and the vault behind
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(W / 2 - 1.6, H, .8), dark, s * (W / 4 + .8), H / 2, -D); add(new THREE.BoxGeometry(3.2, H - 3, .8), dark, 0, H - (H - 3) / 2, -D);
  const door = new THREE.Group(); door.position.set(-1.5, 1.5, -D + .45); g.add(door); const dm = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, .55, 40).rotateX(Math.PI / 2).translate(1.5, 0, 0), steel); dm.castShadow = true; door.add(dm); for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, .9, 8).rotateZ(Math.PI / 2).rotateY(0).translate(1.5, 0, .32), brass); b.rotation.z = i / 6 * Math.PI; b.position.set(1.5, 0, .32); b.geometry = new THREE.CylinderGeometry(.06, .06, .9, 8).rotateZ(Math.PI / 2); door.add(b); } door.add(new THREE.Mesh(new THREE.TorusGeometry(.45, .07, 8, 24).translate(1.5, 0, .35), brass));
  for (let i = 0; i < 8; i++) for (let j = 0; j < 5; j++) for (const s of [-1, 1]) add(new THREE.BoxGeometry(.06, .5, .7), steel, s * (W / 2 - .2), .6 + j * .65, -D - 1.5 - i * .9);
  for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(1.6, .9, 1), green, (i - 1) * 3.4, .45, -D - 8);
  // banking hall: columns, counters, rope barriers, lamps
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) add(new THREE.CylinderGeometry(.35, .4, H, 20), marble, s * 4.6, H / 2, -4.5 - i * 5.5);
  add(new THREE.BoxGeometry(W - 3, 1.15, .9), wood, 0, .58, -13.5); add(new THREE.BoxGeometry(W - 3, .06, 1.0), marble, 0, 1.18, -13.5); for (let i = -2; i <= 2; i++) add(new THREE.BoxGeometry(.05, 1.0, .05), brass, i * 2.6, 1.7, -13.5);
  for (let i = 0; i < 4; i++) { add(new THREE.CylinderGeometry(.04, .07, .95, 10), brass, -3 + i * 2, .48, -7); } add(new THREE.BoxGeometry(6.2, .06, .06), new THREE.MeshStandardMaterial({ color: 0x8a1420, roughness: .7 }), 0, .85, -7);
  for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(2.2, .05, .9), light, 0, H - .03, -3.5 - i * 5.8); add(new THREE.BoxGeometry(1.6, .9, .7), wood, -5.5, .45, -2.5); add(new THREE.BoxGeometry(1.6, .9, .7), wood, 5.5, .45, -2.5);
  { const c = document.createElement('canvas'); c.width = 512; c.height = 96; const k = c.getContext('2d'); k.fillStyle = '#1f2a3a'; k.fillRect(0, 0, 512, 96); k.fillStyle = '#d8c27a'; k.font = '600 52px Georgia,serif'; k.textAlign = 'center'; k.fillText('BAYLINE SAVINGS', 256, 66); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; add(new THREE.PlaneGeometry(5, .95), new THREE.MeshBasicMaterial({ map: t }), 0, 3.9, -D + .41); }
  g.position.set(x, Y, z); g.visible = false; G.scene.add(g);
  P.solid(x, Y - .5, z - (D + 12) / 2, W / 2 + 1, .5, (D + 12) / 2 + 1); P.solid(x, Y + H + .5, z - (D + 12) / 2, W / 2 + 1, .5, (D + 12) / 2 + 1); for (const s of [-1, 1]) P.solid(x + s * (W / 2 + .3), Y + H / 2, z - (D + 12) / 2, .3, H / 2, (D + 12) / 2 + 1); P.solid(x, Y + H / 2, z + .4, W / 2, H / 2, .3); P.solid(x, Y + H / 2, z - D - 12.2, W / 2, H / 2, .3);
  for (const s of [-1, 1]) P.solid(x + s * (W / 4 + .8), Y + H / 2, z - D, W / 4 - .8, H / 2, .4); P.solid(x, Y + .58, z - 13.5, W / 2 - 1.5, .6, .45); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) P.solid(x + s * 4.6, Y + H / 2, z - 4.5 - i * 5.5, .38, H / 2, .38);
  const vd = P.solid(x, Y + 1.5, z - D, 1.5, 1.5, .4);
  return G._bank = { g, door, vd, D };
}
function goIn(G, c) { const b = bankRoom(G); b.g.visible = true; G.player.teleport(BANK.x, Y + .05, BANK.z - 1.5, Math.PI); G.player.cur = G.player.prev = null; G.camYaw = Math.PI; G.camPitch = .1; c.inside = true; G.audio.door(); }
function goOut(G, c) { const b = G._bank; if (b) b.g.visible = false; if (c.inside) { G.player.teleport(BANK.x, CURB + .05, BANK.z + 1.2, 0); G.player.cur = G.player.prev = null; G.camYaw = 0; G.audio.door(); } c.inside = false; }

// ----- phases -----
// go: a place to reach · fight: guards to beat · hold: stay close for a while · loot: bags to pick up · lose: shake the police · fn: anything else
export const HEISTS = {
  bank: {
    cut: 160000, marker: { id: 'bank', name: 'Heist: Bayline Savings', c: '#ffcf3f', x: BANK.x + 3, z: BANK.z, info: 'Rob the vault. Up to 4 players can join from the same room.' },
    phases: [
      { go: BANK, r: 2.2, text: 'Walk in the front door of Bayline Savings', done: (M, c) => goIn(M.G, c) },
      { inside: 1, fight: [[-5, -4], [5, -5], [-3, -11], [4, -16], [0, -19]], text: 'Take out the guards', alarm: 1 },
      { inside: 1, hold: { x: 0, z: -20.6 }, r: 2.6, secs: 22, waves: [[7, [[-5, -2], [5, -2]]], [15, [[-6, -6], [6, -3], [0, -1]]]], text: 'Drill the vault door. Stay close to it', done: (M, c) => { const b = M.G._bank; b.open = 1; M.G.phys.removeCollider(b.vd, false); b.vd = null; M.G.audio.crash(.6); } },
      { inside: 1, loot: [[-3.4, -30, .22], [0, -30, .22], [3.4, -30, .22], [-5.5, -25, .17], [5.5, -25, .17]], text: 'Grab the cash' },
      { inside: 1, go: { x: 0, z: -1.2 }, r: 1.6, text: 'Get out the front door', done: (M, c) => { goOut(M.G, c); M.G.wanted = Math.max(M.G.wanted, 4); M.G.crime(.01); M.G.hud.msg('The police are outside!', 3, 'warn'); } },
      { lose: 1, text: 'Lose the police' },
      { go: LOCKUP, r: 6, text: 'Bring the money to the lockup at Bay Customs' }] },
  truck: {
    cut: 90000, marker: { id: 'truck', name: 'Heist: Ironclad Transit', c: '#ffcf3f', x: blockPos(1) + 30, z: blockPos(4) + 40.4, info: 'Stop an armoured truck and open it up. Up to 4 players.' },
    phases: [
      { fn: 'truckFind', text: 'Find the armoured truck and stop it (ram it or shoot it)' },
      { fn: 'truckGuards', text: 'Deal with the guards' },
      { fn: 'truckOpen', r: 2.2, secs: 8, text: 'Plant a charge on the back doors' },
      { fn: 'truckLoot', text: 'Grab the cash cases' },
      { lose: 1, text: 'Lose the police' },
      { go: { x: PIER.x, z: PIER.z1 - 4 }, r: 6, text: 'Take the cash to the end of the pier' }] },
  gold: {
    cut: 240000, marker: { id: 'gold', name: 'Heist: Gold Run', c: '#ffcf3f', x: 486, z: -110, info: 'Steal a cargo plane full of gold and fly it out to sea. Up to 4 players.' },
    phases: [
      { go: { x: GOLD.x - 25, z: GOLD.z + 4 }, r: 14, text: 'Get to the cargo apron by the hangars', done: (M, c) => { c.plane ||= M.G.air.place('cargo', { x: GOLD.x, z: GOLD.z, yaw: Math.PI }, { paint: 0x8a7a62 }); } },
      { fight: [[-9, 8], [9, 9], [-12, -6], [12, -5], [0, -16], [-3, 16]], at: GOLD, text: 'Take out the security team' },
      { fn: 'goldBoard', text: 'Get in the cargo plane' },
      { fn: 'goldFly', text: 'Fly the gold to the boat out at sea, and pass low over it' }] },
};
const FN = {
  truckFind(M, c, s, dt) {
    const G = M.G; let v = c.truck; if (!v || v.dead) { v = c.truck = G.traffic.randomSpawn(110, 230, 'van', { cruise: 12.5 }); if (!v) return s.text; v.keep = v.touched = true; v.paint.setHex(0x2c323a); v.mods = { eng: 0, armor: 2, tires: 0 }; v.name = 'Armoured Truck'; }
    tg(M, v.pos, 7); if (v.health < 62 || (v.stuck > 2.5 && near(v.pos, G.player.pos, 20))) { v.driver = null; v.ai = null; v.ctl = { t: 0, s: 0, h: true }; return next(M, c); } return `${s.text} · armour ${Math.round(v.health)}%`; },
  truckGuards(M, c, s, dt) { const G = M.G, v = c.truck; if (!c.foes.length) { const f = v.fwd; guards(G, c, v.pos, [[f.z * 2, -f.x * 2], [-f.z * 2, f.x * 2]]); G.crime(2); G.audio.door(); c.rt = 18; } if ((c.rt -= dt) <= 0 && !c.back) { c.back = 1; G.hud.msg('Security backup is coming', 2.5, 'warn'); const a = Math.random() * 6.28; guards(G, c, v.pos, [[Math.cos(a) * 26, Math.sin(a) * 26], [Math.cos(a) * 28 + 2, Math.sin(a) * 28]], undefined, 60); } tg(M, v.pos, 9); const n = alive(c); if (!n && c.foes.length) return next(M, c); return `${s.text} (${n} left)`; },
  truckOpen(M, c, s, dt) { const G = M.G, v = c.truck, at = c.rear ||= { x: v.pos.x - v.fwd.x * 3, z: v.pos.z - v.fwd.z * 3 }; tg(M, at, 1.5); if (!G.player.car && near(G.player.pos, at, s.r)) c.hold += dt; if (c.hold >= s.secs) { for (let i = 0; i < 18; i++) G.puff(at.x, v.pos.y + .5, at.z, i < 10 ? { c: [7, 2.6, .5], a: .95, s: .8, gr: 4, life: .5, sp: 6, vy: 2 } : { c: [.06, .06, .06], a: .7, s: 1.2, gr: 2.5, life: 2.6, sp: 3, vy: 2 }); G.audio.crash(1); G.shake = .5; G.wanted = Math.max(G.wanted, 3); G.crime(.01); return next(M, c); } return `${s.text} ${Math.round(c.hold / s.secs * 100)}%`; },
  truckLoot(M, c, s) { const v = c.truck; if (!c.bags.length && !c.looted) { c.looted = 1; const b = -v.fwd.x, d = -v.fwd.z; bags(M.G, c, v.pos, [[b * 3.6 + d * .6, d * 3.6 - b * .6, .34], [b * 4.2, d * 4.2, .33], [b * 3.6 - d * .6, d * 3.6 + b * .6, .33]]); } return loot(M, c, s); },
  goldBoard(M, c, s) { const G = M.G, v = c.plane; if (!v || v.dead || v.health <= 0) return M.end(false, 'The cargo plane was wrecked'); tg(M, v.pos, 6); if (G.player.car === v || v.driver === 'net') { if (G.player.car === v) { G.wanted = Math.max(G.wanted, 4); G.crime(.01); G.hud.msg('Take off! The airport has called the police', 3.5, 'warn'); } c.boat ||= Object.assign(new Vehicle(G, 'boat', DROP.x, SEA, DROP.z, 0, { paint: 0x1c3a2c }), { keep: true, touched: true }); if (!G.traffic.list.includes(c.boat)) G.traffic.list.push(c.boat); return next(M, c); } return s.text; },
  goldFly(M, c, s) { const G = M.G, v = c.plane, mine = G.player.car === v; if (!v || v.dead || (v.health <= 0 && v.driver !== 'net')) return M.end(false, 'The gold went down with the plane'); tg(M, DROP, 40); M.mark.scale.y = 30; const alt = v.phys.alt, d = Math.hypot(v.pos.x - DROP.x, v.pos.z - DROP.z); if (mine && d < 90 && alt < 80) { for (let i = 0; i < 6; i++) G.puff(v.pos.x, v.pos.y - 2, v.pos.z, { c: [.9, .75, .3], a: .8, s: .5, gr: .5, life: 2, sp: 2, vy: -6, g: 6 }); c.take += Math.round(HEISTS.gold.cut * (.4 + .6 * v.health / 100)); return win(M, c); } return mine ? `${s.text} · ${Math.round(d)} m · height ${Math.round(alt)} m (go under 80)` : 'Escort the cargo plane to the boat out at sea'; },
};
function loot(M, c, s) { const G = M.G, p = G.player; for (const b of [...c.bags]) if (!p.car && Math.hypot(p.pos.x - b.x, p.pos.z - b.z) < 1.4 && Math.abs(p.pos.y - b.y) < 2) { const a = Math.round(c.def.cut * b.a); c.take += a; G.scene.remove(b.g); c.bags.splice(c.bags.indexOf(b), 1); G.audio.cash(); G.hud.msg('+' + money(a) + ' in the bag', 1.6); G.heists.send('loot', { a }); } if (!c.bags.length) return next(M, c); const b = c.bags[0]; tg(M, b, 1.2); if (c.inside) M.mark.position.y = Y + 1.5; for (const q of c.bags) q.g.rotation.y += .02; return `${s.text} (${c.bags.length} left) · take ${money(c.take)}`; }

// move to a phase: tidy the last one, then set up this one
function enter(M, c) {
  const G = M.G, s = c.def.phases[c.n]; c.hold = 0; c.wave = 0; for (const h of c.foes) h.gone = true; c.foes = []; dropBags(G, c); if (!!s.inside !== !!c.inside) (s.inside ? goIn : goOut)(G, c);
  if (s.fight) guards(G, c, s.at || BANK, s.fight, s.inside ? Y : undefined); if (s.loot) bags(G, c, BANK, s.loot, s.inside ? Y : undefined);
  const t = s.go || s.hold || (s.fight && (s.inside ? { x: 0, z: -10 } : { x: 0, z: 0 })); if (t) { const base = s.inside ? BANK : s.at || { x: 0, z: 0 }; const abs = s.inside || s.at ? { x: base.x + t.x, z: base.z + t.z } : t; c.at = abs; M.target(abs, s.r || 4); if (s.inside) M.mark.position.y = Y + 1.5; }
}
function next(M, c) { const s = c.def.phases[c.n]; s.done?.(M, c); c.n++; M.G.heists.send('n', { n: c.n, c: c.take }); if (c.n >= c.def.phases.length) return win(M, c); enter(M, c); M.G.audio.blip(880); return ''; }
function win(M, c) { const n = c.crew.size + 1, share = Math.round(Math.max(c.take, c.def.cut * .25) / n); c.pay = share; if (!c.remoteWin) M.G.heists.send('win', { c: c.take }); M.G.hud.msg(n > 1 ? `Total take ${money(Math.max(c.take, c.def.cut * .25))}, split ${n} ways` : `Total take ${money(Math.max(c.take, c.def.cut * .25))}`, 4); M.end(true); return ''; }

// shaped like the side jobs in jobs.js so missions.js can run them
for (const [id, d] of Object.entries(HEISTS)) Object.assign(d, {
  pay: d.cut, heist: true,
  begin(M, c) { c.def = d; c.n = 0; c.take = 0; c.foes = []; c.bags = []; c.crew = new Set(); c.time = 1200; M.target(d.marker, 3); enter(M, c); M.G.heists.send('go'); },
  jump(M, c, n) { if (n <= c.n || n >= d.phases.length) return; while (c.n < n) { d.phases[c.n].done?.(M, c); c.n++; } enter(M, c); M.G.hud.msg('Your crew moved on: ' + d.phases[c.n].text, 3); },
  step(M, c, dt) {
    const G = M.G, s = d.phases[c.n]; if (c.inside) { G.evT = 0; const b = G._bank; if (b?.open && b.door.rotation.y > -1.9) b.door.rotation.y -= dt * .8; } if (s.fn) return FN[s.fn](M, c, s, dt) || '';
    if (s.go) { if (near(G.player.pos, c.at, s.r + (G.player.car ? 2 : 0)) && (!s.inside || Math.abs(G.player.pos.y - Y) < 3)) return next(M, c); return s.text; }
    if (s.fight) { const n = alive(c); if (!n) return next(M, c); return `${s.text} (${n} left)`; }
    if (s.hold) { const inn = near(G.player.pos, c.at, s.r) && !G.player.down; if (inn) c.hold += dt; for (const [i, [t, pts]] of (s.waves || []).entries()) if (c.hold >= t && c.wave === i) { c.wave++; guards(G, c, BANK, pts, Y, 60); G.hud.msg('More guards!', 2, 'warn'); } if (c.hold >= s.secs) return next(M, c); return `${s.text} ${Math.round(c.hold / s.secs * 100)}%${inn ? '' : ' (get back to the door)'}`; }
    if (s.loot) return loot(M, c, s);
    if (s.lose) { if (G.wanted <= 0) return next(M, c); tg(M, G.player.pos, 1); M.mark.visible = false; return s.text; }
    return s.text;
  },
  clean(c) { const G = c.def && window.G; if (!G) return; for (const h of c.foes) h.gone = true; dropBags(G, c); if (c.inside) goOut(G, c); for (const v of [c.truck, c.plane, c.boat]) if (v && !v.dead) v.keep = false; if (G._bank && id === 'bank') { const b = G._bank; b.open = 0; b.door.rotation.y = 0; if (!b.vd) b.vd = G.places.solid(BANK.x, Y + 1.5, BANK.z - b.D, 1.5, 1.5, .4); } },
});

// the crew link: who else is on the job, and keeping everyone on the same phase
export class Crew {
  constructor(G) { this.G = G; this.inv = {}; }
  send(k, o = {}) { const G = this.G, c = G.missions.cur; if (!G.net.on || !c || !HEISTS[c.id]) return; G.net.send({ t: 'heist', k, h: c.id, ...o }); }
  got(p, m) {
    const G = this.G, c = G.missions.cur, d = HEISTS[m.h]; if (!d) return; const mine = c && c.id === m.h;
    if (m.k === 'go') { if (mine) { c.crew.add(p.id); G.hud.msg(`${p.name} joined the crew`, 3); this.send('n', { n: c.n, c: c.take }); } else if (!c) { this.inv[m.h] = performance.now() + 90000; G.hud.msg(`${p.name} is starting ${d.marker.name.replace('Heist: ', '')}. Go to the gold marker within 90 seconds to join the crew`, 7); } return; }
    if (!mine) return; c.crew.add(p.id);
    if (m.k === 'n') { if (m.c > c.take) c.take = m.c; if (m.n > c.n) { if (m.n >= d.phases.length) return; d.jump(G.missions, c, m.n); } }
    else if (m.k === 'loot') c.take += m.a || 0;
    else if (m.k === 'win') { c.take = Math.max(c.take, m.c || 0); c.remoteWin = true; G.hud.msg(`${p.name} finished the job`, 3); win(G.missions, c); }
  }
  blips() { const now = performance.now(); return Object.entries(this.inv).filter(([, t]) => t > now).map(([h]) => ({ x: HEISTS[h].marker.x, z: HEISTS[h].marker.z, c: '#ffcf3f' })); }
}
