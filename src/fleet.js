// Draws cars and people cheaply: far cars of one model share a draw, and shadows are only drawn where they can be seen.
import * as THREE from 'three'; import { shape, cutout, shadeMat, shadeOnly } from './batch.js';
const _m = new THREE.Matrix4();
// place of the body: the group's own matrix, lowered by the wheel radius
const bodyAt = (v, m) => { const g = v.group; m.compose(g.position, g.quaternion, g.scale); const e = m.elements, r = v.spec.w.rad; for (let i = 0; i < 3; i++) e[12 + i] -= e[4 + i] * r; return m; };
class Pool { // one instanced mesh that grows when it has to
  constructor(scene, geo, mat, shade) { this.scene = scene; this.geo = geo; this.mat = mat; this.shade = shade; this.n = 0; this.max = 0; this.grow(8); }
  grow(max) {
    const old = this.m, g = this.geo; let geo = g; this.ex = []; if (!this.shade) { geo = new THREE.BufferGeometry(); geo.setIndex(g.index); for (const k in g.attributes) geo.setAttribute(k, g.attributes[k]); geo.boundingSphere = g.boundingSphere; for (const k of ['iPaint', 'iLight', 'iDent0', 'iDent1', 'iDent2', 'iDent3', 'iDent4']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k, a); this.ex.push(a); } }
    const m = this.m = new THREE.InstancedMesh(geo, this.mat, max); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.receiveShadow = !this.shade; if (this.shade) shadeOnly(m); this.scene.add(m); if (old) { m.instanceMatrix.array.set(old.instanceMatrix.array); this.ex.forEach((a, i) => a.array.set(this.old[i].array)); this.scene.remove(old); if (!this.shade) old.geometry.dispose(); old.dispose(); } this.old = this.ex; this.max = max;
  }
  put(v) { if (this.n === this.max) this.grow(this.max * 2); const n = this.n++; bodyAt(v, _m).toArray(this.m.instanceMatrix.array, n * 16); if (this.shade) return; const E = this.ex, p = v.paint, D = v.uC.dent.value; E[0].setXYZW(n, p.r, p.g, p.b, v.dirt); v.light.toArray(E[1].array, n * 4); for (let i = 0; i < 5; i++) D[i].toArray(E[2 + i].array, n * 4); }
  end() { this.m.count = this.n; this.m.visible = this.n > 0; if (this.n) { this.m.instanceMatrix.needsUpdate = true; for (const a of this.ex) a.needsUpdate = true; } this.n = 0; }
}
export class Fleet {
  constructor(G, models, mat) { this.G = G; this.models = models; this.mat = mat; this.kinds = {}; }
  kind(t) { if (this.kinds[t]) return this.kinds[t]; const S = this.G.scene, m = this.models[t]; return this.kinds[t] = { far: new Pool(S, m.low, this.mat, false), near: new Pool(S, shape([m.body]), shadeMat, true), low: new Pool(S, shape([m.low]), shadeMat, true) }; }
  cull(V) {
    for (const v of this.G.traffic.list) { if (!v.group.visible) continue; const k = this.kind(v.type), p = v.group.position, r = v.spec.half[2] + (v.spec.air ? 5 : 1); /* wings and rotors reach further */ if (v.far && V.sees(p.x, p.y, p.z, r)) k.far.put(v); if (V.shades(p.x, p.y, p.z, r)) (v.far ? k.low : k.near).put(v); }
    for (const t in this.kinds) for (const k in this.kinds[t]) this.kinds[t][k].end();
  }
}
// People: one shadow shape each, nothing drawn and no moving of bones while they are out of sight.
export class Crowd {
  constructor(G) { this.G = G; }
  cull(V) {
    for (const h of this.G.humans) {
      const g = h.group, s = h.shade, p = g.position, out = g.parent !== this.G.scene; // someone inside a room or on a stage of their own is always drawn
      const a = out || V.sees(p.x, p.y + .8, p.z, 1.6) > 0, b = out || V.shades(p.x, p.y + .8, p.z, 1.6) > 0; if (a !== h.shown) { h.shown = a; for (const m of h.meshes) m.layers.mask = a ? 1 : 0; } s.visible = b && h.meshes[0].visible; h.unseen = !a && !b;
      // close by, arms and hands may be posed by hand on top of the animation, so only those further off stop moving
      if (h.unseen && Math.hypot(p.x - V.cam.x, p.z - V.cam.z) > 32) h.still = 3; else if (h.still) { h.still = 0; h.catchUp(); }
    }
  }
}
// The shadow of a whole person as one mesh. Hair and other cut-out parts keep their texture.
const SKIN = ['skinIndex', 'skinWeight'], shades = new WeakMap(); // not in userData: copying a model turns that into text, pictures and all
export function shadeOf(src, meshes) {
  let s = shades.get(src); if (!s) shades.set(src, s = (() => { const cut = meshes.filter(m => m.material.alphaTest > 0), c = cut.length ? cutout(cut[0].material.map, cut[0].material.alphaTest) : null; return { g: shape(meshes.filter(m => !(m.material.alphaTest > 0)).map(m => m.geometry), c ? cut.map(m => m.geometry) : null, SKIN), c }; })());
  const f = meshes[0], o = shadeOnly(new THREE.SkinnedMesh(s.g, s.c ? s.c.mat : shadeMat)); if (s.c) o.customDepthMaterial = s.c.depth; o.frustumCulled = false; o.bind(f.skeleton, f.bindMatrix); f.parent.add(o); return o;
}
