// Places to spend money, the garage, and the saved game. Menus are keyboard driven so the mouse stays locked to the camera.
import { SPECS } from './carphysics.js'; import { Vehicle } from './vehicles.js'; import { blockPos } from './layout.js'; import { SKINS } from './net.js'; import { WEAPONS } from './combat.js'; import { CHAPTERS } from './story.js'; import { cleanAddons } from './addons.js';
const near = (a, b, r) => Math.hypot(a.x - b.x, a.z - b.z) < r, money = n => '$' + Math.round(n).toLocaleString('en-US'), KEY = 'oc_save', SLOTS = 6;
const PAINT = [['Signal Red', 0xa80c10], ['Midnight', 0x0c0d0f], ['Pearl', 0xe9e9e6], ['Harbour Blue', 0x0b3f8f], ['Sunburst', 0xe07a08], ['Racing Green', 0x0e6b4b], ['Gold Rush', 0xc79a12], ['Hot Pink', 0xc21a72]];
const LOOKS = { Male_Adult_09: ['Black tee and jeans', 0], Male_Adult_01: ['Weekend casual', 300], Male_Adult_05: ['Street wear', 450], Female_Adult_01: ['City casual', 300], Female_Adult_05: ['Sunday best', 450], Female_Adult_10: ['Day off', 400], Construction_Male_01: ['Hard hat and hi-vis', 650], Business_Male_02: ['Tailored suit', 1500], Business_Female_01: ['Power suit', 1500] };
const UP = { eng: ['Engine', [1500, 3500, 8000]], armor: ['Armour', [1200, 3000, 7000]], tires: ['Tyres', [800, 2000, 4500]] };
const TYPES = Object.keys(SPECS), int = (v, lo, hi, d = 0) => Number.isFinite(+v) ? Math.min(hi, Math.max(lo, Math.round(+v))) : d;

