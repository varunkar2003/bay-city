// Everything you can eat and drink: what it costs, what it does, and how it looks in the hand or on a plate.
import * as THREE from 'three'; import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// hp: health while you eat; slow: more health over the next half minute; feet: how fast sprinting tires you; full: extra maximum health (only at a table); min: how many minutes the last two stay
// way: how it is eaten (hand, two hands, a cup, or a fork from a plate)
export const ITEMS = {
  burger: { n: 'Pelican burger', c: 24, hp: 50, full: 20, min: 4, way: 'two', look: 'burger' },
  stack: { n: 'Pancake stack', c: 16, hp: 20, feet: .6, full: 10, min: 3, way: 'fork', look: 'pancakes' },
  ramen: { n: 'Harbour ramen', c: 21, slow: 80, full: 20, min: 5, way: 'fork', look: 'ramen' },
  supper: { n: 'Captain\'s fish supper', c: 48, hp: 200, full: 40, min: 6, way: 'fork', look: 'supper' },
  bowl: { n: 'Garden bowl', c: 14, hp: 15, full: 15, min: 10, way: 'fork', look: 'salad' },
  pie: { n: 'Cherry pie', c: 11, hp: 35, way: 'fork', look: 'pie' },
  shake: { n: 'Strawberry shake', c: 9, hp: 25, slow: 25, way: 'sip', look: 'shake' },
  coffee: { n: 'Black coffee', c: 5, feet: .45, min: 4, way: 'sip', look: 'mug' },
  togo: { n: 'Coffee to go', c: 4, feet: .55, min: 3, way: 'sip', look: 'cup' },
  sandwich: { n: 'Club sandwich', c: 9, hp: 35, way: 'hand', look: 'sandwich' },
  donut: { n: 'Glazed donut', c: 3, hp: 12, feet: .85, min: 1, way: 'hand', look: 'donut' },
  dog: { n: 'Loaded hot dog', c: 10, hp: 40, way: 'hand', look: 'dog' },
  pretzel: { n: 'Hot pretzel', c: 6, slow: 35, way: 'hand', look: 'pretzel' },
  lemonade: { n: 'Lemonade', c: 4, hp: 10, feet: .75, min: 2, way: 'sip', look: 'lemonade' },
  fish: { n: 'Fish and chips', c: 14, hp: 35, slow: 35, way: 'fork', look: 'chips' },
  taco: { n: 'Shrimp taco', c: 8, hp: 30, way: 'hand', look: 'taco' },
  ice: { n: 'Ice cream', c: 5, hp: 12, feet: .7, min: 2, way: 'hand', look: 'ice' },
  soda: { n: 'Soda', c: 2, hp: 10, way: 'sip', look: 'can' },
  noodles: { n: 'Noodles and a coffee', c: 25, hp: 200, feet: .6, min: 2, way: 'fork', look: 'ramen' },
  barsoda: { n: 'Soda', c: 8, hp: 30, way: 'sip', look: 'can' },
  // small enough to carry
  choc: { n: 'Chocolate bar', c: 4, hp: 15, way: 'hand', look: 'choc', snack: 1 },
  crisps: { n: 'Salted crisps', c: 3, hp: 8, slow: 12, way: 'hand', look: 'crisps', snack: 1 },
  jerky: { n: 'Beef jerky', c: 8, slow: 45, way: 'hand', look: 'jerky', snack: 1 },
  zip: { n: 'Zip energy drink', c: 7, hp: 4, feet: .3, min: 2, way: 'sip', look: 'zip', snack: 1 } };
for (const k in ITEMS) ITEMS[k].id = k;
export const SNACKS = Object.keys(ITEMS).filter(k => ITEMS[k].snack);
export const effect = (it, table) => { const L = [it.hp >= 200 ? 'full health' : it.hp && `+${it.hp} health`, it.slow && (it.hp ? `then +${it.slow} slowly` : `+${it.slow} health slowly`)], B = [it.feet && 'longer sprint', table && it.full && `+${it.full} max health`].filter(Boolean); return [...L, B.length && `${B.join(' and ')} (${it.min} min)`].filter(Boolean).join(', '); };

