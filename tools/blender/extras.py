# Motorbike, speedboat, airliner and airport buildings. args: OUTDIR. Forward is -Y here, +Z in the game.
import bpy, bmesh, sys, math
from mathutils import Vector
out = sys.argv[-1]; COL = {'paint': (.6,.05,.05), 'black': (.02,.02,.02), 'chrome': (.8,.8,.8), 'rubber': (.03,.03,.03), 'rim': (.5,.5,.5), 'lamp': (.9,.9,.95), 'tail': (.5,.01,.01), 'interior': (.10,.08,.06), 'glass': (.02,.03,.04), 'white': (.82,.83,.84), 'blue': (.03,.12,.32), 'metal': (.45,.47,.5), 'dark': (.03,.035,.045), 'concrete': (.45,.44,.42), 'win': (.05,.08,.11), 'hangar': (.36,.42,.46), 'orange': (.7,.22,.03)}
def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)
def mat(n):
    m = bpy.data.materials.get(n)
    if not m:
        m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*COL[n], 1); b.inputs['Roughness'].default_value = {'win': .06, 'glass': .05, 'white': .3, 'blue': .3, 'metal': .35, 'dark': .5}.get(n, .7); b.inputs['Metallic'].default_value = .8 if n == 'metal' else 0
    return m
def fin(o, m, sm=True, bev=0, seg=2):
    o.data.materials.append(mat(m))
    if bev: q = o.modifiers.new('b', 'BEVEL'); q.width = bev; q.segments = seg; q.limit_method = 'ANGLE'
    bpy.context.view_layer.objects.active = o
    for x in bpy.context.selected_objects: x.select_set(False)
    o.select_set(True)
    if sm: bpy.ops.object.shade_smooth_by_angle(angle=.7)
    return o
def box(x, y, z, w, d, h, m, bev=.01, rot=(0,0,0), taper=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z), rotation=rot); o = bpy.context.active_object
    for v in o.data.vertices:
        t = taper if taper and v.co.z > 0 else 1; v.co = Vector((v.co.x*w*t, v.co.y*d*t, v.co.z*h))
    return fin(o, m, True, bev)
def tube(a, b, r, m, r2=None, n=16):
    a, b = Vector(a), Vector(b); d = b-a; bpy.ops.mesh.primitive_cone_add(vertices=n, radius1=r, radius2=r if r2 is None else r2, depth=d.length, location=(a+b)/2, rotation=d.to_track_quat('Z', 'Y').to_euler()); return fin(bpy.context.active_object, m)
