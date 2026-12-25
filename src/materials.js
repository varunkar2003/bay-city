import * as THREE from 'three';
import { P, HALF, RW, EDGE } from './layout.js';
// uniforms shared by every custom material
export const U = { time: { value: 0 }, night: { value: 0 }, wet: { value: 0 }, amb: { value: new THREE.Color(1, 1, 1) }, sunDir: { value: new THREE.Vector3(0, 1, 0) } };
const NZ = (() => { const n = 256, d = new Uint8Array(n * n); let a = 12345; for (let i = 0; i < d.length; i++) { a = (a * 1103515245 + 12345) & 0x7fffffff; d[i] = a >> 16 & 255; } const t = new THREE.DataTexture(d, n, n, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return { value: t }; })();
const TL = new THREE.TextureLoader(), base = 'assets/tex/';
export const aniso = { v: 4 };
export function tex(n, srgb) { const t = TL.load(base + n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso.v; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }
const NOISE = /* glsl */`
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
uniform sampler2D uNz; float vns(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return textureLod(uNz,(i+f+.5)/256.,0.).r; }
vec3 bumpN(vec3 n, vec3 tn, vec3 vp, vec2 uv){ vec3 q0=dFdx(vp),q1=dFdy(vp); vec2 s0=dFdx(uv),s1=dFdy(uv); vec3 q1p=cross(q1,n),q0p=cross(n,q0); vec3 T=q1p*s0.x+q0p*s1.x,B=q1p*s0.y+q0p*s1.y; float d=max(dot(T,T),dot(B,B)); float s=d==0.?0.:inversesqrt(d); return normalize(T*(tn.x*s)+B*(tn.y*s)+n*tn.z); }
`;
const LAMP = `
vec3 lampLight(vec3 wp, vec3 n){ if(uNight<.01||max(abs(wp.x),abs(wp.z))>${(EDGE + 14).toFixed(1)}) return vec3(0.); vec2 r=mod(wp.xz+${(HALF + P / 2).toFixed(1)},${P.toFixed(1)})-${(P / 2).toFixed(1)}; vec2 sg=vec2(r.x<0.?-1.:1.,r.y<0.?-1.:1.); r=abs(r); vec2 nn=n.xz*sg; float e=0.;
  #define LP(a,b) { vec3 l=vec3(a-r.x,7.9-wp.y,b-r.y); float d2=dot(l,l); vec3 u=l*inversesqrt(d2); e+=max(0.,dot(u,vec3(nn.x,n.y,nn.y))*.85+.15)*smoothstep(.05,.75,u.y)/(d2*.022+.55); }
  LP(7.4,26.) LP(-7.4,26.) LP(26.,7.4) LP(26.,-7.4)
  return vec3(1.,.72,.44)*e*uNight*2.6; }
`;
const WP_V = s => s.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN; varying vec2 vU;')
  .replace('#include <project_vertex>', `#include <project_vertex>
  vec4 wpp=vec4(transformed,1.); vec3 wnn=objectNormal;
  #ifdef USE_BATCHING
  wpp=batchingMatrix*wpp; wnn=mat3(batchingMatrix)*wnn;
  #endif
  #ifdef USE_INSTANCING
  wpp=instanceMatrix*wpp; wnn=mat3(instanceMatrix)*wnn;
  #endif
  wpp=modelMatrix*wpp; vWP=wpp.xyz; vWN=normalize(mat3(modelMatrix)*wnn);
  #ifdef HAS_UV
  vU=uv;
  #else
  vU=wpp.xz;
  #endif
  `);
const FR = (s, pars) => s.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN; varying vec2 vU; uniform float uTime,uNight,uWet; uniform vec3 uAmb;\n' + NOISE + LAMP + pars);
export function patch(mat, { pars = '', map, rough, normal, emis, end, uniforms = {}, uv = false, key }) {
  if (uv) (mat.defines ||= {}).HAS_UV = 1;
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uNz: NZ, uTime: U.time, uNight: U.night, uWet: U.wet, uAmb: U.amb }, uniforms);
    sh.vertexShader = WP_V(sh.vertexShader); let f = FR(sh.fragmentShader, pars);
    if (map) f = f.replace('#include <map_fragment>', map); if (key === 'wall' || key === 'trim') f = f.replace('#include <color_fragment>', '');
    if (rough) f = f.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + rough);
    if (normal) f = f.replace('#include <normal_fragment_maps>', normal);
    if (emis) f = f.replace('#include <emissivemap_fragment>', emis);
    if (end) f = f.replace('#include <opaque_fragment>', end + '\n#include <opaque_fragment>');
    f = f.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { vec3 wnL=normalize((vec4(normal,0.)*viewMatrix).xyz); vec3 lm=lampLight(vWP,wnL); reflectedLight.directDiffuse+=diffuseColor.rgb*(1.-metalnessFactor)*lm; vec3 rv=reflect(normalize(vWP-cameraPosition),wnL); reflectedLight.directSpecular+=lampLight(vWP+rv*4.,rv)*(1.-roughnessFactor)*(1.-roughnessFactor)*.16; }`);
    sh.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => key; return mat;
}

// ---------- ground: roads with markings, grass, sand ----------
export function groundMaterial() {
  const u = { tA: { value: tex('asphalt_02_diff.webp', true) }, tAn: { value: tex('asphalt_02_nor.webp') }, tG: { value: tex('leafy_grass_diff.webp', true) }, tC: { value: tex('clean_asphalt_diff.webp', true) } };
  return patch(new THREE.MeshStandardMaterial({ roughness: 1 }), { key: 'ground', uniforms: u,
    pars: `uniform sampler2D tA,tAn,tG,tC; float gCity,gRough,gPud;
    float bandAA(float x,float c,float w){ float a=fwidth(x)*.9+.004; return smoothstep(w+a,w-a,abs(x-c)); }`,
    map: `vec2 r=mod(vWP.xz+${(HALF + P / 2).toFixed(1)},${P.toFixed(1)})-${(P / 2).toFixed(1)}; vec2 ar=abs(r);
    float ext=max(abs(vWP.x),abs(vWP.z)); gCity=1.-smoothstep(${(EDGE - .1).toFixed(1)},${(EDGE + .25).toFixed(2)},ext+vns(vWP.xz*1.7)*.25);
    float big=vns(vWP.xz*.045),mid=vns(vWP.xz*.35),fin=vns(vWP.xz*2.3);
    vec3 asp=texture2D(tA,vWP.xz*.23).rgb*.62; asp=mix(asp,texture2D(tC,vWP.xz*.11).rgb*.55,smoothstep(.45,.7,big)*.7); asp*=.80+.36*mid;
    bool ns=ar.x<ar.y; float across=ns?r.x:r.y, along=ns?r.y:r.x, aa=abs(across), al=abs(along);
    float inter=step(max(ar.x,ar.y),${(RW / 2).toFixed(1)});
    float wheel=(bandAA(abs(aa-1.75),.8,.32)+bandAA(abs(aa-5.),.8,.32))*(1.-inter); asp*=1.-.16*wheel*(.5+mid);
    asp*=1.-.22*bandAA(mod(aa,3.3),1.7,.28)*mid*(1.-inter);
    // patched repairs and cracks
    vec2 pc=floor(vWP.xz/7.3); if(h21(pc+3.1)>.90){ vec2 pf=fract(vWP.xz/7.3); float e=min(min(pf.x,1.-pf.x),min(pf.y,1.-pf.y)); asp*=mix(1.,.72,smoothstep(.12,.13,e)); }
    float ck=abs(vns(vWP.xz*.9+vns(vWP.xz*3.)*.6)-.5); asp*=1.-.45*smoothstep(.012,.0,ck)*smoothstep(.45,.65,big);
    float paint=0.; vec3 pcol=vec3(.72); float open=step(14.9,al)*(1.-inter);
    float yl=bandAA(aa,.17,.055)*open; float ds=bandAA(aa,3.37,.06)*open*step(.5,fract(along/6.5)); float pk=bandAA(aa,6.75,.045)*open*step(.38,fract(along/3.));
    float app=(ns?-1.:1.)*across*along; float stopl=bandAA(al,14.55,.2)*step(0.,-app)*step(aa,8.6)*(1.-inter);
    float cw=step(10.2,al)*step(al,13.2)*step(aa,8.5)*bandAA(mod(across+.6,1.2),.6,.3)*(1.-inter);
    paint=max(max(ds,pk),max(stopl,cw)); if(yl>paint){ paint=yl; pcol=vec3(.62,.40,.05);} paint*=.55+.45*smoothstep(.25,.6,fin*.6+mid*.5);
    asp=mix(asp,pcol,paint*.86);
    float gut=smoothstep(8.2,8.95,aa)*(1.-inter); asp=mix(asp,vec3(.20,.195,.185)*(.7+.5*fin),gut*.8);
    // countryside
    float sl=normalize(vWN).y; float shore=vWP.z-${EDGE.toFixed(1)}; float sand=smoothstep(6.,20.,shore+mid*8.)*smoothstep(7.,1.,vWP.y);
    vec3 grs=texture2D(tG,vWP.xz*.17).rgb*mix(vec3(.62,.72,.42),vec3(.95,.86,.55),smoothstep(.3,.75,big)); grs=mix(vec3(dot(grs,vec3(.3,.6,.1)))*vec3(.86,1.,.52),grs,.45); grs*=.7+dot(texture2D(tG,vWP.xz*.031).rgb,vec3(.9));
    vec3 rock=vec3(.30,.27,.235)*(.6+.7*mid*fin+.2*big); grs=mix(rock,grs,smoothstep(.72,.88,sl+.1*fin));
    vec3 snd=vec3(.62,.53,.39)*(.86+.2*fin+.08*mid); snd=mix(snd*.52,snd,smoothstep(-1.4,-.5,vWP.y));
    vec3 land=mix(grs,snd,sand); 
    diffuseColor.rgb=mix(land,asp,gCity);
    gPud=gCity*uWet*smoothstep(.50,.66,vns(vWP.xz*.16)*.65+mid*.35+gut*.25); diffuseColor.rgb*=1.-.45*uWet*gCity;
    gRough=mix(.97,mix(.86,.62,paint)-.12*wheel,gCity);`,
    rough: `roughnessFactor=mix(gRough,.34,uWet*gCity*.8); roughnessFactor=mix(roughnessFactor,.03,gPud);`,
    normal: `float nd=smoothstep(60.,8.,length(vViewPosition)); vec3 tn=texture2D(tAn,vWP.xz*.23).xyz*2.-1.; tn.xy*=.8*nd*(1.-gPud); normal=bumpN(normal,tn,-vViewPosition,vWP.xz);` });
}
// ---------- raised blocks: pavement, kerb, alley, park grass ----------
export function blockMaterial(kind) {
  const u = { tP: { value: tex('concrete_pavers_diff.webp', true) }, tPn: { value: tex('concrete_pavers_nor.webp') }, tI: { value: tex(kind === 'park' ? 'leafy_grass_diff.webp' : 'concrete_pavement_diff.webp', true) } };
  return patch(new THREE.MeshStandardMaterial({ roughness: .9 }), { key: 'block' + kind, uniforms: u,
    pars: `uniform sampler2D tP,tPn,tI; float bk,bIn;`,
    map: `vec2 lp=abs(mod(vWP.xz+${HALF.toFixed(1)},${P.toFixed(1)})-${(P / 2).toFixed(1)}); float ed=${((P - RW) / 2).toFixed(1)}-max(lp.x,lp.y); bk=step(.32,ed)*step(.9,vWN.y); bIn=smoothstep(4.95,5.05,ed);
    float m=vns(vWP.xz*.4),b=vns(vWP.xz*.07),fi=vns(vWP.xz*3.); vec3 pv=texture2D(tP,vWP.xz*.36).rgb*vec3(.80,.78,.75); pv*=.80+.3*m; pv*=1.-.35*smoothstep(.80,.84,vns(vWP.xz*4.3))*step(.5,b);
    vec3 kb=vec3(.40,.39,.37)*(.75+.35*fi); vec2 kj=mod(vWP.xz,2.); kb*=.72+.28*step(.03,min(kj.x,kj.y)); 
    ${kind === 'park' ? `vec3 inn=texture2D(tI,vWP.xz*.21).rgb*mix(vec3(.55,.70,.36),vec3(.8,.85,.5),b); vec2 pp=mod(vWP.xz+${HALF.toFixed(1)},${P.toFixed(1)})-${(P / 2).toFixed(1)}; float path=min(abs(abs(length(pp)-19.)),min(abs(pp.x-pp.y)*.707,abs(pp.x+pp.y)*.707)+step(length(pp),19.)*9.); float pth=smoothstep(1.75,1.6,path+fi*.12); inn=mix(inn,vec3(.50,.44,.35)*(.8+.3*fi),pth);`
      : `vec3 inn=texture2D(tI,vWP.xz*.16).rgb*.62*(.72+.4*m); inn*=1.-.3*smoothstep(.5,.7,b);`}
    diffuseColor.rgb=mix(kb,mix(pv,inn,bIn),bk)*(1.-.38*uWet);`,
    rough: `roughnessFactor=mix(.92,.36,uWet*step(.9,vWN.y)*(${kind === 'park' ? '1.-bIn' : '1.'}));`,
    normal: `vec3 tn=texture2D(tPn,vWP.xz*.36).xyz*2.-1.; tn.xy*=.7*bk*(1.-bIn)*smoothstep(50.,6.,length(vViewPosition)); normal=bumpN(normal,tn,-vViewPosition,vWP.xz);` });
}
// ---------- walls: 10 PBR surfaces in texture arrays, layer comes from per-instance alpha ----------
const LAYERS = ['red_brick', 'brown_brick_02', 'painted_brick', 'white_plaster_02', 'grey_plaster', 'concrete_wall_006', 'granite_tile', 'sandstone_brick_wall_01', 'yellow_brick', 'brushed_concrete'];
export const WALL = { red: 0, brown: 1, painted: 2, white: 3, grey: 4, concrete: 5, granite: 6, sand: 7, yellow: 8, smooth: 9 };
async function texArray(suffix, size, srgb) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d', { willReadFrequently: true }), data = new Uint8Array(size * size * 4 * LAYERS.length);
  const ims = await Promise.all(LAYERS.map(n => new THREE.ImageLoader().loadAsync(base + n + suffix)));
  ims.forEach((im, i) => { g.drawImage(im, 0, 0, size, size); data.set(g.getImageData(0, 0, size, size).data, i * size * size * 4); });
  const t = new THREE.DataArrayTexture(data, size, size, LAYERS.length); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso.v; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
export async function wallMaterial() {
  const [d, n, a] = await Promise.all([texArray('_diff.webp', 1024, true), texArray('_nor.webp', 512), texArray('_arm.webp', 512)]);
  return patch(new THREE.MeshStandardMaterial({ roughness: 1 }), { key: 'wall', uv: true, uniforms: { aD: { value: d }, aN: { value: n }, aR: { value: a } },
    pars: `uniform highp sampler2DArray aD,aN,aR; vec3 wuv;`,
    map: `float ly=floor(vColor.r*.5+.001); vec3 tnt=vec3(vColor.r-ly*2.,vColor.gb); wuv=vec3(vU*.42,ly); vec4 wc=texture(aD,wuv); float gr=vns(vec2(vU.x*.55,vU.y*.10)),g2=vns(vU*.13); wc.rgb*=.80+.28*g2; wc.rgb*=1.-.28*smoothstep(.55,.9,gr); wc.rgb*=.62+.38*smoothstep(0.,2.4,vWP.y); diffuseColor.rgb*=wc.rgb*tnt;`,
    rough: `roughnessFactor=clamp(texture(aR,wuv).g*1.05,.25,1.);`,
    normal: `vec3 tn=texture(aN,wuv).xyz*2.-1.; tn.xy*=.9*smoothstep(90.,10.,length(vViewPosition)); normal=bumpN(normal,tn,-vViewPosition,vU);` , });
}
// ---------- windows: parallax rooms behind reflective glass ----------
let ROOMS; // 4x4 sheet of rooms rendered in Blender (tools/blender/rooms.py): 8 shops, then 8 homes and offices
export function glassMaterial(shop) {
  ROOMS ||= { value: tex('rooms.webp', true) }; ROOMS.value.wrapS = ROOMS.value.wrapT = THREE.ClampToEdgeWrapping;
  return patch(new THREE.MeshStandardMaterial({ color: 0x9fb4c0, roughness: shop ? .03 : .06, metalness: 1, envMapIntensity: shop ? .9 : 1.25 }), { key: 'glass' + shop, uv: true, uniforms: { tRooms: ROOMS },
    pars: `uniform sampler2D tRooms;
      // find where the view ray meets the room's walls, then look that point up as seen from the camera the room was rendered with
      vec3 room(vec2 uv,vec2 id,vec3 V,out float lit){ vec3 n=normalize(vWN),t=normalize(cross(vec3(0,1,0),n)); float s1=h21(id+floor(vWP.xz*.01)*1.3+.7),s2=h21(id*1.7+4.3),s3=h21(id*2.9+9.1);
        vec3 d=vec3(dot(V,t),V.y,max(.02,-dot(V,n)))*vec3(${shop ? '.24,.36,.20' : '.42,.42,.30'}),ux=dFdx(vWP),uy=dFdy(vWP); if(dFdx(vU.y)*ux.y+dFdy(vU.y)*uy.y<0.) uv.y=1.-uv.y; if(dFdx(vU.x)*dot(ux,t)+dFdy(vU.x)*dot(uy,t)<0.) uv.x=1.-uv.x; // some facades are mapped the other way round
        vec3 p=vec3(uv,0.),k=(step(vec3(0.),d)-p)/(d+sign(d)*1e-5); vec3 h=p+d*min(k.x,min(k.y,k.z));
        float ix=floor(s1*7.99)${shop ? '' : '+8.'}; bool flip=s3>.5; vec2 q=.5+(h.xy-.5)/(1.+h.z); if(k.x<min(k.y,k.z)) q=vec2(d.x>0.?.25+.5*h.z:.75-.5*h.z,.25+.5*h.y); q=clamp(q,.006,.994); if(flip) q.x=1.-q.x; vec2 cell=vec2(mod(ix,4.),3.-floor(ix*.25)); vec2 gx=dFdx(vU)*.25,gy=dFdy(vU)*.25; float lim=.05/max(.05,max(length(gx),length(gy)));
        vec3 c=textureGrad(tRooms,(cell+q)*.25,gx*lim,gy*lim).rgb;
        ${shop ? 'lit=step(.12,s2)*step(.02,uNight); return c;'
        : `float bl=step(.5,s2)*(.1+.75*s3*s3),cur=step(1.-bl,uv.y); c=mix(c,vec3(.42,.40,.35)*(.8+.2*step(.5,fract(uv.y*22.))),cur*.92); float sd=step(.8,s1)*(step(uv.x,.2)+step(.8,uv.x)); c=mix(c,vec3(.33,.28,.24)*(.7+.3*sin(uv.x*90.)),min(sd,1.)); lit=step(1.-.42*uNight,fract(s1*7.3+s3))*(.35+.65*fract(s2*5.1)); return c*mix(vec3(1.,.80,.58),vec3(.85,.92,1.),step(.74,s2));`} }`,
    rough: 'diffuseColor.rgb=vec3(.15,.175,.19); metalnessFactor=1.;', emis: `{ vec2 id=floor(vU),fu=fract(vU); vec3 V=normalize(vWP-cameraPosition); float lit; vec3 c=room(fu,id,V,lit); float fr=pow(1.-max(0.,dot(-V,normalize(vWN))),4.); totalEmissiveRadiance+=c*(uAmb*${shop ? '.42' : '.20'}+lit*uNight*${shop ? '.95' : '1.0'})*(1.-.85*fr); }` });
}
export function posterMaterial() { // eight printed posters on one sheet
  const P = [['#12253f', '#ffcf5a', 'BAY CITY', 'SUMMER NIGHTS', 'Pier 4 · every Friday'], ['#d9412b', '#fff1d6', 'BURGER YARD', 'TWO FOR ONE', 'Tuesdays after 6'], ['#f1ead8', '#1d3b34', 'CITY MARATHON', '42 KM', 'Sign up at the plaza'], ['#1b1030', '#ff5fc4', 'NEON ARCADE', 'PLAY LATE', 'Open until 3 am'], ['#f4c430', '#1a1a1a', 'MOVE', 'BAY TRANSIT', 'Leave the car at home'], ['#0f5c55', '#f7ecd0', 'PACIFIC RECORDS', 'VINYL FAIR', 'Buy · sell · swap'], ['#e9e4da', '#a0262b', 'LOST CAT', 'ANSWERS TO “BOSS”', 'Reward: one burrito'], ['#22262b', '#8fd6ff', 'HARBOUR JAZZ', 'LIVE', 'Bar opens at eight']];
  const c = document.createElement('canvas'); c.width = 1024; c.height = 768; const g = c.getContext('2d'); g.textAlign = 'center';
  P.forEach(([bg, fg, a, b, d], i) => { const x = i % 4 * 256, y = (i >> 2) * 384; g.save(); g.beginPath(); g.rect(x, y, 256, 384); g.clip(); g.fillStyle = bg; g.fillRect(x, y, 256, 384); g.fillStyle = fg; g.globalAlpha = .9; if (i % 3 === 0) { g.beginPath(); g.arc(x + 128, y + 215, 74, 0, 7); g.fill(); g.fillStyle = bg; for (let k = 0; k < 5; k++) g.fillRect(x + 40, y + 222 + k * 15, 176, 4 + k); } else if (i % 3 === 1) for (let k = 0; k < 7; k++) g.fillRect(x + 44 + k * 25, y + 285 - k * 19, 17, k * 19 + 8); else { g.lineWidth = 11; g.strokeStyle = fg; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(x + 128, y + 300, 34 + k * 27, Math.PI, 0); g.stroke(); } } g.globalAlpha = 1; g.fillStyle = fg; g.font = 'bold 30px Arial'; g.fillText(a, x + 128, y + 52, 232); g.font = 'bold 38px Georgia'; g.fillText(b, x + 128, y + 104, 232); g.font = '17px Arial'; g.fillText(d, x + 128, y + 358, 232); g.restore(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return patch(new THREE.MeshStandardMaterial({ map: t, roughness: .35 }), { key: 'poster', emis: 'totalEmissiveRadiance+=diffuseColor.rgb*uNight*.55;' });
}
export function trimMaterial() { return patch(new THREE.MeshStandardMaterial({ roughness: .62, metalness: .05, vertexColors: true }), { key: 'trim', uv: true, map: `diffuseColor.rgb*=vColor.rgb*(.80+.3*vns(vWP.xz*.6+vWP.y*1.3)); diffuseColor.rgb*=1.-.2*smoothstep(.6,.9,vns(vec2(vWP.x+vWP.z,vWP.y*.3)*1.4));`, normal: '' }); }
export function roofMaterial() { return patch(new THREE.MeshStandardMaterial({ roughness: .95 }), { key: 'roof', uv: true, map: `float q=vns(vWP.xz*.2); diffuseColor.rgb=vec3(.23,.225,.215)*(.7+.5*q+.2*vns(vWP.xz*4.)); diffuseColor.rgb*=.85+.15*step(.02,abs(fract(vWP.x*.5)-.5));` }); }
export function signMaterial() {
  const names = ['CORNER DELI', 'LUCKY NOODLE', 'Marlow & Finch', 'PHARMACY', 'Bay City Coffee', 'NEON ARCADE', 'PAWN  •  GOLD', 'Pacific Records', 'BURGER YARD', 'Hotel Meridian', 'TACOS EL SOL', 'Vinewood Books', 'GYM 24/7', 'Laundromat', 'BANK OF BAY CITY', 'Rosa’s Flowers'];
  const cols = [['#7d1414', '#ffe9c4'], ['#101010', '#ff4a36'], ['#1c2b25', '#e7d8b0'], ['#f3f3ef', '#0f7a3e'], ['#2b1a10', '#f4dfbd'], ['#0d0b1f', '#ff3fd0'], ['#e2b21c', '#171717'], ['#161616', '#f2f2f2'], ['#c3341c', '#fff2d2'], ['#121a2c', '#e6c37a'], ['#0f5c55', '#ffd24a'], ['#efe6d2', '#3a2417'], ['#111', '#ffe600'], ['#dfe9f0', '#1d5fa8'], ['#14284a', '#ffffff'], ['#f3dfe2', '#a5304f']];
  const c = document.createElement('canvas'); c.width = 1024; c.height = 2048; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle';
  names.forEach((n, i) => { g.fillStyle = cols[i][0]; g.fillRect(0, i * 128, 1024, 128); g.strokeStyle = cols[i][1]; g.globalAlpha = .5; g.lineWidth = 4; g.strokeRect(12, i * 128 + 10, 1000, 108); g.globalAlpha = 1; g.fillStyle = cols[i][1]; g.font = `${i % 3 ? 'bold' : 'italic bold'} 74px ${['Georgia', 'Impact', 'Arial'][i % 3]}`; g.fillText(n, 512, i * 128 + 68, 940); });
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; // building models come from glTF, where v runs downwards
  return patch(new THREE.MeshStandardMaterial({ map: t, roughness: .45 }), { key: 'sign', emis: `totalEmissiveRadiance+=diffuseColor.rgb*uNight*1.3;` });
}
export function leafMaterial(map) {
  const m = new THREE.MeshStandardMaterial({ map, alphaTest: .42, side: THREE.DoubleSide, roughness: .72 }); m.shadowSide = THREE.DoubleSide;
  m.onBeforeCompile = sh => { sh.uniforms.uTime = U.time;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 ip=vec3(0.);
      #ifdef USE_INSTANCING
      ip=instanceMatrix[3].xyz;
      #endif
      float sw=sin(uTime*1.3+ip.x*.3+position.y*.4)*.5+sin(uTime*2.7+ip.z+position.x*1.3)*.25; transformed.xz+=sw*.012*position.y;`);
    // keep card normals facing outwards on both sides, add light bleeding through the canopy
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb*=vec3(.92,.90,.80);')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
      reflectedLight.directDiffuse+=diffuseColor.rgb*directionalLights[0].color*.10*(.4+.6*pow(max(0.,dot(-normalize(vViewPosition),directionalLights[0].direction)),3.));
      #endif`); };
  m.customProgramCacheKey = () => 'leaf'; return m;
}
export function waterMaterial() {
  return patch(new THREE.MeshStandardMaterial({ color: 0x0a2a33, roughness: .08, transparent: true, opacity: .93 }), { key: 'water',
    map: `float dep=smoothstep(${(EDGE + 40).toFixed(1)},${(EDGE + 130).toFixed(1)},vWP.z); diffuseColor.rgb=mix(vec3(.10,.27,.27),vec3(.012,.06,.085),dep); float fo=smoothstep(.55,.8,vns(vWP.xz*.5+uTime*.3))*smoothstep(.55,.1,abs(fract(vWP.z*.045-uTime*.09)-.5)*2.)*(1.-dep); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8),fo*.6); diffuseColor.a=mix(.80,.98,dep);`,
    normal: `{ vec2 q=vWP.xz; float e=.35; float t=uTime; 
      #define WV(p) (vns((p)*.22+vec2(t*.35,t*.22))*1.1+vns((p)*.6-vec2(t*.5,-t*.3))*.45+vns((p)*1.7+t*.8)*.12)
      float h0=WV(q),hx=WV(q+vec2(e,0.)),hz=WV(q+vec2(0.,e)); float f=.55*smoothstep(500.,20.,length(vViewPosition))+.08; vec3 wn=normalize(vec3((h0-hx)*f/e,1.,(h0-hz)*f/e)); normal=normalize((viewMatrix*vec4(wn,0.)).xyz); }` });
}
