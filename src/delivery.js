// Side mission: four hot meals from the diner, carried on your back to people at their doors. The hotter they arrive, the bigger the tip.
import * as THREE from 'three'; import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'; import { Human, PEDS } from './people.js'; import { Vehicle } from './vehicles.js'; import { CURB, roadPos, blockPos } from './layout.js'; import { part, box } from './dishes.js';
const near = (a, b, r) => Math.hypot(a.x - b.x, a.z - b.z) < r, MEALS = 4, START = { x: blockPos(2) + 27, z: blockPos(4) + 40.4 }, DOOR = { x: blockPos(2) + 15, z: blockPos(4) + 40.4 };
const THANKS = ['Finally! I was about to eat the menu.', 'Still steaming. You are a hero.', 'Smells amazing. Keep the change.', 'My favourite person in the whole city.'], COLD = ['It is a bit cold.', 'Did you walk here?', 'I ordered this warm, you know.'];
// a clear doorway somewhere in the city, a proper ride away
export function doorway(G, from, used = []) { const L = G.world.buildings.filter(b => { const s = b.z > blockPos(Math.round((b.z + 312) / 104)) ? 1 : -1, z = b.z + s * (b.d / 2 + 1), d = Math.hypot(b.x - from.x, z - from.z); return d > 130 && d < 380 && !used.some(u => near(u, { x: b.x, z }, 60)); }); for (let k = 0; k < 60 && L.length; k++) { const b = L[Math.floor(Math.random() * L.length)], s = b.z > blockPos(Math.round((b.z + 312) / 104)) ? 1 : -1, q = { x: b.x + (Math.random() - .5) * (b.w - 8), z: b.z + s * (b.d / 2 + .95), s }; if (clear(G, q)) return q; } return { x: blockPos(4) - 6, z: blockPos(4) + 38.95, s: 1 }; }
const clear = (G, q) => { let ok = true; for (let a = -1; a < 2 && ok; a++) for (let b = -1; b < 2; b++) if (G.world.knock.get(G.world.key(q.x + a * 9, q.z + b * 9))?.some(k => !k.gone && near(k, q, 1.7))) ok = false; if (ok) G.phys.intersectionsWithShape({ x: q.x, y: CURB + 1, z: q.z + q.s * .4 }, { x: 0, y: 0, z: 0, w: 1 }, new G.R.Cuboid(.5, .6, .8), () => ok = false, undefined, undefined, G.player.col); return ok; };
// a car nobody may tidy away to make room: driven, or left there by the player. Bikes and cabs from an earlier job may go
export const inUse = v => v.driver === 'player' || v.driver === 'net' || v.keep || v.touched && !v.loan;
let bagG; const bagM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7 });