def ell(x, y, z, a, b, c, m, seg=24): bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg//2, radius=1, location=(x, y, z)); o = bpy.context.active_object; o.scale = (a, b, c); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); return fin(o, m)
def loft(rings, m, cap=True, closed=True, sub=0):
    bm = bmesh.new(); R = [[bm.verts.new(p) for p in r] for r in rings]; n = len(rings[0])
    for a, b in zip(R, R[1:]):
        for i in range(n if closed else n-1): bm.faces.new((a[i], a[(i+1) % n], b[(i+1) % n], b[i]))
    if cap: bm.faces.new(R[0][::-1]); bm.faces.new(R[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new('l'); bm.to_mesh(me); o = bpy.data.objects.new('l', me); bpy.context.collection.objects.link(o)
    if sub: q = o.modifiers.new('s', 'SUBSURF'); q.levels = sub
    return fin(o, m)
def join(name, objs=None):
    objs = objs or [o for o in bpy.context.scene.objects if o.type == 'MESH' and not o.get('done')]
    for x in bpy.context.selected_objects: x.select_set(False)
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.convert(target='MESH'); bpy.ops.object.join(); o = bpy.context.active_object; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); o.name = name; o['done'] = 1; return o
def lowcopy(o, name, k):
    c = o.copy(); c.data = o.data.copy(); bpy.context.collection.objects.link(c); c.name = name; q = c.modifiers.new('d', 'DECIMATE'); q.ratio = k; return c
def export(f): bpy.ops.export_scene.gltf(filepath=f'{out}/{f}.glb', export_format='GLB', export_apply=True, export_texcoords=False); print('@@', f, {o.name: len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'}, flush=True)

# ---- motorbike: wheels at y -.70 (front) and .70, radius .32
reset(); F, B, r = -.70, .70, .32
bpy.ops.mesh.primitive_torus_add(major_radius=.255, minor_radius=.066, major_segments=36, minor_segments=12, rotation=(0, math.pi/2, 0)); t = fin(bpy.context.active_object, 'rubber'); bpy.ops.mesh.primitive_torus_add(major_radius=.212, minor_radius=.02, major_segments=32, minor_segments=8, rotation=(0, math.pi/2, 0)); fin(bpy.context.active_object, 'rim')
for i in range(5): a = i*math.tau/5; tube((0, 0, 0), (0, math.cos(a)*.21, math.sin(a)*.21), .022, 'rim', .014, 8)
tube((-.07, 0, 0), (.07, 0, 0), .035, 'black'); [tube((s*.055, 0, 0), (s*.062, 0, 0), .13, 'chrome', n=24) for s in (-1, 1)]
w = join('Wheel_FL'); lowcopy(w, 'WheelLow', .3)
for s in (-1, 1):
    tube((s*.10, F, r), (s*.10, F+.24, .92), .024, 'chrome'); tube((s*.10, F+.10, .56), (s*.10, F+.24, .92), .032, 'black'); tube((s*.09, B, r), (s*.09, .10, .42), .028, 'black'); tube((s*.13, .05, .40), (s*.13, .42, .74), .018, 'black'); tube((s*.12, .30, .55), (s*.10, .16, .62), .02, 'black')
    tube((s*.05, F+.24, .95), (s*.33, F+.34, .97), .013, 'chrome'); tube((s*.24, F+.31, .965), (s*.36, F+.355, .975), .02, 'rubber'); tube((s*.26, F+.30, .99), (s*.36, F+.22, .98), .006, 'chrome', n=6); tube((s*.12, .22, .33), (s*.24, .22, .33), .013, 'rubber'); tube((s*.28, F+.32, .98), (s*.33, F+.27, 1.12), .006, 'black', n=6); ell(s*.34, F+.28, 1.14, .055, .018, .035, 'chrome', 12)
    ell(s*.12, .20, .50, .03, .17, .12, 'black', 16)
loft([[(math.cos(a)*x, y, z+math.sin(a)*h) for a in [i*math.tau/16 for i in range(16)]] for x, y, z, h in ((.03,-.34,.86,.03),(.12,-.30,.86,.08),(.17,-.18,.85,.115),(.165,-.02,.83,.11),(.11,.14,.80,.07),(.07,.20,.78,.04))], 'paint', sub=1)
loft([[(math.cos(a)*x, y, z+math.sin(a)*h) for a in [i*math.tau/14 for i in range(14)]] for x, y, z, h in ((.05,.10,.80,.02),(.12,.20,.79,.045),(.15,.36,.79,.05),(.12,.52,.83,.045),(.11,.68,.88,.05),(.05,.80,.90,.02))], 'interior', sub=1)
loft([[(math.cos(a)*x, y, z+math.sin(a)*h) for a in [i*math.tau/12 for i in range(12)]] for x, y, z, h in ((.05,.34,.70,.03),(.10,.50,.74,.05),(.10,.72,.80,.05),(.05,.90,.86,.025))], 'paint', sub=1)
loft([[(math.cos(a)*x, y, z+math.sin(a)*h) for a in [i*math.tau/16 for i in range(16)]] for x, y, z, h in ((.05,F-.02,.86,.05),(.12,F+.03,.87,.11),(.15,F+.13,.89,.13),(.10,F+.22,.91,.08))], 'paint', sub=1)
ell(0, F-.02, .86, .085, .04, .06, 'lamp', 16); box(0, .915, .865, .12, .02, .035, 'tail', .005); box(0, .84, .66, .15, .012, .11, 'black', .003, (.35,0,0)); o = loft([[(x, F+.05+abs(x)*.6, .97) for x in (-.13,-.07,0,.07,.13)], [(x*.8, F+.16+abs(x)*.5, 1.12) for x in (-.13,-.07,0,.07,.13)]], 'glass', cap=False, closed=False)
for z, w_ in ((.40, .15), (.50, .13), (.58, .13)): box(0, -.02, z, w_*1.7, .26, .075, 'black', .02)
for i in range(5): box(0, -.13, .47+i*.032, .26, .15, .010, 'rim', .002)
box(0, .08, .40, .30, .24, .16, 'rim', .04); tube((-.10, -.18, .52), (-.12, -.22, .30), .022, 'chrome'); tube((-.12, -.22, .30), (-.14, .20, .24), .022, 'chrome'); tube((-.14, .20, .24), (-.17, .72, .40), .045, 'chrome', .055); tube((-.17, .72, .40), (-.172, .74, .405), .04, 'black')
loft([[(math.sin(b)*.085, F+math.cos(a)*(.345+.0*b)*-1, r+math.sin(a)*.345+math.cos(b)*.02) for b in (-1.2,-.6,0,.6,1.2)] for a in [.5+i*.28 for i in range(8)]], 'paint', cap=False, closed=False).modifiers.new('s', 'SOLIDIFY').thickness = .008
b = join('Body'); lowcopy(b, 'BodyLow', .22); export('bike')

# ---- speedboat, 6.4 m; origin at the waterline
reset(); ST = [(-3.2,.03,.62,.40),(-2.8,.42,.60,-.02),(-2.2,.74,.56,-.25),(-1.3,1.0,.52,-.38),(0,1.13,.48,-.42),(1.4,1.16,.45,-.42),(2.9,1.10,.44,-.40)]
def hull(y, w, g, k): return [(0,y,k),(w*.45,y,k+.10),(w*.86,y,k+(g-k)*.36),(w*.90,y,k+(g-k)*.42),(w,y,g),(w*.96,y,g+.05)]
L = [hull(*s) for s in ST]; rings = [p + [(-a,b_,c) for a,b_,c in p[::-1] if a > 0] for p in L]; loft(rings, 'white', cap=False, closed=False); bpy.context.active_object
loft([[(s*p[4][0]*1.004, p[4][1], p[4][2]-d*(p[4][2]-p[0][2])) for d in (.02,.22)] for p in L], 'paint', cap=False, closed=False) if (s := 1) else 0; s = -1; loft([[(s*p[4][0]*1.004, p[4][1], p[4][2]-d*(p[4][2]-p[0][2])) for d in (.02,.22)] for p in L], 'paint', cap=False, closed=False)
loft([[(x*p[5][0], p[5][1], p[5][2]+.10*(1-x*x)*min(1, p[5][0])) for x in (-1,-.6,-.2,.2,.6,1)] for p in L[:4]], 'white', cap=False, closed=False)
for s in (-1, 1): loft([[(s*p[5][0]*k, p[5][1], z+p[5][2]) for k, z in ((1,0),(.80,.02),(.79,-.45))] for p in L[3:]], 'white', cap=False, closed=False)
box(0, .75, .02, 1.75, 4.2, .05, 'interior', 0); box(0, 2.88, .22, 2.16, .08, .50, 'white', .02); box(0, -1.25, .25, 1.7, .08, .5, 'white', .02)
for x in (-.45, .45): box(x, .15, .22, .52, .5, .34, 'white', .05); box(x, .10, .42, .50, .48, .12, 'interior', .05); box(x, .38, .68, .50, .12, .50, 'interior', .05)
box(0, 2.3, .22, 1.7, .55, .36, 'white', .05); box(0, 2.28, .43, 1.68, .55, .12, 'interior', .05); box(0, 2.6, .66, 1.68, .12, .42, 'interior', .05); box(.45, -.75, .50, .6, .42, .42, 'white', .06); box(.45, -.53, .62, .5, .02, .16, 'black', .005)
bpy.ops.mesh.primitive_torus_add(major_radius=.17, minor_radius=.016, major_segments=24, minor_segments=8, location=(.45, -.46, .70), rotation=(1.25, 0, 0)); fin(bpy.context.active_object, 'black')
W = [(-.92,-.55),(-.74,-1.02),(-.30,-1.22),(.30,-1.22),(.74,-1.02),(.92,-.55)]; loft([[(x, y, .56) for x, y in W], [(x*.9, y+.30, .98) for x, y in W]], 'glass', cap=False, closed=False); [tube((W[i][0]*.9, W[i][1]+.30, .98), (W[i+1][0]*.9, W[i+1][1]+.30, .98), .013, 'chrome', n=8) for i in range(5)]
for s in (-1, 1): [tube((s*a, y, .60+.02), (s*a*.96, y+.05, .82), .012, 'chrome', n=8) for a, y in ((.40,-2.75),(.72,-2.1),(.92,-1.5))]; tube((s*.39, -2.70, .82), (s*.70, -2.05, .82), .012, 'chrome', n=8); tube((s*.70, -2.05, .82), (s*.89, -1.45, .82), .012, 'chrome', n=8); ell(s*.35, -2.72, .56, .05, .09, .03, 'lamp', 10)
tube((-.39, -2.70, .82), (.39, -2.70, .82), .012, 'chrome', n=8); box(0, 3.18, .62, .42, .52, .62, 'black', .09, taper=.86); box(0, 3.14, .02, .20, .30, .75, 'black', .04); tube((0, 3.05, -.45), (0, 3.42, -.45), .07, 'black', .04); [box(math.sin(a)*.12, 3.40, -.45+math.cos(a)*.12, .09, .03, .2, 'chrome', .01, (0, a, .4)) for a in (0, 2.09, 4.19)]; box(-.9, 2.95, .42, .1, .03, .04, 'tail', .005); box(.9, 2.95, .42, .1, .03, .04, 'tail', .005)
for o in list(bpy.context.scene.objects):
    if o.name.startswith('l') and not o.data.materials[0].name == 'glass': q = o.modifiers.new('t', 'SOLIDIFY'); q.thickness = .025; q.offset = -1
b = join('Body'); lowcopy(b, 'BodyLow', .3); export('boat')

# ---- airport
reset(); PR = [(-17.5,.1,-.35),(-17.1,.62,-.28),(-16.2,1.18,-.12),(-14.8,1.68,0),(-13,1.95,0),(-8,2.0,0),(0,2.0,0),(8,2.0,0),(11,1.8,.18),(14,1.25,.62),(16.6,.55,1.15),(17.6,.18,1.4)]
loft([[(math.cos(a)*q, y, 3.6+c+math.sin(a)*q) for a in [i*math.tau/28 for i in range(28)]] for y, q, c in PR], 'white'); loft([[(s_*math.cos(a)*2.012, y, 3.6+math.sin(a)*2.012) for a in (-.32,-.2,-.08)] for y in (-13, -8, 0, 8)], 'blue', cap=False, closed=False) if (s_ := 1) else 0; s_ = -1; loft([[(s_*math.cos(a)*2.012, y, 3.6+math.sin(a)*2.012) for a in (-.32,-.2,-.08)] for y in (-13, -8, 0, 8)], 'blue', cap=False, closed=False)
def wing(s, root, tip, z0, z1, x0, x1, th, m='white'):
    def sec(x, y0, y1, z, t): return [(s*x, y0, z), (s*x, y0+(y1-y0)*.25, z+t), (s*x, y0+(y1-y0)*.6, z+t*.7), (s*x, y1, z), (s*x, y0+(y1-y0)*.5, z-t*.4)]
    loft([sec(x0, *root, z0, th), sec(x1, *tip, z1, th*.35)], m)
for s in (-1, 1):
    wing(s, (-4.5, 3.2), (4.2, 6.0), 2.7, 4.0, 1.4, 17, .42); wing(s, (13, 16.4), (15.6, 17.4), 4.6, 5.0, .5, 6.2, .16); box(s*17.1, 5.2, 4.7, .12, 1.4, 1.5, 'blue', .03, (.3, 0, 0)); tube((s*5.6, -4.6, 2.05), (s*5.6, -1.2, 2.15), .98, 'white', .72, 28); tube((s*5.6, -4.62, 2.05), (s*5.6, -4.4, 2.05), .84, 'dark', .8, 28); tube((s*5.6, -1.3, 2.15), (s*5.6, -.2, 2.2), .5, 'metal', .28, 20); box(s*5.6, -2.2, 3.0, .22, 2.6, .8, 'white', .05); [tube((s*2.4, 1.8+d, .55), (s*2.8, 1.8+d, .55), .55, 'rubber', n=24) for d in (-.6, .6)]; tube((s*2.6, 1.8, .55), (s*2.6, 1.8, 2.7), .13, 'metal')
    for i in range(26): box(s*1.965, -11.5+i*.88, 3.95, .06, .26, .36, 'win', .02)
wing(1, (0, 0), (0, 0), 0, 0, 0, 0, 0) if 0 else None; loft([[(t, y0, z) if j == 0 else (t*k, y, z) for j, (k, y) in enumerate(((1, y0), (.0+t*0+1, y1)))] for t, y0, y1, z in ((.18, 11.5, 16.6, 5.2), (.05, 15.8, 17.9, 10.4))] + [[(-t, y0, z), (-t, y1, z)] for t, y0, y1, z in ((.05, 15.8, 17.9, 10.4), (.18, 11.5, 16.6, 5.2))], 'blue', cap=False, closed=False)
box(0, -16.05, 4.22, 1.7, .9, .42, 'win', .1, (-.55, 0, 0)); tube((0, -13, .4), (0, -13, 2), .1, 'metal'); [tube((s*.12, -13, .42), (s*.36, -13, .42), .42, 'rubber', n=20) for s in (-1, 1)]; [box(s*1.93, -12.7, 3.55, .1, .85, 1.7, 'metal', .02) for s in (-1, 1)]; join('jet')
# terminal: 90 long (y), 24 deep (x), glass front with a swept roof
box(0, 0, 5, 24, 90, 10, 'concrete', .05); [box(s*12.15, 0, 5.2, .2, 88, 8.2, 'win', 0) for s in (-1, 1)]; [box(s*12.3, -44+i*4, 5, .25, .25, 10, 'white', .02) for s in (-1, 1) for i in range(23)]; [box(s*12.3, 0, z, .22, 90, .22, 'white', .02) for s in (-1, 1) for z in (1.2, 4.4, 9.2)]
loft([[(x, y, 10.2+2.6*math.cos((x-1)*.105)+d) for x in range(-17, 18, 2)] for y, d in ((-48, .2), (48, .2))], 'white', cap=False, closed=False).modifiers.new('s', 'SOLIDIFY').thickness = .45; [box(-12.6, y, 1.4, .3, 5, 2.8, 'dark', .02) for y in (-24, 0, 24)]; [box(16, y, 5.2, 9, 3, 3, 'metal', .1) for y in (-28, 0, 28)]; [tube((19, y, 0), (19, y, 4), .35, 'metal') for y in (-28, 0, 28)]; box(-15, 0, 4.0, 5, 80, .3, 'white', .05); [tube((-17, -36+i*12, 0), (-17, -36+i*12, 4), .14, 'metal') for i in range(7)]; join('terminal')
loft([[(math.cos(a)*q, math.sin(a)*q, z) for a in [i*math.tau/20 for i in range(20)]] for z, q in ((0,4),(4,3),(26,2.6),(28,5),(29.2,5.4))], 'concrete'); loft([[(math.cos(a)*q, math.sin(a)*q, z) for a in [i*math.tau/12 for i in range(12)]] for z, q in ((29.2,4.8),(32.6,5.9))], 'win'); loft([[(math.cos(a)*q, math.sin(a)*q, z) for a in [i*math.tau/12 for i in range(12)]] for z, q in ((32.6,6.3),(33.3,6.2),(33.9,3))], 'white'); tube((0,0,33.9),(0,0,40),.1,'metal'); ell(0,0,40,.3,.3,.3,'orange',12); join('tower')
A = [i*math.pi/16 for i in range(17)]; loft([[(math.cos(a)*15, y, 3+math.sin(a)*9) for a in A] for y in (-17, 17)], 'hangar', cap=False, closed=False).modifiers.new('s', 'SOLIDIFY').thickness = .4; [box(s*15, 0, 1.5, .4, 34, 3, 'hangar', .02) for s in (-1, 1)]; bpy.ops.mesh.primitive_circle_add(vertices=32, radius=1, fill_type='NGON', location=(0, 16.8, 3), rotation=(math.pi/2, 0, 0)); bpy.context.active_object.scale = (15, 9, 1); fin(bpy.context.active_object, 'hangar'); box(0, 16.8, 1.5, 30, .2, 3, 'hangar', 0); [box(s*12.4, -17, 4.5, 5, .3, 9, 'metal', .02) for s in (-1, 1)]; join('hangar'); export('airport')
