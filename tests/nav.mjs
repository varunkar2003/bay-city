// The route finder, without a browser: routes stay on roads, are sensible and reach every corner of the map.
import { route, length } from '../src/nav.js'; import { HALF, HW, AIR, LINKS, roadPos, blockPos, hwPath, N } from '../src/layout.js';
let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', n, x); }, P = (x, z) => ({ x, z });
const seg = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t); }, H = hwPath().map(q => [q.x, q.z]);
const onRoad = p => {
  for (let i = 0; i <= N; i++) if (Math.abs(p[0] - roadPos(i)) < 9 && Math.abs(p[1]) < HALF + 9 || Math.abs(p[1] - roadPos(i)) < 9 && Math.abs(p[0]) < HALF + 9) return true;
  return H.some((q, i) => i && seg(p, H[i - 1], q) < 12) || LINKS.some(l => seg(p, [l[0], l[1]], [l[2], l[3]]) < 12);
};
// how many points along the route, sampled every 4 m between joining and leaving the roads, are not on one
const off = r => { let n = 0; for (let i = 2; i < r.length - 1; i++) { const a = r[i - 1], b = r[i], k = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4) || 1; for (let j = 0; j <= k; j++) if (!onRoad([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k])) n++; } return n; };

const spots = { downtown: P(blockPos(3) + 2, blockPos(3) + 40), airport: P(484, -158), 'west highway': P(-HW, 0), 'north highway': P(0, -HW), beach: P(52, HALF + 30), corner: P(roadPos(0), roadPos(0)) }, names = Object.keys(spots); let worst = 0;
for (const a of names) for (const b of names) if (a !== b) {
  const r = route(spots[a], spots[b]), o = off(r), L = length(r), air = Math.hypot(spots[a].x - spots[b].x, spots[a].z - spots[b].z); worst = Math.max(worst, L / air);
  if (o || r[0][0] !== spots[a].x || r.at(-1)[1] !== spots[b].z || !(L < air * 3)) ok(`${a} to ${b}`, false, `${o} points off the road, ${L | 0}m for ${air | 0}m`);
}
ok('every pair of places has a route on roads', !bad, `longest detour ${worst.toFixed(1)}x`);
ok('the airport is reached by its own road', route(spots.downtown, spots.airport).some(q => q[0] >= AIR.x0 && Math.abs(q[1] - LINKS[0][1]) < 1));
ok('long trips round the edge use the highway', route(P(HW, 100), P(-HW, 0)).filter(q => Math.max(Math.abs(q[0]), -q[1]) > HALF + 40).length > 15);
const s = route(P(roadPos(3), 10), P(roadPos(3), 40)); ok('a trip along one road is straight', Math.abs(length(s) - 30) < 1, length(s).toFixed(0) + 'm');
ok('places on open ground are joined directly', route(P(562, 50), P(556, 10)).length === 2 && route(P(600, 0), spots.downtown).length > 5);
const t0 = performance.now(); for (let i = 0; i < 100; i++) route(spots.airport, spots.corner); const ms = (performance.now() - t0) / 100; ok('finding a route is quick', ms < 8, ms.toFixed(2) + 'ms');
process.exit(bad ? 1 : 0);
