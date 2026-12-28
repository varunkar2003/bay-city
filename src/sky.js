import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { U } from './materials.js'; import { SHADE } from './batch.js';
const C = THREE.Color, lerp = THREE.MathUtils.lerp, ss = THREE.MathUtils.smoothstep;
export class SkySystem {
  constructor(scene, renderer, q) {
    this.scene = scene; this.r = renderer; this.hour = 16.6; this.speed = 24 / (26 * 60); this.rain = 0; this.rainTarget = 0;
    const sky = this.sky = new Sky(); sky.scale.setScalar(9000); sky.material.uniforms.showSunDisc.value = 1; { const m = sky.material; m.uniforms.uNight = U.night; m.fragmentShader = 'uniform float uNight;\n' + m.fragmentShader; m.fragmentShader = m.fragmentShader.replace('gl_FragColor = vec4( texColor, 1.0 );', 'gl_FragColor = vec4( min( texColor, vec3( 2.7 ) ) + uNight * mix( vec3( .034, .030, .036 ), vec3( .004, .007, .017 ), smoothstep( 0., .45, direction.y ) ), 1.0 );'); } scene.add(sky);
    const u = this.u = sky.material.uniforms; u.mieDirectionalG.value = .82; u.cloudCoverage.value = .42; u.cloudDensity.value = .5;
    const sun = this.sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true; sun.shadow.mapSize.setScalar(q.shadow); const R = this.R = q.shadowR, c = sun.shadow.camera; c.left = c.bottom = -R; c.right = c.top = R; c.near = 1; c.far = 620; sun.shadow.bias = -.0004; sun.shadow.normalBias = .06; sun.shadow.radius = 2.2; c.layers.enable(SHADE); scene.add(sun, sun.target);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x554433, 0); scene.add(this.hemi);
    scene.fog = new THREE.FogExp2(0xaabbcc, .0011);
    const n = 900, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, y = Math.random() ** .8 * .98 + .02, r = Math.sqrt(1 - y * y); p.set([Math.cos(a) * r * 4000, y * 4000, Math.sin(a) * r * 4000], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); this.stars = new THREE.Points(g, new THREE.PointsMaterial({ size: 1.15, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false, color: 0xcfdcff })); scene.add(this.stars);
    this.moon = new THREE.Mesh(new THREE.SphereGeometry(62, 20, 14), new THREE.MeshBasicMaterial({ color: 0xdfe6f5, fog: false, transparent: true })); scene.add(this.moon);
    // reflection probe scene: sky + dark ground + rough skyline so glass and paint reflect a city, not just sky
    const es = this.envScene = new THREE.Scene(); this.envSky = new THREE.Mesh(sky.geometry, sky.material); this.envSky.scale.setScalar(9000); es.add(this.envSky);
    this.envG = new THREE.MeshBasicMaterial(); const gd = new THREE.Mesh(new THREE.CircleGeometry(4000, 24).rotateX(-Math.PI / 2), this.envG); gd.position.y = -3; es.add(gd); this.envB = new THREE.MeshBasicMaterial();
    for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283, h = 14 + 34 * Math.abs(Math.sin(i * 7.3)) ** 2, b = new THREE.Mesh(new THREE.BoxGeometry(17, h, 14), this.envB); b.position.set(Math.cos(a) * 85, h / 2 - 3, Math.sin(a) * 85); b.lookAt(0, h / 2 - 3, 0); es.add(b); }
    this.pm = new THREE.PMREMGenerator(renderer); this.envHour = -9; this.dir = new THREE.Vector3(); this.day = 1;
    // rain
    const rn = 2600, rp = new Float32Array(rn * 6); for (let i = 0; i < rn; i++) { const x = (Math.random() - .5) * 44, y = Math.random() * 22, z = (Math.random() - .5) * 44; rp.set([x, y, z, x + .05, y + .55, z], i * 6); }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3)); this.rainM = new THREE.LineSegments(rg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: U.time, o: { value: 0 }, c: { value: new C(.7, .75, .8) } },
      vertexShader: 'uniform float t; varying float a; void main(){ vec3 p=position; vec3 w=(modelMatrix*vec4(0.,0.,0.,1.)).xyz; p.y=mod(p.y-t*17.-w.y,22.)-9.; p.x=mod(p.x-w.x+22.,44.)-22.; p.z=mod(p.z-w.z+22.,44.)-22.; a=smoothstep(22.,6.,length(p.xz)); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }', fragmentShader: 'uniform float o; uniform vec3 c; varying float a; void main(){ gl_FragColor=vec4(c,o*a); }' })); this.rainM.frustumCulled = false; scene.add(this.rainM);
  }
  update(dt, focus, cam) {
    this.hour = (this.hour + dt * this.speed) % 24; const h = this.hour; U.time.value += dt;
    this.rain += (this.rainTarget - this.rain) * Math.min(1, dt * .25); const rain = this.rain; U.wet.value = Math.min(1, U.wet.value + dt * (rain > .3 ? .06 : -.012)); if (U.wet.value < 0) U.wet.value = 0;
    this.rainM.position.copy(cam); this.rainM.visible = rain > .02;
    const a = (h - 6) / 12 * Math.PI, el = Math.sin(a), d = this.dir.set(Math.cos(a) * .86, el * .92, .46 + .12 * Math.cos(a)).normalize();
    const day = this.day = ss(d.y, -.06, .22), night = 1 - ss(d.y, -.05, .10); U.night.value = Math.max(night, rain * .35 * (1 - day * .5)); const gold = 1 - ss(d.y, .05, .5);
    const u = this.u; u.sunPosition.value.copy(d).multiplyScalar(1000); u.rayleigh.value = lerp(.9, 2.1, gold); u.mieCoefficient.value = lerp(.003, .007, gold) + rain * .02; u.time.value = U.time.value; u.cloudCoverage.value = lerp(.42, .85, rain); u.cloudDensity.value = lerp(.5, .9, rain);
    // key light: sun by day, moon by night, crossfaded through zero at twilight
    const L = this.sun, useSun = d.y > -.02, k = d.clone(); if (!useSun) k.set(-d.x * .6, .72, -.42).normalize();
    this.key = k; U.sunDir.value.copy(k);
    if (useSun) { L.color.setRGB(1, lerp(.95, .58, gold), lerp(.87, .30, gold)); L.intensity = 4.4 * ss(d.y, -.02, .24) * (1 - rain * .88); } else { L.color.setRGB(.56, .68, 1); L.intensity = .62 * ss(-d.y, .02, .2) * (1 - rain * .7); }
    const tex = this.R * 2 / L.shadow.mapSize.x, m = this._m ||= new THREE.Matrix4(), v = this._v ||= new THREE.Vector3(); m.lookAt(k, v.set(0, 0, 0), THREE.Object3D.DEFAULT_UP);
    L.shadow.autoUpdate = false; if (this.odd = !this.odd) return this.rest(dt, h, d, day, night, gold, rain, u, k, v, cam); L.shadow.needsUpdate = true; const f = v.copy(focus).applyMatrix4(m.clone().invert()); f.x = Math.round(f.x / tex) * tex; f.y = Math.round(f.y / tex) * tex; f.applyMatrix4(m); L.target.position.copy(f); L.position.copy(f).addScaledVector(k, 330); L.target.updateMatrixWorld(); this.rest(dt, h, d, day, night, gold, rain, u, k, v, cam);
  }
  rest(dt, h, d, day, night, gold, rain, u, k, v, cam) {
    const fog = this.scene.fog; fog.color.setRGB(lerp(.012, lerp(.50, .66, gold), day), lerp(.017, lerp(.62, .50, gold), day), lerp(.032, lerp(.76, .42, gold), day)); fog.color.lerp(new C(.34, .37, .40).multiplyScalar(.12 + .88 * day), rain * .8); fog.density = lerp(.00105, .0032, rain) * (1 + night * .5);
    U.amb.value.setRGB(1, 1, 1).lerp(new C(1, .8, .62), gold * .5).multiplyScalar(.04 + .96 * day);
    this.hemi.intensity = .28 + night * .6 + gold * .25; this.hemi.color.setRGB(lerp(.90, .28, night), lerp(.93, .36, night), lerp(1, .62, night)); this.hemi.groundColor.setRGB(lerp(.35, .26, night), lerp(.31, .17, night), lerp(.26, .09, night));
    this.sky.position.copy(cam); this.stars.position.copy(cam); this.stars.material.opacity = night * (1 - rain); this.stars.visible = night > .02; this.moon.position.copy(cam).addScaledVector(v.set(-d.x * .6, .5, -.62).normalize(), 3800); this.moon.material.opacity = night * (1 - rain); this.moon.visible = night > .05;
    this.rainM.material.uniforms.o.value = rain * .32 * (.35 + .65 * day);
    if (Math.abs(h - this.envHour) > .12 || Math.abs(rain - (this.envRain ?? -1)) > .12) {
      this.envHour = h; this.envRain = rain; const g = .03 + .30 * day; this.envG.color.setRGB(g * .9, g * .86, g * .8).add(new C(.10, .065, .035).multiplyScalar(night)); this.envB.color.setRGB(g * .95, g * .9, g * .85).add(new C(.11, .075, .045).multiplyScalar(night));
      const old = this.rt; const disc = u.showSunDisc.value; u.showSunDisc.value = 0; this.rt = this.pm.fromScene(this.envScene, .02, .5, 9500); u.showSunDisc.value = disc; this.scene.environment = this.rt.texture; old?.dispose();
    }
    this.scene.environmentIntensity = lerp(.8, 1.05, day);
  }
}
