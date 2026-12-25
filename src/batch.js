// Drawing many copies of things with few draw calls: what the camera sees and what throws a shadow into view are chosen separately.
import * as THREE from 'three'; import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
const V3 = THREE.Vector3, _m = new THREE.Matrix4(), _p = new THREE.Matrix4(), CELL = 52;
export const SHADE = 1; // layer that only the sun's shadow map looks at
export const shadeMat = new THREE.MeshBasicMaterial(), shadeMat2 = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
export const shadeOnly = o => { o.layers.set(SHADE); o.castShadow = true; o.receiveShadow = false; return o; };
const f32 = (a, n = a.itemSize) => { const o = new Float32Array(a.count * n), G = ['getX', 'getY', 'getZ', 'getW']; for (let i = 0; i < a.count; i++) for (let k = 0; k < n; k++) o[i * n + k] = a[G[k]](i); return new THREE.BufferAttribute(o, n); };
const index = g => g.index || new THREE.BufferAttribute(Uint32Array.from({ length: g.attributes.position.count }, (_, i) => i), 1);
// just the shape, for the shadow map. `cut` parts keep their texture coordinates, solid ones are marked by a far-off u
export function shape(solid, cut = null, extra = []) {
  const one = (g, u) => { const o = new THREE.BufferGeometry(); o.setAttribute('position', f32(g.attributes.position)); for (const k of extra) o.setAttribute(k, g.attributes[k].clone()); if (cut) { const n = g.attributes.position.count; o.setAttribute('uv', u ? f32(g.attributes.uv, 2) : new THREE.BufferAttribute(new Float32Array(n * 2).fill(-99), 2)); } o.setIndex([...index(g).array]); return o; };
  return mergeGeometries([...solid.map(g => one(g, false)), ...(cut || []).map(g => one(g, true))]);
}
// solid and cut-out parts in one draw: solid parts throw the same shadow as when drawn alone, by their back faces
export function cutout(map, alphaTest) {
  const d = new THREE.MeshDepthMaterial(); d.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vSolid;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvSolid=uv.x<-50.?1.:0.;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSolid;').replace('#include <alphatest_fragment>', `if(vSolid>.5){ if(gl_FrontFacing) discard; } else if(diffuseColor.a<${alphaTest.toFixed(3)}) discard;`); }; d.customProgramCacheKey = () => 'cutout' + alphaTest;
  return { mat: new THREE.MeshBasicMaterial({ map, alphaTest, side: THREE.DoubleSide }), depth: d };
}

// What the camera sees, and which casters can throw a shadow into that view.
export class View {
  constructor() { this.f = new THREE.Frustum(); this.cam = new V3(); this.dir = new V3(); this.k = new V3(0, 1, 0); this.lx = new V3(1, 0, 0); this.ly = new V3(0, 0, 1); this.at = new V3(); this.R = 100; this.sun = true; this.n = 0; this.p = new Float64Array(24); }
  // false when nothing has changed enough to matter: the edges are a little wider than the picture to cover the difference
  set(cam, sun, force) {
    const d = cam.getWorldDirection(this._d ||= new V3()), s = sun.shadow.camera.right, k = (this._k ||= new V3()).copy(sun.position).sub(sun.target.position).normalize(), on = sun.intensity > 0;
    if (!force && this.n && on === this.sun && s === this.R && this.fov === cam.fov && this.asp === cam.aspect && this.cam.distanceToSquared(cam.position) < .6 && this.at.distanceToSquared(sun.target.position) < 1 && this.dir.dot(d) > .9997 && this.k.dot(k) > .99999) return false;
    this.n++; this.cam.copy(cam.position); this.dir.copy(d); this.fov = cam.fov; this.asp = cam.aspect; this.sun = on; this.R = s; this.k.copy(k); this.at.copy(sun.target.position); this.lx.set(k.z, 0, -k.x).normalize(); this.ly.crossVectors(k, this.lx);
    _p.copy(cam.projectionMatrix); _p.elements[0] *= .93; _p.elements[5] *= .93; this.f.setFromProjectionMatrix(_m.multiplyMatrices(_p, cam.matrixWorldInverse)); this.f.planes.forEach((q, i) => { q.normal.toArray(this.p, i * 4); this.p[i * 4 + 3] = q.constant; }); return true;
  }
  // 0 outside, 1 on the edge, 2 completely inside
  sees(x, y, z, r) { let v = 2; const p = this.p; r += 2; for (let i = 0; i < 24; i += 4) { const d = p[i] * x + p[i + 1] * y + p[i + 2] * z + p[i + 3]; if (d < -r) return 0; if (d < r) v = 1; } return v; }
  // the shadow map covers a square around the player; a shadow inside it still has to fall somewhere the camera looks
  shades(x, y, z, r) {
    if (!this.sun) return 0; const a = this.at, k = this.k, X = x - a.x, Y = y - a.y, Z = z - a.z, m = this.R + r + 2; if (Math.abs(X * this.lx.x + Z * this.lx.z) > m || Math.abs(X * this.ly.x + Y * this.ly.y + Z * this.ly.z) > m) return 0;
    const L = Math.min(650, Math.max(0, y + r + 9) / Math.max(.02, k.y)), p = this.p; r += 3; for (let i = 0; i < 24; i += 4) { const d = p[i] * x + p[i + 1] * y + p[i + 2] * z + p[i + 3]; if (d < -r && d - (p[i] * k.x + p[i + 1] * k.y + p[i + 2] * k.z) * L < -r) return 0; } return 1;
  }
}

