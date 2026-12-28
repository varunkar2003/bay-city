// Online rooms. Each player simulates themselves; others are replayed slightly in the past from the states they send.
import * as THREE from 'three';
import { Human, PEDS } from './people.js';
import { Vehicle, MODELS } from './vehicles.js';
const V3 = THREE.Vector3, clamp = THREE.MathUtils.clamp, r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
const RATE = 1 / 12, DELAY = 150, TYPES = ['sedan', 'hatch', 'suv', 'van', 'coupe', 'concept', 'hypercar', 'offroad', 'wedge', 'police', 'taxi', 'bike', 'boat', 'heli', 'plane', 'cargo'], COLORS = ['#ffb347', '#6fd3ff', '#ff8fb1', '#9be564', '#c9a2ff', '#ffe066', '#7ef0cf', '#ff8a70'];
export const SKINS = ['Male_Adult_09', ...PEDS];
const lerpA = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;

export class Net {
  constructor(G) { this.G = G; this.peers = new Map(); this.elders = new Set(); this.on = false; this.t = 0; this.safe = 0; }
  get humans() { return [...this.peers.values()].filter(p => p.h && !p.car).map(p => p.h); }
  // whoever has been in the room longest sets its time and weather (numbers are reused, so a low one proves nothing)
  get leads() { return !this.on || !this.elders.size; }
  static async available() { try { const r = await fetch('/api/health'); return r.ok && (await r.json()).online === true; } catch { return false; } }