export function applyMods(v) { const m = v.mods, s = SPECS[v.base]; v.phys.spec = { ...s, power: s.power * (1 + .16 * m.eng), top: s.top * (1 + .05 * m.eng), grip: s.grip + .16 * m.tires }; }
export class Shop {
  constructor(G) {
    this.G = G; this.places = [{ id: 'custom', name: 'Bay Customs', c: '#c792ff', x: blockPos(2) + 15, z: blockPos(3) + 44 }, { id: 'wear', name: 'Finch Outfitters', c: '#ff9ecb', x: blockPos(4) - 15, z: blockPos(2) + 40.4 }, { id: 'arms', name: 'Ironside Arms', c: '#ff6b57', x: blockPos(3) - 15, z: blockPos(2) + 40.4 }, { id: 'bar', name: 'The Anchor Bar', c: '#ffc46b', x: blockPos(5) - 15, z: blockPos(3) + 40.4 }, { id: 'safe', name: 'Safehouse', c: '#ffffff', x: blockPos(3) + 16, z: blockPos(3) + 40.5 }];
    for (const p of this.places) { p.m = G.missions.mk(p.c); p.m.position.set(p.x, 1.1, p.z); p.m.scale.set(1.2, 2, 1.2); } this.load(); this.page = null;
  }
  // a damaged or edited save must never stop the game from starting
  load() { let d = {}; try { d = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { } this.d = this.clean(d); }
  clean(d) { const guns = {}; for (const w of WEAPONS) if (w.price && d.guns && d.guns[w.id] !== undefined) guns[w.id] = int(d.guns[w.id], 0, 9999); const o = { guns, story: int(d.story, 0, CHAPTERS.length), looks: [SKINS[0], ...(Array.isArray(d.looks) ? d.looks : []).filter(l => SKINS.includes(l) && l !== SKINS[0])], skin: SKINS.includes(d.skin) ? d.skin : SKINS[0], cars: (Array.isArray(d.cars) ? d.cars : []).filter(c => c && TYPES.includes(c.type)).slice(0, SLOTS).map(c => ({ type: c.type, paint: int(c.paint, 0, 0xffffff), eng: int(c.eng, 0, 3), armor: int(c.armor, 0, 3), tires: int(c.tires, 0, 3) })) }; if (!o.looks.includes(o.skin)) o.skin = SKINS[0]; return cleanAddons(d, o); }
  save() { localStorage.setItem(KEY, JSON.stringify(this.d)); localStorage.setItem('oc_skin', this.d.skin); }
  buy(n) { const G = this.G; if (G.money < n) { G.hud.msg('You need ' + money(n - G.money) + ' more', 2, 'warn'); G.audio.blip(220); return false; } if (n) { G.pay(-n); G.audio.cash(); } return true; }
  record(v) { if (!v.slot) return; Object.assign(v.slot, { paint: v.paint.getHex(), ...v.mods }); this.save(); }
  blips() { return this.places.map(p => ({ x: p.x, z: p.z, c: p.c, sq: 1 })); }

  rows(p) {
    if (p.rows) return p.rows(this, p); const G = this.G, v = G.player.car, out = [];
    if (p.id === 'custom') {
      if (!v) return [['Drive a car in to work on it', null]]; v.mods ||= { eng: 0, armor: 0, tires: 0 };
      if (this.page === 'paint') return PAINT.map(([n, c]) => [n, 200, () => { v.paint.setHex(c); this.record(v); }]).concat([['Back', 0, () => { this.page = null; }]]);
      const fix = Math.ceil((100 - v.health) * 6); out.push([fix > 0 ? 'Repair' : 'Repair (not needed)', fix, fix > 0 && (() => { v.health = 100; v.dirt = 0; v.fixed?.(); })]); out.push(['Paint', 0, () => { this.page = 'paint'; }]);
      for (const k in UP) { const [n, c] = UP[k], l = v.mods[k]; out.push([l < 3 ? `${n} level ${l + 1}` : `${n} (maxed out)`, l < 3 ? c[l] : 0, l < 3 && (() => { v.mods[k]++; applyMods(v); this.record(v); })]); }
      const val = Math.round(SPECS[v.base].value * v.health / 100 * (v.slot ? .8 : .35)); if (v.loan) out.push([`The ${v.name} is not yours to sell`, null, false]); else out.push([`Sell the ${v.name}`, -val, () => { G.pay(val); G.audio.cash(); if (v.slot) { this.d.cars.splice(this.d.cars.indexOf(v.slot), 1); this.save(); } G.exit(); v.health = 0; v.keep = false; const L = G.traffic.list; if (v.parked) G.traffic.pk.delete(v.parked); v.remove(); L.splice(L.indexOf(v), 1); if (v === G.gift) G.gift = null; }]);
    }
    if (p.id === 'bar') { out.push(...G.food.bar(), ['Buy everyone a round', 120, () => { for (const h of G.places.in?.people || []) G.life.say(h, 'cheers'); G.hud.msg('The whole bar cheers', 2); }]); }
    if (p.id === 'arms') for (const w of WEAPONS) if (w.price) { const own = this.d.guns[w.id]; out.push([own === undefined ? w.name : `${w.name}: ${w.pack} rounds (you have ${own})`, own === undefined ? w.price : w.ammoPrice, () => { this.d.guns[w.id] = (own || 0) + w.pack; this.save(); if (own === undefined) G.combat.pick(WEAPONS.indexOf(w)); }]); }
    if (p.id === 'wear') for (const k of SKINS) { const [n, c] = LOOKS[k], own = this.d.looks.includes(k); out.push([n + (this.d.skin === k ? ' (wearing)' : own ? ' (owned)' : ''), own ? 0 : c, this.d.skin !== k && (() => { if (!own) this.d.looks.push(k); this.wear(k); })]); }
    if (p.id === 'safe') {
      if (this.page === 'cars') return this.d.cars.map(c => [`${SPECS[c.type].name}${c.eng + c.armor + c.tires ? '  +' + (c.eng + c.armor + c.tires) : ''}`, 0, () => this.fetch(c, p)]).concat([['Back', 0, () => { this.page = null; }]]);
      out.push(['Sleep until morning (heals you)', 0, G.wanted <= 0 && (() => { G.player.hp = G.stats.hp; if (G.net.leads) { G.sky.hour = 8; G.net.sky(); } this.save(); G.hud.msg('Saved', 2); })]); out.push([`Garage (${this.d.cars.length} of ${SLOTS})`, 0, this.d.cars.length > 0 && (() => { this.page = 'cars'; })]);
      const own = this.nearCar(p); if (own) out.push([own.slot ? `${own.name} is saved here` : own.loan ? `The ${own.name} is not yours to keep` : `Keep the ${own.name}`, own.loan ? null : 0, !own.slot && !own.loan && this.d.cars.length < SLOTS && !['police', 'taxi'].includes(own.type) && (() => { own.mods ||= { eng: 0, armor: 0, tires: 0 }; const s = { type: own.type, paint: 0, eng: 0, armor: 0, tires: 0 }; this.d.cars.push(s); own.slot = s; own.keep = true; own.touched = true; this.record(own); G.hud.msg(own.name + ' is yours', 2.5, 'car'); })]);
    }
    return out;
  }
  nearCar(p) { p = this.places.find(q => q.id === p.id); const G = this.G; if (G.player.car) return G.player.car; let b = null, m = 14; for (const v of G.traffic.list) if (!v.driver && v.touched && v.health > 0) { const d = Math.hypot(v.pos.x - p.x, v.pos.z - p.z); if (d < m) { m = d; b = v; } } return b; }
  wear(k) { this.d.skin = k; this.G.player.setSkin(k); this.G.net.reskin(k); this.save(); }
  // bring a stored car to the kerb; the same car is never on the street twice
  fetch(c, p) { p = this.places.find(q => q.id === p.id) || p; const G = this.G, L = G.traffic.list; if (G.player.car) return G.hud.msg('Leave your car first', 2, 'warn'); const x = p.x, z = p.z + 3.4; for (let i = L.length - 1; i >= 0; i--) { const v = L[i]; if (v.driver === 'net') continue; if (v.slot === c || Math.hypot(v.pos.x - x, v.pos.z - z) < 5.2 && !v.driver) { if (v.parked) G.traffic.pk.delete(v.parked); v.remove(); L.splice(i, 1); if (v === G.gift) G.gift = null; } } const v = new Vehicle(G, c.type, x, .05, z, p.yaw ?? Math.PI / 2, { paint: c.paint }); v.slot = c; v.keep = v.touched = true; v.mods = { eng: c.eng, armor: c.armor, tires: c.tires }; applyMods(v); L.push(v); this.close(); G.audio.door(); if (G.places.in) G.hud.msg('Your car is at the kerb outside', 2.5, 'car'); }
  // any feature can show a menu: rows(shop) returns [label, price, action]; text() is an optional paragraph above them, look a CSS class; without x and z it follows the player
  open(m) { const p = this.G.player; this.page = null; this.at = 'x' in m ? m : Object.defineProperties({ ...m }, { x: { get: () => p.pos.x }, z: { get: () => p.pos.z } }); }
  close() { this.at = this.page = null; this.draw(); }
  draw(rows) { const e = document.querySelector('#shop'), h = rows ? JSON.stringify([this.at.name, this.at.look, this.at.text?.(), this.page, rows.map(r => [r[0], r[1], !!r[2]])]) : ''; if (h === this._h) return; this._h = h; e.style.display = rows ? 'block' : 'none'; if (!rows) return; e.className = this.at.look || ''; e.replaceChildren(); const T = document.createElement('h2'); T.textContent = this.at.name; e.append(T); const tx = this.at.text?.(); if (tx) { const q = document.createElement('p'); q.textContent = tx; e.append(q); } rows.forEach(([n, c, f], i) => { const d = document.createElement('div'), k = document.createElement('k'), s = document.createElement('span'), b = document.createElement('b'); d.className = f ? '' : 'no'; if (f !== null && f !== undefined) k.textContent = i + 1; s.textContent = n; b.textContent = c > 0 ? money(c) : c < 0 ? '+' + money(-c) : ''; d.append(k, s, b); e.append(d); }); const f = document.createElement('small'); f.textContent = `Number keys to choose, ${this.G.settings.name('KeyE')} to close`; e.append(f); }
  // returns the hint to show, and swallows the keys it uses
  frame() {
    const G = this.G, p = G.player, busy = G.missions.cur || G.over; for (const q of this.places) q.m.visible = !busy; if (this.at && (busy || !near(p.pos, this.at, 7) || p.down)) this.close(); if (busy) return '';
    if (this.at) { const all = this.rows(this.at); if (!this.at) return ''; const rows = G.friends?.deal?.(all) || all; this.draw(rows); if (G.I.hit('KeyE') || G.I.hit('KeyX')) { this.close(); return ''; } for (let i = 0; i < Math.min(9, rows.length); i++) if (G.I.hit('Digit' + (i + 1))) { const [, c, f] = rows[i]; if (f && this.buy(Math.max(0, c))) f(); break; } return ''; }
    const r = G.places.in; if (r) { if (near(p.pos, r.door, 1.1)) { if (G.I.hit('KeyE')) G.places.leave(); return '<k>E</k> Go outside'; } if (near(p.pos, r.use, 1.5)) { if (G.I.hit('KeyE')) { this.at = { ...r.p, ...r.use }; this.page = null; } return `<k>E</k> ${r.p.id === 'safe' ? 'Bed and garage' : r.p.name}`; } return ''; }
    for (const q of this.places) if (near(p.pos, q, p.car ? 5.5 : 2.4)) { if (G.wanted > 0 && q.id !== 'safe') return 'Lose the police first'; const shut = q.closed?.(); if (shut) return shut; if (G.I.hit('KeyE')) { this.at = q; this.page = null; } const inn = q.id !== 'custom' && !q.outdoor && !p.car && !G.wanted; if (inn && G.I.hit('KeyG')) { G.places.enter(q); return ''; } return `<k>E</k> ${q.name}` + (inn ? ' &nbsp; <k>G</k> Go inside' : ''); } return '';
  }
}
