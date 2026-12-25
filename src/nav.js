// Finds the way along the street grid, the ring highway and the roads that join them. Plain maths, so it can be tested without a browser.
import { N, LINKS, roadPos, hwPath } from './layout.js';
const FAST = .7; // the highway is quicker, so its metres count for less
let G; function graph() {
  if (G) return G; const pts = [], out = [], edges = [], dist = (a, b) => Math.hypot(pts[a][0] - pts[b][0], pts[a][1] - pts[b][1]);
  const node = (x, z) => { pts.push([x, z]); out.push([]); return pts.length - 1; }, join = (a, b, k = 1) => { const w = dist(a, b) * k; out[a].push([b, w]); out[b].push([a, w]); edges.push([a, b, k]); }, closest = (p, from, to) => { let b = from; for (let i = from; i < to; i++) if (dist(i, p) < dist(b, p)) b = i; return b; };
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const n = node(roadPos(i), roadPos(j)); if (j) join(n, n - 1); if (i) join(n, n - N - 1); }
  const grid = pts.length; hwPath().forEach((q, i) => { const n = node(q.x, q.z); if (i) join(n, n - 1, FAST); }); const roads = pts.length; join(grid, closest(grid, 0, grid)); join(roads - 1, closest(roads - 1, 0, grid));
  // every link starts and ends beside a road, except the one that ends at the airport
  for (const [ax, az, bx, bz] of LINKS) { const a = node(ax, az), b = node(bx, bz); join(a, b); for (const n of [a, b]) { const c = closest(n, 0, roads); if (dist(n, c) < 30) join(n, c); } }
  return G = { pts, out, edges };
}
// nearest point on any road
export function snap(x, z) { const { pts, edges } = graph(); let b = null; for (const e of edges) { const [ax, az] = pts[e[0]], [bx, bz] = pts[e[1]], dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), X = ax + dx * t, Z = az + dz * t, d = Math.hypot(x - X, z - Z); if (!b || d < b.d) b = { e, x: X, z: Z, d }; } return b; }
// list of [x, z] points from one place to another
export function route(from, to) {
  const { pts, out } = graph(), a = snap(from.x, from.z), b = snap(to.x, to.z), ends = [[from.x, from.z], [to.x, to.z]], leg = (s, n) => Math.hypot(s.x - pts[n][0], s.z - pts[n][1]) * s.e[2];
  if (Math.hypot(from.x - to.x, from.z - to.z) <= a.d + b.d) return ends; // closer to each other than to a road, such as on the airport apron
  if (a.e === b.e) return [ends[0], [a.x, a.z], [b.x, b.z], ends[1]];
  const D = pts.map(() => Infinity), prev = pts.map(() => -1), done = new Set(); for (const n of a.e.slice(0, 2)) D[n] = leg(a, n);
  for (;;) { let n = -1; for (let i = 0; i < D.length; i++) if (!done.has(i) && D[i] < Infinity && (n < 0 || D[i] < D[n])) n = i; if (n < 0) break; done.add(n); for (const [m, w] of out[n]) if (D[n] + w < D[m]) { D[m] = D[n] + w; prev[m] = n; } }
  let n = b.e[0]; if (D[b.e[1]] + leg(b, b.e[1]) < D[n] + leg(b, n)) n = b.e[1]; const path = []; for (; n >= 0; n = prev[n]) path.unshift(pts[n]); return [ends[0], [a.x, a.z], ...path, [b.x, b.z], ends[1]];
}
// places to put a car near x, z, closest first: in a lane, facing along it, on the side that suits the way it was pointing
export function lanes(x, z, yaw, reach = 90) {
  const { pts, edges } = graph(), out = [], fx = Math.sin(yaw), fz = Math.cos(yaw), grid = (N + 1) ** 2, had = new Set(), seen = (X, Z) => { const k = Math.round(X) * 4096 + Math.round(Z); return had.has(k) || !had.add(k); };
  for (const [i, j] of edges) {
    const a = pts[i], b = pts[j], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 9) continue; const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, street = i < grid && j < grid, t0 = (x - a[0]) * ux + (z - a[1]) * uz; if (Math.abs((x - a[0]) * uz - (z - a[1]) * ux) > reach || t0 < -reach || t0 > L + reach) continue;
    const m = street ? 17 : 0, mid = Math.max(m, Math.min(L - m, t0)), ahead = ux * fx + uz * fz >= 0 ? 1 : -1;
    for (let s = -6; s <= 6; s++) { const t = mid + s * 7; if (t < m || t > L - m) continue; for (const o of street ? [5, 1.75, -1.75, -5] : [4, -4]) { const X = a[0] + ux * t - uz * o * ahead, Z = a[1] + uz * t + ux * o * ahead, d = o > 0 ? ahead : -ahead; if (!seen(X, Z)) out.push({ x: X, z: Z, yaw: Math.atan2(ux * d, uz * d), d: Math.hypot(X - x, Z - z) + (o < 0 ? 4 : 0) }); } }
  }
  return out.sort((p, q) => p.d - q.d);
}
export const length = r => r.reduce((s, q, i) => i ? s + Math.hypot(q[0] - r[i - 1][0], q[1] - r[i - 1][1]) : 0, 0);
