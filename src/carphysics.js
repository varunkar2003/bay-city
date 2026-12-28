// Vehicle specs + Rapier raycast-vehicle wrapper. No rendering here so it can be tested headless.
// Local frame: +Z forward, +Y up, +X left.
const W = (hw, f, r, rad, rr = rad) => ({ hw, f, r, rad, rr });
// d: how it handles. a: angle it likes to drift at (degrees), lock: how far the wheels turn, quick: how fast they get there, turn: how eagerly the tail swings
export const SPECS = {
  sedan:    { name: 'Meridian',     half: [.90, .46, 2.30], h: 1.44, w: W(.80, 1.42, -1.42, .335), mass: 1450, power: 6200, top: 50, grip: 2.1, value: 900, lean: 1, d: { a: 34, lock: 1, quick: 6.5, brake: 1, turn: 1 } },
  hatch:    { name: 'Pip',          half: [.87, .48, 2.02], h: 1.47, w: W(.775, 1.30, -1.27, .32), mass: 1150, power: 4600, top: 44, grip: 2.0, value: 500, lean: 0.95, d: { a: 29, lock: 1.1, quick: 8.5, brake: 1.02, turn: 1.25 } },
  suv:      { name: 'Ridgeback',    half: [.93, .56, 2.28], h: 1.72, w: W(.84, 1.40, -1.40, .375), mass: 1950, power: 8200, top: 47, grip: 2.0, value: 1200, lean: 1.35, d: { a: 30, lock: 0.9, quick: 5.2, brake: 0.98, turn: 0.85 } },
  van:      { name: 'Hauler',       half: [.95, .70, 2.52], h: 2.02, w: W(.865, 1.70, -1.55, .35), mass: 2200, power: 7600, top: 39, grip: 1.9, value: 700, lean: 1.45, d: { a: 25, lock: 0.82, quick: 4.4, brake: 0.96, turn: 0.7 } },
  coupe:    { name: 'Vesper',       half: [.91, .42, 2.22], h: 1.33, w: W(.82, 1.42, -1.36, .345), mass: 1400, power: 9600, top: 62, grip: 2.5, value: 2600, lean: 0.75, d: { a: 39, lock: 1.04, quick: 8, brake: 1.1, turn: 1.1 } },
  concept:  { name: 'Aurion C1',    half: [.98, .40, 2.15], h: 1.21, w: W(.98, 1.49, -1.31, .384), mass: 1380, power: 13500, top: 76, grip: 2.9, value: 9000, hero: 1, lean: 0.5, d: { a: 37, lock: 1.05, quick: 9.5, brake: 1.25, turn: 1.2 } },
  hypercar: { name: 'Null Zero',    half: [.98, .42, 2.30], h: 1.26, w: W(.81, 1.47, -1.76, .386, .414), mass: 1350, power: 16000, top: 84, grip: 3.1, value: 14000, hero: 1, lean: 0.4, d: { a: 47, lock: 1.08, quick: 10, brake: 1.3, turn: 1.4 } },
  offroad:  { name: 'Dune Baron',   half: [.98, .55, 2.25], h: 1.79, w: W(.87, 1.64, -1.60, .521), mass: 1900, power: 11500, top: 56, grip: 2.3, value: 6000, hero: 1, soft: 1, lean: 1.5, d: { a: 42, lock: 0.94, quick: 5.6, brake: 1, turn: 0.95 } },
  wedge:    { name: 'Testa 84',     half: [.95, .40, 2.15], h: 1.21, w: W(.81, 1.26, -1.48, .35, .365), mass: 1300, power: 11000, top: 68, grip: 2.6, value: 7000, hero: 1, lean: 0.55, d: { a: 43, lock: 1.06, quick: 8.8, brake: 1.18, turn: 1.25 } },
  bike:     { name: 'Kestrel 600',  half: [.30, .42, 1.05], h: 1.15, w: W(.30, .70, -.70, .32), mass: 320, power: 3300, top: 66, grip: 2.3, value: 1100, bike: 1, d: { a: 24, lock: 1, quick: 9, brake: 1, turn: 1 } },
  boat:     { name: 'Wavecutter',   half: [1.12, .42, 3.1], h: 1.45, w: W(1, 1, -1, 0, 1), mass: 1300, power: 15000, top: 31, grip: 2, value: 3000, boat: 1, d: { a: 30, lock: 1, quick: 7, brake: 1, turn: 1 } },
  // aircraft: w.rad is the height of the fuselage centre above the ground when parked; gear are contact points (x, z, radius)
  heli:     { name: 'Hornet H5',    half: [.85, .95, 3.0], h: 3.2, w: W(1, 1, -1, 1.25), mass: 1600, power: 1, top: 72, grip: 2, value: 95000, air: 1, heli: 1, gear: [[1.05, 1.5, .1], [-1.05, 1.5, .1], [1.05, -1.4, .1], [-1.05, -1.4, .1]], cam: 2.1, seat: [.38, -1.0, 1.15], cockpit: [.38, .35, 1.4] },
  plane:    { name: 'Petrel 210',   half: [.65, .8, 4.0], h: 2.7, w: W(1, 1, -1, 1.25), mass: 1150, power: 7800, top: 78, grip: 2, value: 70000, air: 1, plane: 1, vLift: 31, vStall: 22, gear: [[0, 2.2, .22], [1.25, -.35, .26], [-1.25, -.35, .26]], cam: 2.3, seat: [.3, -.85, .85], cockpit: [.3, .4, 1.0] },
  cargo:    { name: 'Albatross C4', half: [1.35, 1.4, 7.4], h: 4.6, w: W(1, 1, -1, 2.05), mass: 6200, power: 36000, top: 70, grip: 2, value: 160000, air: 1, plane: 1, vLift: 37, vStall: 27, gear: [[0, 5.0, .3], [1.6, -.6, .4], [-1.6, -.6, .4]], cam: 3.6, seat: [.5, -1.25, 5.3], cockpit: [.5, .85, 5.6] },
};
// share of the dry-road grip left. ground: 0 paved, 1 grass, 2 sand, 3 dirt path; wet: 0..1
const LOOSE = [1, .74, .64, .82], SOFT = [1, .93, .88, .97], DRAG = [0, .25, .9, .12];
export const gripOf = (s, ground, wet) => (s.soft ? SOFT : LOOSE)[ground] * (1 - wet * (s.bike ? .33 : s.soft ? .22 : .29) * (ground ? .6 : 1));
const SEA_Y = -1.6;
// Floats on six points; the propeller only pushes while the stern is in the water.
export class BoatBody {
  constructor(R, world, type, x, y, z, yaw) { const s = this.spec = SPECS[type]; this.R = R; this.world = world; this.type = type; const [hx, hy, hz] = s.half; this.body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x, y, z).setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }).setLinearDamping(.05).setAngularDamping(.8).setCanSleep(false)); this.lower = world.createCollider(R.ColliderDesc.roundCuboid(hx - .15, hy - .15, hz - .15, .15).setTranslation(0, .1, 0).setMass(0).setFriction(.35).setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(s.mass * 14), this.body); this.body.setAdditionalMassProperties(s.mass, { x: 0, y: -.25, z: -.2 }, { x: s.mass * 3.4, y: s.mass * 3.6, z: s.mass * .7 }, { x: 0, y: 0, z: 0, w: 1 }, true); this.steer = this.speed = this.throttle = this.slip = this.flipped = this.drift = this.air = 0; this.grounded = 4; this.t = Math.random() * 9; }
  update(dt, throttle, steer, hand, boost = 1) {
    const b = this.body, s = this.spec, m = s.mass, q = b.rotation(), l = b.linvel(), p = b.translation(), w = b.angvel(); this.t += dt; const X = v => { const tx = 2 * (q.y * v[2] - q.z * v[1]), ty = 2 * (q.z * v[0] - q.x * v[2]), tz = 2 * (q.x * v[1] - q.y * v[0]); return [v[0] + q.w * tx + q.y * tz - q.z * ty, v[1] + q.w * ty + q.z * tx - q.x * tz, v[2] + q.w * tz + q.x * ty - q.y * tx]; }; const f = X([0, 0, 1]), sp = this.speed = l.x * f[0] + l.y * f[1] + l.z * f[2]; this.fwd = { x: f[0], y: f[1], z: f[2] }; this.upY = 1 - 2 * (q.x * q.x + q.z * q.z); this.lateral = l.x * f[2] - l.z * f[0]; this.steer += (steer - this.steer) * Math.min(1, dt * 5); b.resetForces(true); b.resetTorques(true); let wet = 0;
    for (const o of [[.9, -.35, 2.2], [-.9, -.35, 2.2], [1, -.35, 0], [-1, -.35, 0], [1, -.35, -2.6], [-1, -.35, -2.6]]) { const r = X(o), x = p.x + r[0], z = p.z + r[2], wave = SEA_Y + Math.sin(x * .16 + this.t * 1.1) * .10 + Math.sin(z * .21 + this.t * .8) * .09, d = wave - p.y - r[1]; if (d <= 0) continue; wet++; const vy = l.y + w.z * r[0] - w.x * r[2]; b.addForceAtPoint({ x: 0, y: m * 14 / 6 * Math.min(2.4, d / .35) - vy * m * .55, z: 0 }, { x, y: p.y + r[1], z }, true); }
    const k = this.wet = wet / 6, h = Math.hypot(f[0], f[2]) || 1, a = Math.abs(sp); if (k) { const F = throttle > 0 ? throttle * s.power * boost * Math.max(0, 1 - (a / s.top) ** 2) : throttle * s.power * .35 * (sp > -5 ? 1 : 0); b.addForce({ x: f[0] / h * F * k - f[0] * sp * m * .16 * k - f[2] * this.lateral * m * 1.5 * k, y: 0, z: f[2] / h * F * k - f[2] * sp * m * .16 * k + f[0] * this.lateral * m * 1.5 * k }, true); b.addTorque({ x: f[2] / h * -Math.min(1, a / 14) * m * 1.9 * Math.max(0, throttle), y: (this.steer * Math.min(1.25, .35 + a / 9) * Math.sign(sp + (throttle >= 0 ? .5 : -.5)) * 5.2 - w.y * 3.4) * m * k, z: f[0] / h * Math.min(1, a / 14) * m * 1.9 * Math.max(0, throttle) }, true); const roll = -this.steer * Math.min(1, a / 14) * m * 2.2; b.addTorque({ x: f[0] * roll, y: 0, z: f[2] * roll }, true); }
    this.throttle = throttle; this.braking = false; this.slip = 0; this.flipped = this.upY < .2 ? this.flipped + dt : 0;
  }
  remove() { this.world.removeRigidBody(this.body); }
}
export class CarBody {
  constructor(R, world, type, x, y, z, yaw) {
    const s = this.spec = SPECS[type], [hx, hy, hz] = s.half, w = s.w; this.R = R; this.world = world; this.type = type;
    // chassis origin sits at wheel-hub height; ground clearance is handled by suspension
    this.body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x, y + w.rad + .05, z).setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }).setLinearDamping(.03).setAngularDamping(.6).setCanSleep(false).setCcdEnabled(true));
    const cy = .42 - w.rad + hy * .55, ix = s.mass / 3;
    this.lower = world.createCollider(R.ColliderDesc.roundCuboid(hx - .1, hy * .62 - .1, hz - .1, .1).setTranslation(0, cy, 0).setMass(0).setFriction(.25).setRestitution(.12).setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(s.mass * 14), this.body);
    this.upper = world.createCollider(R.ColliderDesc.roundCuboid(hx * .72 - .1, (s.h - w.rad - cy - hy * .5) / 2 - .05, hz * .42 - .1, .1).setTranslation(0, (cy + hy * .5 + s.h - w.rad) / 2, -hz * .08).setMass(0).setFriction(.3), this.body);
    this.body.setAdditionalMassProperties(s.mass, { x: 0, y: s.soft ? -.02 : -.08, z: .05 }, { x: ix * (hz * hz + hy * hy) * 1.05, y: ix * (hx * hx + hz * hz) * 1.05, z: ix * (hx * hx + hy * hy) * 1.6 }, { x: 0, y: 0, z: 0, w: 1 }, true);
    this.body.recomputeMassPropertiesFromColliders(); // or a car whose wheels touch the ground at once has no weight in its first step, gets a speed of NaN and never moves again
    const v = this.v = world.createVehicleController(this.body); v.indexUpAxis = 1; v.setIndexForwardAxis = 2;
    const rest = s.soft ? .34 : .24;
    [[w.hw, w.f, w.rad], [-w.hw, w.f, w.rad], [w.hw, w.r, w.rr], [-w.hw, w.r, w.rr]].forEach(([wx, wz, r], i) => {
      v.addWheel({ x: wx, y: rest - (s.soft ? .125 : .075) + (r - w.rad), z: wz }, { x: 0, y: -1, z: 0 }, { x: -1, y: 0, z: 0 }, rest, r);
      v.setWheelSuspensionStiffness(i, s.soft ? 26 : 42); v.setWheelSuspensionCompression(i, s.soft ? 2.6 : 4.2); v.setWheelSuspensionRelaxation(i, s.soft ? 3.2 : 5); v.setWheelMaxSuspensionForce(i, s.mass * 40); v.setWheelMaxSuspensionTravel(i, s.soft ? .28 : .16);
      v.setWheelFrictionSlip(i, s.grip); v.setWheelSideFrictionStiffness(i, 1);
    });
    this.steer = 0; this.speed = 0; this.throttle = 0; this.brakeIn = 0; this.slip = 0; this.health = 100; this.grounded = 4;
    this.ground = 0; this.wet = 0; this.help = 0;   // set from outside: what is under the wheels, how wet it is, and a small grip bonus
    this.drift = 0; this.air = 0;                   // degrees between where it points and where it goes; seconds since the last wheel left the ground
    this.pull = Math.random() < .5 ? -1 : 1; this.dir = 0; this.k = 0; this.handT = 0; this.lift = 0; this.path = 0; this.head = null; this.fall = 0; this.land = 0;
  }
  // throttle -1..1 (negative = brake, then reverse), steer -1..1 (+ = left), handbrake bool
  update(dt, throttle, steer, hand, boost = 1) {
    const s = this.spec, v = this.v, b = this.body, q = b.rotation(), l = b.linvel();
    const fx = 2 * (q.x * q.z + q.w * q.y), fy = 2 * (q.y * q.z - q.w * q.x), fz = 1 - 2 * (q.x * q.x + q.y * q.y);
    const sp = this.speed = l.x * fx + l.y * fy + l.z * fz, a = Math.abs(sp); this.fwd = { x: fx, y: fy, z: fz };
    const upY = this.upY = 1 - 2 * (q.x * q.x + q.z * q.z);
    const side = this.lateral = l.x * fz - l.z * fx;
    const m = s.mass, D = s.d, mu = gripOf(s, this.ground, this.wet) * (1 + this.help), v2 = Math.hypot(l.x, l.z);
    let drive = 0, brake = 0;
    if (throttle > 0) { if (sp < -1) brake = throttle; else drive = throttle * s.power * boost * Math.max(0, 1 - (a / s.top) ** 2.2) * (a < 14 ? 1 : 14 / a * .55 + .45); }
    else if (throttle < 0) { if (sp > 1) brake = -throttle; else drive = throttle * s.power * .5 * Math.max(0, 1 - a / 12); }
    else brake = .03;
    if (this.health < 30) drive *= .5 + this.health / 60; // a wreck limps
    this.slide(dt, throttle, steer, hand, sp, side, v2, l);
    // lifting off in a corner puts weight on the nose, so the car tucks in
    this.lift += ((throttle < .05 && Math.abs(steer) > .3 && a > 9 && !this.dir ? 1 : 0) - this.lift) * Math.min(1, dt * 5);
    const k = this.k, max = (.62 / (1 + (a / 15) ** 1.35) + .025) * D.lock * (1 + .22 * this.lift);      // less lock at speed
    // sliding: the front wheels point where the car is going, as a driver would hold them
    const want = steer * max * (1 - .65 * k) - (k && v2 > 3 ? Math.max(-.6, Math.min(.6, this.beta * .85)) * k : 0) + (this.health < 50 && a > 2 ? this.pull * (1 - this.health / 50) * .012 : 0);
    this.steer += (want - this.steer) * Math.min(1, dt * (steer ? D.quick : D.quick * 1.4));
    let c = 0; const F = s.grip * mu * (1 - .5 * k) * (1 + .1 * this.lift), Rr = s.grip * mu * ((hand && !k ? .55 : 1.06 - (s.bike ? .32 : .38) * this.wet) * (1 - k) + .30 * k) * (1 - .06 * this.lift);
    for (let i = 0; i < 4; i++) {
      const rear = i > 1; if (v.wheelIsInContact(i)) c++;
      v.setWheelSteering(i, rear ? 0 : this.steer);
      v.setWheelEngineForce(i, hand && rear && !k ? 0 : drive * (rear ? .52 : .30));
      v.setWheelBrake(i, (hand && rear ? m * (k ? .012 : .03) : 0) + brake * m * mu * D.brake * (rear ? .026 : .046));
      v.setWheelFrictionSlip(i, rear ? Rr : F);
    }
    this.grounded = c;
    // aero: drag, downforce; anti-roll help so arcade driving stays upright; air control
    b.resetForces(true); b.resetTorques(true); const dr = a * m * .0006 + (c ? m * DRAG[this.ground] * (s.soft ? .4 : 1) * Math.min(1, a / 6) / Math.max(1, v2) * 2 : 0);
    let ax = -l.x * dr, az = -l.z * dr;
    // a slide still follows the bend: push across the direction of travel, and power makes up for part of the scrub
    if (k && c > 1 && v2 > 4) { const B = this.beta, q = Math.min(1, Math.abs(B) / .5) * (Math.abs(B) > 1.25 ? 0 : 1) * k * Math.min(1, v2 / 11) * (.65 + .35 * Math.max(0, steer * Math.sign(B))) * s.grip * mu * m * 5.6 * Math.sign(B) / v2; ax += l.z * q; az -= l.x * q; if (throttle > 0 && sp > 0) { const e = Math.min(1, Math.abs(Math.sin(B))) * throttle * k * s.grip * mu * m * 3.4 * Math.max(0, 1 - v2 / (s.top * .7)) / v2; ax += l.x * e; az += l.z * e; } }
    b.addForce({ x: ax, y: c ? -a * m * .10 : 0, z: az }, true); this.balance(dt, c, l, q, sp, upY);
    if (c < 2 && upY < .5) this.flipped = (this.flipped || 0) + dt; else this.flipped = 0;
    this.slip = c ? Math.min(1, Math.max(0, Math.abs(side) - 1.6) / 5 + (hand && a > 4 ? .5 : 0) + (brake > .6 && a > 9 ? .35 : 0)) : 0;
    this.throttle = throttle; this.braking = brake > .3 || hand;
    // riders keep a motorbike upright
    if (s.bike) { const ly = 2 * (q.x * q.y + q.w * q.z), w = b.angvel(), wr = w.x * fx + w.y * fy + w.z * fz, k = (-ly * 9 - wr) * Math.min(1, dt * 14); b.setAngvel({ x: w.x + fx * k, y: w.y + fy * k, z: w.z + fz * k }, true); }
    v.updateVehicle(dt);
  }
  // The handbrake and some lock start a slide. Steering into the bend holds it, straightening up or steering out ends it.
  // Only braking with full lock, or holding the handbrake with full lock and no power, turns the car right round.
  slide(dt, throttle, steer, hand, sp, side, v2, l) {
    const D = this.spec.d, h = Math.atan2(l.x, l.z), B = this.beta = v2 > 2 ? -Math.atan2(side, sp) : 0; // + = nose further left than the way it moves
    if (v2 > 3 && this.head !== null) { const w = Math.atan2(Math.sin(h - this.head), Math.cos(h - this.head)) / dt; this.path += (Math.max(-3, Math.min(3, w)) - this.path) * .25; } else this.path = 0; this.head = v2 > 3 ? h : null;
    this.handT = hand ? this.handT + dt : 0; const g = this.grounded > 2;
    if (hand && g && sp > 6 && Math.abs(steer) > .25 && this.dir !== Math.sign(steer) && (!this.dir || B * steer < .2)) this.dir = Math.sign(steer);
    let aim = 0, spin = false; const d = this.dir;
    if (d) {
      const into = steer * d; spin = hand && into > .9 && (throttle < -.3 || throttle <= 0 && this.handT > 1.15);
      if (into > .1) aim = d * D.a * Math.PI / 180 * (hand ? 1.12 : 1) * (.45 + .55 * into) * (throttle > .1 ? 1 : .75); else if (into < -.1) aim = -d * .25;
      if (this.grounded < 2 && this.air > .3 || v2 < 4.5 && !hand || v2 < 2 || !spin && Math.abs(B) > 2 || !hand && into < .1 && B * d < .1) this.dir = 0;
    }
    this.k += ((this.dir ? 1 : 0) - this.k) * Math.min(1, dt * (this.dir ? 9 : 4)); if (this.k < .01) this.k = 0;
    // yaw: aim for the drift angle; outside a slide only catch a tail that has stepped out too far
    const over = Math.abs(B) - .16, w = g && sp > -1 ? this.dir ? 1 : sp > 5 && over > 0 && Math.abs(B) < 1.6 ? Math.min(1, over * 5) : this.k * .5 : 0;
    if (w) { const b = this.body, q = b.angvel(), y = spin ? d * 3.4 * D.turn ** .5 : this.path + Math.max(-2.6, Math.min(2.6, (aim - B) * 4.2 * D.turn)); q.y += (y - q.y) * Math.min(1, dt * 9 * w); b.setAngvel(q, true); }
    this.drift = g && v2 > 5 && sp > -2 ? Math.abs(B) * 57.3 : 0;
  }
  // in the air the car levels out a little; back on its wheels it soaks up the drop instead of bouncing
  balance(dt, c, l, q, sp, upY) {
    const s = this.spec, v = this.v; this.fall = !c && Math.abs(l.y) < .5 ? this.fall + dt : 0; // lying on its roof is not flying
    if (!c && this.fall < .25) this.air += dt; else { if (c && this.air > .18) this.land = .45; if (c) this.air = 0; else if (this.fall >= .25) this.air = 0; }
    const on = this.land > 0; if (on) this.land -= dt; if (on !== this.soak) { this.soak = on; for (let i = 0; i < 4; i++) { v.setWheelSuspensionCompression(i, (s.soft ? 2.6 : 4.2) * (on ? 1.7 : 1)); v.setWheelSuspensionRelaxation(i, (s.soft ? 3.2 : 5) * (on ? 2.6 : 1)); } }
    if (s.bike || upY < .25 || !(on || this.air > .1)) return;
    // tilt error of the car's up axis against where it should be: level across, nose along the flight path
    const b = this.body, w = b.angvel(), ux = 2 * (q.x * q.y - q.w * q.z), uz = 2 * (q.y * q.z + q.w * q.x), f = this.fwd, h = Math.hypot(f.x, f.z) || 1, t = c ? 0 : Math.max(-.35, Math.min(.35, l.y / Math.max(8, Math.abs(sp)))) * .7, gx = -f.x / h * t, gz = -f.z / h * t, K = on ? 5 : 2.2, S = on ? 6 : 2.4, y = w.y;
    if (c) { w.x *= 1 - Math.min(1, dt * S); w.z *= 1 - Math.min(1, dt * S); } else { w.x += ((gz - uz) * K - w.x * S) * dt; w.z += (-(gx - ux) * K - w.z * S) * dt; } w.y = y; b.setAngvel(w, true);
  }
  remove() { this.world.removeVehicleController(this.v); this.world.removeRigidBody(this.body); }
}
// Helicopters and planes. Forces are worked out in the aircraft's own frame (+Z nose, +Y up, +X left wing).
// The helicopter holds its height unless told to climb or sink and tilts to move, like a real one with stability assist.
// Planes need airspeed for lift, stall when slow, turn by banking, and roll on their wheels on the ground.
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v)), GRAV = 14;
export class AirBody {
  constructor(R, world, type, x, y, z, yaw) {
    const s = this.spec = SPECS[type], [hx, hy, hz] = s.half; this.R = R; this.world = world; this.type = type;
    this.body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x, y + s.w.rad + .02, z).setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }).setLinearDamping(.02).setAngularDamping(1.2).setCanSleep(false).setCcdEnabled(true));
    this.lower = world.createCollider(R.ColliderDesc.roundCuboid(hx - .15, hy - .15, hz - .15, .15).setMass(0).setFriction(.4).setRestitution(.05).setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(s.mass * 14), this.body);
    if (s.plane) { const span = type === 'cargo' ? 10 : 5.5, ch = type === 'cargo' ? 1.5 : .8; world.createCollider(R.ColliderDesc.cuboid(span, .1, ch).setTranslation(0, hy * .85, type === 'cargo' ? 1.2 : .5).setMass(0).setFriction(.3), this.body); }
    // wheels and skids: low friction balls for planes so they roll, grippy pads for the helicopter
    for (const [gx, gz, r] of s.gear) world.createCollider(R.ColliderDesc.ball(r).setTranslation(gx, -s.w.rad + r, gz).setMass(0).setFriction(s.heli ? .9 : 0).setFrictionCombineRule(s.heli ? R.CoefficientCombineRule.Average : R.CoefficientCombineRule.Min).setRestitution(0), this.body);
    const m = s.mass; this.body.setAdditionalMassProperties(m, { x: 0, y: -.15, z: s.plane ? .2 : 0 }, { x: m * (hz * hz + hy * hy) * .3, y: m * (hz * hz + hx * hx) * .3, z: m * (hx * hx + hy * hy) * .6 + (s.plane ? m * 4 : 0) }, { x: 0, y: 0, z: 0, w: 1 }, true);
    Object.assign(this, { steer: 0, speed: 0, throttle: 0, slip: 0, flipped: 0, grounded: 4, rpm: 0, thr: 0, alt: 0, stall: 0, braking: false, dmg: 0 });
  }
  // q * v and q⁻¹ * v
  rot(q, v, inv) { const x = inv ? -q.x : q.x, y = inv ? -q.y : q.y, z = inv ? -q.z : q.z, w = q.w, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]); return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]; }
  update(dt, throttle, steer, hand, boost = 1, c = {}) {
    const s = this.spec, b = this.body, m = s.mass, q = b.rotation(), l = b.linvel(), p = b.translation(), on = !!c.on, up = on ? c.u || 0 : 0;
    const f = this.rot(q, [0, 0, 1]), u = this.rot(q, [0, 1, 0]), r = this.rot(q, [1, 0, 0]); this.fwd = { x: f[0], y: f[1], z: f[2] }; this.upY = u[1];
    const vf = l.x * f[0] + l.y * f[1] + l.z * f[2], vu = l.x * u[0] + l.y * u[1] + l.z * u[2], vr = l.x * r[0] + l.y * r[1] + l.z * r[2], V = Math.hypot(l.x, l.y, l.z); this.speed = vf; this.lateral = vr; this.steer += (steer - this.steer) * Math.min(1, dt * 4);
    // height above whatever is below, and whether the wheels are down
    const hit = this.world.castRay(new this.R.Ray({ x: p.x, y: p.y, z: p.z }, { x: 0, y: -1, z: 0 }), 400, true, undefined, undefined, undefined, b); this.alt = hit ? Math.max(0, hit.timeOfImpact - s.w.rad) : Math.max(0, p.y - s.w.rad + 1.6); const gnd = this.alt < .35 && u[1] > .7; this.grounded = gnd ? 4 : 0;
    const pitch = Math.asin(clamp(f[1], -1, 1)), roll = Math.asin(clamp(r[1], -1, 1)), F = [0, 0, 0], add = (d, k) => { F[0] += d[0] * k; F[1] += d[1] * k; F[2] += d[2] * k; };
    const wl = this.rot(q, (({ x, y, z }) => [x, y, z])(b.angvel()), true); let tw = [wl[0], wl[1], wl[2]], gain = 0; // wanted spin, local
    b.resetForces(true); b.resetTorques(true);
    if (s.heli) {
      this.rpm = clamp(this.rpm + (on ? dt / 4 : -dt / 7), 0, 1); const k = this.rpm * this.rpm; this.throttle = up;
      // lift along the mast: enough to hover plus or minus the collective, with height hold when the stick is centred
      const hold = gnd && up <= 0 ? 0 : (m * GRAV / Math.max(.65, u[1])) * (1 + up * .55) - l.y * m * (up ? .3 : 1.8); add(u, Math.max(0, hold) * k);
      const vh = Math.hypot(l.x, l.z); add([l.x, 0, l.z], -m * (.0012 * vh + .03) * k); add(r, -vr * m * .25 * k);
      if (on && this.rpm > .5) { const a = gnd ? 0 : 1, tp = -throttle * .45 * a, tr = -steer * .26 * Math.min(1, vh / 12) * a; tw = [-(tp - pitch) * 3.2, steer * 1.35 * (gnd ? .4 : 1), (tr - roll) * 3.2]; gain = 6; }
      else if (gnd) { tw = [wl[0] * .5, wl[1] * .2, wl[2] * .5]; gain = 2; }
      // rotor strike: a tipped-over helicopter tears itself apart
      if (this.rpm > .4 && u[1] < .35 && hit && hit.timeOfImpact < 3) this.dmg = (this.dmg || 0) + dt * 60;
    } else {
      this.rpm = clamp(this.rpm + (on ? dt / 1.5 : -dt / 3), 0, 1); if (on) this.thr = clamp(this.thr + throttle * dt * .45, 0, 1); else this.thr = 0; this.throttle = this.thr;
      const T = this.thr * this.rpm * s.power * boost * Math.max(0, 1 - (Math.max(0, vf) / s.top) ** 2); add(f, T);
      // lift from airspeed and angle of attack, with a soft stall below the stall speed
      const aoa = Math.atan2(-vu, Math.max(1, vf)), st = clamp((vf - s.vStall * .75) / (s.vStall * .25), 0, 1); this.stall = !gnd && vf < s.vStall ? 1 - st : 0;
      const L = m * GRAV * (vf / s.vLift) ** 2 * clamp(1 + aoa * 5, 0, 2.2) * (.25 + .75 * st) * (gnd ? 1 : 1 + (1 / Math.max(.55, u[1]) - 1) * .85); add(u, Math.min(L, m * GRAV * 3));
      add([l.x, l.y, l.z], -m * .00035 * V); add(r, -vr * m * (gnd ? 7 : 1.2)); add(u, -vu * m * .35 * Math.min(1, vf / 15));
      this.braking = gnd && (hand || (on && throttle < 0 && this.thr < .02)); if (this.braking && Math.abs(vf) > .1) add(f, -Math.sign(vf) * m * 5);
      const auth = clamp(vf / s.vLift, 0, 1.3), ail = clamp((vf - 8) / 22, 0, 1);
      if (gnd) { tw = [vf > s.vLift * .75 ? -up * .45 * auth : wl[0], on ? steer * clamp(Math.abs(vf) / 4, 0, 1) * (Math.abs(vf) < 25 ? .6 : .2) * Math.sign(vf || 1) : 0, wl[2]]; gain = 5; }
      else { const om = clamp(GRAV * Math.tan(clamp(-roll, -1.2, 1.2)) / Math.max(15, vf), -1.2, 1.2) * Math.min(1, auth); /* coordinated turn: the turn shows up as pitch and yaw in the banked frame */ tw = [-up * .5 * Math.min(1, auth) + clamp(aoa, -.3, .3) * 1.2 * auth + (this.stall ? .35 : 0) - Math.abs(om * Math.sin(roll)), om * Math.cos(roll) + steer * .1, (-steer * .8 - roll) * 2.2 * Math.max(.3, ail)]; gain = 4 * Math.max(.25, ail); }
    }
    b.addForce({ x: F[0], y: F[1], z: F[2] }, true);
    if (gain) { const k = Math.min(1, dt * gain), n = [wl[0] + (tw[0] - wl[0]) * k, wl[1] + (tw[1] - wl[1]) * k, wl[2] + (tw[2] - wl[2]) * k], w = this.rot(q, n); b.setAngvel({ x: w[0], y: w[1], z: w[2] }, true); }
    this.flipped = u[1] < .2 && this.alt < 3 ? this.flipped + dt : 0; this.slip = 0;
  }
  remove() { this.world.removeRigidBody(this.body); }
}
