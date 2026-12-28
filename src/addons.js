import { Driving } from './driving.js';
import { Food } from './food.js';
import { Skills } from './skills.js';
import { Fishing } from './fishing.js';
import { Sport } from './sport.js';
import { Races } from './races.js';
import { Stunts } from './stunts.js';
import { Friends } from './friends.js';
// Features that live in their own files plug in here, so the main loop does not have to know about each one.
// Add the class to LIST. It is built with `new X(G)` once the rest of the game exists. Everything below is optional:
//   static id = 'food'                     saved data lives in G.shop.d[id]; it needs static clean too
//   static clean(v)                        returns valid saved data from anything at all (missing, damaged or edited)
//   controls(dt)                           every frame while playing; may read keys; returns a hint ('' for none)
//   modal(dt)                              used instead of controls, shops, missions and cars after G.addons.take(this); returns a hint
//   freeze = true                          the player cannot walk while this feature is modal
//   cancel()                               told that something else (a fall, an arrest, a story scene) ended its modal turn
//   frame(dt)                              every frame, after people have been posed
//   blips()                                extra map markers: [{ x, z, c, sq }]
//   stats(s)                               change the player's limits: s.hp (100), s.stam (how fast sprinting tires, 1), s.drive (0)
//   shot(cam, dt)                          place the camera and return true to take it over
const LIST = [Driving, Food, Skills, Fishing, Sport, Races, Stunts, Friends]; // keep Friends last: it only offers to talk when nothing before it shows a hint

export const cleanAddons = (d, o) => { for (const A of LIST) if (A.id) o[A.id] = A.clean(d[A.id]); return o; };
export class Addons {
  constructor(G) { this.G = G; this.on_ = {}; this.cur = null; G.stats = { hp: 100, stam: 1, drive: 0 }; this.list = LIST.map(A => { const a = new A(G); if (A.id) G[A.id] = a; return a; }) /* class names are shortened in the built game, so only an id makes a safe name */; }
  // features tell each other what happened: G.addons.on('ate', f), G.addons.emit('ate', { ... })
  on(n, f) { (this.on_[n] ||= []).push(f); }
  emit(n, d = {}) { for (const f of this.on_[n] || []) f(d); }
  // one feature at a time may take over the controls
  take(a) { if (this.cur && this.cur !== a) this.drop(); this.cur = a; }
  drop() { const a = this.cur; this.cur = null; a?.cancel?.(); }
  free(a) { if (this.cur === a) this.cur = null; }
  get frozen() { return !!this.cur?.freeze; }
  // the hint of the feature in charge, or null when nothing is
  modal(dt) { if (!this.cur) return null; const G = this.G, p = G.player; if (G.over || p.down || p.hp <= 0 || G.story.scene) { this.drop(); return null; } return this.cur.modal(dt) || ''; }
  // said: the hint of the features asked so far, so a later one can stay out of the way
  controls(dt) { let h = this.said = ''; for (const a of this.list) { if (this.cur) break; this.said = h = a.controls?.(dt) || h; } return h; }
  frame(dt) { const G = this.G, s = { hp: 100, stam: 1, drive: 0 }; for (const a of this.list) a.stats?.(s); G.stats = s; if (G.player.hp > s.hp) G.player.hp = s.hp; for (const a of this.list) a.frame?.(dt); }
  blips() { return this.list.flatMap(a => a.blips?.() || []); }
  shot(cam, dt) { return this.list.some(a => a.shot?.(cam, dt)); }
}
