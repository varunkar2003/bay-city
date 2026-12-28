// Side missions that need more than checkpoints. Each has a marker, a begin, a step that returns the text to show, and a clean-up.
import * as THREE from 'three'; import { HEISTS } from './heists.js'; import { Human, PEDS } from './people.js'; import { Vehicle } from './vehicles.js'; import { DELIVERY, inUse } from './delivery.js'; import { N, PIER, CURB, SEA, blockPos, roadPos } from './layout.js'; import { RACES } from './races.js';
const near = (a, b, r) => Math.hypot(a.x - b.x, a.z - b.z) < r, FARES = 4;
const COURSE = [[140, 525], [235, 590], [125, 665], [-20, 640], [-150, 585], [-90, 525], [PIER.x, PIER.z1 + 26]].map(([x, z]) => ({ x, z }));
// somewhere beside a kerb, a proper drive away
const stop = from => { let q; for (let k = 0; k < 40; k++) { q = { x: roadPos(Math.floor(Math.random() * N)) + 7.2, z: blockPos(Math.floor(Math.random() * N)) + 8 }; const d = Math.abs(q.x - from.x) + Math.abs(q.z - from.z); if (d > 150 && d < 420) break; } return q; };

export const JOBS = {
  meals: DELIVERY,
  taxi: {
    pay: 2000, marker: { id: 'taxi', name: 'Taxi Shift', c: '#ffe066', x: blockPos(4) + 15, z: blockPos(4) + 40.4, info: `${FARES} fares. Stop beside each one, and do not wreck the cab.` },
    begin(M, c) { const G = M.G, z = roadPos(5) - 7.4, taken = G.traffic.list.filter(inUse), x = [0, -9, 9, -18, 18, -27, -36].map(d => c.s.x + d).find(x => !taken.some(v => near(v.pos, { x, z }, 6.5))) ?? c.s.x; c.time = 100; c.fare = 1; G.traffic.clear(x, z); const v = c.cab = new Vehicle(G, 'taxi', x, .05, z, Math.PI / 2); v.keep = v.touched = v.loan = true; G.traffic.list.push(v); this.call(M, c, c.s); },
    // someone waits on the pavement
    call(M, c, from) { c.at = stop(from); c.riding = false; const h = c.who = new Human(M.G, PEDS[Math.floor(Math.random() * PEDS.length)]); h.pos.set(c.at.x + 3.2, CURB, c.at.z); h.yaw = -Math.PI / 2; h.place(); },
    step(M, c, dt) {
      const G = M.G, v = c.cab, p = G.player; c.who?.locomotion(0, dt); if (v.health <= 0 || v.dead) return M.end(false, 'The cab was destroyed'); const t = p.car === v ? c.at : v.pos; if (c.t !== t) M.target(t, 4.5);
      if (p.car !== v) return 'Get in the cab'; if (near(v.pos, c.at, 6.5) && Math.abs(v.speed) < 1.5) { G.audio.door(); c.time += 40; if (!c.riding) { c.who.remove(); c.who = null; c.riding = true; c.at = stop(c.at); } else { G.audio.cash(); G.pay(150); if (++c.fare > FARES) return M.end(true); this.call(M, c, c.at); } }
      return `${c.riding ? 'Drop off' : 'Pick up'} fare ${Math.min(c.fare, FARES)} of ${FARES}`;
    },
    clean(c) { c.who?.remove(); if (c.cab && !c.cab.dead) c.cab.keep = false; } },
  harbour: {
    pay: 2800, marker: { id: 'harbour', name: 'Harbour Run', c: '#4fd8e8', x: PIER.x, z: PIER.z1 - 24, info: 'Take a boat from the dock and hit every buoy. The clock starts when you board.' },
    begin(M, c) { c.time = 75; c.wait = true; c.dock = { x: PIER.x, z: PIER.z1 + 11 }; c.buoy = new THREE.Mesh(new THREE.CylinderGeometry(.22, 1, 2.8, 20), new THREE.MeshStandardMaterial({ color: 0xe0341a, roughness: .5 })); c.buoy.visible = false; M.G.scene.add(c.buoy); },
    // bring a new boat if none is left at the dock
    moor(M, c) { const P = M.G.places, L = M.G.traffic.list; if (L.some(v => v.spec.boat && v.health > 0 && near(v.pos, c.dock, 20))) return; const i = P.berths.findIndex(([x, z]) => !L.some(v => near(v.pos, { x, z }, 4))); if (i < 0) return; if (P.boats[i]) P.boats[i].keep = false; P.boats[i] = null; P.t = 0; },
    step(M, c) {
      const v = M.G.player.car, boat = v?.spec.boat; if (boat && !c.off) { c.off = true; c.wait = false; M.G.audio.blip(520); } const t = boat ? COURSE[c.n] : c.off && c.boat.health > 0 && !c.boat.dead ? c.boat.pos : c.dock; if (boat) c.boat = v; if (c.t !== t) { M.target(t, boat ? 9 : 5); M.mark.scale.y = 9; M.mark.position.y = SEA + 4.4; } c.buoy.visible = c.off; c.buoy.position.set(COURSE[c.n].x, SEA + .9 + Math.sin(performance.now() * .0016) * .12, COURSE[c.n].z);
      if (t === c.dock) this.moor(M, c); if (!boat) return t === c.dock ? 'Board a boat at the dock' : 'Get back in the boat'; if (near(v.pos, COURSE[c.n], 11)) { M.G.audio.blip(880); c.time += 4; if (++c.n >= COURSE.length) return M.end(true); } return `Buoy ${c.n + 1} / ${COURSE.length}`;
    },
    clean(c) { c.buoy.removeFromParent(); c.buoy.geometry.dispose(); c.buoy.material.dispose(); } },...RACES,
  ...HEISTS };
