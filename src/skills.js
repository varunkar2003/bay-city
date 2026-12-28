// What practice does for you: strength, stamina and driving. Kept for good, and only so much of it each day.
import { num, clamp, money } from './minigame.js';
const TRAIN = 3, STREET = 400, HOOPS = 3, bar = v => '▮'.repeat(Math.round(v / 10)) + '▯'.repeat(10 - Math.round(v / 10));

export class Skills {
  static id = 'skills';
  static clean(v) { v = v && typeof v === 'object' ? v : {}; return { str: num(v.str, 0, 100), stam: num(v.stam, 0, 100), drive: num(v.drive, 0, 100), left: Math.floor(num(v.left, 0, TRAIN, TRAIN)), street: num(v.street, 0, STREET, STREET), hoops: Math.floor(num(v.hoops, 0, HOOPS, HOOPS)) }; }
  constructor(G) { this.G = G; this.rest = 0; }
  get d() { return this.G.shop.d.skills; }
  stats(s) { const d = this.d; s.hp += Math.round(d.str * .25); s.stam *= 1 - .45 * d.stam / 100; s.drive += d.drive / 100; s.str = d.str / 200; }
  // the better you are, the less there is to learn
  gain(k, n) { const d = this.d, b = d[k]; d[k] = clamp(b + n * Math.max(.12, 1 - b / 105), 0, 100); this.G.shop.save(); return d[k] - b; }
  // a new day starts at six; skipping through several days in a row does not help
  frame(dt) { const q = (this.G.sky.hour + 18) % 24, d = this.d; if (this.q !== undefined && q < this.q - 1) this.due = true; this.q = q; this.rest += dt; if (this.due && this.rest > 150) { this.due = false; this.rest = 0; d.left = TRAIN; d.street = STREET; d.hoops = HOOPS; this.G.shop.save(); } }
  // cash for tricks on the street, up to a daily limit
  street(n) { const d = this.d, k = Math.min(n, d.street); d.street -= k; if (k) this.G.pay(k); return k; }
  // lines for a menu, also shown on the phone
  rows() {
    const G = this.G, d = this.d, n = v => Math.floor(v), f = G.fishing?.top(), s = G.stunts, r = G.shop.d.races, w = r ? Object.values(r).reduce((a, q) => a + q.wins, 0) : 0;
    return [[`Strength ${n(d.str)}  ${bar(d.str)}`, 0, null], [`Stamina ${n(d.stam)}  ${bar(d.stam)}`, 0, null], [`Driving ${n(d.drive)}  ${bar(d.drive)}`, 0, null], [`Training left today: ${d.left}`, 0, null], [`Basketball best: ${G.sport?.d.hoops || 0} points`, 0, null], [`Biggest catch: ${f || 'none yet'}`, 0, null], [`Stunt jumps: ${s ? s.count + ' of ' + s.ramps.length : 0}`, 0, null], [`Street races won: ${w}`, 0, null]];
  }
}
export { money };