export const DELIVERY = {
  pay: 1000, marker: { id: 'meals', name: 'Food Delivery', c: '#4fd6c4', ...START, info: `${MEALS} hot meals. Hand them over before they go cold, and drive gently.` },
  begin(M, c) {
    const G = M.G; c.time = 80; c.heat = 100; c.tips = 0; c.stops = null; c.used = []; bagG ||= mergeGeometries([part(box(.4, .42, .3), 0x0f6a66), part(box(.405, .07, .305), 0xf4efe4, 0, .05), part(box(.41, .03, .31), 0x0a3f3d, 0, .2), part(box(.05, .36, .02), 0x15181a, -.12, 0, .16), part(box(.05, .36, .02), 0x15181a, .12, 0, .16)].map(g => { g.deleteAttribute('uv'); return g; })); c.bag = new THREE.Mesh(bagG, bagM); c.bag.castShadow = true; c.bag.visible = false; G.scene.add(c.bag);
    // the diner lends you its bike, unless something is standing in the way
    const z = roadPos(5) - 7.2, x = [0, 5, -5, 10, -10, -15, -20, -25, -30].map(d => c.s.x + 3 + d).find(x => !G.traffic.list.some(v => inUse(v) && near(v.pos, { x, z }, 6))) ?? c.s.x + 3; G.traffic.clear(x, z); const v = c.bike = new Vehicle(G, 'bike', x, .05, z, Math.PI / 2, { paint: 0x0f8a80 }); v.keep = v.touched = v.loan = true; G.traffic.list.push(v); M.target(DOOR, 2.4);
  },
  next(M, c) { const G = M.G; c.who?.remove(); c.at = doorway(G, G.player.pos, c.used); c.used.push(c.at); const h = c.who = new Human(G, PEDS[Math.floor(Math.random() * PEDS.length)]); h.pos.set(c.at.x, CURB, c.at.z); h.yaw = c.at.s > 0 ? 0 : Math.PI; h.place(); M.target({ x: c.at.x, z: c.at.z + c.at.s * 1.2 }, 2.2); },
  step(M, c, dt) {
    const G = M.G, p = G.player, v = p.car; let t;
    if (!c.have) { t = v ? 'Get out and pick up the meals at the diner door' : 'Pick up the meals at the diner door'; if (!v && near(p.pos, DOOR, 2.4)) { c.have = true; c.time += 35; G.audio.door(); G.hud.msg('Four meals, piping hot. Take the bike or any car', 3); this.next(M, c); } }
    else {
      // cooling down all the time, and spilled by crashes and falls
      const hp = v ? v.health : 0; if (v && c.v === v && hp < c.hp - .5) { c.heat -= Math.min(22, (c.hp - hp) * 1.1); G.hud.msg('Careful, the food!', 1.2, 'warn'); } c.v = v; c.hp = hp; if (p.down && !c.fell) { c.heat -= 14; G.hud.msg('Careful, the food!', 1.2, 'warn'); } c.fell = p.down; c.heat = Math.max(0, c.heat - dt * .34);
      const h = c.who, d = Math.hypot(p.pos.x - h.pos.x, p.pos.z - h.pos.z); if (d < 60) { h.locomotion(0, dt); if (d < 14) { const y = Math.atan2(p.pos.x - h.pos.x, p.pos.z - h.pos.z); h.yaw += Math.atan2(Math.sin(y - h.yaw), Math.cos(y - h.yaw)) * Math.min(1, dt * 5); h.place(); h.group.updateMatrixWorld(true); G.life.arm(h, 'R', [-.7, .2, .3], [-.1 + Math.sin(c.time * 9) * .4, 1, .2]); } }
      if (!v && !p.down && near(p.pos, h.pos, 2.3)) { const tip = Math.round(c.heat * 2); c.tips += tip; G.pay(tip); G.audio.cash(); G.life.say(h, (c.heat > 45 ? THANKS : COLD)[c.n % 3]); G.hud.msg(`Tip: $${tip}`, 2); Object.assign(h, { i: 0, j: 0, s: 0, u: 0, off: 0, dir: 1, walk: 1.4, hp: 60 }); G.life.rejoin(h); G.people.peds.push(h); /* walks off like anybody else */ c.who = null; c.time += 34; if (++c.n >= MEALS) return M.end(true); this.next(M, c); }
      t = v && near(p.pos, c.at, 16) ? 'Get out and hand over the food' : `Deliver meal ${c.n + 1} of ${MEALS}`; const q = Math.ceil(c.heat / 4) * 4; t += ` &nbsp; Heat <i style="display:inline-block;width:90px;height:9px;border-radius:2px;background:linear-gradient(90deg,${q > 45 ? '#ff8a3c' : '#6aa7d8'} ${q}%,#fff3 ${q}%)"></i>`;
    }
    const b = c.bag; b.visible = c.have && !p.down && !p.swim && (!v || !!v.spec.bike) && p.meshes[0].visible; if (b.visible) { const s = p.bone('Spine2') || p.bone('Spine1'); s.updateWorldMatrix(true, false); s.getWorldPosition(b.position); b.quaternion.copy(p.group.quaternion); if (v) b.rotateX(.35); b.translateZ(-.27); b.translateY(.02); }
    return t;
  },
  clean(c) { c.who?.remove(); c.bag?.removeFromParent(); if (c.bike && !c.bike.dead) c.bike.keep = false; } };
