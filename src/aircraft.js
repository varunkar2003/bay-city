// Helicopter and planes: models built from primitives (painted through the same car shader), spinning rotors, and where they park.
import * as THREE from 'three'; import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Vehicle, MODELS, ROLE } from './vehicles.js'; import { SPECS } from './carphysics.js'; import { AIR, blockPos } from './layout.js';
const V2 = THREE.Vector2, PI = Math.PI;
// give a primitive the car shader's per-vertex colour and material role
function part(g, role) { g.deleteAttribute('uv'); const r = ROLE[role], n = g.attributes.position.count, c = new Float32Array(n * 3), a = new Float32Array(n * 4); for (let i = 0; i < n; i++) { c.set(r.slice(0, 3), i * 3); a.set(r.slice(3), i * 4); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aMat', new THREE.BufferAttribute(a, 4)); return g; }
const glassPart = g => { g.deleteAttribute('uv'); return g; };
// a body of revolution along +Z from [radius, z] pairs; phi limits it to part of the way round (π = straight up)
const lathe = (pts, sx = 1, sy = 1, seg = 28, p0 = 0, pl = PI * 2) => new THREE.LatheGeometry(pts.map(([r, z]) => new V2(r, z)), seg, p0, pl).rotateX(PI / 2).scale(sx, sy, 1);
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const cyl = (r0, r1, h, x, y, z, ax = 'y', seg = 14) => { const g = new THREE.CylinderGeometry(r0, r1, h, seg); if (ax === 'z') g.rotateX(PI / 2); if (ax === 'x') g.rotateZ(PI / 2); return g.translate(x, y, z); };
// a tube between two points
const rod = (r, a, b) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), 8); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); const m = A.add(B).multiplyScalar(.5); return g.translate(m.x, m.y, m.z); };
const wheel = (r, w, x, y, z) => [part(cyl(r, r, w, x, y, z, 'x', 18), 'rubber'), part(cyl(r * .55, r * .55, w + .02, x, y, z, 'x', 14), 'rim')];
const blades = (n, len, wid, th, axis) => { const l = []; for (let i = 0; i < n; i++) { const g = axis === 'y' ? new THREE.BoxGeometry(wid, th, len).translate(0, 0, len / 2 + .15).rotateY(i / n * PI * 2) : axis === 'z' ? new THREE.BoxGeometry(wid, len, th).translate(0, len / 2 + .08, 0).rotateZ(i / n * PI * 2) : new THREE.BoxGeometry(th, len, wid).translate(0, len / 2 + .08, 0).rotateX(i / n * PI * 2); l.push(part(g, 'black')); } return mergeGeometries(l); };