// One set of meshes showing a chosen part of a batch: large shapes are instanced, small ones share a single mesh whose index list is rewritten.
class Layer {
  constructor(B, geos, mat, shade, depth) {
    this.shade = shade; this.cols = !shade && !!B.inst[0]?.col; const use = geos.map(() => []); for (const e of B.inst) { use[e.hi].push(e); if (e.lo != null && e.lo !== e.hi) use[e.lo].push(e); }
    const tris = i => index(geos[i]).count / 3, small = B.fuse ? geos.map((_, i) => i).filter(i => use[i].length && tris(i) <= 500 && tris(i) * use[i].length <= 9000) : [], F = small.length > 1 ? new Set(small) : new Set();
    const ready = m => { m.frustumCulled = false; m.receiveShadow = !shade; m.castShadow = false; if (shade) shadeOnly(m); if (depth) m.customDepthMaterial = depth; return m; };
    this.ims = geos.map((g, i) => { if (F.has(i)) return null; const n = Math.max(1, use[i].length), m = ready(new THREE.InstancedMesh(g, mat, n)); m.count = 0; m.visible = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (this.cols) { m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); m.instanceColor.setUsage(THREE.DynamicDrawUsage); } return m; });
    if (F.size) this.fuse(geos, use, F, mat, ready, B); this.meshes = this.ims.filter(Boolean); if (this.one) this.meshes.push(this.one);
  }
  fuse(geos, use, F, mat, ready, B) {
    const tint = this.cols && B.tint, names = Object.keys(geos[[...F][0]].attributes).filter(k => k !== 'color' || tint || mat.vertexColors), src = new Map(); let nv = 0, ni = 0; for (const i of F) { const g = geos[i], s = { v: g.attributes.position.count, ix: index(g).array, a: names.map(k => f32(g.attributes[k])) }; src.set(i, s); nv += s.v * use[i].length; ni += s.ix.length * use[i].length; }
    const out = names.map((k, n) => new THREE.BufferAttribute(new Float32Array(nv * src.get([...F][0]).a[n].itemSize), src.get([...F][0]).a[n].itemSize)), p = new V3(); this.ix = new Uint32Array(ni); this.part = geos.map(() => null); let v = 0, q = 0;
    for (const i of F) { const s = src.get(i); this.part[i] = new Map(); for (const e of use[i]) { this.part[i].set(e, this.ix.subarray(q, q += s.ix.length)); for (let k = 0; k < s.ix.length; k++) this.ix[q - s.ix.length + k] = s.ix[k] + v; names.forEach((nm, n) => { const a = s.a[n], o = out[n]; for (let k = 0; k < s.v; k++) { if (nm === 'position') p.fromBufferAttribute(a, k).applyMatrix4(e.m).toArray(o.array, (v + k) * 3); else if (nm === 'normal') p.fromBufferAttribute(a, k).transformDirection(e.m).toArray(o.array, (v + k) * 3); else if (nm === 'color' && tint) for (let c = 0; c < 3; c++) o.array[(v + k) * 3 + c] = e.col.getComponent(c) * (mat.vertexColors ? a.array[k * 3 + c] : 1); else for (let c = 0; c < a.itemSize; c++) o.array[(v + k) * a.itemSize + c] = a.array[k * a.itemSize + c]; } }); v += s.v; } }
    const g = new THREE.BufferGeometry(); names.forEach((k, n) => g.setAttribute(k, out[n])); g.setIndex(new THREE.BufferAttribute(new Uint32Array(ni), 1)); g.index.setUsage(THREE.DynamicDrawUsage); g.setDrawRange(0, 0);
    // the tint of each building travels in the vertex colours here, not per instance
    let mt = mat; if (tint && !mat.vertexColors) { mt = mat.clone(); mt.defines = { ...mat.defines }; mt.vertexColors = true; mt.onBeforeCompile = mat.onBeforeCompile; mt.customProgramCacheKey = mat.customProgramCacheKey; } this.one = ready(new THREE.Mesh(g, mt)); this.one.visible = false; this.n1 = 0;
  }
  begin() { for (const m of this.ims) if (m) m.count = 0; this.n1 = 0; }
  put(i, e) {
    const m = this.ims[i]; if (!m) { const a = this.part[i].get(e); this.one.geometry.index.array.set(a, this.n1); this.n1 += a.length; return; }
    const n = m.count++; m.instanceMatrix.array.set(e.f, n * 16); if (this.cols) { const K = m.instanceColor.array, q = n * 3; K[q] = e.col.x; K[q + 1] = e.col.y; K[q + 2] = e.col.z; }
  }
  end() {
    const u = (a, n) => { a.clearUpdateRanges(); a.addUpdateRange(0, n); a.needsUpdate = true; }; for (const m of this.ims) { if (!m) continue; m.visible = m.count > 0; if (!m.count) continue; u(m.instanceMatrix, m.count * 16); if (this.cols) u(m.instanceColor, m.count * 3); }
    if (this.one) { this.one.visible = this.n1 > 0; this.one.geometry.setDrawRange(0, this.n1); if (this.n1) u(this.one.geometry.index, this.n1); }
  }
}

