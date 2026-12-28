// Shared by the small activities: one button that works on every device, a meter, short pop-ups, and objects built from coloured parts.
import * as THREE from 'three'; import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { patch } from './materials.js';
export const clamp = THREE.MathUtils.clamp, money = n => '$' + Math.round(n).toLocaleString('en-US'), clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`, near = (a, b, r) => Math.hypot(a.x - b.x, a.z - b.z) < r;
// a number from a saved game, whatever is stored there
export const num = (v, lo, hi, d = 0) => typeof v === 'number' && Number.isFinite(v) ? clamp(v, lo, hi) : d;
export const own = (o, k) => o && typeof o === 'object' && Object.hasOwn(o, k) ? o[k] : undefined;
// E, the mouse button, or A and the right trigger
export const pressed = G => { const e = G.I.hit('KeyE'), m = G.I.click(0); return e || m; };
export const held = G => !!(G.I.k('KeyE') || G.I.mb[0] || G.pad.on && (G.pad.b[0] || G.pad.b[7]));

// ----- on screen -----
const div = (css, to) => { const d = document.createElement('div'); d.style.cssText = css; to.append(d); return d; };
let M; // v is the needle, lo to hi the green part, fill an optional thin bar below; null hides it
export function meter(v, lo = 0, hi = 0, fill = -1) {
  if (!M) { if (v === null) return; const e = div('position:absolute;left:50%;bottom:160px;width:340px;height:18px;margin-left:-170px;border-radius:4px;background:#0b0d10c8;box-shadow:0 0 0 2px #0b0d10c8', document.querySelector('#hud')); e.id = 'meter'; M = { e, z: div('position:absolute;top:0;bottom:0;background:#63b96b;border-radius:3px', e), n: div('position:absolute;top:-5px;width:5px;height:28px;margin-left:-2.5px;border-radius:2px;background:#f1ede4;box-shadow:0 0 3px #000', e), f: div('position:absolute;left:0;top:25px;height:5px;border-radius:2px;background:#f0c552', e) }; }
  M.e.style.display = v === null ? 'none' : ''; if (v === null) return; const p = x => (clamp(x, 0, 1) * 100).toFixed(1) + '%'; M.z.style.left = p(lo); M.z.style.width = p(hi - lo); M.n.style.left = p(v); M.f.style.width = p(fill); }
let P, pt; export function popup(t, sub = '', s = 2) { P ||= div('position:absolute;left:0;right:0;top:11%;text-align:center;font:700 27px "Segoe UI",sans-serif;color:#f0c552;transition:opacity .25s;white-space:pre-line', document.querySelector('#hud')); P.id = 'popup'; P.textContent = t + (sub ? '\n' + sub : ''); P.style.opacity = t ? 1 : 0; clearTimeout(pt); if (t) pt = setTimeout(() => { P.style.opacity = 0; }, s * 1000); }

// ----- objects -----
// a part in one colour, moved into place; kit joins parts into a single mesh so a whole gym is one draw call
export function part(g, c, x = 0, y = 0, z = 0, r) { if (r) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...r))); g.translate(x, y, z); g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
export const box = (w, h, d, c, x, y, z, r) => part(new THREE.BoxGeometry(w, h, d), c, x, y, z, r), rod = (a, b, h, c, x, y, z, r, n = 12) => part(new THREE.CylinderGeometry(a, b, h, n), c, x, y, z, r);
let mat; export const paint = () => mat ||= patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, metalness: .15, side: THREE.DoubleSide }), { key: 'kit' });
export function kit(parts, scene, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(mergeGeometries(parts), paint()); parts.forEach(p => p.dispose()); m.castShadow = m.receiveShadow = true; m.position.set(x, y, z); scene?.add(m); return m; }
export function sign(w, h, lines, bg, fg) { const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w); const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, 512, c.height); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; const s = Math.min(c.height / lines.length * .72, 92); g.font = `700 ${s}px "Segoe UI", Arial`; lines.forEach((t, i) => g.fillText(t, 256, c.height * (i + .5) / lines.length, 480)); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: .7 })); }