function heli() {
  const P = [], Gl = [], cab = [[0, -2.05], [.5, -1.95], [.8, -1.45], [.9, -.4], [.9, .6], [.82, 1.4], [.62, 1.98], [.3, 2.3], [0, 2.38]];
  P.push(part(lathe(cab, .95, 1.1), 'paint'), part(cyl(.12, .3, 4.6, 0, .32, -4.15, 'z', 14), 'paint'), part(box(.07, 1.35, .95, 0, 1.0, -6.3).translate(0, 0, 0), 'paint'), part(box(1.7, .06, .5, 0, .38, -5.5), 'paint'));
  P.push(part(box(.95, .5, 2.1, 0, 1.08, -.45), 'paint'), part(cyl(.13, .13, .5, 0, 1.12, -1.6, 'z', 10), 'black'), part(cyl(.1, .13, .5, 0, 1.55, 0), 'chrome'), part(box(.12, .02, .5, .48, .1, .2), 'black'));
  // the belly and a darker stripe so it doesn't read as one blob
  P.push(part(lathe(cab.map(([r, z]) => [r * 1.01, z]), .95, 1.1, 28, PI * 1.72, PI * .56), 'black'));
  for (const s of [-1, 1]) { P.push(part(cyl(.055, .055, 3.5, s * 1.05, -1.18, .05, 'z', 8), 'chrome'), part(rod(.06, [s * 1.05, -1.18, 1.8], [s * 1.05, -.95, 2.15]), 'chrome')); for (const z of [-.95, .95]) P.push(part(rod(.045, [s * .55, -.6, z], [s * 1.05, -1.17, z]), 'chrome')); P.push(part(box(.05, .06, .06, s * .5, -.1, -6.55), s > 0 ? 'tail' : 'lamp')); }
  P.push(part(box(.18, .12, .18, 0, -.95, 1.6), 'lamp'), part(box(.15, .15, .15, 0, 1.75, -.9), 'tail'), part(box(.6, .5, .9, 0, -.2, .9), 'interior'));
  Gl.push(glassPart(lathe(cab.map(([r, z]) => [r * 1.015 + .005, z]).filter(([, z]) => z > .1), .95, 1.1, 28, PI * .58, PI * .84)));
  for (const s of [-1, 1]) Gl.push(glassPart(box(.03, .55, 1.0, s * .87, .25, -.55)));
  const body = mergeGeometries(P); return { body, glass: mergeGeometries(Gl), low: body, rotor: [blades(4, 5.15, .3, .045, 'y'), 1.75, 5.3, 'y', [0, 0, 0]], tail: [blades(2, .75, .12, .03, 'x'), [.13, 1.0, -6.45], 'x'] };
}
function plane(cargo) {
  const P = [], Gl = [], k = cargo ? 1.9 : 1;
  const fus = cargo ? [[0, -7.7], [.3, -7.5], [.75, -5.6], [1.2, -3], [1.4, 0], [1.4, 3.5], [1.26, 5.6], [.92, 6.8], [.42, 7.3], [0, 7.42]] : [[0, -4.35], [.12, -4.25], [.3, -3], [.55, -1.2], [.68, 0], [.7, 1.2], [.62, 2.4], [.46, 3.1], [.27, 3.45], [0, 3.5]];
  P.push(part(lathe(fus, cargo ? 1 : .95, cargo ? 1.05 : 1.15), 'paint'), part(lathe(fus.map(([r, z]) => [r * 1.01, z]), cargo ? 1 : .95, cargo ? 1.05 : 1.15, 28, PI * 1.7, PI * .6), 'black'));
  const wy = cargo ? 1.5 : .85, wz = cargo ? 1.2 : .5, span = cargo ? 20 : 11.2, ch = cargo ? 2.6 : 1.5;
  P.push(part(box(span, cargo ? .26 : .14, ch, 0, wy, wz), 'paint'), part(box(span * .98, .03, ch * .25, 0, wy - .02, wz - ch * .42), 'black'));
  for (const s of [-1, 1]) P.push(part(box(.08, .1, .2, s * span / 2, wy, wz + ch * .3), s > 0 ? 'tail' : 'lamp'));
  if (cargo) {
    P.push(part(box(.16, 2.9, 2.3, 0, 2.3, -6.4), 'paint'), part(box(7.2, .14, 1.5, 0, 3.7, -6.9), 'paint'), part(box(2.2, .06, 3.2, 0, -.2, -6.2), 'black'));
    for (const s of [-1, 1]) { const x = s * 3.7; P.push(part(cyl(.48, .55, 3.4, x, wy - .25, wz + .9, 'z', 16), 'paint'), part(cyl(.05, .25, .5, x, wy - .25, wz + 2.8, 'z', 12), 'chrome'), part(box(.7, .9, 2.4, s * 1.55, -1.15, -.6), 'paint')); }
    P.push(...wheel(.3, .2, 0, -1.75, 5.0), part(rod(.07, [0, -1.0, 5.0], [0, -1.6, 5.0]), 'chrome')); for (const s of [-1, 1]) P.push(...wheel(.4, .3, s * 1.62, -1.65, -.6), ...wheel(.4, .3, s * 1.62, -1.65, .4));
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) Gl.push(glassPart(box(.03, .35, .45, s * 1.37, .5, 3 - i * 1.3)));
    Gl.push(glassPart(lathe(fus.map(([r, z]) => [r * 1.012 + .01, z]).filter(([, z]) => z > 5.2), 1, 1.05, 28, PI * .62, PI * .76)));
  } else {
    P.push(part(box(3.6, .08, .95, 0, .18, -3.85), 'paint'), part(box(.08, 1.3, 1.15, 0, .9, -3.85), 'paint'), part(cyl(.05, .24, .42, 0, 0, 3.66, 'z', 14), 'chrome'));
    for (const s of [-1, 1]) { P.push(part(rod(.04, [s * .62, -.35, .5], [s * 2.7, wy - .05, wz]), 'chrome'), part(rod(.035, [s * .5, -.55, -.35], [s * 1.25, -.98, -.35]), 'chrome'), ...wheel(.26, .14, s * 1.25, -.99, -.35), part(box(.22, .32, .7, s * 1.25, -.88, -.35), 'paint')); }
    P.push(part(rod(.04, [0, -.5, 2.2], [0, -1.0, 2.2]), 'chrome'), ...wheel(.22, .12, 0, -1.03, 2.2), part(box(.5, .5, 1.4, 0, -.15, 1.4), 'interior'));
    Gl.push(glassPart(lathe(fus.map(([r, z]) => [r * 1.015 + .006, z]).filter(([, z]) => z > .3 && z < 2.6), .95, 1.15, 28, PI * .62, PI * .76)));
    for (const s of [-1, 1]) Gl.push(glassPart(box(.03, .32, .9, s * .66, .32, -.5)));
  }
  const body = mergeGeometries(P), props = cargo ? [-1, 1].map(s => [blades(3, 1.55, .24, .06, 'z'), [s * 3.7, wy - .25, wz + 3.1], 'z']) : [[blades(2, .95, .16, .05, 'z'), [0, 0, 3.9], 'z']];
  return { body, glass: mergeGeometries(Gl), low: body, props, disc: cargo ? 1.65 : 1.0 };
}
// spinning parts and the blur discs that stand in for them at speed
function rigger(def) {
  return (v, mat) => {
    const parts = [], discM = new THREE.MeshBasicMaterial({ color: 0x1a1c1f, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }), y = 0, add = (geo, at, axis, r) => { const o = new THREE.Mesh(geo, mat); o.castShadow = true; const g = new THREE.Group(); g.position.set(at[0], at[1] + y, at[2]); g.add(o); if (r) { const d = new THREE.Mesh(new THREE.CircleGeometry(r, 40), discM); if (axis === 'y') d.rotation.x = -PI / 2; g.add(d); } v.hi.add(g); parts.push([g, axis]); };
    if (def.rotor) { const [geo, h, r] = def.rotor; add(geo, [0, h, 0], 'y', r); add(...def.tail); }
    for (const [geo, at] of def.props || []) add(geo, at, 'z', def.disc);
    let last = performance.now(), ang = 0;
    return { frame() { const n = performance.now(), dt = Math.min(.1, (n - last) / 1000); last = n; const rpm = v.driver === 'net' ? 1 : v.phys.rpm || 0; ang += dt * rpm * (def.rotor ? 34 : 70); for (const [g, ax] of parts) { const o = g.children[0]; o.rotation.set(0, 0, 0); o.rotation[ax] = ax === 'x' ? ang * 4 : ang; } discM.opacity = rpm > .3 ? (rpm - .3) * .5 : 0; for (const [g] of parts) g.children[0].visible = rpm < .85; } };
  };
}
export function buildAircraft() { const h = heli(); h.rig = rigger(h); MODELS.heli = h; const p = plane(false); p.rig = rigger(p); MODELS.plane = p; const c = plane(true); c.rig = rigger(c); MODELS.cargo = c; for (const [m, t] of [[h, 'heli'], [p, 'plane'], [c, 'cargo']]) { const r = SPECS[t].w.rad; m.body.translate(0, r, 0); m.glass.translate(0, r, 0); m.low.computeBoundingSphere(); } }

