// Xbox and PlayStation pads (standard mapping), turned into the same inputs the keyboard gives.
const DEAD = .16, ax = v => Math.abs(v) < DEAD ? 0 : (v - Math.sign(v) * DEAD) / (1 - DEAD);
export const LABEL = { F: ['Y', '△'], E: ['A', '✕'], G: ['B', '○'], X: ['View', 'Share'], P: ['D-pad ▲', 'D-pad ▲'], Z: ['D-pad ▼', 'D-pad ▼'], U: ['X', '□'] };
export class Pad {
  constructor(G) { this.G = G; this.b = []; this.on = false; this.t = 0; this.s = this.steer = 0; this.sel = 0; addEventListener('keydown', () => { this.on = false; }); addEventListener('mousedown', () => { this.on = false; }); }
  get() { for (const p of navigator.getGamepads?.() || []) if (p && p.connected && p.mapping === 'standard') return p; return null; }
  frame(dt) {
    const G = this.G, I = G.I, p = this.get(); if (!p) { if (this.on) { this.on = false; this.release(); } return; } const now = p.buttons.map(b => b.value > .35), hit = i => now[i] && !this.b[i], x = ax(p.axes[0]), y = ax(p.axes[1]), rx = ax(p.axes[2]), ry = ax(p.axes[3]); if (now.some(Boolean) || x || y || rx || ry) { if (!this.on) { this.on = true; this.ps = /054c|DualSense|DualShock|PLAYSTATION/i.test(p.id); } }
    if (!this.on) { this.b = now; return; } if (hit(9)) G.toggle?.(); if (G.paused) { if (hit(0)) G.toggle?.(true); this.b = now; return; }
    const v = G.player.car, K = {}, shop = G.shop.at, tap = c => { I.h[c] = 1; }; I.pd = K; this.steer = this.throttle = 0;
    if (shop) { const n = document.querySelectorAll('#shop div').length; if (hit(12)) this.sel = (this.sel + n - 1) % n; if (hit(13)) this.sel = (this.sel + 1) % n; this.sel = Math.max(0, Math.min(this.sel, n - 1)); document.querySelectorAll('#shop div').forEach((d, i) => d.classList.toggle('sel', i === this.sel)); if (hit(0)) tap('Digit' + (this.sel + 1)); if (hit(1)) { tap('KeyE'); this.sel = 0; } this.b = now; I.mb[0] = I.mb[2] = 0; return; }
    if (hit(3)) tap('KeyF'); if (hit(0)) { if (G.hud.big) I.mh[0] = 1; else tap('KeyE'); } if (hit(8)) tap(G.addons.cur && !G.hud.big || G.missions.cur && now[4] ? 'KeyX' : 'KeyM'); if (hit(11)) tap('KeyV'); if (hit(12)) tap('KeyP'); if (hit(13)) tap('KeyZ');
    if (v) { K.KeyU = now[2]; this.throttle = p.buttons[7].value - p.buttons[6].value; this.steer = -x * (.45 + .55 * Math.abs(x)); K.Space = now[5] || now[0] && !G.hud.big; if (hit(4)) tap('KeyQ'); if (hit(10)) tap('KeyH'); }
    else { K.KeyW = y < -.3; K.KeyS = y > .3; K.KeyA = x < -.35; K.KeyD = x > .35; K.ShiftLeft = now[0] || now[10]; K.AltLeft = Math.hypot(x, y) < .55; if (hit(1)) { tap('KeyG'); if (!/G<\/k>|○|B<\/k>/.test(G.hud._h || '')) tap('KeyC'); } if (hit(2)) { if (now[6]) tap('KeyR'); else tap('Space'); } I.mb[2] = now[6]; I.mb[0] = now[7]; if (hit(7)) I.mh[0] = 1; const c = G.combat; for (const [b, d] of [[14, -1], [15, 1]]) if (hit(b)) for (let k = 1; k < 4; k++) { const i = (c.w + d * k + 8) % 4; if (c.has(i)) { c.pick(i); break; } } }
    const map = G.hud.big, sp = (map ? G.hud.c.clientWidth * .5 : G.player.aiming ? 620 : 1500) * dt; /* on the map: about 1.5 s from side to side */ I.dx += rx * Math.abs(rx) * sp + (rx ? rx * sp * .35 : 0); I.dy += (ry * Math.abs(ry) * sp + (ry ? ry * sp * .35 : 0)) * (map ? 1 : .7); if ((G.shake || 0) > .45 && (this.t -= dt) <= 0) { this.t = .25; p.vibrationActuator?.playEffect?.('dual-rumble', { duration: 180, strongMagnitude: Math.min(1, G.shake), weakMagnitude: .5 })?.catch?.(() => { }); } this.b = now;
  }
  release() { this.G.I.pd = {}; this.G.I.mb = {}; this.steer = this.throttle = 0; }
  // show the pad's own button names in hints
  text(t) { return !this.on || !t ? t : t.replace(/<k>(\w)<\/k>/g, (m, k) => LABEL[k] ? `<k>${LABEL[k][this.ps ? 1 : 0]}</k>` : m); }
}
