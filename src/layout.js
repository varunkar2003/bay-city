// City grid and terrain maths, shared by rendering, physics and AI.
export const N = 7, P = 104, RW = 18, HALF = N * P / 2, BLOCK = P - RW, SW = 5, CURB = .15;
export const LANES = [1.75, 5.0];
export const roadPos = i => i * P - HALF;                 // centre line of road i (0..N)
export const blockPos = i => i * P - HALF + P / 2;        // centre of block i (0..N-1)
export const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]];   // +z, +x, -z, -x
export const rightOf = ([x, z]) => [-z, x];
export function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const PARKS = { '3,2': 'park', '1,4': 'park', '5,5': 'stunt', '0,1': 'lot', '4,3': 'plaza' };
export const blockKind = (i, j) => PARKS[i + ',' + j] || (Math.hypot(i - 3, j - 3) < 1.6 ? 'downtown' : Math.hypot(i - 3, j - 3) < 2.7 ? 'mid' : 'low');
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const h2 = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
const vn = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (h2(i, j) * (1 - u) + h2(i + 1, j) * u) * (1 - v) + (h2(i, j + 1) * (1 - u) + h2(i + 1, j + 1) * u) * v; };
export const EDGE = HALF + RW / 2;
export const SEA = -1.6;
// ring highway: leaves the south-east corner of the grid, runs round the city and comes back in at the south-west corner
export const HW = HALF + 57, HWR = 45, AIR = { x0: 462, x1: 826, z0: -318, z1: 78, rx: 700, tx: 632 }, PIER = { x: 52, z0: EDGE + 8, z1: EDGE + 112 };
export const LINKS = [[HALF + 9, 2 * P - HALF, HW - 10, 2 * P - HALF], [HW + 10, 2 * P - HALF, AIR.x0 + 3, 2 * P - HALF], [4 * P - HALF, -HALF - 9, 4 * P - HALF, -HW + 10], [-HALF - 9, 5 * P - HALF, -HW + 10, 5 * P - HALF]];
let HP; export function hwPath() {
  if (HP) return HP; const p = HP = [], line = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(L / 13), fx = (x1 - x0) / L, fz = (z1 - z0) / L; for (let i = p.length ? 1 : 0; i <= n; i++) p.push({ x: x0 + (x1 - x0) * i / n, z: z0 + (z1 - z0) * i / n, fx, fz }); };
  const arc = (cx, cz, a0) => { for (let i = 1; i <= 14; i++) { const a = a0 - i / 14 * Math.PI / 2; p.push({ x: cx + Math.cos(a) * HWR, z: cz + Math.sin(a) * HWR, fx: Math.sin(a), fz: -Math.cos(a) }); } }, c = HW - HWR;
  line(HALF + 8, HALF, c, HALF); arc(c, HALF - HWR, Math.PI / 2); line(HW, HALF - HWR, HW, -c); arc(c, -c, 0); line(c, -HW, -c, -HW); arc(-c, -c, -Math.PI / 2); line(-HW, -c, -HW, HALF - HWR); arc(-c, HALF - HWR, Math.PI); line(-c, HALF, -HALF - 8, HALF); return p;
}
// true where nothing should grow
export const cleared = (x, z) => { const e = Math.max(Math.abs(x), -z); return e > HW - 15 && e < HW + 15 && z < HALF + 14 || x > HALF && z > HALF - 14 && z < HALF + 14 && x < HW + 14 || x < -HALF && z > HALF - 14 && z < HALF + 14 && x > -HW - 14 || x > AIR.x0 - 12 && z > AIR.z0 - 12 && z < AIR.z1 + 12 || LINKS.some(l => x > Math.min(l[0], l[2]) - 11 && x < Math.max(l[0], l[2]) + 11 && z > Math.min(l[1], l[3]) - 11 && z < Math.max(l[1], l[3]) + 11) || Math.abs(x - PIER.x) < 6 && z > PIER.z0 - 6; };
// kept free of palms and trees for the gym, the court and the lanes of the stunt jumps
export const openAir = (x, z) => z > EDGE && z < EDGE + 34 && (x > -106 && x < -26 || x > 196 && x < 330) || z < -HW && z > -HW - 95 && Math.abs(x + 156) < 13 || x > HW && x < AIR.x0 && Math.abs(z + 260) < 13 || Math.abs(x + 312) < 4 && z > -172 && z < -162 || Math.abs(z - 208) < 4 && x > 245 && x < 255;
export function terrainH(x, z) {
  const south = z - EDGE, d = Math.max(Math.abs(x) - EDGE, -z - EDGE, south);
  if (d < 12) return 0;
  const air = Math.max(AIR.x0 - x, AIR.z0 - z, z - AIR.z1, 0), land = smooth(74, 300, Math.max(Math.abs(x) - EDGE, -z - EDGE, 0)) * smooth(12, 85, air), beach = smooth(12, 95, south);
  const n = vn(x * .011 + 7, z * .011) * .62 + vn(x * .027, z * .027 + 3) * .28 + vn(x * .08, z * .08) * .1;
  const hill = land * (6 + 92 * n * n + 26 * n) * (1 - smooth(-60, 60, south) * .97);
  return hill - beach * 7.5;
}
export const BEACH_RAMPS = [blockPos(3), blockPos(1) - 20]; // x of each, 13 m long and 6 m wide
const JUMPS = [[roadPos(2), -EDGE - 10.5, 3, 7], [EDGE + 11, roadPos(1), 7, 3], [215, EDGE + 7.8, 7, 3]]; // stunt ramps off the road: x, z, half sizes. They match RAMPS in stunts.js
// what is under the wheels: 0 paved, 1 grass, 2 sand, 3 dirt path. Matches how the ground is drawn; plain comparisons, so cars can ask all the time
export function surface(x, z) {
  if (Math.abs(z - EDGE - 13) < 6.5) for (const r of BEACH_RAMPS) if (Math.abs(x - r) < 3) return 0;
  for (const r of JUMPS) if (Math.abs(x - r[0]) < r[2] && Math.abs(z - r[1]) < r[3]) return 0;
  const ax = Math.abs(x), az = Math.abs(z);
  if (ax < EDGE && az < EDGE) {
    const i = Math.floor((x + HALF) / P), j = Math.floor((z + HALF) / P); if (i !== 3 && i !== 1 || PARKS[i + ',' + j] !== 'park') return 0;
    const u = x - blockPos(i), v = z - blockPos(j); if (Math.max(Math.abs(u), Math.abs(v)) > BLOCK / 2 - SW) return 0;
    const d = Math.hypot(u, v); return Math.abs(d - 19) < 1.7 || d > 19 && Math.min(Math.abs(u - v), Math.abs(u + v)) < 2.4 ? 3 : 1;
  }
  if (x > AIR.x0 && x < AIR.x1 && z > AIR.z0 && z < AIR.z1 || Math.abs(x - PIER.x) < 2.6 && z > PIER.z0) return 0;
  // the ring highway is a rectangle with rounded corners, open to the south
  const c = HW - HWR, s = z > 0 ? HALF - HWR : -c, dx = ax - c, dz = z > 0 ? z - s : s - z;
  if (dx > 0 && dz > 0 ? Math.abs(Math.hypot(dx, dz) - HWR) < 10.6 : dz <= 0 ? Math.abs(ax - HW) < 10.6 : z < 0 ? Math.abs(z + HW) < 10.6 : ax > HALF && Math.abs(z - HALF) < 10.6) return 0;
  for (const l of LINKS) if (l[1] === l[3] ? Math.abs(z - l[1]) < 6.2 && x > Math.min(l[0], l[2]) && x < Math.max(l[0], l[2]) : Math.abs(x - l[0]) < 6.2 && z > Math.min(l[1], l[3]) && z < Math.max(l[1], l[3])) return 0;
  return z > EDGE + 10 ? 2 : 1;
}