// where aircraft wait. Bought ones are brought to the owner's stands.
export const HELIPAD = { x: blockPos(0) - 20, z: blockPos(1) - 18 }; // west half of the car park; the middle has a container on it
export const STANDS = [{ type: 'plane', x: 655, z: 52, yaw: PI, paint: 0xe9e9e6 }, { type: 'plane', x: 671, z: 52, yaw: PI, paint: 0xa80c10 }, { type: 'cargo', x: 600, z: -40, yaw: PI, paint: 0xb9bcc0 }, { type: 'heli', x: 560, z: 62, yaw: PI, paint: 0x10284f }, { type: 'heli', x: HELIPAD.x, z: HELIPAD.z, yaw: PI / 2, paint: 0x0c0d0f }];
export const OWNED = { heli: [{ x: HELIPAD.x + 40, z: HELIPAD.z, yaw: PI / 2 }, { x: 582, z: 62, yaw: PI }], plane: [{ x: 640, z: 30, yaw: PI }], cargo: [{ x: 600, z: 15, yaw: PI }] };
export class Airfield {
  constructor(G) {
    this.G = G; this.t = 0; this.v = []; const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#2a2d31'; x.beginPath(); x.arc(128, 128, 126, 0, 7); x.fill(); x.strokeStyle = '#e8e4d8'; x.lineWidth = 10; x.beginPath(); x.arc(128, 128, 104, 0, 7); x.stroke(); x.fillStyle = '#e8e4d8'; x.font = 'bold 150px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('H', 128, 136);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.MeshStandardMaterial({ map: t, roughness: .8, transparent: true, polygonOffset: true, polygonOffsetFactor: -3 });
    for (const s of [...STANDS.filter(s => s.type === 'heli'), ...OWNED.heli]) { const o = new THREE.Mesh(new THREE.CircleGeometry(6, 40).rotateX(-PI / 2), m); o.position.set(s.x, s.x < 0 ? .19 : .04, s.z); o.receiveShadow = true; G.scene.add(o); }
  }
  blips() { return [{ x: HELIPAD.x, z: HELIPAD.z, c: '#9fd8ff', sq: 1 }, { x: STANDS[0].x, z: STANDS[0].z, c: '#9fd8ff', sq: 1 }]; }
  // put an aircraft somewhere, clearing what is in the way
  place(type, s, o = {}) { const G = this.G, T = G.traffic; T.clear(s.x, s.z, type === 'cargo' ? 12 : 8); const v = new Vehicle(G, type, s.x, s.x < 0 ? .17 : .02, s.z, s.yaw, o); v.keep = true; T.list.push(v); return v; }
  frame(dt) {
    if ((this.t -= dt) > 0) return; this.t = 1; const G = this.G, f = G.focus, L = G.traffic.list;
    STANDS.forEach((s, i) => { const b = this.v[i], d = Math.hypot(f.x - s.x, f.z - s.z); if (b && !b.dead && b.health > 0 && (b.driver || Math.hypot(b.pos.x - s.x, b.pos.z - s.z) < 6 || b.pos.distanceTo(f) < 300)) return; if (d > 420 || d < 90 && b !== undefined) return; if (L.some(v => v !== b && Math.hypot(v.pos.x - s.x, v.pos.z - s.z) < 7)) return; if (b && !b.dead && b.driver !== 'player' && b.driver !== 'net') { b.remove(); const n = L.indexOf(b); if (n >= 0) L.splice(n, 1); } this.v[i] = this.place(s.type, s, { paint: s.paint }); });
  }
}
export const isAir = t => !!SPECS[t]?.air;
export { AIR };