// a spot in the city with room for what stands there; the answer for the current view is kept
const _c = new V3(), _r = new V3(), GRID = new Map();
class Place {
  constructor() { this.box = new THREE.Box3(); this.c = null; this.n = this.k = -1; this.a = this.b = 0; }
  grow(c, r) { this.box.union(_b.set(_r.copy(c).subScalar(r), c.addScalar(r))); }
  fix() { this.c = this.box.getCenter(new V3()); this.r = this.box.max.distanceTo(this.c); }
  seen(V) { if (this.n !== V.n) { this.n = V.n; if (!this.c) this.fix(); const c = this.c; this.a = V.sees(c.x, c.y, c.z, this.r); } return this.a; }
  shading(V) { if (this.k !== V.n) { this.k = V.n; if (!this.c) this.fix(); const c = this.c; this.b = V.shades(c.x, c.y, c.z, this.r); } return this.b; }
}
const _b = new THREE.Box3();
// Copies of a few shapes in one material, with a near and a far shape each.
export class Batch {
  static dirty = false;
  // shadow: throws a shadow. only: is nothing but a shadow. depth: material for the shadow map. fuse: small shapes may be joined into one mesh
  constructor(mat, shadow = true, { only = false, depth = null, fuse = true, tint = false, shade = mat.side === THREE.DoubleSide ? shadeMat2 : shadeMat } = {}) { this.mat = mat; this.geos = []; this.inst = []; this.shadow = shadow; this.only = only; this.depth = depth; this.fuse = fuse; this.tint = tint; this.order = 0; this.shade = shade; this.casts = []; }
  geo(g, casts = true) { const same = this.geos.findIndex(o => sameGeo(o, g)); if (same >= 0) return same; g.computeBoundingSphere(); this.geos.push(g); this.casts.push(casts); return this.geos.length - 1; }
  // everything added with the same matrix (all parts of one building or tree) is checked against the view together
  add(hi, lo, m, col, lodD = 95, maxD = 1e9) { const s = this.geos[hi].boundingSphere, u = m.u ||= new Place(), e = { hi, lo, m, f: new Float32Array(m.elements), col, lodD, maxD, x: m.elements[12], z: m.elements[14], u }; u.grow(_c.copy(s.center).applyMatrix4(m), s.radius * m.getMaxScaleOnAxis()); this.inst.push(e); return e; }
  build(scene) {
    this.main = this.only ? null : new Layer(this, this.geos, this.mat, false); this.cast = this.shadow ? new Layer(this, this.only ? this.geos : this.geos.map(g => shape([g])), this.only ? this.mat : this.shade, true, this.depth) : null; this.ims = this.main?.meshes || []; this.sims = this.cast?.meshes || []; for (const m of this.ims) m.renderOrder = this.order; for (const m of [...this.ims, ...this.sims]) scene.add(m);
    const C = new Map(); for (const e of this.inst) { const k = Math.floor(e.x / CELL) + ',' + Math.floor(e.z / CELL); if (!C.has(k)) { let g = GRID.get(k); if (!g) { GRID.set(k, g = new Place()); g.x = (Math.floor(e.x / CELL) + .5) * CELL; g.z = (Math.floor(e.z / CELL) + .5) * CELL; } C.set(k, { L: [], g, maxD: 0 }); } const c = C.get(k); c.L.push(e); c.maxD = Math.max(c.maxD, e.maxD); c.g.box.union(e.u.box); }
    this.cells = [...C.values()];
  }
  cull(V) {
    const M = this.main, S = this.cast, cx = V.cam.x, cz = V.cam.z; M?.begin(); S?.begin();
    for (const { L, g, maxD } of this.cells) {
      if (maxD < 1e8 && Math.hypot(g.x - cx, g.z - cz) - CELL * .71 > maxD) continue; const a = M ? g.seen(V) : 0, b = S ? g.shading(V) : 0; if (!a && !b) continue;
      for (const e of L) { if (e.dead) continue; const u = e.u, A = a && (a === 2 || u.seen(V)), H = b && u.shading(V); if (!A && !H) continue; const x = e.x - cx, z = e.z - cz, d = x * x + z * z; if (d > e.maxD * e.maxD) continue; const i = d < e.lodD * e.lodD ? e.hi : (e.lo ?? e.hi); if (A) M.put(i, e); if (H && this.casts[i]) S.put(i, e); }
    }
    M?.end(); S?.end();
  }
  kill(e) { e.dead = true; Batch.dirty = true; }
}
function sameGeo(a, b) { const p = a.attributes.position, q = b.attributes.position; if (a === b) return true; if (p.count !== q.count || index(a).count !== index(b).count) return false; for (const k in a.attributes) { const x = a.attributes[k], y = b.attributes[k]; if (!y) return false; for (let i = 0; i < x.count; i++) if (Math.abs(x.getX(i) - y.getX(i)) > 1e-5 || Math.abs(x.getY(i) - y.getY(i)) > 1e-5 || x.itemSize > 2 && Math.abs(x.getZ(i) - y.getZ(i)) > 1e-5) return false; } const s = index(a).array, t = index(b).array; for (let i = 0; i < s.length; i++) if (s[i] !== t[i]) return false; return true; }
// fixed things that only need a yes or no: a shadow shape each, left out while its shadow cannot be seen
export class Casters { constructor(scene) { this.scene = scene; this.list = []; } add(g, mat = shadeMat, m = null) { const o = shadeOnly(new THREE.Mesh(g, mat)); if (m) o.applyMatrix4(m); o.updateMatrixWorld(); g.boundingSphere || g.computeBoundingSphere(); this.list.push({ o, s: g.boundingSphere.clone().applyMatrix4(o.matrixWorld) }); this.scene.add(o); return o; } cull(V) { for (const { o, s } of this.list) o.visible = !!V.shades(s.center.x, s.center.y, s.center.z, s.radius); } }
// a copy with plain numbers, moved into place, ready for merging
export const placed = (g, m, keep = ['position', 'normal']) => { const o = new THREE.BufferGeometry(); for (const k of keep) o.setAttribute(k, f32(g.attributes[k])); o.setIndex([...index(g).array]); return o.applyMatrix4(m); };
