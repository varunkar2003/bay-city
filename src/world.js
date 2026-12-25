import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { N, P, RW, HALF, BLOCK, SW, CURB, EDGE, SEA, cleared, roadPos, blockPos, DIRS, rightOf, rng, blockKind, terrainH } from './layout.js';
import * as M from './materials.js';
const { WALL } = M, V3 = THREE.Vector3, _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new V3(1, 1, 1), UP = new V3(0, 1, 0);
const mtx = (x, y, z, yaw = 0, s = 1) => new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, yaw), new V3(s, s, s));
// Instancing with our own culling + LOD: one draw per distinct shape, however many copies are on screen.
class Batch {
  constructor(mat, shadow = true) { this.mat = mat; this.geos = []; this.inst = []; this.shadow = shadow; }
  geo(g) { g.computeBoundingSphere(); this.geos.push(g); return this.geos.length - 1; }
  add(hi, lo, m, col, lodD = 95, maxD = 1e9) { const s = this.geos[hi].boundingSphere, c = s.center.clone().applyMatrix4(m), e = { hi, lo, m, col, lodD, maxD, x: m.elements[12], z: m.elements[14], c, r: s.radius * m.getMaxScaleOnAxis() }; this.inst.push(e); return e; }
  build(scene) {
    const n = this.geos.map(() => 0); for (const e of this.inst) { n[e.hi]++; if (e.lo != null && e.lo !== e.hi) n[e.lo]++; }
    this.ims = this.geos.map((g, i) => { const m = new THREE.InstancedMesh(g, this.mat, Math.max(1, n[i])); m.count = 0; m.castShadow = this.shadow; m.receiveShadow = true; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (this.inst[0]?.col) { m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, n[i]) * 3), 3); m.instanceColor.setUsage(THREE.DynamicDrawUsage); } scene.add(m); return m; });
  }
  cull(cam, planes, shR) {
    for (const m of this.ims) m.count = 0; const cx = cam.x, cz = cam.z;
    for (const e of this.inst) { if (e.dead) continue; const d = Math.hypot(e.x - cx, e.z - cz); if (d > e.maxD) continue; const c = e.c, r = e.r + 5; let vis = this.shadow && d < shR + e.r; if (!vis) { vis = true; for (const p of planes) if (p.normal.x * c.x + p.normal.y * c.y + p.normal.z * c.z + p.constant < -r) { vis = false; break; } } if (!vis) continue; const m = this.ims[d < e.lodD ? e.hi : (e.lo ?? e.hi)], i = m.count++; m.instanceMatrix.array.set(e.m.elements, i * 16); if (e.col) { const k = m.instanceColor.array, q = i * 3; k[q] = e.col.x; k[q + 1] = e.col.y; k[q + 2] = e.col.z; } }
    for (const m of this.ims) { m.visible = m.count > 0; if (!m.count) continue; const u = (a, n) => { a.clearUpdateRanges(); a.addUpdateRange(0, m.count * n); a.needsUpdate = true; }; u(m.instanceMatrix, 16); if (m.instanceColor) u(m.instanceColor, 3); }
  }
  kill(e) { e.dead = true; }
}
const norm = g => { const o = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv', 'color']) { let a = g.attributes[k]; if (!a) { const n = g.attributes.position.count, s = k === 'uv' ? 2 : 3; a = new THREE.BufferAttribute(new Float32Array(n * s).fill(k === 'color' ? 1 : 0), s); } else if (k === 'color') { const n = a.count, f = new Float32Array(n * 3); for (let i = 0; i < n; i++) f.set([a.getX(i), a.getY(i), a.getZ(i)], i * 3); a = new THREE.BufferAttribute(f, 3); } o.setAttribute(k, a); } o.setIndex(g.index); return o; };
const BT = { // footprint + wall choices
  brick: { w: 23, d: 21, h: 24, walls: [[WALL.red, WALL.brown], [WALL.brown, WALL.concrete], [WALL.yellow, WALL.sand]] }, brown: { w: 19, d: 21, h: 21, walls: [[WALL.brown, WALL.granite], [WALL.red, WALL.concrete], [WALL.sand, WALL.sand]] },
  painted: { w: 27, d: 23, h: 27, walls: [[WALL.painted, WALL.concrete], [WALL.yellow, WALL.granite], [WALL.red, WALL.sand]] }, resid: { w: 27, d: 23, h: 34, walls: [[WALL.white, WALL.concrete], [WALL.grey, WALL.granite], [WALL.smooth, WALL.concrete]] },
  shoprow: { w: 35, d: 19, h: 10.5, walls: [[WALL.painted, WALL.painted], [WALL.white, WALL.brown], [WALL.red, WALL.brown]] }, office: { w: 31, d: 27, h: 50, walls: [[WALL.concrete, WALL.granite], [WALL.smooth, WALL.granite], [WALL.sand, WALL.granite]] },
  hotel: { w: 29, d: 25, h: 54, walls: [[WALL.brown, WALL.sand], [WALL.sand, WALL.granite], [WALL.red, WALL.sand]] }, deco: { w: 34, d: 34, h: 96, walls: [[WALL.sand, WALL.granite], [WALL.concrete, WALL.granite]] },
  tower: { w: 32, d: 32, h: 126, walls: [[WALL.granite, WALL.granite]] }, tower2: { w: 38, d: 30, h: 101, walls: [[WALL.granite, WALL.granite]] }, mid: { w: 30, d: 28, h: 45, walls: [[WALL.white, WALL.granite], [WALL.smooth, WALL.granite], [WALL.granite, WALL.granite]] },
};
export class World {
  constructor(scene, R, phys) { this.scene = scene; this.R = R; this.phys = phys; this.buildings = []; this.seats = []; this.knock = new Map(); this.debris = []; this.fountains = []; this.near = []; this.blips = []; this.t = 0; }
  // height of the solid ground, floor or deck under a point; the hills are coarser than terrainH says
  floor(x, y, z) { const h = this.phys.castRay(new this.R.Ray({ x, y, z }, { x: 0, y: -1, z: 0 }), 60, true, undefined, undefined, undefined, undefined, c => !c.parent()); return h ? y - h.timeOfImpact : -1e9; }
  fixed(desc) { return this.phys.createCollider(desc.setFriction(.9)); }
  async build(A) { this.ground(); this.blocks(); await this.city(A); this.nature(A); this.props(A); this.ramps(); for (const b of this.batches) b.build(this.scene); }
  ground() {
    const S = 1700, n = 170, g = new THREE.PlaneGeometry(S, S, n, n).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, terrainH(p.getX(i), p.getZ(i))); g.computeVertexNormals();
    const m = new THREE.Mesh(g, M.groundMaterial()); m.receiveShadow = true; this.scene.add(m);
    this.fixed(this.R.ColliderDesc.cuboid(EDGE + 14, 2, EDGE + 14).setTranslation(0, -2, 0)); 
    const idx = []; for (let i = 0; i < g.index.count; i += 3) { const a = [0, 1, 2].map(k => g.index.getX(i + k)); if (a.some(k => Math.max(Math.abs(p.getX(k)), Math.abs(p.getZ(k))) > EDGE + 12)) idx.push(...a); }
    this.fixed(this.R.ColliderDesc.trimesh(new Float32Array(p.array), new Uint32Array(idx)));
    const w = new THREE.Mesh(new THREE.PlaneGeometry(5200, 2400).rotateX(-Math.PI / 2), M.waterMaterial()); w.position.set(0, SEA, EDGE + 1230); w.receiveShadow = true; this.scene.add(w);
    const LIM = S / 2 - 12; for (const [x, z, a, b] of [[LIM, 0, 1, LIM], [-LIM, 0, 1, LIM], [0, -LIM, LIM, 1], [0, LIM, LIM, 1]]) this.fixed(this.R.ColliderDesc.cuboid(a, 200, b).setTranslation(x, 0, z));
  }
  blocks() {
    const h = BLOCK / 2, r = 3.2, s = new THREE.Shape(); s.moveTo(-h + r, -h); s.lineTo(h - r, -h); s.absarc(h - r, -h + r, r, -Math.PI / 2, 0); s.lineTo(h, h - r); s.absarc(h - r, h - r, r, 0, Math.PI / 2); s.lineTo(-h + r, h); s.absarc(-h + r, h - r, r, Math.PI / 2, Math.PI); s.lineTo(-h, -h + r); s.absarc(-h + r, -h + r, r, Math.PI, Math.PI * 1.5);
    const g = new THREE.ExtrudeGeometry(s, { depth: CURB - .03, bevelEnabled: true, bevelThickness: .03, bevelSize: .03, bevelOffset: -.03, bevelSegments: 1, curveSegments: 5 }).rotateX(-Math.PI / 2), by = { city: [], park: [] };
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const k = blockKind(i, j); by[k === 'park' ? 'park' : 'city'].push([i, j]); this.fixed(this.R.ColliderDesc.roundCuboid(h - .06, CURB / 2 - .05 + 1, h - .06, .05).setTranslation(blockPos(i), CURB / 2 - 1, blockPos(j))); }
    for (const k in by) { const m = new THREE.InstancedMesh(g, M.blockMaterial(k), by[k].length); by[k].forEach(([i, j], n) => m.setMatrixAt(n, mtx(blockPos(i), 0, blockPos(j)))); m.receiveShadow = true; m.computeBoundingSphere(); this.scene.add(m); }
  }
  async city(A) {
    const mats = { wall: await M.wallMaterial(), trim: M.trimMaterial(), glass: M.glassMaterial(false), shop: M.glassMaterial(true), sign: M.signMaterial(), roof: M.roofMaterial() }, B = this.B = {}; for (const k in mats) B[k] = new Batch(mats[k], k === 'wall' || k === 'trim' || k === 'glass'); this.batches = Object.values(B);
    const G = {}; // building -> role -> [hi, lo]
    A.buildings.traverse(o => { if (!o.isMesh) return; const nm = (o.parent.name.match(/_(hi|lo)$/) ? o.parent : o).name.replace(/_\d+$/, ''), [, n, l] = nm.match(/^(.*)_(hi|lo)$/), role = o.material.name; (G[n] ||= {})[role] ||= [null, null]; G[n][role][l === 'hi' ? 0 : 1] = B[role === 'wall2' ? 'wall' : role].geo(norm(o.geometry)); });
    const put = (type, x, z, yaw, r) => {
      const t = BT[type], [w1, w2] = t.walls[Math.floor(r() * t.walls.length)], m = mtx(x, CURB, z, yaw), tint = .84 + r() * .26, warm = (r() - .5) * .08;
      for (const role in G[type]) { let [hi, lo] = G[type][role]; const col = role.startsWith('wall') ? new V3((role === 'wall' ? w1 : w2) * 2 + tint + warm, tint, tint - warm) : new V3(1, 1, 1); if (hi == null) continue; B[role === 'wall2' ? 'wall' : role].add(hi, lo, m, col, 88, lo == null ? 88 : 1e9); }
      const sw = Math.abs(Math.sin(yaw)) > .5, w = sw ? t.d : t.w, d = sw ? t.w : t.d; this.buildings.push({ x, z, w, d, h: t.h });
      if (type === 'deco') { this.fixed(this.R.ColliderDesc.cuboid(17, 18, 17).setTranslation(x, 18, z)); } else this.fixed(this.R.ColliderDesc.cuboid(w / 2 - .4, t.h / 2, d / 2 - .4).setTranslation(x, t.h / 2, z));
    };
    const LOW = ['brick', 'brown', 'painted', 'shoprow', 'brick', 'resid'], MID = ['office', 'hotel', 'mid', 'resid', 'painted'], TOP = ['tower', 'deco', 'tower2', 'tower'];
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const k = blockKind(i, j), r = rng(i * 97 + j * 31 + 5), cx = blockPos(i), cz = blockPos(j), lim = BLOCK / 2 - SW; if (['park', 'stunt', 'lot', 'plaza'].includes(k)) continue;
      if (k === 'downtown') { const o = r() < .5; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const t = r() < .72 ? TOP[Math.floor(r() * 4)] : MID[Math.floor(r() * 3)]; put(t, cx + a * (lim - BT[t].w / 2), cz + b * (lim - BT[t].d / 2), b > 0 ? 0 : Math.PI, r); } continue; }
      const L = k === 'mid' ? MID : LOW;
      for (const s of [-1, 1]) { let x = -lim, guard = 0; const row = []; while (guard++ < 12) { const t = L[Math.floor(r() * L.length)]; if (x + BT[t].w > lim + .1) { const f = L.find(q => x + BT[q].w <= lim + .1); if (!f) break; row.push([f, x]); x += BT[f].w; continue; } row.push([t, x]); x += BT[t].w; }
        const gap = (lim - x) / Math.max(1, row.length - 1); row.forEach(([t, px], n) => put(t, cx + px + BT[t].w / 2 + gap * n, cz + s * (lim - BT[t].d / 2), s > 0 ? 0 : Math.PI, r)); }
    }
  }
  nature(A) {
    const G = {}, bark = new THREE.MeshStandardMaterial({ color: 0x5a4838, roughness: .95 }), lm = M.leafMaterial(A.leaf), pm = M.leafMaterial(A.palm); M.patch(bark, { key: 'bark', uv: true, map: 'diffuseColor.rgb*=.6+.7*vns(vec2(vU.x*9.,vU.y*2.));' });
    const B = { bark: new Batch(bark), leaf: new Batch(lm), palm: new Batch(pm) }; this.batches.push(...Object.values(B));
    A.nature.traverse(o => { if (!o.isMesh) return; const nm = (/_(hi|lo)$/.test(o.parent.name) ? o.parent : o).name.replace(/_(\d+)$/, ''), [, n, l] = nm.match(/^(.*)_(hi|lo)$/), role = o.material.name; const g = norm(o.geometry); g.deleteAttribute('color'); ((G[n] ||= {})[role] ||= [null, null])[l === 'hi' ? 0 : 1] = B[role].geo(g); });
    const put = (n, x, z, s, yaw, solid = true, y = null) => { const m = mtx(x, y ?? terrainH(x, z) + (Math.max(Math.abs(x), Math.abs(z)) < HALF ? CURB : -.1), z, yaw, s); for (const role in G[n]) { const [hi, lo] = G[n][role]; B[role].add(hi, lo, m, null, 48, n === 'bush' ? 110 : 1e9); } if (solid) this.fixed(this.R.ColliderDesc.cylinder(2, .22 * s).setTranslation(x, m.elements[13] + 2, z)); };
    const r = rng(77), T = ['tree0', 'tree1', 'tree2'], pick = () => T[Math.floor(r() * 3)];
    this.pits = [];
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const cx = blockPos(i), cz = blockPos(j), k = blockKind(i, j), h = BLOCK / 2, palm = j === N - 1 || i % 3 === 0 && k !== 'park';
      for (const o of [-34, -17, 0, 17, 34]) for (const [x, z] of [[o, -h + 1.1], [o, h - 1.1], [-h + 1.1, o], [h - 1.1, o]]) if (r() < (k === 'downtown' ? .5 : .68)) { this.pits.push([cx + x, cz + z]); palm ? put(r() < .5 ? 'palm0' : 'palm1', cx + x, cz + z, .85 + r() * .25, r() * 6.3) : put(pick(), cx + x, cz + z, .72 + r() * .25, r() * 6.3); }
      if (k === 'park') { for (let n = 0; n < 34; n++) { const x = (r() - .5) * 70, z = (r() - .5) * 70, d = Math.hypot(x, z); if (Math.abs(d - 19) < 3 || Math.abs(Math.abs(x) - Math.abs(z)) < 3.4 || d < 6) continue; put(pick(), cx + x, cz + z, .9 + r() * .4, r() * 6.3); } for (let n = 0; n < 30; n++) { const a = r() * 6.3; put('bush', cx + Math.cos(a) * 23, cz + Math.sin(a) * 23, .8 + r() * .5, a, false); } }
      if (k === 'plaza') for (const [x, z] of [[-20, -20], [20, -20], [-20, 20], [20, 20], [-20, 0], [20, 0]]) put('palm1', cx + x, cz + z, 1, r() * 6); }
    for (let n = 0; n < 620; n++) { const x = (r() - .5) * 1560, z = -r() * 1200 + EDGE; if (Math.max(Math.abs(x), Math.abs(z)) < EDGE + 9 || cleared(x, z)) continue; put(r() < .9 ? pick() : 'bush', x, z, .85 + r() * .6, r() * 6.3, Math.max(Math.abs(x), Math.abs(z)) < EDGE + 120); }
    for (let n = 0; n < 46; n++) { const x = -HALF + n * (2 * HALF) / 45 + r() * 6; if (cleared(x, EDGE + 18)) continue; put(r() < .5 ? 'palm0' : 'palm1', x, EDGE + 15 + r() * 6, .9 + r() * .3, r() * 6); }
  }
  // textured scans: only the ones near the player are submitted
  nearSet(node, max = 60) { const prims = []; node.updateMatrixWorld(true); node.traverse(o => { if (o.isMesh) { const m = M.patch(o.material.clone(), { key: 'std' + (o.material.map ? 1 : 0) }); const im = new THREE.InstancedMesh(o.geometry, m, max); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.count = 0; this.scene.add(im); prims.push(im); } }); const s = { prims, items: [], max }; this.near.push(s); return s; }
  props(A) {
    const P_ = A.props, pn = n => P_.getObjectByName(n), S = this.sets = {}; for (const n of ['hydrant', 'trashcan', 'utilbox', 'trashbag', 'barrier', 'bench']) S[n] = this.nearSet(pn(n));
    // painted props share one batched material using vertex colours; alpha-less emissive bulbs are separate
    const pm = M.patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .35 }), { key: 'prop' }), PB = this.PB = new Batch(pm); this.batches.push(PB); const BB = this.BB = new Batch(M.patch(new THREE.MeshStandardMaterial({ color: 0xd8d2c4 }), { key: 'bulb', emis: 'totalEmissiveRadiance+=vec3(1.,.72,.42)*uNight*7.;' }), false); this.batches.push(BB);
    const col = { pole: [.20, .21, .22], darkpaint: [.025, .028, .028], sigyellow: [.5, .34, .03], shelter: [.35, .42, .45], cone: [.8, .15, .02], conew: [.8, .8, .8] }, gid = {}; this.lens = {};
    for (const n of ['lamp', 'signal', 'busstop', 'bollard', 'cone']) { const parts = [], o0 = pn(n); (o0.isMesh ? [o0] : o0.children).forEach(o => { const mn = o.material.name, g = norm(o.geometry); if (mn === 'bulb') { gid.bulb = BB.geo(g); return; } if (mn.startsWith('sig_')) { this.lens[mn[4]] = o.geometry; return; } const c = col[mn] || [.5, .5, .5], a = g.attributes.color; for (let i = 0; i < a.count; i++) a.setXYZ(i, ...c); parts.push(g); }); const mg = mergeGeometries(parts); gid[n] = PB.geo(mg); this[n + 'G'] = mg; }
    // street clutter built from simple parts
    const part = (g, c, x = 0, y = 0, z = 0, ry = 0) => { g = norm(g.rotateY(ry).translate(x, y, z)); const k = g.attributes.color; for (let i = 0; i < k.count; i++) k.setXYZ(i, ...c); return g; }, box = (w, hh, d, c, ...a) => part(new THREE.BoxGeometry(w, hh, d), c, ...a), cyl = (r0, r1, hh, c, x, y, z, n = 12) => part(new THREE.CylinderGeometry(r0, r1, hh, n), c, x, y, z), mk = l => { const g = mergeGeometries(l); return { g, id: PB.geo(g) }; };
    const DK = [.03, .032, .034], WD = [.30, .17, .08], chair = (x, z, a) => { const f = [Math.sin(a), Math.cos(a)]; return [box(.42, .035, .42, WD, x, .45, z, a), box(.42, .34, .03, WD, x - f[0] * .2, .74, z - f[1] * .2, a), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([u, v]) => box(.025, v < 0 ? .9 : .45, .025, DK, x + (u * f[1] + v * f[0]) * .19, v < 0 ? .45 : .225, z + (-u * f[0] + v * f[1]) * .19))]; };
    const cafe = [[.62, .06, .05], [.05, .22, .17], [.62, .55, .42]].map(c => mk([cyl(.38, .38, .03, [.5, .5, .5], 0, .73, 0, 18), cyl(.025, .025, 2.35, DK, 0, 1.17, 0, 8), cyl(.24, .26, .05, DK, 0, .025, 0), part(new THREE.ConeGeometry(1.25, .42, 8), c, 0, 2.28, 0), cyl(1.25, 1.25, .13, c.map(v => v * .8), 0, 2.02, 0, 8), ...chair(-.68, .05, Math.PI / 2), ...chair(.68, -.05, -Math.PI / 2)]));
    const news = [[.05, .13, .42], [.55, .04, .03], [.55, .38, .04]].map(c => mk([box(.46, .75, .4, c, 0, .72, 0), box(.36, .34, .02, [.02, .025, .03], 0, .84, .2), box(.3, .2, .012, [.7, .69, .64], 0, .83, .215), box(.4, .35, .3, DK, 0, .17, 0)]));
    const pr = rng(77), planter = mk([box(1.3, .5, .5, [.16, .15, .14], 0, .25, 0), ...Array.from({ length: 26 }, () => { const g = new THREE.IcosahedronGeometry(.1 + pr() * .1, 0); return part(g, pr() < .16 ? [[.55, .06, .12], [.6, .35, .04], [.5, .45, .5]][pr() * 3 | 0] : [.03 + pr() * .03, .10 + pr() * .08, .02], (pr() - .5) * 1.1, .55 + pr() * .22, (pr() - .5) * .36); }).map(g => { const n = g.attributes.position.count; g.setIndex([...Array(n).keys()]); return g; })]);
    const board = mk([box(.06, 2.3, .06, DK, -.62, 1.15, 0), box(.06, 2.3, .06, DK, .62, 1.15, 0), box(1.3, 1.86, .09, DK, 0, 1.36, 0)]), litter = [[[.6, .58, .52], .22, .16], [[.5, .1, .05], .09, .13], [[.55, .5, .4], .16, .22], [[.35, .2, .06], .1, .09]].map(([c, w, d]) => mk([box(w, .012, d, c, 0, .008, 0, .4)]));
    const PM = new Batch(M.posterMaterial(), false); this.batches.push(PM); const post = Array.from({ length: 8 }, (_, i) => { const f = z => { const g = new THREE.PlaneGeometry(1.16, 1.72).translate(0, 1.36, z), u = g.attributes.uv; for (let k = 0; k < 4; k++) u.setXY(k, (i % 4 + u.getX(k)) / 4, (1 - (i >> 2) + u.getY(k)) / 2); return g; }, b = f(.05).rotateY(Math.PI); return PM.geo(norm(mergeGeometries([f(.05), b]))); });
    const clutter = (o, x, z, yaw, kn, far = 130) => { const e = PB.add(o.id, null, mtx(x, CURB, z, yaw), null, 1e9, far); if (kn) this.addKnock({ ...kn, x, z, y: CURB, yaw, batch: [[PB, e]], geoM: [o.g, pm], kind: 'clutter' }); };
    const add = (set, x, z, yaw, y = CURB, kn = null) => { const e = { x, z, y, yaw, m: mtx(x, y, z, yaw) }; S[set].items.push(e); if (kn) this.addKnock({ ...kn, x, z, y, yaw, kind: set, near: e, geo: S[set].prims }); return e; };
    const r = rng(9), h = BLOCK / 2, taken = (x, z) => this.pits.some(p => Math.hypot(p[0] - x, p[1] - z) < 1.6), KS = { r: .4, m: 14, hy: .45 };
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const cx = blockPos(i), cz = blockPos(j), k = blockKind(i, j);
      [[0, 1, 0], [1, 0, Math.PI / 2], [0, -1, Math.PI], [-1, 0, -Math.PI / 2]].forEach(([nx, nz, yaw]) => { // each kerb side: (nx,nz) points to the road
        const at = (u, d) => [cx + nx * (h - d) + nz * u, cz + nz * (h - d) - nx * u];
        for (const u of [-26, 26]) { const [x, z] = at(u, .7), m = mtx(x, CURB, z, yaw), a = PB.add(gid.lamp, null, m, null, 1e9, 420), b = BB.add(gid.bulb, null, m, null, 1e9, 420); this.addKnock({ x, z, y: CURB, yaw, r: .3, m: 120, hy: 3.6, min: 11, batch: [[PB, a], [BB, b]], geoM: [this.lampG, pm], col: this.fixed(this.R.ColliderDesc.cylinder(3.5, .14).setTranslation(x, 3.6, z)), kind: 'lamp' }); }
        const spot = (set, u, d, kn, y2 = 0) => { const [x, z] = at(u, d); if (!taken(x, z)) add(set, x, z, yaw + y2, CURB, kn); };
        if (r() < .6) spot('hydrant', 36 * (r() < .5 ? 1 : -1), .75, { ...KS, m: 40, water: 1 }); if (r() < .85) spot('trashcan', (r() - .5) * 60, .85, KS); if (r() < .5) spot('trashcan', (r() - .5) * 60, .85, KS); if (r() < .45) spot('bench', (r() - .5) * 50, 1.6, { ...KS, r: .9, m: 45 }, Math.PI); if (r() < .4) spot('utilbox', (r() - .5) * 56, 4.4, { ...KS, m: 60 }, Math.PI);
        for (let n = 0; n < 3; n++) if (r() < .3) spot('trashbag', (r() - .5) * 60, 4.4 - r() * .4, { ...KS, m: 5, hy: .25 }, r() * 6);
        { const R = this.cr ||= rng(4242), free = (u, d) => { const [x, z] = at(u, d); return !taken(x, z) && [x, z]; }, built = !['park', 'lot', 'stunt', 'plaza'].includes(k); // separate random stream: leaves the existing layout alone
          if (built && R() < .5) { const u0 = (R() - .5) * 44, c = cafe[R() * 3 | 0]; for (let n = 0; n < 2 + (R() * 2 | 0); n++) { const q = free(u0 + n * 2.7, 4.5); if (q && Math.abs(u0 + n * 2.7) < 33) clutter(c, ...q, yaw, { r: .6, m: 16, hy: .5, seats: [[-.66, .05, Math.PI / 2], [.66, -.05, -Math.PI / 2]] }); } }
          if (built) for (let n = 0; n < 2; n++) if (R() < .4) { const q = free((R() - .5) * 62, 4.7); if (q) clutter(planter, ...q, yaw, { r: .6, m: 70, hy: .3 }); }
          if (R() < .4) { const u = (R() - .5) * 60; for (let n = 0; n < 1 + (R() * 3 | 0); n++) { const q = free(u + n * .56, .8); if (q) clutter(news[n % 3], ...q, yaw + Math.PI, { r: .3, m: 22, hy: .5 }); } }
          if (R() < .5) { const q = free((R() - .5) * 56, .9); if (q) { const Y = yaw + Math.PI / 2; clutter(board, ...q, Y, null, 170); PM.add(post[R() * 8 | 0], null, mtx(q[0], CURB, q[1], Y), null, 1e9, 170); this.fixed(this.R.ColliderDesc.cuboid(Math.abs(nx) ? .65 : .1, 1.1, Math.abs(nx) ? .1 : .65).setTranslation(q[0], 1.2, q[1])); } }
          for (let n = 0; n < 9; n++) { const q = at((R() - .5) * 74, .25 + R() * R() * 4.6); clutter(litter[R() * 4 | 0], ...q, R() * 6, null, 45); } }
        if (r() < .22 && k !== 'park') { const [x, z] = at((r() - .5) * 30, 2.0); PB.add(gid.busstop, null, mtx(x, CURB, z, yaw), null, 1e9, 200); this.fixed(this.R.ColliderDesc.cuboid(Math.abs(nx) ? .3 : 2, 1.3, Math.abs(nx) ? 2 : .3).setTranslation(x - nx * .5, 1.4, z - nz * .5)); }
      });
      if (k === 'lot' || k === 'stunt') for (let n = 0; n < 14; n++) { const x = cx + (r() - .5) * 60, z = cz + (r() - .5) * 60, m = mtx(x, CURB, z, r() * 6), e = PB.add(gid.cone, null, m, null, 1e9, 140); this.addKnock({ x, z, y: CURB, yaw: 0, r: .3, m: 3, hy: .35, batch: [[PB, e]], geoM: [this.coneG, pm], kind: 'cone' }); }
      if (k === 'plaza') for (let a = 0; a < 12; a++) add('bench', cx + Math.cos(a * .5236) * 14, cz + Math.sin(a * .5236) * 14, -a * .5236 - Math.PI / 2, CURB, { ...KS, r: .9, m: 45 });
      if (k === 'park') for (let a = 0; a < 8; a++) add('bench', cx + Math.cos(a * .785 + .39) * 21.6, cz + Math.sin(a * .785 + .39) * 21.6, -a * .785 - .39 - Math.PI / 2, CURB, { ...KS, r: .9, m: 45 }); }
    // traffic signals, far right corner of each approach
    const L = this.lights = [0, 1].map(() => ({})), pos = [[], []];
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) DIRS.forEach((d, n) => { const pi = i - d[0], pj = j - d[1]; if (pi < 0 || pj < 0 || pi > N || pj > N) return; const [rx, rz] = rightOf(d), x = roadPos(i) + (rx + d[0]) * 9.75, z = roadPos(j) + (rz + d[1]) * 9.75, m = mtx(x, .1, z, Math.atan2(-d[0], -d[1])); PB.add(gid.signal, null, m, null, 1e9, 260); pos[n % 2].push(m); this.fixed(this.R.ColliderDesc.cylinder(3, .15).setTranslation(x, 3, z)); });
    const LC = { r: [1, .05, .03], a: [1, .5, .04], g: [.05, 1, .35] }; pos.forEach((l, ax) => { for (const c in LC) { const m = new THREE.InstancedMesh(this.lens[c], new THREE.MeshBasicMaterial(), l.length); l.forEach((q, n) => m.setMatrixAt(n, q)); m.computeBoundingSphere(); this.scene.add(m); L[ax][c] = { m, c: LC[c] }; } });
    // plaza fountain-ish monument
    const pc = [blockPos(4), blockPos(3)], stone = M.patch(new THREE.MeshStandardMaterial({ color: 0x9a948a, roughness: .8 }), { key: 'stone', map: 'diffuseColor.rgb*=.75+.4*vns(vWP.xz*2.+vWP.y);' }), pool = new THREE.Mesh(new THREE.CylinderGeometry(7, 7.2, .7, 40), stone), wt = new THREE.Mesh(new THREE.CircleGeometry(6.4, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x12343a, roughness: .04 })), ob = new THREE.Mesh(new THREE.CylinderGeometry(.35, 1.1, 13, 4), stone);
    pool.position.set(pc[0], .5, pc[1]); wt.position.set(pc[0], .87, pc[1]); ob.position.set(pc[0], 7, pc[1]); [pool, wt, ob].forEach(o => { o.castShadow = o.receiveShadow = true; this.scene.add(o); }); this.fixed(this.R.ColliderDesc.cylinder(.4, 7.1).setTranslation(pc[0], .45, pc[1])); this.fixed(this.R.ColliderDesc.cylinder(6.5, .8).setTranslation(pc[0], 7, pc[1])); this.fountains.push({ x: pc[0] + 3, y: .9, z: pc[1] + 3, t: 1e9 }, { x: pc[0] - 3, y: .9, z: pc[1] - 3, t: 1e9 }, { x: pc[0] + 3, y: .9, z: pc[1] - 3, t: 1e9 }, { x: pc[0] - 3, y: .9, z: pc[1] + 3, t: 1e9 });
    // spray particles
    const n = 700, g = new THREE.BufferGeometry(); this.sp = { n, p: new Float32Array(n * 3), v: new Float32Array(n * 3), l: new Float32Array(n), i: 0 }; g.setAttribute('position', new THREE.BufferAttribute(this.sp.p, 3)); this.sp.o = new THREE.Points(g, new THREE.PointsMaterial({ size: .16, color: 0xdfeef5, transparent: true, opacity: .55, depthWrite: false })); this.sp.o.frustumCulled = false; this.sp.p.fill(-50); this.scene.add(this.sp.o);
  }
  ramps() {
    const mat = M.patch(new THREE.MeshStandardMaterial({ color: 0xb8894a, roughness: .7 }), { key: 'ramp', map: 'diffuseColor.rgb*=.65+.5*vns(vWP.xz*vec2(6.,1.)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.7,.08,.05),step(.5,fract((vWP.x+vWP.z)*.35))*.55);' });
    const ramp = (x, z, yaw, L = 12, H = 3, W = 5) => { const v = [[-W / 2, 0, -L / 2], [W / 2, 0, -L / 2], [-W / 2, 0, L / 2], [W / 2, 0, L / 2], [-W / 2, H, L / 2], [W / 2, H, L / 2]], f = [0, 4, 5, 0, 5, 1, 2, 3, 5, 2, 5, 4, 0, 2, 4, 1, 5, 3], q = []; f.forEach(i => q.push(...v[i])); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.position.set(x, CURB, z); m.rotation.y = yaw; m.castShadow = m.receiveShadow = true; this.scene.add(m); const s = Math.sin(yaw / 2), c = Math.cos(yaw / 2); this.fixed(this.R.ColliderDesc.convexHull(new Float32Array(v.flat())).setTranslation(x, CURB, z).setRotation({ x: 0, y: s, z: 0, w: c })); };
    const [x, z] = [blockPos(5), blockPos(5)]; ramp(x - 22, z - 14, 0); ramp(x - 22, z + 16, Math.PI); ramp(x + 4, z, Math.PI / 2, 16, 4.6, 6); ramp(x + 26, z - 20, 0, 9, 2.2); ramp(blockPos(0), blockPos(1), 0, 14, 3.6); ramp(blockPos(3), EDGE + 13, 0, 13, 3.4, 6); ramp(blockPos(1) - 20, EDGE + 13, 0, 13, 3.4, 6);
  }
  key(x, z) { return Math.floor(x / 16) + ',' + Math.floor(z / 16); }
  addKnock(k) { if (k.kind === 'bench' || k.seats) for (const [a, b, y] of k.seats || [[.35, .02, 0], [-.35, .02, 0]]) { const s = Math.sin(k.yaw), c = Math.cos(k.yaw); this.seats.push({ x: k.x + a * c + b * s, z: k.z - a * s + b * c, yaw: k.yaw + y, k }); } const c = this.key(k.x, k.z); (this.knock.get(c) || this.knock.set(c, []).get(c)).push(k); }
  // cars smash street furniture loose
  smash(car, onHit) {
    const p = car.phys.body.translation(), l = car.phys.body.linvel(), sp = Math.hypot(l.x, l.z); if (sp < 2.5 || p.y > 2.4) return; const ex = car.spec.half[0] + .25, ez = car.spec.half[2] + .3 + sp * .035, f = car.fwd; if (!f) return;
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const L = this.knock.get(this.key(p.x + a * 9, p.z + b * 9)); if (!L) continue; for (let n = L.length - 1; n >= 0; n--) { const k = L[n], dx = k.x - p.x, dz = k.z - p.z, al = dx * f.x + dz * f.z, la = dx * f.z - dz * f.x; if (sp < (k.min || 0) || Math.abs(al) > ez + k.r || Math.abs(la) > ex + k.r) continue; L.splice(n, 1); k.gone = true; this.launch(k, l, sp); onHit?.(k, sp, car); } }
  }
  launch(k, l, sp) {
    const R = this.R, b = this.phys.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(k.x, k.y + k.hy, k.z).setRotation({ x: 0, y: Math.sin(k.yaw / 2), z: 0, w: Math.cos(k.yaw / 2) })); this.phys.createCollider(R.ColliderDesc.cuboid(k.r * .7, k.hy, k.r * .7).setMass(k.m).setFriction(.6).setRestitution(.2), b);
    if (k.col) this.phys.removeCollider(k.col, false); const f = k.kind === 'lamp' ? .45 : .95; b.setLinvel({ x: l.x * f, y: Math.min(5, 1 + sp * .14), z: l.z * f }, true); b.setAngvel({ x: l.z * .22, y: Math.random() * 4 - 2, z: -l.x * .22 }, true);
    const g = new THREE.Group(); if (k.near) { k.near.dead = true; k.geo.forEach(im => { const m = new THREE.Mesh(im.geometry, im.material); m.position.y = -k.hy; m.castShadow = true; g.add(m); }); this.dirty = true; } if (k.batch) { k.batch.forEach(([B, e]) => B.kill(e)); const m = new THREE.Mesh(...k.geoM); m.position.y = -k.hy; m.castShadow = true; g.add(m); }
    this.scene.add(g); this.debris.push({ b, g, t: 30 }); if (k.water) this.fountains.push({ x: k.x, y: k.y + .3, z: k.z, t: 25, big: 1 }); if (this.debris.length > 26) this.drop(0);
  }
  drop(i) { const d = this.debris[i]; this.scene.remove(d.g); this.phys.removeRigidBody(d.b); this.debris.splice(i, 1); }
  cull(cam, shR) { if ((this.cf = (this.cf || 0) + 1) % 2) return; const f = this._fr ||= new THREE.Frustum(); f.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); for (const b of this.batches) b.cull(cam.position, f.planes, shR); }
  green(axis) { const t = this.t % 32; return axis === 0 ? (t < 12 ? 'g' : t < 15 ? 'a' : 'r') : (t >= 16 && t < 28 ? 'g' : t >= 28 && t < 31 ? 'a' : 'r'); }
  update(dt, pos) {
    this.t += dt; for (let a = 0; a < 2; a++) { const g = this.green(a); for (const c in this.lights[a]) { const o = this.lights[a][c], k = c === g ? 3.2 : .06; o.m.material.color.setRGB(o.c[0] * k, o.c[1] * k, o.c[2] * k); } }
    this.lt = (this.lt || 0) - dt; if (this.lt <= 0 || this.dirty) { this.lt = .4; this.dirty = false; for (const s of this.near) { const L = s.items.filter(e => !e.dead && Math.hypot(e.x - pos.x, e.z - pos.z) < 85).slice(0, s.max); for (const im of s.prims) { L.forEach((e, i) => im.setMatrixAt(i, e.m)); im.count = L.length; im.visible = L.length > 0; im.instanceMatrix.needsUpdate = true; } } }
    for (let i = this.debris.length - 1; i >= 0; i--) { const d = this.debris[i]; d.g.position.copy(d.b.translation()); d.g.quaternion.copy(d.b.rotation()); if ((d.t -= dt) < 0) this.drop(i); }
    const s = this.sp; for (let i = this.fountains.length - 1; i >= 0; i--) { const f = this.fountains[i]; if ((f.t -= dt) < 0) { this.fountains.splice(i, 1); continue; } if (Math.hypot(f.x - pos.x, f.z - pos.z) > 90) continue; const c = f.big ? 5 : 2; for (let n = 0; n < c; n++) { const j = s.i = (s.i + 1) % s.n, a = Math.random() * 6.3, w = f.big ? .9 : .5; s.p.set([f.x, f.y, f.z], j * 3); s.v.set([Math.cos(a) * w * Math.random(), f.big ? 9 + Math.random() * 2.5 : 5.5, Math.sin(a) * w * Math.random()], j * 3); s.l[j] = 2; } }
    for (let i = 0; i < s.n; i++) if (s.l[i] > 0) { s.l[i] -= dt; s.v[i * 3 + 1] -= 11 * dt; for (let k = 0; k < 3; k++) s.p[i * 3 + k] += s.v[i * 3 + k] * dt; if (s.p[i * 3 + 1] < .15 || s.l[i] <= 0) { s.l[i] = 0; s.p[i * 3 + 1] = -50; } } s.o.geometry.attributes.position.needsUpdate = true;
  }
}