  join(code, name, skin) {
    // a new connection replaces the old one, which may still be closing: anything it reports late is ignored
    this.ws?.close(); this.left = false; this.alone();
    return new Promise((ok, no) => {
      const ws = this.ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/room/${code}`); let done = false;
      const to = setTimeout(() => ws.close(), 10000);
      ws.onopen = () => this.send({ t: 'hi', name, skin });
      ws.onmessage = e => { if (ws !== this.ws) return; let m; try { m = JSON.parse(e.data); } catch { return; } if (m.t === 'welcome') { done = true; clearTimeout(to); this.on = true; this.id = m.id; this.code = code; this.me = { name, skin }; this.dropped = 0; m.peers.forEach(p => this.add(p)); this.elders = new Set(m.peers.map(p => p.id)); ok(m); } else if (this.on) this.got(m); };
      ws.onclose = e => { clearTimeout(to); if (ws !== this.ws) return no(new Error('Replaced by a newer connection')); const was = this.on; this.alone(); if (!done) return no(new Error(e.reason || 'Could not reach the room')); if (was && !this.left) this.again(); };
    });
  }
  // lost connection: try again a few times with growing waits
  again() { const n = this.dropped = (this.dropped || 0) + 1; if (n > 6) { this.G.hud.msg('Lost connection. You are now playing alone.', 5, 'warn'); return; } this.G.hud.msg('Reconnecting…', 2, 'warn'); const old = this.ws; setTimeout(() => { if (this.ws !== old || this.left) return; const j = this.join(this.code, this.me.name, this.me.skin), ws = this.ws; j.then(() => { this.G.hud.msg('Back online', 2); }, () => { if (this.ws !== ws) return; this.dropped = n; this.again(); }); }, 600 * n); }
  reskin(skin) { if (!this.on) return; this.me.skin = skin; this.send({ t: 'skin', skin }); }
  alone() { this.on = false; for (const id of [...this.peers.keys()]) this.drop(id); }
  leave() { this.left = true; this.ws?.close(1000); }
  send(o) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(o)); }

  add(p) { if (this.peers.has(p.id)) this.drop(p.id); this.peers.set(p.id, { id: p.id, name: String(p.name), skin: SKINS.includes(p.skin) ? p.skin : SKINS[p.id % SKINS.length], color: COLORS[p.id % COLORS.length], buf: [], pos: new V3(0, -99, 0), hp: 100, shootT: 0 }); }
  drop(id) { this.elders.delete(id); const p = this.peers.get(id); if (!p) return; this.uncar(p, true); if (p.h) { p.h.remove(); this.G.scene.remove(p.gun); this.G.scene.remove(p.tag); p.tag.material.map.dispose(); p.tag.material.dispose(); } this.peers.delete(id); }

  got(m) {
    const G = this.G, p = this.peers.get(m.i ?? 0);
    if (m.t === 'join') { this.add(m.p); this.line(m.p.name + ' joined', ''); this.sky(); }
    else if (m.t === 'sky') { G.sky.hour = m.h; G.sky.rainTarget = m.r; }
    else if (m.t === 'chat') this.line(m.i === this.id ? this.me.name : p?.name || '?', m.x, m.i === this.id ? '#fff' : p?.color);
    else if (!p) return;
    else if (m.t === 'leave') { this.line(p.name + ' left', ''); this.drop(m.i); }
    else if (m.t === 's') { const off = performance.now() - m.n; p.off = p.off === undefined || Math.abs(off - p.off) > 3000 ? off : off < p.off ? off : p.off + (off - p.off) * .002; const L = p.buf[p.buf.length - 1]; if (!L || m.n > L.n || L.n - m.n > 3000) { if (L && L.n > m.n) p.buf = []; p.buf.push({ n: m.n, s: m.s }); if (p.buf.length > 24) p.buf.shift(); } }
    else if (m.t === 'skin') { if (SKINS.includes(m.skin)) { p.skin = m.skin; p.h?.dress(m.skin); } }
    else if (m.t === 'shot') { p.shootT = .16; const near = p.pos.distanceTo(G.focus); if (near < 160) G.audio.shot(clamp(1 - near / 160, .05, 1)); if (p.gun) { const g = p.gun.position; G.puff(g.x, g.y + .05, g.z, { c: [9, 6, 2], a: 1, s: .28, gr: 1, life: .06, sp: 0, vy: 0, g: .01 }); } }
    else if (m.t === 'hit') { if (this.safe > 0 || G.over) return; const q = G.player; if (q.car) { q.car.health = Math.max(0, q.car.health - m.d * .35); q.hurt(m.d * .3); } else { q.hurt(m.d); if (m.k && !q.down && q.hp > 0) q.knock({ x: m.x, y: 1.2, z: m.z }); } if (q.hp <= 0) { this.send({ t: 'died', to: m.i }); this.line(p.name + ' took you out', ''); } }
    else if (m.t === 'died') { this.line('You took out ' + p.name, ''); G.pay(100); }
    else if (m.t === 'heist') G.heists.got(p, m);
  }
  hit(p, d, k, x = 0, z = 0) { this.send({ t: 'hit', to: p.id, d, k, x: r2(x), z: r2(z) }); }
  shot() { if (this.on) this.send({ t: 'shot' }); }
  sky() { if (this.on && this.leads) this.send({ t: 'sky', h: r3(this.G.sky.hour), r: this.G.sky.rainTarget ? 1 : 0 }); }
  chat(x) { if (this.on && x.trim()) this.send({ t: 'chat', x: x.trim() }); }
  // names and messages come from other people, so they are only ever inserted as text
  line(who, x, color) { const b = document.querySelector('#log'), e = document.createElement('div'), n = document.createElement('b'); n.textContent = who; if (color) n.style.color = color; e.append(n, x ? '  ' + x : ''); b.append(e); while (b.children.length > 6) b.firstChild.remove(); setTimeout(() => e.remove(), 12000); }

  // bullet or fist against other players: nearest one along a ray
  ray(o, d, max) { let best = null; for (const p of this.peers.values()) { if (!p.h || p.car || p.downed) continue; const c = new V3(p.pos.x, p.pos.y + .95, p.pos.z).sub(o), k = c.dot(d); if (k < 0 || k > max) continue; c.addScaledVector(d, -k); if (Math.hypot(c.x, c.z) < .34 && Math.abs(c.y) < .95) { max = k; best = p; } } return best && { p: best, t: max }; }
  carOf(handle) { for (const p of this.peers.values()) if (p.car && p.car.phys.body.handle === handle) return p; }

  state() {
    const q = this.G.player, v = q.car, fl = (q.down ? 1 : 0) | (q.aiming ? 2 : 0) | (q.ground ? 0 : 4) | (q.punchT > 0 ? 8 : 0) | (this.G.over ? 16 : 0);
    if (!v) return [0, r2(q.pos.x), r2(q.pos.y), r2(q.pos.z), r3(q.yaw), r2(q.v), fl, Math.round(q.hp), r2(this.G.camPitch)];
    const b = v.phys.body, t = b.translation(), r = b.rotation(); return [1, r2(t.x), r3(t.y), r2(t.z), r3(r.x), r3(r.y), r3(r.z), r3(r.w), TYPES.indexOf(v.type), v.paint.getHex(), r2(v.speed), r2(v.phys.steer), Math.round(v.health), (v.phys.braking ? 1 : 0) | (v.phys.slip > .3 ? 2 : 0), Math.round(q.hp)];
  }

  build(p) {
    const G = this.G, h = p.h = new Human(G, p.skin); p.gun = h.makeGun(); const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 256; c.height = 48; x.font = '600 28px "Segoe UI",sans-serif'; x.textAlign = 'center'; x.lineWidth = 5; x.strokeStyle = '#000b'; x.strokeText(p.name, 128, 33); x.fillStyle = p.color; x.fillText(p.name, 128, 33);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; p.tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false })); p.tag.renderOrder = 6; G.scene.add(p.tag);
  }
  // a remote driver takes over the matching empty car here if there is one, so parked cars don't double up
  encar(p, s) {
    const G = this.G, T = G.traffic, type = TYPES[s[8]]; if (!MODELS[type]) return; let v = T.list.find(o => !o.driver && o.type === type && Math.hypot(o.pos.x - s[1], o.pos.z - s[3]) < 6);
    if (!v) { v = new Vehicle(G, type, s[1], s[2], s[3], 0); T.list.push(v); } v.rest(false); v.touched = true; v.paint.setHex(s[9] & 0xffffff); v.driver = 'net'; v.phys.body.setBodyType(G.R.RigidBodyType.KinematicPositionBased, true); v.netQ = new THREE.Quaternion(); v.step = dt => v.weigh(dt); v.crash = () => { }; p.car = v;
  }
  uncar(p, gone) { const v = p.car; if (!v) return; p.car = null; delete v.step; delete v.crash; if (gone) { v.remove(); const L = this.G.traffic.list, i = L.indexOf(v); if (i >= 0) L.splice(i, 1); return; } v.driver = null; v.ctl = { t: 0, s: 0, h: true }; v.phys.body.setBodyType(this.G.R.RigidBodyType.Dynamic, true); v.age = 0; }

  // runs every fixed physics step
  step() {
    for (const p of this.peers.values()) {
      const B = p.buf; if (!B.length) continue; const T = performance.now() - p.off - DELAY; while (B.length > 2 && B[1].n <= T) B.shift(); const a = B[0], b = B[1] || a, k = b === a ? 0 : clamp((T - a.n) / (b.n - a.n), 0, 1.25), A = a.s, C = b.s, inCar = A[0] === 1;
      p.S = A; const far = A[0] === C[0] && Math.hypot(C[1] - A[1], C[3] - A[3]) < 25, L = i => far ? A[i] + (C[i] - A[i]) * k : A[i];
      if (inCar && p.car && p.car.type !== TYPES[A[8]]) this.uncar(p); if (inCar && !p.car) this.encar(p, A); if (!inCar && p.car) this.uncar(p);
      if (p.car) {
        const v = p.car, q = v.netQ.set(A[4], A[5], A[6], A[7]); if (far) q.slerp(new THREE.Quaternion(C[4], C[5], C[6], C[7]), clamp(k, 0, 1)); q.normalize(); const n = { x: L(1), y: L(2), z: L(3) }, o = v.cur || n; v.prev = o; v.cur = { ...n, r: q.clone() }; if (!v.prev.r) v.prev = v.cur;
        const jump = Math.hypot(n.x - o.x, n.z - o.z) > 8; v.phys.body[jump ? 'setTranslation' : 'setNextKinematicTranslation'](n, true); v.phys.body[jump ? 'setRotation' : 'setNextKinematicRotation'](q, true); if (jump) v.prev = v.cur;
        const f = new V3(0, 0, 1).applyQuaternion(q), sp = L(10); v.phys.fwd = { x: f.x, y: f.y, z: f.z }; v.phys.speed = sp; v.phys.steer = L(11); v.phys.braking = !!(A[13] & 1); v.phys.slip = A[13] & 2 ? .6 : 0; v.vel.set(f.x * sp, 0, f.z * sp); v.rot = (v.rot || 0) + sp / 60 / v.spec.w.rr; v.health = A[12]; v.dirt = clamp((100 - v.health) / 90, 0, 1); v.age += 1 / 60; p.pos.set(n.x, n.y, n.z); p.hp = A[14];
      } else { p.pos.set(L(1), L(2), L(3)); p.yaw = far ? lerpA(A[4], C[4], clamp(k, 0, 1)) : A[4]; p.v = L(5); p.fl = A[6]; p.hp = A[7]; p.pitch = A[8]; p.downed = !!(p.fl & 17); }
    }
  }

  frame(dt) {
    if (!this.on) return; const G = this.G; this.safe = Math.max(0, this.safe - dt);
    for (const p of this.peers.values()) {
      if (!p.S) continue; if (!p.h) this.build(p); const h = p.h, d = p.pos.distanceTo(G.cam.position), show = d < 260; h.group.visible = show; p.gun.visible = false; p.shootT = Math.max(0, p.shootT - dt);
      p.tag.visible = d < 120; const s = clamp(d * .055, .55, 3.2); p.tag.scale.set(s * 2.6, s * .49, 1); p.tag.position.set(p.pos.x, p.pos.y + (p.car ? 1.7 : 2.05) + s * .2, p.pos.z); if (!show) continue;
      if (p.car) { h.seat(p.car); h.group.visible = !p.car.spec.air; continue; }
      h.pos.copy(p.pos); h.yaw = p.yaw; h.group.rotation.set(p.downed ? -Math.PI / 2 : 0, p.yaw, 0, 'YXZ'); h.group.position.copy(p.pos); if (p.downed) h.group.position.y += .2; h.locomotion(p.downed ? 0 : p.v, dt); if (d > 70) continue; h.group.updateMatrixWorld(true);
      const W = (x, y, z) => new V3(x, y, z).applyQuaternion(h.group.quaternion), aim = p.fl & 2;
      if (aim && !p.downed) { const c = Math.cos(p.pitch), D = W(0, -Math.sin(p.pitch) + .03 + p.shootT * .5, c); h.pose(D, 1, p.gun); p.gun.visible = true; }
      if (p.fl & 8) { h.point('RUpperArm', 'RForearm', W(-.05, .02, 1), .9); h.point('RForearm', 'RHand', W(.1, .06, 1), .9); }
    }
  }
  // sent on a timer, not per frame, so slow or background tabs still report in
  start() { clearInterval(this.iv); this.iv = setInterval(() => { if (this.on) this.send({ t: 's', n: Math.round(performance.now()), s: this.state() }); }, RATE * 1000); }
}