// ----- shapes -----
const C = new THREE.Color(), HALF = Math.PI / 2;
export const part = (g, c, x = 0, y = 0, z = 0) => { g = g.index ? g : g.setIndex([...Array(g.attributes.position.count).keys()]); g.translate(x, y, z); C.setHex(c); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([C.r, C.g, C.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, n = 14, ...r) => new THREE.CylinderGeometry(a, b, h, n, ...r), ball = (r, n = 12) => new THREE.SphereGeometry(r, n, Math.max(6, n * .6 | 0)), ring = (r, t, a = Math.PI * 2) => new THREE.TorusGeometry(r, t, 8, 18, a);
const dome = (r, sy) => new THREE.SphereGeometry(r, 16, 7, 0, 7, 0, HALF).scale(1, sy, 1), plate = (r = .14) => [part(cyl(r, r * .6, .018, 24), 0xf2efe6, 0, .009), part(ring(r * .93, .006).rotateX(HALF), 0xb8483c, 0, .019)], many = (n, f) => Array.from({ length: n }, (_, i) => f(i, i / n * 6.283, (i * .618) % 1));
const can = (c, d) => [part(cyl(.032, .032, .1), c), part(cyl(.0325, .0325, .03), d, 0, .012), part(cyl(.026, .032, .012), 0xc9ced2, 0, .056), part(cyl(.032, .026, .01), 0xc9ced2, 0, -.055)], bowlOf = (c, r = .1) => part(new THREE.LatheGeometry([[.035, 0], [.05, .006], [r * .92, .05], [r, .075], [r * .95, .075], [r * .86, .05], [.0, .02]].map(p => new THREE.Vector2(...p)), 22), c);
// each look is [what stays, what gets eaten]; things held in the hand have their middle at the origin, things on a plate stand on it
const LOOK = {
  burger: () => [[], [part(dome(.06, .75), 0xb8692c, 0, .014), ...many(9, (i, a, r) => part(ball(.004, 6), 0xf0dcae, Math.cos(a) * .035 * (r + .3), .056 - r * .006, Math.sin(a) * .035 * (r + .3))), part(cyl(.064, .064, .01, 11), 0x5c9a32, 0, .01), part(box(.098, .006, .098).rotateY(.6), 0xf0ae2b, 0, .003), part(cyl(.059, .059, .02), 0x4a2414, 0, -.01), part(cyl(.06, .053, .024), 0xc07a38, 0, -.031)]],
  dog: () => [[], [part(new THREE.CapsuleGeometry(.024, .12, 5, 10).rotateX(HALF), 0xc88442, -.015, -.006), part(new THREE.CapsuleGeometry(.024, .12, 5, 10).rotateX(HALF), 0xc88442, .015, -.006), part(new THREE.CapsuleGeometry(.016, .16, 5, 10).rotateX(HALF), 0x9a3218, 0, .016), ...many(8, i => part(ball(.007, 6), 0xf0bf1c, i % 2 ? .006 : -.006, .032, -.07 + i * .02))]],
  sandwich: () => { const tri = (h, c, y, k = 1) => part(cyl(.07 * k, .07 * k, h, 3), c, 0, y); return [[], [tri(.016, 0xd9a55e, .032), tri(.008, 0x6aa23a, .019, 1.08), tri(.01, 0xc23a28, .01, 1.02), tri(.009, 0xf0c040, 0, 1.08), tri(.012, 0xd98a7a, -.011, 1.04), tri(.016, 0xd9a55e, -.026)]]; },
  donut: () => [[], [part(ring(.036, .02).rotateX(HALF), 0xb9752f), part(ring(.036, .0185).rotateX(HALF).scale(1.02, .9, 1.02), 0xe57fa5, 0, .006), ...many(12, (i, a) => part(box(.009, .003, .003).rotateY(a * 3), [0xffffff, 0xf0c020, 0x4aa0e0][i % 3], Math.cos(a) * .036, .023, Math.sin(a) * .036))]],
  pretzel: () => [[], [part(ring(.05, .011, 4.6).rotateZ(2.4), 0x9a5520), part(ring(.026, .011).rotateZ(1), 0xa65e24, -.024, .012, .004), part(ring(.026, .011).rotateZ(1), 0xa65e24, .024, .012, -.004), ...many(9, (i, a) => part(ball(.003, 5), 0xffffff, Math.cos(a) * .05, Math.sin(a) * .05, .011))]],
  taco: () => [[], [...[-1, 1].map(s => part(cyl(.066, .066, .008, 20, 1, false, -HALF, Math.PI).rotateX(HALF).rotateY(HALF).rotateZ(-s * .2), 0xe0ad4a, s * .016, .03)), ...many(8, i => part(ball(.013, 7), [0xf08a62, 0x5fa336, 0xc9302a, 0xf4e8d0][i % 4], 0, .032 - Math.abs(i - 3.5) * .002, -.045 + i * .013))]],
  ice: () => [[], [part(cyl(.026, .006, .1, 12), 0xc98d45, 0, -.045), part(ball(.036), 0xf3e2c0, 0, .024), part(ball(.031), 0xe58aa8, 0, .064), part(ball(.009, 8), 0xb01a24, .004, .096)]],
  choc: () => [[part(box(.04, .05, .018), 0x7b2fa8, 0, -.035), part(box(.041, .014, .019), 0xf2c230, 0, -.035)], [part(box(.034, .07, .013), 0x3e1d0e, 0, .02)]],
  crisps: () => [[part(box(.09, .115, .034), 0xd23a2c), part(box(.091, .03, .035), 0xf6e3a0), part(box(.096, .008, .012), 0xe8e8ea, 0, .06), part(box(.096, .008, .012), 0xe8e8ea, 0, -.06)], [part(cyl(.022, .022, .004, 9).rotateX(1.2), 0xf0c050, .01, .085, .01)]],
  jerky: () => [[part(box(.05, .045, .014), 0x3c6b3a, 0, -.04)], [part(box(.026, .1, .007), 0x5a1f14, 0, .02), part(box(.02, .09, .007).rotateZ(.12), 0x6d2a1a, .008, .02, .004)]],
  can: () => [can(0xc62828, 0xf4f0e6), []], zip: () => [can(0x15181c, 0x7ee02a), []],
  mug: () => [[part(cyl(.038, .034, .085, 18), 0xf0ede2), part(cyl(.033, .033, .004, 18), 0x2a1408, 0, .042), part(ring(.022, .006).scale(.8, 1, 1), 0xf0ede2, -.05, 0)], []],
  cup: () => [[part(cyl(.038, .028, .1, 16), 0xf4efe4), part(cyl(.037, .032, .045, 16), 0xe06a1c, 0, -.004), part(cyl(.036, .04, .012, 16), 0x2a2420, 0, .055)], []],
  lemonade: () => [[part(cyl(.036, .027, .1, 16), 0xf6dc5a), part(cyl(.037, .037, .006, 16), 0xfffdf2, 0, .052), part(cyl(.004, .004, .1, 6), 0xd8332a, .01, .09), part(cyl(.026, .026, .006, 14).rotateX(1.3), 0xf6c81c, -.03, .062)], []],
  shake: () => [[part(cyl(.04, .026, .13, 18), 0xf3a6bd, 0, .01), part(cyl(.03, .034, .012, 16), 0xe8e4da, 0, -.06), part(dome(.036, .9), 0xfffaf0, 0, .075), part(ball(.01, 8), 0xb01a24, 0, .112), part(cyl(.0045, .0045, .1, 6).rotateZ(.2), 0x3c8fd0, -.016, .125)], []],
  pancakes: () => [[...plate(.15)], [...[0, 1, 2, 3].map(i => part(cyl(.09 - i * .003, .092 - i * .003, .015, 20), [0xc98a42, 0xd99d50][i % 2], (i % 2) * .006, .028 + i * .016)), part(box(.03, .013, .03).rotateY(.4), 0xf8dc6a, 0, .092), part(cyl(.055, .06, .003, 9), 0x7a3508, .004, .0855), ...many(5, (i, a) => part(ball(.011, 8), 0x3a4a9a, Math.cos(a) * .108, .03, Math.sin(a) * .108))]],
  ramen: () => [[bowlOf(0xa8241c, .105)], [part(cyl(.092, .092, .004, 22), 0xc47a2c, 0, .058), ...many(14, (i, a, r) => part(ring(.018 + r * .012, .003).rotateX(HALF + (r - .5) * .5), 0xf2d88e, Math.cos(a) * .05 * r, .062, Math.sin(a) * .05 * r)), part(ball(.022).scale(1, .5, 1), 0xfdfaf0, .045, .064, .02), part(ball(.011).scale(1, .5, 1), 0xf0971c, .045, .073, .02), part(box(.045, .05, .003).rotateX(-.3), 0x12301c, -.045, .08, -.05), ...many(7, (i, a, r) => part(cyl(.005, .005, .005, 7), 0x58a83c, Math.cos(a) * .06 * r, .068, Math.sin(a) * .06)), part(cyl(.026, .026, .008, 14).rotateX(.3), 0xc98a72, -.04, .066, .03)]],
  supper: () => [[...plate(.16)], [part(ball(.05).scale(1.7, .4, .75), 0xd9973a, -.015, .034), part(cyl(.02, .04, .008, 3).rotateX(HALF).rotateZ(HALF), 0xc9862e, .082, .034), ...many(10, (i, a, r) => part(box(.012, .012, .06).rotateY(a), 0xf0c04c, -.02 + r * .06, .026 + (i % 3) * .011, .075 + (i % 2) * .012)), ...many(9, (i, a, r) => part(ball(.009, 7), 0x4c9a35, -.07 + r * .06, .026 + (i % 2) * .01, -.08 + (i % 3) * .014)), part(cyl(.024, .024, .008, 14, 1).rotateX(.9), 0xf6d02c, .06, .04, -.06)]],
  salad: () => [[bowlOf(0x8a5a30, .11)], [...many(18, (i, a, r) => part(ball(.026, 7).scale(1.2, .3, .9).rotateZ(r - .5).rotateY(a), [0x4f9a2c, 0x7cc142, 0x2f7a2a][i % 3], Math.cos(a) * .062 * (r + .2), .064 + r * .02, Math.sin(a) * .062 * (r + .2))), ...many(6, (i, a) => part(ball(.013, 8), i % 2 ? 0xd2342a : 0xf08a24, Math.cos(a) * .045, .09, Math.sin(a) * .045))]],
  pie: () => [[...plate(.12)], [part(cyl(.115, .1, .035, 6, 1, false, 0, .85).translate(0, 0, -.06), 0xa3182a, 0, .038), part(cyl(.12, .118, .009, 6, 1, false, 0, .85).translate(0, 0, -.06), 0xd9a04c, 0, .06), part(dome(.026, .9), 0xfffaf0, .03, .064, -.0)]],
  chips: () => [[part(box(.15, .03, .1), 0x3f7fb8, 0, .015), part(box(.14, .004, .09), 0xf4f0e6, 0, .031)], [part(new THREE.CapsuleGeometry(.022, .08, 5, 10).rotateZ(HALF).scale(1, .7, 1), 0xd48f34, 0, .05, -.018), ...many(12, (i, a, r) => part(box(.011, .011, .05).rotateY(a), 0xf2c654, -.05 + r * .1, .042 + (i % 3) * .009, .024))]] };
const bite = () => part(ball(.012, 8), 0xd9973a), cache = {};
// geometries are made once and shared by everyone who eats the same thing
export function look(id) { return cache[id] ||= LOOK[id]().map(l => l.length ? mergeGeometries(l.map(g => { g.deleteAttribute('uv'); return g; })) : null); }
export const dish = () => cache.dish ||= mergeGeometries(plate(.13).map(g => { g.deleteAttribute('uv'); return g; }));
export const fork = () => cache.fork ||= [mergeGeometries([part(box(.007, .003, .13), 0xc4c9cc, 0, 0, -.085), part(box(.02, .003, .03), 0xc4c9cc, 0, 0, -.012)].map(g => { g.deleteAttribute('uv'); return g; })), bite()];
export const foodMat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .55, envMapIntensity: .7 });
